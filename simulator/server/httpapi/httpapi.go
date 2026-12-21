// Package httpapi serves the JSON API under /api and the embedded frontend.
package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log"
	"math/rand/v2"
	"net/http"
	"sync"
	"time"

	"github.com/yuran653/multilayer-perceptron/simulator/server/auth"
	"github.com/yuran653/multilayer-perceptron/simulator/server/catalog"
	"github.com/yuran653/multilayer-perceptron/simulator/server/llm"
	"github.com/yuran653/multilayer-perceptron/simulator/server/mock"
	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
	"github.com/yuran653/multilayer-perceptron/simulator/web"
)

type server struct {
	cat       *catalog.Catalog
	st        *store.Store
	auth      *auth.Auth  // nil in auth mode local
	llm       *llm.Client // nil without OPENROUTER_API_KEY: free text is self-graded
	mock      *mock.Mock
	itemTopic map[string]string
	mu        sync.Mutex // guards rnd
	rnd       *rand.Rand
	now       func() time.Time // every schedule and stored date uses it
}

// New returns the app's handler. a is nil in auth mode local, where every request acts as
// the local profile; otherwise every /api route needs a session. g grades free text (nil: off).
// port is the HTTPS port, used for the Origin check; rnd shuffles MCQ choices (seed it in
// tests); now is the clock.
func New(cat *catalog.Catalog, st *store.Store, a *auth.Auth, g *llm.Client, port int, rnd *rand.Rand, now func() time.Time) http.Handler {
	s := &server{cat: cat, st: st, auth: a, llm: g, itemTopic: map[string]string{}, rnd: rnd, now: now,
		mock: &mock.Mock{Questions: mock.Questions(cat), Store: st, LLM: g, Now: now}}
	for _, t := range cat.Topics {
		for _, it := range t.Quiz {
			s.itemTopic[it.ID] = t.ID
		}
	}
	api := http.NewServeMux()
	api.HandleFunc("GET /api/route", s.route)
	api.HandleFunc("GET /api/topics/{id}", s.topic)
	api.HandleFunc("POST /api/quiz/{itemId}/answer", s.answer)
	api.HandleFunc("POST /api/quiz/{itemId}/self-grade", s.selfGrade)
	api.HandleFunc("GET /api/widgets/default", s.widgetDefault)
	api.HandleFunc("POST /api/widgets/step", s.widgetStep)
	api.HandleFunc("POST /api/widgets/{id}", s.widgetRun)
	api.HandleFunc("GET /api/review/due", s.reviewDue)
	api.HandleFunc("GET /api/placement", s.placement)
	api.HandleFunc("POST /api/placement", s.takePlacement)
	api.HandleFunc("GET /api/me", s.me)
	api.HandleFunc("POST /api/me/preferences", s.preferences)
	api.HandleFunc("POST /api/llm/notice-ack", s.noticeAck)
	api.HandleFunc("POST /api/mock/start", s.mockStart)
	api.HandleFunc("POST /api/mock/{session}/answer", s.mockAnswer)
	api.HandleFunc("POST /api/mock/{session}/grade", s.mockGrade)
	api.HandleFunc("GET /api/admin/whitelist", s.admin(s.whitelist))
	api.HandleFunc("POST /api/admin/whitelist", s.admin(s.addWhitelist))
	api.HandleFunc("POST /api/admin/whitelist/remove", s.admin(s.removeWhitelist))
	api.HandleFunc("GET /api/admin/caps", s.admin(s.caps))
	api.HandleFunc("POST /api/admin/caps", s.admin(s.setCaps))
	mux := http.NewServeMux()
	mux.Handle("GET /api/", s.signedIn(api)) // per method: "/api/" would conflict with "GET /"
	mux.Handle("POST /api/", s.signedIn(api))
	if a != nil {
		mux.HandleFunc("GET /auth/login", a.Login)
		mux.HandleFunc("GET /auth/callback", a.Callback)
		mux.HandleFunc("POST /auth/logout", a.Logout)
	}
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

type userKey struct{}

// signedIn puts the request's user in its context: the local profile in local mode, else the
// session's user; without a session it answers 401 and the sign-in path.
func (s *server) signedIn(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var u store.User
		var ok bool
		var err error
		if s.auth == nil {
			u, err = s.st.LocalUser()
			ok = err == nil
		} else {
			u, ok, err = s.auth.User(r)
		}
		if err != nil {
			fail(w, err)
			return
		}
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "sign in required", "login": "/auth/login"})
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), userKey{}, u)))
	})
}

func user(r *http.Request) store.User { return r.Context().Value(userKey{}).(store.User) }

// fail logs an internal error and answers 500 without its details.
func fail(w http.ResponseWriter, err error) {
	log.Printf("internal error: %v", err)
	writeJSON(w, http.StatusInternalServerError, errorBody("internal error"))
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

// readJSON decodes a small body holding exactly one JSON value; on failure it writes 400 and
// returns false.
func readJSON(w http.ResponseWriter, r *http.Request, v any) bool {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10))
	dec.DisallowUnknownFields()
	err := dec.Decode(v)
	if err == nil && !errors.Is(dec.Decode(&struct{}{}), io.EOF) {
		err = errors.New("unexpected data after the JSON value")
	}
	if err != nil {
		writeJSON(w, http.StatusBadRequest, errorBody(err.Error()))
		return false
	}
	return true
}
