// Package auth signs users in with Google (OAuth code flow with state, PKCE S256 and nonce;
// ID token verified by go-oidc) against the whitelist, and keeps sessions whose ids are
// stored only as SHA-256 hashes (design.md "Security checklist", ADR-0007).
package auth

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/coreos/go-oidc/v3/oidc"
	"golang.org/x/oauth2"

	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
)

const (
	CookieName  = "__Host-sim_session"
	stateCookie = "__Host-sim_oauth_state"
	SessionTTL  = 7 * 24 * time.Hour
	stateTTL    = 10 * time.Minute
)

// Config holds the OAuth client and the injected network, clock and randomness. Empty
// endpoint fields mean Google's; tests point them at a fake server.
type Config struct {
	ClientID, ClientSecret string
	AdminEmail             string // lowercase
	RedirectURL            string // https://localhost:<port>/auth/callback
	AuthURL, TokenURL      string
	JWKSURL, Issuer        string
	HTTPClient             *http.Client
	Now                    func() time.Time
	Rand                   io.Reader
}

type Auth struct {
	cfg      Config
	st       *store.Store
	oauth    oauth2.Config
	verifier *oidc.IDTokenVerifier
	mu       sync.Mutex
	pending  map[string]pending // by state; one process, so memory is enough
}

type pending struct {
	verifier, nonce string
	expires         time.Time
}

var errNotAllowed = errors.New("email not on the whitelist")

func New(cfg Config, st *store.Store) *Auth {
	def := func(p *string, v string) {
		if *p == "" {
			*p = v
		}
	}
	def(&cfg.AuthURL, "https://accounts.google.com/o/oauth2/v2/auth")
	def(&cfg.TokenURL, "https://oauth2.googleapis.com/token")
	def(&cfg.JWKSURL, "https://www.googleapis.com/oauth2/v3/certs")
	def(&cfg.Issuer, "https://accounts.google.com") // go-oidc also accepts "accounts.google.com" for it
	keys := oidc.NewRemoteKeySet(oidc.ClientContext(context.Background(), cfg.HTTPClient), cfg.JWKSURL)
	return &Auth{
		cfg: cfg,
		st:  st,
		oauth: oauth2.Config{
			ClientID: cfg.ClientID, ClientSecret: cfg.ClientSecret, RedirectURL: cfg.RedirectURL,
			Endpoint: oauth2.Endpoint{AuthURL: cfg.AuthURL, TokenURL: cfg.TokenURL, AuthStyle: oauth2.AuthStyleInParams},
			Scopes:   []string{oidc.ScopeOpenID, "email"},
		},
		verifier: oidc.NewVerifier(cfg.Issuer, keys, &oidc.Config{ClientID: cfg.ClientID, Now: cfg.Now}),
		pending:  map[string]pending{},
	}
}

// IsAdmin reports whether email is the configured admin.
func (a *Auth) IsAdmin(email string) bool { return email == a.cfg.AdminEmail }

// random returns 32 random bytes, base64url without padding (43 characters).
func (a *Auth) random() (string, error) {
	b := make([]byte, 32)
	if _, err := io.ReadFull(a.cfg.Rand, b); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

func hash(id string) string {
	sum := sha256.Sum256([]byte(id))
	return hex.EncodeToString(sum[:])
}

func cookie(name, value string, maxAge int) *http.Cookie {
	return &http.Cookie{Name: name, Value: value, Path: "/", MaxAge: maxAge,
		HttpOnly: true, Secure: true, SameSite: http.SameSiteLaxMode}
}

// Login redirects to Google with a fresh state, PKCE S256 challenge and nonce. The state is
// also set in a cookie, so a callback is accepted only in the browser that started it.
func (a *Auth) Login(w http.ResponseWriter, r *http.Request) {
	var vals [3]string
	for i := range vals {
		v, err := a.random()
		if err != nil {
			http.Error(w, "sign-in unavailable", http.StatusInternalServerError)
			return
		}
		vals[i] = v
	}
	state, verifier, nonce := vals[0], vals[1], vals[2]
	now := a.cfg.Now()
	a.mu.Lock()
	for k, p := range a.pending {
		if now.After(p.expires) {
			delete(a.pending, k)
		}
	}
	a.pending[state] = pending{verifier, nonce, now.Add(stateTTL)}
	a.mu.Unlock()
	http.SetCookie(w, cookie(stateCookie, state, int(stateTTL.Seconds())))
	http.Redirect(w, r, a.oauth.AuthCodeURL(state, oauth2.S256ChallengeOption(verifier),
		oauth2.SetAuthURLParam("nonce", nonce)), http.StatusFound)
}

// Callback finishes sign-in: on success it starts a session and redirects to /, otherwise it
// redirects to /?signin_error=failed or /?signin_error=not_allowed without a session.
func (a *Auth) Callback(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, cookie(stateCookie, "", -1))
	email, err := a.verify(r)
	if err == nil {
		var u store.User
		if u, err = a.st.UpsertUser(email, a.IsAdmin(email), a.cfg.Now()); err == nil {
			err = a.StartSession(w, u.ID)
		}
	}
	switch {
	case err == nil:
		http.Redirect(w, r, "/", http.StatusSeeOther)
	case errors.Is(err, errNotAllowed):
		log.Printf("sign-in refused: %v", err)
		http.Redirect(w, r, "/?signin_error=not_allowed", http.StatusSeeOther)
	default:
		log.Printf("sign-in failed: %v", err)
		http.Redirect(w, r, "/?signin_error=failed", http.StatusSeeOther)
	}
}

