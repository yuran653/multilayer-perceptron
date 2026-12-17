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
		{"POST", "/api/quiz/T01-Q01/answer", `{"answer": "b"}`},       // attempt 1
		{"POST", "/api/quiz/T02-Q02/answer", `{"answer": "a W + b"}`}, // attempt 2
		{"POST", "/api/quiz/T02-Q02/self-grade", `{"attempt_id": 2, "points": [true, false]}`},
		{"GET", "/api/me", ""},
		{"POST", "/api/me/preferences", `{"pace": "light"}`},
		{"GET", "/api/admin/caps", ""},
		{"GET", "/api/review/due", ""},
		{"GET", "/api/placement", ""},
	} {
		code, body := call(t, h, c.method, c.path, c.body) // no cookie
		if code != 200 {
			t.Errorf("%s %s: status %d, %s", c.method, c.path, code, body)
		}
		if strings.Contains(body, "/auth/login") {
			t.Errorf("%s %s offers sign-in", c.method, c.path)
		}
	}
	if _, body := call(t, h, "GET", "/api/me", ""); decode(t, body)["mode"] != "local" || decode(t, body)["email"] != nil {
		t.Errorf("/api/me in local mode: %s", body)
	}
	for _, p := range []string{"/auth/login", "/auth/callback"} {
		if code, _ := call(t, h, "GET", p, ""); code == 200 {
			t.Errorf("%s served in local mode", p)
		}
	}
}
