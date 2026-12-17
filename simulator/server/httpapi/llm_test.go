package httpapi

import (
	"bytes"
	"fmt"
	"io"
	"log"
	"math/rand/v2"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/yuran653/multilayer-perceptron/simulator/server/llm"
	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
)

const fakeKey = "test-openrouter-key" // low-entropy placeholder, never a real key

// openRouter is a fake OpenRouter: it lists the pinned endpoints and answers every chat with
// reply; chats counts the chat calls and last keeps the latest chat body.
type openRouter struct {
	mu    sync.Mutex
	chats int
	reply string
	last  string
}

func (o *openRouter) calls() int {
	o.mu.Lock()
	defer o.mu.Unlock()
	return o.chats
}

// llmHandler is the app in local mode with LLM grading against a fake OpenRouter.
func llmHandler(t *testing.T, reply string) (http.Handler, *store.Store, *openRouter) {
	t.Helper()
	o := &openRouter{reply: reply}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == "GET" {
			io.WriteString(w, `{"data":{"endpoints":[{"tag":"modelrun/fp4","pricing":{"prompt":"0.00000005","completion":"0.0000003"}}]}}`)
			return
		}
		body, _ := io.ReadAll(r.Body)
		o.mu.Lock()
		o.chats++
		o.last = string(body)
		o.mu.Unlock()
		io.WriteString(w, o.reply)
	}))
	t.Cleanup(srv.Close)
	st := newStore(t)
	now := func() time.Time { return t0 }
	g := &llm.Client{BaseURL: srv.URL, Key: fakeKey, HTTP: &http.Client{Timeout: 2 * time.Second}, Store: st, Now: now}
	return New(fixture(t), st, nil, g, 8443, rand.New(rand.NewPCG(7, 8)), now), st, o
}

func chatReply(content string) string {
	return fmt.Sprintf(`{"choices":[{"message":{"content":%q}}],"usage":{"cost":0.00001}}`, content)
}

// R-sim-practice-05.c: before the user acknowledges the third-party notice no answer is sent
// and the user self-grades; the acknowledgement is stored once and then grading runs.
func TestNoticeRequiredBeforeLLM(t *testing.T) {
	h, _, o := llmHandler(t, chatReply(`{"points":[true,true],"feedback":"Good."}`))
	if m := decode(t, must(call(t, h, "GET", "/api/me", ""))); m["llm_notice_ack"] != false || m["llm"] != true {
		t.Fatalf("me before ack %v", m)
	}
	m := decode(t, must(call(t, h, "POST", "/api/quiz/T02-Q02/answer", `{"answer": "a W + b, then the activation"}`)))
	if grade, _ := m["grade"].(map[string]any); grade["fallback"] != "third-party notice not acknowledged" || o.calls() != 0 {
		t.Fatalf("before ack: grade %v after %d calls", m["grade"], o.calls())
	}
	for range 2 {
		if code, body := call(t, h, "POST", "/api/llm/notice-ack", ""); code != 200 || decode(t, body)["ok"] != true {
			t.Fatalf("ack: status %d, %s", code, body)
		}
	}
	if m := decode(t, must(call(t, h, "GET", "/api/me", ""))); m["llm_notice_ack"] != true {
		t.Fatalf("me after ack %v", m)
	}
	m = decode(t, must(call(t, h, "POST", "/api/quiz/T02-Q02/answer", `{"answer": "a W + b, then the activation"}`)))
	grade, _ := m["grade"].(map[string]any)
	if grade["source"] != "llm" || grade["result"] != "correct" || grade["feedback"] != "Good." || o.calls() != 1 {
		t.Errorf("after ack: grade %v after %d calls", grade, o.calls())
	}
	// Answers over the cap never reach the grader or the ledger.
	if code, _ := call(t, h, "POST", "/api/quiz/T02-Q02/answer", fmt.Sprintf(`{"answer": %q}`, strings.Repeat("x", 4001))); code != 422 || o.calls() != 1 {
		t.Errorf("4001 characters: status %d after %d calls", code, o.calls())
	}
}

// R-sim-practice-05.d, R-sim-practice-04.c: a per-point override keeps both point lists, and the
// user's points decide the result and the schedule.
func TestUserOverridesLLMGrade(t *testing.T) {
	h, st, _ := llmHandler(t, chatReply(`{"points":[true,true]}`))
	call(t, h, "POST", "/api/llm/notice-ack", "")
	m := decode(t, must(call(t, h, "POST", "/api/quiz/T02-Q02/answer", `{"answer": "layers"}`)))
	id := int64(m["attempt_id"].(float64))
	if due := decode(t, must(call(t, h, "GET", "/api/review/due", ""))); len(due["items"].([]any)) != 0 {
		t.Fatalf("due now %v", due)
	}
	var box int
	st.QueryRow(`SELECT box FROM reviews WHERE item_id = 'T02-Q02'`).Scan(&box)
	if box != 2 {
		t.Fatalf("LLM-only grade: box %d; want 2 (correct)", box)
	}
	code, body := call(t, h, "POST", "/api/quiz/T02-Q02/self-grade", fmt.Sprintf(`{"attempt_id": %d, "points": [false, true]}`, id))
	if code != 200 || decode(t, body)["result"] != "partial" {
		t.Fatalf("override: status %d, %s", code, body)
	}
	var userPts, llmPts, result string
	if err := st.QueryRow(`SELECT user_points_json, llm_points_json, result FROM attempts WHERE id = ?`, id).Scan(&userPts, &llmPts, &result); err != nil {
		t.Fatal(err)
	}
	if userPts != "[false,true]" || llmPts != "[true,true]" || result != "partial" {
		t.Errorf("stored user %s llm %s result %s", userPts, llmPts, result)
	}
	st.QueryRow(`SELECT box FROM reviews WHERE item_id = 'T02-Q02'`).Scan(&box)
	if box != 1 {
		t.Errorf("after override: box %d; want 1 (partial)", box)
	}
}

// R-sim-practice-05.e: no API response or log line contains the OpenRouter key, even when the
// provider echoes it back.
func TestKeyNeverExposed(t *testing.T) {
	var logs bytes.Buffer
	log.SetOutput(&logs)
	t.Cleanup(func() { log.SetOutput(os.Stderr) })
	for _, reply := range []string{chatReply(`{"points":[true,false]}`), `{"error":{"message":"bad key ` + fakeKey + `"}}`} {
		h, _, _ := llmHandler(t, reply)
		var bodies []string
		for _, c := range [][3]string{
			{"POST", "/api/llm/notice-ack", ""},
			{"GET", "/api/me", ""},
			{"GET", "/api/admin/caps", ""},
			{"GET", "/api/route", ""},
			{"GET", "/api/topics/T02", ""},
			{"POST", "/api/quiz/T02-Q02/answer", `{"answer": "my key is?"}`},
			{"POST", "/api/quiz/T02-Q02/self-grade", `{"attempt_id": 1, "points": [true, true]}`},
		} {
			_, body := call(t, h, c[0], c[1], c[2])
			bodies = append(bodies, body)
		}
		all := strings.Join(bodies, "\n")
		if strings.Contains(all, fakeKey) || strings.Contains(logs.String(), fakeKey) {
			t.Errorf("key exposed; responses %s; logs %s", all, logs.String())
		}
	}
}

// must drops the status of call.
func must(_ int, body string) string { return body }
