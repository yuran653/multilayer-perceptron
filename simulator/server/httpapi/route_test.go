package httpapi

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"
)

// R-sim-route-02.a: the route lists the topics in route.yaml order with title, prereqs and
// minutes, and in local mode without progress every topic is open.
func TestRouteListsTopicsInOrder(t *testing.T) {
	code, body := call(t, newHandler(t), "GET", "/api/route", "")
	if code != 200 {
		t.Fatalf("status %d: %s", code, body)
	}
	var got struct {
		Topics []routeTopic `json:"topics"`
	}
	if err := json.Unmarshal([]byte(body), &got); err != nil {
		t.Fatal(err)
	}
	want := []routeTopic{
		{"T01", "Fixture one", []string{}, 10, true, "open", 0},
		{"T02", "Fixture two", []string{"T01"}, 12, false, "open", 0},
		{"T03", "Fixture three", []string{"T01", "T02"}, 15, false, "open", 0},
	}
	if len(got.Topics) != len(want) {
		t.Fatalf("got %+v", got.Topics)
	}
	for i, w := range want {
		g := got.Topics[i]
		if g.ID != w.ID || g.Title != w.Title || g.Minutes != w.Minutes || g.Skippable != w.Skippable ||
			g.State != w.State || g.Due != w.Due || len(g.Prereqs) != len(w.Prereqs) {
			t.Errorf("topic %d = %+v; want %+v", i, g, w)
		}
	}
}

// R-sim-route-02.b: a topic is done once its quiz has at least 70% correct latest answers
// (auto or self grade); a topic whose prereqs are not all done or placed out is locked and
// cannot be opened or answered.
func TestRouteLocksUntilPrereqsDone(t *testing.T) {
	g := newGoogle(t)
	a, b := g.signIn(t, "a@example.com"), g.signIn(t, "b@example.com")
	states := func(c *http.Cookie) string {
		t.Helper()
		_, body := call(t, g.h, "GET", "/api/route", "", c)
		var got struct {
			Topics []routeTopic `json:"topics"`
		}
		json.Unmarshal([]byte(body), &got)
		var s []string
		for _, tp := range got.Topics {
			s = append(s, tp.State)
		}
		return strings.Join(s, " ")
	}
	answer := func(item, body string) map[string]any {
		t.Helper()
		code, res := call(t, g.h, "POST", "/api/quiz/"+item+"/answer", body, a)
		if code != 200 {
			t.Fatalf("%s: status %d, %s", item, code, res)
		}
		return decode(t, res)
	}
	steps := []struct {
		do   func()
		want string
	}{
		{func() {}, "open locked locked"},
		{func() { answer("T01-Q01", `{"answer": "b"}`) }, "open locked locked"}, // 1 of 2 correct
		{func() { answer("T01-Q02", `{"answer": "1"}`) }, "open locked locked"},
		{func() { answer("T01-Q02", `{"answer": "-0.045"}`) }, "done open locked"}, // latest results 2 of 2
		{func() { answer("T01-Q01", `{"answer": "a"}`) }, "done open locked"},      // done stays done
		{func() { answer("T02-Q01", `{"answer": "2.4"}`) }, "done open locked"},
		{func() {
			id := answer("T02-Q02", `{"answer": "text"}`)["attempt_id"]
			call(t, g.h, "POST", "/api/quiz/T02-Q02/self-grade", fmt.Sprintf(`{"attempt_id": %v, "points": [true, false]}`, id), a)
		}, "done open locked"},
		{func() {
			id := answer("T02-Q02", `{"answer": "text"}`)["attempt_id"]
			call(t, g.h, "POST", "/api/quiz/T02-Q02/self-grade", fmt.Sprintf(`{"attempt_id": %v, "points": [true, true]}`, id), a)
		}, "done done open"},
	}
	for i, s := range steps {
		s.do()
		if got := states(a); got != s.want {
			t.Errorf("step %d: states %q; want %q", i, got, s.want)
		}
	}
	if got := states(b); got != "open locked locked" {
		t.Errorf("other user's states %q", got)
	}
	for _, c := range []struct{ method, path, body string }{
		{"GET", "/api/topics/T02", ""},
		{"POST", "/api/quiz/T02-Q01/answer", `{"answer": "2.4"}`},
	} {
		if code, body := call(t, g.h, c.method, c.path, c.body, b); code != 403 || decode(t, body)["error"] != "topic locked" {
			t.Errorf("%s %s on a locked topic: %d %s", c.method, c.path, code, body)
		}
	}
	if code, _ := call(t, g.h, "GET", "/api/topics/T03", "", a); code != 200 {
		t.Errorf("open topic: status %d", code)
	}
}
