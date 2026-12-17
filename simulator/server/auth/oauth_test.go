package auth

import (
	"net/http"
	"strings"
	"testing"
	"time"
)

func TestLoginRedirect(t *testing.T) {
	e := newEnv(t)
	q, c := e.login(t)
	want := map[string]string{"client_id": clientID, "redirect_uri": redirectURL, "response_type": "code",
		"code_challenge_method": "S256", "scope": "openid email", "state": c.Value}
	for k, v := range want {
		if q.Get(k) != v {
			t.Errorf("%s = %q; want %q", k, q.Get(k), v)
		}
	}
	if len(q.Get("code_challenge")) != 43 || len(q.Get("nonce")) != 43 || len(c.Value) != 43 {
		t.Errorf("challenge, nonce or state not 32 random bytes: %v", q)
	}
	if !c.HttpOnly || !c.Secure || c.SameSite != http.SameSiteLaxMode {
		t.Errorf("state cookie flags %+v", c)
	}
}

// R-sim-accounts-03.a: a mismatched state, a failed PKCE exchange, or an ID token with a bad
// signature, audience, issuer, expiry, email_verified or nonce creates no session and shows
// a sign-in error.
func TestCallbackRejectsBadToken(t *testing.T) {
	with := func(k string, v any) func(string) map[string]any {
		return func(nonce string) map[string]any {
			c := goodClaims("student@example.com")(nonce)
			c[k] = v
			return c
		}
	}
	cases := []struct {
		name   string
		claims func(string) map[string]any
		setup  func(e *env)
		state  string // "" uses the state of the login
		code   string
		cookie bool
	}{
		{name: "state mismatch", state: "not-the-state", cookie: true},
		{name: "no state cookie"},
		{name: "bad code", code: "bad-code", cookie: true},
		{name: "PKCE verifier mismatch", setup: func(e *env) { e.fake.challenge = "other-challenge" }, cookie: true},
		{name: "signature", setup: func(e *env) { e.fake.signer = newKey(t) }, cookie: true},
		{name: "audience", claims: with("aud", "other-client"), cookie: true},
		{name: "issuer", claims: with("iss", "https://evil.example"), cookie: true},
		{name: "expired", claims: with("exp", t0.Add(-time.Minute).Unix()), cookie: true},
		{name: "email not verified", claims: with("email_verified", false), cookie: true},
		{name: "nonce", claims: with("nonce", "other-nonce"), cookie: true},
	}
	for _, c := range cases {
		e := newEnv(t)
		e.st.AddWhitelist("student@example.com", t0)
		if c.claims != nil {
			e.fake.claims = c.claims
		}
		q, cookie := e.login(t)
		if c.setup != nil {
			c.setup(e)
		}
		state, code := q.Get("state"), "good-code"
		if c.state != "" {
			state = c.state
		}
		if c.code != "" {
			code = c.code
		}
		if !c.cookie {
			cookie = nil
		}
		res := e.callback(state, code, cookie)
		if loc := res.Header.Get("Location"); res.StatusCode != http.StatusSeeOther || loc != "/?signin_error=failed" {
			t.Errorf("%s: %d to %q", c.name, res.StatusCode, loc)
		}
		if sessionCookie(res) != nil || len(e.sessionRows(t)) != 0 {
			t.Errorf("%s: a session was created", c.name)
		}
	}

	// A state is single use: replaying a successful callback fails.
	e := newEnv(t)
	e.st.AddWhitelist("student@example.com", t0)
	q, cookie := e.login(t)
	if res := e.callback(q.Get("state"), "good-code", cookie); sessionCookie(res) == nil {
		t.Fatal("good callback made no session")
	}
	if res := e.callback(q.Get("state"), "good-code", cookie); res.Header.Get("Location") != "/?signin_error=failed" {
		t.Error("replayed state accepted")
	}
	// Google's scheme-less issuer is accepted.
	e.fake.claims = with("iss", "accounts.google.com")
	q, cookie = e.login(t)
	if res := e.callback(q.Get("state"), "good-code", cookie); sessionCookie(res) == nil {
		t.Errorf("issuer accounts.google.com refused: %s", res.Header.Get("Location"))
	}
	// A state older than 10 minutes fails.
	q, cookie = e.login(t)
	e.clock = e.clock.Add(11 * time.Minute)
	e.fake.claims = func(nonce string) map[string]any {
		c := goodClaims("student@example.com")(nonce)
		c["iat"], c["exp"] = e.clock.Unix(), e.clock.Add(time.Hour).Unix()
		return c
	}
	if res := e.callback(q.Get("state"), "good-code", cookie); res.Header.Get("Location") != "/?signin_error=failed" {
		t.Error("expired state accepted")
	}
}

// R-sim-accounts-03.b: a verified email on the whitelist, in any letter case, gets a session;
// one on no whitelist entry is refused; the admin needs no whitelist entry.
func TestWhitelistCaseInsensitive(t *testing.T) {
	for _, c := range []struct {
		email string
		ok    bool
	}{
		{"Student@Example.COM", true},
		{"student@example.com", true},
		{"other@example.com", false},
		{"ADMIN@example.com", true},
	} {
		e := newEnv(t)
		e.st.AddWhitelist("student@example.com", t0)
		e.fake.claims = goodClaims(c.email)
		q, cookie := e.login(t)
		res := e.callback(q.Get("state"), "good-code", cookie)
		loc := res.Header.Get("Location")
		if c.ok {
			s := sessionCookie(res)
			if loc != "/" || s == nil {
				t.Errorf("%s: refused (%q)", c.email, loc)
				continue
			}
			r, _ := http.NewRequest("GET", "/", nil)
			r.AddCookie(s)
			u, ok, err := e.a.User(r)
			if !ok || err != nil || u.Email != strings.ToLower(c.email) || u.Admin != (strings.ToLower(c.email) == adminEmail) {
				t.Errorf("%s: session user %+v %v %v", c.email, u, ok, err)
			}
		} else if loc != "/?signin_error=not_allowed" || sessionCookie(res) != nil || len(e.sessionRows(t)) != 0 {
			t.Errorf("%s: accepted (%q)", c.email, loc)
		}
	}
}

// R-sim-accounts-03.b: a whitelist lookup that fails (database error) reports a failed
// sign-in, not a refusal, and creates no session.
func TestWhitelistLookupErrorIsFailed(t *testing.T) {
	e := newEnv(t)
	e.fake.claims = goodClaims("student@example.com")
	q, cookie := e.login(t)
	e.st.Close()
	res := e.callback(q.Get("state"), "good-code", cookie)
	if loc := res.Header.Get("Location"); loc != "/?signin_error=failed" || sessionCookie(res) != nil {
		t.Errorf("lookup error: %q", loc)
	}
}
