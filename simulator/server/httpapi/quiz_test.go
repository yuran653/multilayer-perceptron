package httpapi

import (
	"fmt"
	"slices"
	"strings"
	"testing"
)

// R-sim-practice-01.a: the topic payload holds no answer, explanation, model answer or
// rubric, and MCQ choices come in a server-shuffled order.
func TestTopicPayloadHidesAnswers(t *testing.T) {
	h := newHandler(t)
	orders := map[string]bool{}
	for range 20 {
		code, body := call(t, h, "GET", "/api/topics/T01", "")
		if code != 200 {
			t.Fatalf("status %d: %s", code, body)
		}
		for _, k := range []string{`"answer"`, `"explanation"`, `"model_answer"`, `"rubric"`, "It is b", "-0.045"} {
			if strings.Contains(body, k) {
				t.Fatalf("payload leaks %s: %s", k, body)
			}
		}
		m := decode(t, body)
		if m["lang"] != "en" || m["widget"] != nil || len(m["lesson"].([]any)) != 3 {
			t.Errorf("payload %v", m)
		}
		var choices []string
		for _, c := range m["quiz"].([]any)[0].(map[string]any)["choices"].([]any) {
			choices = append(choices, c.(string))
		}
		sorted := slices.Sorted(slices.Values(choices))
		if !slices.Equal(sorted, []string{"a", "b", "c", "d"}) {
			t.Fatalf("choices %v are not a permutation of the stored ones", choices)
		}
		orders[fmt.Sprint(choices)] = true
	}
	if len(orders) < 2 {
		t.Errorf("choices never shuffled across 20 requests: %v", orders)
	}
	_, body := call(t, h, "GET", "/api/topics/T02", "")
	if strings.Contains(body, "Names a W + b") || strings.Contains(body, "Layer by layer") {
		t.Errorf("free-text payload leaks rubric or explanation: %s", body)
	}
	if code, _ := call(t, h, "GET", "/api/topics/T99", ""); code != 404 {
		t.Errorf("unknown topic: status %d", code)
	}
}

// R-sim-practice-01.b: an MCQ answer is correct exactly when its text equals the stored one.
func TestMCQGradedByText(t *testing.T) {
	h := newHandler(t)
	for answer, want := range map[string]bool{"b": true, "a": false, "B": false, " b": false} {
		code, body := call(t, h, "POST", "/api/quiz/T01-Q01/answer", fmt.Sprintf(`{"answer": %q}`, answer))
		if code != 200 {
			t.Fatalf("status %d: %s", code, body)
		}
		m := decode(t, body)
		if m["correct"] != want || m["expected"] != "b" || m["explanation"] != "It is b." || m["attempt_id"] == nil {
			t.Errorf("answer %q: %v", answer, m)
		}
	}
	if code, _ := call(t, h, "POST", "/api/quiz/T09-Q01/answer", `{"answer": "b"}`); code != 404 {
		t.Errorf("unknown item: status %d", code)
	}
}

// R-sim-practice-02.a, R-sim-practice-02.b: numeric answers use the tolerance; text that is not
// a number gets 422 "not a number" and no attempt.
func TestNumericAnswerOverHTTP(t *testing.T) {
	h := newHandler(t)
	for answer, want := range map[string]bool{"-0.0455": true, "-0.0456": false} {
		_, body := call(t, h, "POST", "/api/quiz/T01-Q02/answer", fmt.Sprintf(`{"answer": %q}`, answer))
		if m := decode(t, body); m["correct"] != want || m["expected"] != "-0.045" {
			t.Errorf("answer %q: %v", answer, m)
		}
	}
	code, body := call(t, h, "POST", "/api/quiz/T01-Q02/answer", `{"answer": "minus a bit"}`)
	if m := decode(t, body); code != 422 || m["error"] != "not a number" || m["attempt_id"] != nil {
		t.Errorf("status %d: %v", code, m)
	}
}

// R-sim-practice-03.a: a free-text answer returns an attempt id, the reference, the rubric and
// the explanation, and the per-point self-grade is accepted as the result.
func TestFreeTextSelfGrade(t *testing.T) {
	h := newHandler(t)
	code, body := call(t, h, "POST", "/api/quiz/T02-Q02/answer", `{"answer": "a W + b, then the activation"}`)
	if code != 200 {
		t.Fatalf("status %d: %s", code, body)
	}
	m := decode(t, body)
	rubric, _ := m["rubric"].([]any)
	grade, hasGrade := m["grade"]
	if m["attempt_id"] == nil || !strings.HasPrefix(m["reference"].(string), "Each layer") ||
		len(rubric) != 2 || m["explanation"] != "Layer by layer." || !hasGrade || grade != nil {
		t.Fatalf("free-text response %v", m)
	}
	id := int(m["attempt_id"].(float64))
	for points, want := range map[string]string{"[true, true]": "correct", "[true, false]": "partial", "[false, false]": "wrong"} {
		code, body := call(t, h, "POST", "/api/quiz/T02-Q02/self-grade", fmt.Sprintf(`{"attempt_id": %d, "points": %s}`, id, points))
		if code != 200 || decode(t, body)["result"] != want {
			t.Errorf("points %s: status %d, %s; want %s", points, code, body, want)
		}
	}
	for _, bad := range []string{`{"attempt_id": 1, "points": [true]}`, `{"points": [true, true]}`, `{"attempt_id": 1, "points": [true, true, true]}`} {
		if code, body := call(t, h, "POST", "/api/quiz/T02-Q02/self-grade", bad); code != 400 {
			t.Errorf("%s: status %d, %s", bad, code, body)
		}
	}
	if code, _ := call(t, h, "POST", "/api/quiz/T01-Q01/self-grade", `{"attempt_id": 1, "points": [true, true]}`); code != 400 {
		t.Errorf("self-grade on an MCQ: status %d", code)
	}
}

// R-sim-practice-03.c: a free-text answer over 4000 characters is rejected, stating the limit,
// and no attempt is made.
func TestFreeTextLengthCap(t *testing.T) {
	h := newHandler(t)
	code, body := call(t, h, "POST", "/api/quiz/T02-Q02/answer", fmt.Sprintf(`{"answer": %q}`, strings.Repeat("é", 4001)))
	if m := decode(t, body); code != 422 || !strings.Contains(m["error"].(string), "4000") || m["attempt_id"] != nil {
		t.Errorf("4001 characters: status %d, %v", code, m)
	}
	if code, body := call(t, h, "POST", "/api/quiz/T02-Q02/answer", fmt.Sprintf(`{"answer": %q}`, strings.Repeat("é", 4000))); code != 200 {
		t.Errorf("4000 characters: status %d, %s", code, body)
	}
}
