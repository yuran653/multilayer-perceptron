package httpapi

import (
	"encoding/json"
	"io"
	"math/rand/v2"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/yuran653/multilayer-perceptron/simulator/server/catalog"
)

const origin = "https://localhost:8443"

// newHandler serves the catalog fixture, with a seeded shuffle.
func newHandler(t *testing.T) http.Handler {
	t.Helper()
	cat, err := catalog.Load(os.DirFS("../catalog/testdata/valid"))
	if err != nil {
		t.Fatal(err)
	}
	return New(cat, 8443, rand.New(rand.NewPCG(7, 8)))
}

// call sends one request with a matching Origin and returns the status and raw body.
func call(t *testing.T, h http.Handler, method, path, body string) (int, string) {
	t.Helper()
	return callOrigin(t, h, method, path, body, origin)
}

func callOrigin(t *testing.T, h http.Handler, method, path, body, org string) (int, string) {
	t.Helper()
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	if org != "" {
		r.Header.Set("Origin", org)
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
