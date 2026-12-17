// Package httpapi serves the JSON API under /api and the embedded frontend.
package httpapi

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"math/rand/v2"
	"net/http"
	"sync"
	"sync/atomic"

	"github.com/yuran653/multilayer-perceptron/simulator/server/catalog"
	"github.com/yuran653/multilayer-perceptron/simulator/web"
)

type server struct {
	cat      *catalog.Catalog
	mu       sync.Mutex // guards rnd
	rnd      *rand.Rand
	attempts atomic.Int64 // M1: attempt ids only; nothing is stored
}

// New returns the app's handler in local mode. port is the HTTPS port, used for the Origin
// check; rnd shuffles MCQ choices (seed it in tests).
func New(cat *catalog.Catalog, port int, rnd *rand.Rand) http.Handler {
	s := &server{cat: cat, rnd: rnd}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/route", s.route)
	mux.HandleFunc("GET /api/topics/{id}", s.topic)
	mux.HandleFunc("POST /api/quiz/{itemId}/answer", s.answer)
	mux.HandleFunc("POST /api/quiz/{itemId}/self-grade", s.selfGrade)
	mux.HandleFunc("GET /api/widgets/default", s.widgetDefault)
	mux.HandleFunc("POST /api/widgets/step", s.widgetStep)
	dist, _ := fs.Sub(web.Dist, "dist")
	if _, err := fs.Stat(dist, "index.html"); err != nil {
		mux.HandleFunc("GET /{$}", notBuilt)
	} else {
		mux.Handle("GET /", http.FileServerFS(dist))
	}
	return secure(fmt.Sprintf("https://localhost:%d", port), mux)
}

// secure sets the security headers and refuses any method but GET and HEAD without a
// matching Origin (design.md "Security checklist").
func secure(origin string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		if r.Method != http.MethodGet && r.Method != http.MethodHead && r.Header.Get("Origin") != origin {
			writeJSON(w, http.StatusForbidden, errorBody("cross-site request refused"))
			return
		}
		next.ServeHTTP(w, r)
	})
}

func notBuilt(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	fmt.Fprintln(w, "frontend not built: run sh simulator/build.sh")
}

func errorBody(msg string) map[string]string { return map[string]string{"error": msg} }

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

// readJSON decodes a small JSON body; on failure it writes 400 and returns false.
func readJSON(w http.ResponseWriter, r *http.Request, v any) bool {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10))
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		writeJSON(w, http.StatusBadRequest, errorBody(err.Error()))
		return false
	}
	return true
}
