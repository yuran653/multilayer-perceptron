package httpapi

import (
	"fmt"
	"strings"
	"testing"
)

// R-sim-practice-07.a, R-sim-accounts-05.a: the mock-defense endpoints need a session and a
// matching Origin, keep sessions per user, cap the answer at 4000 characters and serve only the
// fixture's stored question, in ?lang=th its Thai text.
func TestMockEndpoints(t *testing.T) {
	g := newGoogle(t)
	g.st.AddWhitelist("a@example.com", t0)
	g.st.AddWhitelist("b@example.com", t0)
	a, b := g.signIn(t, "a@example.com"), g.signIn(t, "b@example.com")
	if code, _ := call(t, g.h, "POST", "/api/mock/start", ""); code != 401 {
		t.Fatalf("start without a session: %d", code)
	}
	if code, _ := callOrigin(t, g.h, "POST", "/api/mock/start", "", "https://evil.example", a); code != 403 {
		t.Fatalf("start from another origin: %d", code)
	}
	code, body := call(t, g.h, "POST", "/api/mock/start", "", a)
	v := decode(t, body)
	if code != 200 || v["step"] != "answer" || !strings.Contains(body, `"prompt":"Walk me through it."`) || strings.Contains(body, "Layer by layer") {
		t.Fatalf("start: %d %s", code, body)
	}
	if code, body := call(t, g.h, "POST", "/api/mock/start?lang=th", "", a); code != 200 ||
		!strings.Contains(body, `"lang":"th"`) || !strings.Contains(body, `"prompt":"อธิบายทีละขั้น"`) {
		t.Fatalf("start in Thai: %d %s", code, body)
	}
	answer := fmt.Sprintf("/api/mock/%v/answer", v["session"])
	grade := fmt.Sprintf("/api/mock/%v/grade", v["session"])
	for _, c := range []struct {
		path, body string
		want       int
	}{
		{answer, `{"answer": "mine"}`, 404}, // b's request on a's session
		{"/api/mock/x/answer", `{"answer": "mine"}`, 404},
	} {
		if code, body := call(t, g.h, "POST", c.path, c.body, b); code != c.want {
			t.Fatalf("%s as b: %d %s", c.path, code, body)
		}
	}
	if code, _ := call(t, g.h, "POST", grade, `{"points": [true, true]}`, a); code != 409 {
		t.Fatalf("grade before any answer: %d", code)
	}
	if code, _ := call(t, g.h, "POST", answer, fmt.Sprintf(`{"answer": %q}`, strings.Repeat("x", 4001)), a); code != 422 {
		t.Fatalf("over-long answer: %d", code)
	}
	code, body = call(t, g.h, "POST", answer, `{"answer": "Layers, in order."}`, a)
	if code != 200 || decode(t, body)["step"] != "grade" || !strings.Contains(body, `"model_answer":"Layer by layer."`) {
		t.Fatalf("answer without LLM: %d %s", code, body)
	}
	if code, _ := call(t, g.h, "POST", grade, `{"points": [true]}`, a); code != 400 {
		t.Fatalf("wrong point count: %d", code)
	}
	code, body = call(t, g.h, "POST", grade, `{"points": [true, true]}`, a)
	if code != 200 || decode(t, body)["step"] != "finished" || !strings.Contains(body, `"results":["correct"]`) {
		t.Fatalf("self-grade: %d %s", code, body)
	}
}
