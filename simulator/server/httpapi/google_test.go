package httpapi

import (
	"fmt"
	"net/http"
	"testing"
)

// In auth mode google every /api route needs a live session; the page shell and sign-in do not.
func TestGoogleModeNeedsSession(t *testing.T) {
	g := newGoogle(t)
	bogus := &http.Cookie{Name: "__Host-sim_session", Value: "not-a-session"}
	for _, c := range []struct{ method, path, body string }{
		{"GET", "/api/route", ""},
		{"GET", "/api/topics/T01", ""},
		{"GET", "/api/widgets/default", ""},
		{"GET", "/api/me", ""},
		{"POST", "/api/me/preferences", `{"pace": "light"}`},
		{"POST", "/api/quiz/T01-Q01/answer", `{"answer": "b"}`},
		{"GET", "/api/admin/whitelist", ""},
		{"GET", "/api/no-such-route", ""},
	} {
		for _, cookies := range [][]*http.Cookie{nil, {bogus}} {
			code, body := call(t, g.h, c.method, c.path, c.body, cookies...)
			if m := decode(t, body); code != 401 || m["login"] != "/auth/login" {
				t.Errorf("%s %s with %v: %d %s", c.method, c.path, cookies, code, body)
			}
		}
	}
	if code, _ := call(t, g.h, "GET", "/", ""); code != 200 {
		t.Errorf("page shell: status %d", code)
	}
	if code, _ := call(t, g.h, "GET", "/auth/login", ""); code != 302 {
		t.Errorf("/auth/login: status %d", code)
	}

	// Logout is a POST, so it needs the Origin too.
	c := g.signIn(t, "a@example.com")
	if code, _ := callOrigin(t, g.h, "POST", "/auth/logout", "", "https://evil.example", c); code != 403 {
		t.Errorf("cross-site logout: status %d", code)
	}
	if code, _ := call(t, g.h, "GET", "/api/me", "", c); code != 200 {
		t.Errorf("session gone after a refused logout: %d", code)
	}
	if code, _ := call(t, g.h, "POST", "/auth/logout", "", c); code != 204 {
		t.Errorf("logout: status %d", code)
	}
	if code, _ := call(t, g.h, "GET", "/api/me", "", c); code != 401 {
		t.Errorf("session alive after logout: %d", code)
	}
}

// self-grade accepts only the caller's own attempt at that item.
func TestSelfGradeChecksOwnership(t *testing.T) {
	g := newGoogle(t)
	a, b := g.signIn(t, "a@example.com"), g.signIn(t, "b@example.com")
	for _, email := range []string{"a@example.com", "b@example.com"} {
		u, _ := g.st.UpsertUser(email, false, t0)
		g.st.MarkTopic(u.ID, "T01", "done", t0)
	}
	_, body := call(t, g.h, "POST", "/api/quiz/T02-Q02/answer", `{"answer": "text"}`, a)
	id := decode(t, body)["attempt_id"]
	_, body = call(t, g.h, "POST", "/api/quiz/T01-Q01/answer", `{"answer": "b"}`, a)
	mcq := decode(t, body)["attempt_id"]
	for _, c := range []struct {
		who  *http.Cookie
		body string
	}{
		{b, fmt.Sprintf(`{"attempt_id": %v, "points": [true, true]}`, id)},  // another user's attempt
		{a, fmt.Sprintf(`{"attempt_id": %v, "points": [true, true]}`, mcq)}, // another item's attempt
		{a, `{"attempt_id": 999, "points": [true, true]}`},                  // no such attempt
	} {
		if code, body := call(t, g.h, "POST", "/api/quiz/T02-Q02/self-grade", c.body, c.who); code != 404 {
			t.Errorf("%s: %d %s", c.body, code, body)
		}
	}
	if code, body := call(t, g.h, "POST", "/api/quiz/T02-Q02/self-grade", fmt.Sprintf(`{"attempt_id": %v, "points": [true, false]}`, id), a); code != 200 || decode(t, body)["result"] != "partial" {
		t.Errorf("own attempt: %d %s", code, body)
	}
}
