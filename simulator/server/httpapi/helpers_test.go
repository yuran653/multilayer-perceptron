package httpapi

import (
	crand "crypto/rand"
	"encoding/json"
	"io"
	"math/rand/v2"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/yuran653/multilayer-perceptron/simulator/server/auth"
	"github.com/yuran653/multilayer-perceptron/simulator/server/catalog"
	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
)

const (
	origin     = "https://localhost:8443"
	adminEmail = "admin@example.com"
)

var t0 = time.Date(2026, 12, 17, 12, 0, 0, 0, time.UTC)

func newStore(t *testing.T) *store.Store {
	t.Helper()
	st, err := store.Open(filepath.Join(t.TempDir(), "sim.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	return st
}

func fixture(t *testing.T) *catalog.Catalog {
	t.Helper()
	cat, err := catalog.Load(os.DirFS("../catalog/testdata/valid"))
	if err != nil {
		t.Fatal(err)
	}
	return cat
}

// newHandler serves the catalog fixture in local mode, with a seeded shuffle.
func newHandler(t *testing.T) http.Handler {
	t.Helper()
	return New(fixture(t), newStore(t), nil, nil, 8443, rand.New(rand.NewPCG(7, 8)), func() time.Time { return t0 })
}

// google is the app in auth mode google, on a clock tests may move; signIn returns a session
// cookie for an email.
type google struct {
	h     http.Handler
	st    *store.Store
	a     *auth.Auth
	clock time.Time
}

func newGoogle(t *testing.T) *google {
	t.Helper()
	g := &google{st: newStore(t), clock: t0}
	now := func() time.Time { return g.clock }
	g.a = auth.New(auth.Config{ClientID: "test-client-id", ClientSecret: "test-client-secret", AdminEmail: adminEmail,
		Now: now, Rand: crand.Reader}, g.st)
	g.h = New(fixture(t), g.st, g.a, nil, 8443, rand.New(rand.NewPCG(7, 8)), now)
	return g
}

func (g *google) signIn(t *testing.T, email string) *http.Cookie {
	t.Helper()
	u, err := g.st.UpsertUser(email, email == adminEmail, g.clock)
	if err != nil {
		t.Fatal(err)
	}
	w := httptest.NewRecorder()
	if err := g.a.StartSession(w, u.ID); err != nil {
		t.Fatal(err)
	}
	return w.Result().Cookies()[0]
}

// call sends one request with a matching Origin and returns the status and raw body.
func call(t *testing.T, h http.Handler, method, path, body string, cookies ...*http.Cookie) (int, string) {
	t.Helper()
	return callOrigin(t, h, method, path, body, origin, cookies...)
}

func callOrigin(t *testing.T, h http.Handler, method, path, body, org string, cookies ...*http.Cookie) (int, string) {
	t.Helper()
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	if org != "" {
		r.Header.Set("Origin", org)
	}
	for _, c := range cookies {
		r.AddCookie(c)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	raw, _ := io.ReadAll(w.Result().Body)
	return w.Code, string(raw)
}

func decode(t *testing.T, body string) map[string]any {
	t.Helper()
	var m map[string]any
	if err := json.Unmarshal([]byte(body), &m); err != nil {
		t.Fatalf("not JSON: %q", body)
	}
	return m
}
