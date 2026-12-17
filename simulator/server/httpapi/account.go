package httpapi

import (
	"net/http"
	"net/mail"
	"strings"

	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
)

// isAdmin: the configured admin in google mode; the local profile owns everything in local mode.
func (s *server) isAdmin(u store.User) bool { return s.auth == nil || s.auth.IsAdmin(u.Email) }

func (s *server) me(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	body := map[string]any{"mode": "local", "admin": s.isAdmin(u), "language": u.Language,
		"pace": u.Pace, "llm_notice_ack": u.LLMNoticeAck, "llm": s.llm != nil}
	if s.auth != nil {
		body["mode"], body["email"] = "google", u.Email
	}
	writeJSON(w, http.StatusOK, body)
}

// noticeAck records that the user has read, once, that free-text answers go to a third party.
func (s *server) noticeAck(w http.ResponseWriter, r *http.Request) {
	if err := s.st.AckLLMNotice(user(r).ID, s.now()); err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *server) preferences(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Language string `json:"language"`
		Pace     string `json:"pace"`
	}
	if !readJSON(w, r, &req) {
		return
	}
	if req.Language != "" && req.Language != "en" && req.Language != "th" {
		writeJSON(w, http.StatusBadRequest, errorBody("language must be en or th"))
		return
	}
	if req.Pace != "" && req.Pace != "light" && req.Pace != "normal" && req.Pace != "intense" {
		writeJSON(w, http.StatusBadRequest, errorBody("pace must be light, normal or intense"))
		return
	}
	u, err := s.st.SetPreferences(user(r).ID, req.Language, req.Pace)
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"language": u.Language, "pace": u.Pace})
}

// admin lets only the admin through; the admin endpoints touch the whitelist and caps only.
func (s *server) admin(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !s.isAdmin(user(r)) {
			writeJSON(w, http.StatusForbidden, errorBody("admin only"))
			return
		}
		h(w, r)
	}
}

func (s *server) whitelist(w http.ResponseWriter, _ *http.Request) {
	emails, err := s.st.Whitelist()
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"emails": emails})
}

// readEmail reads {email}, lowercased; on a bad address it answers 400 and returns "".
func readEmail(w http.ResponseWriter, r *http.Request) string {
	var req struct {
		Email string `json:"email"`
	}
	if !readJSON(w, r, &req) {
		return ""
	}
	email := strings.ToLower(strings.TrimSpace(req.Email))
	if a, err := mail.ParseAddress(email); err != nil || a.Address != email {
		writeJSON(w, http.StatusBadRequest, errorBody("not an email address"))
		return ""
	}
	return email
}

func (s *server) addWhitelist(w http.ResponseWriter, r *http.Request) {
	email := readEmail(w, r)
	if email == "" {
		return
	}
	if err := s.st.AddWhitelist(email, s.now()); err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// removeWhitelist drops an email from the whitelist and signs that user out everywhere.
func (s *server) removeWhitelist(w http.ResponseWriter, r *http.Request) {
	email := readEmail(w, r)
	if email == "" {
		return
	}
	if err := s.st.RemoveWhitelist(email); err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

type capsBody struct {
	PerUser *float64 `json:"per_user_usd"`
	Global  *float64 `json:"global_usd"`
}

func (s *server) caps(w http.ResponseWriter, _ *http.Request) {
	perUser, global, err := s.st.Caps()
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, capsBody{&perUser, &global})
}

func (s *server) setCaps(w http.ResponseWriter, r *http.Request) {
	var req capsBody
	if !readJSON(w, r, &req) {
		return
	}
	if req.PerUser == nil || req.Global == nil || *req.PerUser < 0 || *req.Global < 0 {
		writeJSON(w, http.StatusBadRequest, errorBody("per_user_usd and global_usd must be numbers >= 0"))
		return
	}
	if err := s.st.SetCaps(*req.PerUser, *req.Global); err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