// verify checks state, exchanges the code with the PKCE verifier, verifies the ID token
// (signature, iss, aud, exp via go-oidc; nonce, email_verified here) and the whitelist, and
// returns the lowercase email.
func (a *Auth) verify(r *http.Request) (string, error) {
	q := r.URL.Query()
	state := q.Get("state")
	c, err := r.Cookie(stateCookie)
	if err != nil || state == "" || c.Value != state {
		return "", errors.New("state does not match the browser's")
	}
	a.mu.Lock()
	p, ok := a.pending[state]
	delete(a.pending, state)
	a.mu.Unlock()
	if !ok || a.cfg.Now().After(p.expires) {
		return "", errors.New("unknown or expired state")
	}
	if e := q.Get("error"); e != "" {
		return "", fmt.Errorf("provider error %q", e)
	}
	ctx := context.WithValue(r.Context(), oauth2.HTTPClient, a.cfg.HTTPClient)
	tok, err := a.oauth.Exchange(ctx, q.Get("code"), oauth2.VerifierOption(p.verifier))
	if err != nil {
		return "", fmt.Errorf("code exchange: %w", err)
	}
	raw, _ := tok.Extra("id_token").(string)
	if raw == "" {
		return "", errors.New("no id_token in the token response")
	}
	idt, err := a.verifier.Verify(ctx, raw)
	if err != nil {
		return "", err
	}
	if idt.Nonce != p.nonce {
		return "", errors.New("nonce does not match")
	}
	var claims struct {
		Email         string `json:"email"`
		EmailVerified bool   `json:"email_verified"`
	}
	if err := idt.Claims(&claims); err != nil {
		return "", err
	}
	email := strings.ToLower(strings.TrimSpace(claims.Email))
	if !claims.EmailVerified || email == "" {
		return "", errors.New("email missing or not verified")
	}
	if a.IsAdmin(email) {
		return email, nil
	}
	ok, err = a.st.Whitelisted(email)
	if err != nil {
		return "", err // a lookup failure is "failed", not "not allowed"
	}
	if !ok {
		return "", errNotAllowed
	}
	return email, nil
}

// StartSession stores a new session for the user (hash only) and sets its cookie.
func (a *Auth) StartSession(w http.ResponseWriter, userID int64) error {
	id, err := a.random()
	if err != nil {
		return err
	}
	now := a.cfg.Now()
	if err := a.st.CreateSession(hash(id), userID, now, now.Add(SessionTTL)); err != nil {
		return err
	}
	http.SetCookie(w, cookie(CookieName, id, int(SessionTTL.Seconds())))
	return nil
}

// User returns the user of the request's unexpired session.
func (a *Auth) User(r *http.Request) (store.User, bool, error) {
	c, err := r.Cookie(CookieName)
	if err != nil {
		return store.User{}, false, nil
	}
	return a.st.SessionUser(hash(c.Value), a.cfg.Now())
}

// Logout deletes the session row and clears the cookie.
func (a *Auth) Logout(w http.ResponseWriter, r *http.Request) {
	if c, err := r.Cookie(CookieName); err == nil {
		if err := a.st.DeleteSession(hash(c.Value)); err != nil {
			http.Error(w, "logout failed", http.StatusInternalServerError)
			return
		}
	}
	http.SetCookie(w, cookie(CookieName, "", -1))
	w.WriteHeader(http.StatusNoContent)
}
