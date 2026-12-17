package httpapi

import "testing"

// R-sim-accounts-07.c: saved language and pace come back from /api/me for that user only.
func TestPreferencesSaved(t *testing.T) {
	g := newGoogle(t)
	a, b := g.signIn(t, "a@example.com"), g.signIn(t, "b@example.com")
	code, body := call(t, g.h, "POST", "/api/me/preferences", `{"language": "th", "pace": "intense"}`, a)
	if m := decode(t, body); code != 200 || m["language"] != "th" || m["pace"] != "intense" {
		t.Fatalf("save: %d %s", code, body)
	}
	call(t, g.h, "POST", "/api/me/preferences", `{"pace": "light"}`, a) // language kept
	_, body = call(t, g.h, "GET", "/api/me", "", a)
	m := decode(t, body)
	if m["mode"] != "google" || m["email"] != "a@example.com" || m["admin"] != false || m["language"] != "th" ||
		m["pace"] != "light" || m["llm_notice_ack"] != false {
		t.Errorf("a's /api/me %v", m)
	}
	_, body = call(t, g.h, "GET", "/api/me", "", b)
	if m := decode(t, body); m["email"] != "b@example.com" || m["language"] != "en" || m["pace"] != "normal" {
		t.Errorf("b's /api/me %v", m)
	}
	for _, bad := range []string{`{"language": "fr"}`, `{"pace": "fast"}`, `{"theme": "light"}`,
		`{"pace": "normal"} {"pace": "intense"}`, `{"pace": "normal"}x`, `[]`} {
		if code, body := call(t, g.h, "POST", "/api/me/preferences", bad, a); code != 400 {
			t.Errorf("%s: status %d, %s", bad, code, body)
		}
	}
	if _, body := call(t, g.h, "GET", "/api/me", "", a); decode(t, body)["pace"] != "light" {
		t.Errorf("a rejected request changed preferences: %s", body)
	}
}
