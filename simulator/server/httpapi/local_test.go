package httpapi

import (
	"strings"
	"testing"
)

// R-sim-accounts-02.a: in local mode every page and API works without a session, and no
// sign-in is offered.
func TestLocalModeNeedsNoLogin(t *testing.T) {
	h := newHandler(t)
	for _, c := range []struct{ method, path, body string }{
		{"GET", "/", ""},
		{"GET", "/api/route", ""},
		{"GET", "/api/topics/T02", ""},
		{"GET", "/api/widgets/default", ""},
		{"POST", "/api/quiz/T01-Q01/answer", `{"answer": "b"}`},
		{"POST", "/api/quiz/T02-Q02/self-grade", `{"attempt_id": 1, "points": [true, false]}`},
	} {
		code, body := call(t, h, c.method, c.path, c.body) // no cookie
		if code != 200 {
			t.Errorf("%s %s: status %d, %s", c.method, c.path, code, body)
		}
		if strings.Contains(body, "/auth/login") {
			t.Errorf("%s %s offers sign-in", c.method, c.path)
		}
	}
	for _, p := range []string{"/auth/login", "/auth/callback"} {
		if code, _ := call(t, h, "GET", p, ""); code == 200 {
			t.Errorf("%s served in local mode", p)
		}
	}
}
