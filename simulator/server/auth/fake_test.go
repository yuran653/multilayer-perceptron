package auth

import (
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"math/big"
	"net/http"
	"net/http/httptest"
	"net/url"
	"path/filepath"
	"testing"
	"time"

	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
)

// Placeholder credentials; signing keys are generated per test run, never committed.
const (
	clientID     = "test-client-id"
	clientSecret = "test-client-secret"
	adminEmail   = "admin@example.com"
	redirectURL  = "https://localhost:8443/auth/callback"
	googleIss    = "https://accounts.google.com"
)

var t0 = time.Date(2026, 12, 17, 12, 0, 0, 0, time.UTC)

// fakeGoogle is an OIDC provider: /token checks the code, client and PKCE verifier and returns
// an ID token signed by signer with the claims of claims(); /jwks publishes key.
type fakeGoogle struct {
	srv       *httptest.Server
	key       *rsa.PrivateKey
	signer    *rsa.PrivateKey
	challenge string // code_challenge seen at the authorize step
	nonce     string
	claims    func(nonce string) map[string]any
}

func b64(b []byte) string { return base64.RawURLEncoding.EncodeToString(b) }

func newKey(t *testing.T) *rsa.PrivateKey {
	t.Helper()
	k, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	return k
}

func (f *fakeGoogle) sign(claims map[string]any) string {
	head, _ := json.Marshal(map[string]string{"alg": "RS256", "kid": "test-kid", "typ": "JWT"})
	body, _ := json.Marshal(claims)
	msg := b64(head) + "." + b64(body)
	sum := sha256.Sum256([]byte(msg))
	sig, _ := rsa.SignPKCS1v15(nil, f.signer, crypto.SHA256, sum[:])
	return msg + "." + b64(sig)
}

func goodClaims(email string) func(string) map[string]any {
	return func(nonce string) map[string]any {
		return map[string]any{"iss": googleIss, "aud": clientID, "sub": "1", "email": email,
			"email_verified": true, "nonce": nonce, "iat": t0.Unix(), "exp": t0.Add(time.Hour).Unix()}
	}
}

func newFake(t *testing.T) *fakeGoogle {
	t.Helper()
	f := &fakeGoogle{key: newKey(t), claims: goodClaims("student@example.com")}
	f.signer = f.key
	mux := http.NewServeMux()
	mux.HandleFunc("GET /jwks", func(w http.ResponseWriter, _ *http.Request) {
		json.NewEncoder(w).Encode(map[string]any{"keys": []map[string]string{{"kty": "RSA", "kid": "test-kid",
			"alg": "RS256", "use": "sig", "n": b64(f.key.N.Bytes()), "e": b64(big.NewInt(int64(f.key.E)).Bytes())}}})
	})
	mux.HandleFunc("POST /token", func(w http.ResponseWriter, r *http.Request) {
		r.ParseForm()
		sum := sha256.Sum256([]byte(r.PostForm.Get("code_verifier")))
		if r.PostForm.Get("code") != "good-code" || r.PostForm.Get("client_id") != clientID ||
			r.PostForm.Get("client_secret") != clientSecret || r.PostForm.Get("redirect_uri") != redirectURL ||
			b64(sum[:]) != f.challenge {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			w.Write([]byte(`{"error": "invalid_grant"}`))
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]any{"access_token": "test-access", "token_type": "Bearer",
			"expires_in": 3600, "id_token": f.sign(f.claims(f.nonce))})
	})
	f.srv = httptest.NewServer(mux)
	t.Cleanup(f.srv.Close)
	return f
}

type env struct {
	a     *Auth
	st    *store.Store
	db    string
	clock time.Time
	fake  *fakeGoogle
	mux   *http.ServeMux
}

func newEnv(t *testing.T) *env {
	t.Helper()
	e := &env{db: filepath.Join(t.TempDir(), "sim.db"), clock: t0, fake: newFake(t)}
	st, err := store.Open(e.db)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	e.st = st
	e.a = New(Config{ClientID: clientID, ClientSecret: clientSecret, AdminEmail: adminEmail, RedirectURL: redirectURL,
		AuthURL: e.fake.srv.URL + "/auth", TokenURL: e.fake.srv.URL + "/token", JWKSURL: e.fake.srv.URL + "/jwks",
		HTTPClient: e.fake.srv.Client(), Now: func() time.Time { return e.clock }, Rand: rand.Reader}, st)
	e.mux = http.NewServeMux()
	e.mux.HandleFunc("GET /auth/login", e.a.Login)
	e.mux.HandleFunc("GET /auth/callback", e.a.Callback)
	e.mux.HandleFunc("POST /auth/logout", e.a.Logout)
	return e
}

func (e *env) do(r *http.Request) *http.Response {
	w := httptest.NewRecorder()
	e.mux.ServeHTTP(w, r)
	return w.Result()
}

// login runs /auth/login, records the challenge and nonce at the fake provider, and returns
// the authorize URL's query and the state cookie.
func (e *env) login(t *testing.T) (url.Values, *http.Cookie) {
	t.Helper()
	res := e.do(httptest.NewRequest("GET", "/auth/login", nil))
	loc, err := url.Parse(res.Header.Get("Location"))
	if err != nil || res.StatusCode != http.StatusFound {
		t.Fatalf("login: %d %v", res.StatusCode, err)
	}
	q := loc.Query()
	e.fake.challenge, e.fake.nonce = q.Get("code_challenge"), q.Get("nonce")
	for _, c := range res.Cookies() {
		if c.Name == stateCookie {
			return q, c
		}
	}
	t.Fatal("no state cookie")
	return nil, nil
}

// callback calls /auth/callback with the given state, code and cookie (nil for none).
func (e *env) callback(state, code string, c *http.Cookie) *http.Response {
	r := httptest.NewRequest("GET", "/auth/callback?"+url.Values{"state": {state}, "code": {code}}.Encode(), nil)
	if c != nil {
		r.AddCookie(c)
	}
	return e.do(r)
}

func sessionCookie(res *http.Response) *http.Cookie {
	for _, c := range res.Cookies() {
		if c.Name == CookieName && c.MaxAge > 0 {
			return c
		}
	}
	return nil
}

func (e *env) sessionRows(t *testing.T) []string {
	t.Helper()
	db, err := sql.Open("sqlite", e.db)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	rows, err := db.Query(`SELECT id_hash FROM sessions`)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	var hashes []string
	for rows.Next() {
		var h string
		rows.Scan(&h)
		hashes = append(hashes, h)
	}
	return hashes
}
