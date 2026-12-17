package auth

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"
)

// startSession signs in user via StartSession and returns its cookie.
func (e *env) startSession(t *testing.T, email string) *http.Cookie {
	t.Helper()
	u, err := e.st.UpsertUser(email, false, t0)
	if err != nil {
		t.Fatal(err)
	}
	w := httptest.NewRecorder()
	if err := e.a.StartSession(w, u.ID); err != nil {
		t.Fatal(err)
	}
	c := sessionCookie(w.Result())
	if c == nil {
		t.Fatal("no session cookie")
	}
	return c
}

func (e *env) user(c *http.Cookie) bool {
	r := httptest.NewRequest("GET", "/", nil)
	r.AddCookie(c)
	_, ok, _ := e.a.User(r)
	return ok
}

// R-sim-accounts-04.a: the session cookie is HttpOnly, Secure and SameSite=Lax, for the whole
// site, for 7 days.
func TestSessionCookieFlags(t *testing.T) {
	c := newEnv(t).startSession(t, "a@example.com")
	if !c.HttpOnly || !c.Secure || c.SameSite != http.SameSiteLaxMode || c.Path != "/" || c.MaxAge != 7*24*3600 {
		t.Errorf("cookie %+v", c)
	}
}

// R-sim-accounts-04.b: the database holds the SHA-256 of the 256-bit session id, never the id.
func TestSessionStoredHashed(t *testing.T) {
	e := newEnv(t)
	c := e.startSession(t, "a@example.com")
	if len(c.Value) != 43 { // 32 bytes, base64url
		t.Errorf("session id %d characters; want 43", len(c.Value))
	}
	if rows := e.sessionRows(t); len(rows) != 1 || rows[0] != hash(c.Value) || len(rows[0]) != 64 {
		t.Errorf("rows %v; want the sha256 hex of the id", rows)
	}
	for _, f := range []string{e.db, e.db + "-wal"} {
		raw, _ := os.ReadFile(f)
		if bytes.Contains(raw, []byte(c.Value)) {
			t.Errorf("%s holds the raw session id", f)
		}
	}
}

// R-sim-accounts-04.c: a session is refused from 7 days after its start, and after logout.
func TestSessionExpiryAndLogout(t *testing.T) {
	e := newEnv(t)
	c := e.startSession(t, "a@example.com")
	e.clock = t0.Add(7*24*time.Hour - time.Second)
	if !e.user(c) {
		t.Error("session refused before 7 days")
	}
	e.clock = t0.Add(7 * 24 * time.Hour)
	if e.user(c) {
		t.Error("session accepted after 7 days")
	}

	e.clock = t0
	c = e.startSession(t, "a@example.com")
	r := httptest.NewRequest("POST", "/auth/logout", nil)
	r.AddCookie(c)
	res := e.do(r)
	if res.StatusCode != http.StatusNoContent {
		t.Errorf("logout status %d", res.StatusCode)
	}
	cleared := false
	for _, k := range res.Cookies() {
		cleared = cleared || (k.Name == CookieName && k.MaxAge < 0)
	}
	if !cleared {
		t.Error("logout did not clear the cookie")
	}
	if e.user(c) {
		t.Error("session accepted after logout")
	}
	if rows := e.sessionRows(t); len(rows) != 1 { // only the expired one is left
		t.Errorf("logout left rows %v", rows)
	}
}
