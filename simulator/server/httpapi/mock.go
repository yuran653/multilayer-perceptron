package httpapi

import (
	"errors"
	"net/http"
	"strconv"
	"unicode/utf8"

	"github.com/yuran653/multilayer-perceptron/simulator/server/mock"
)

// mockStart opens a session in ?lang=en|th; its questions and follow-ups stay in that language.
func (s *server) mockStart(w http.ResponseWriter, r *http.Request) {
	v, err := s.mock.Start(user(r).ID, r.URL.Query().Get("lang"))
	s.mockReply(w, v, err)
}

func (s *server) mockAnswer(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Answer string `json:"answer"`
	}
	if !readJSON(w, r, &req) {
		return
	}
	if utf8.RuneCountInString(req.Answer) > maxFreeText {
		writeJSON(w, http.StatusUnprocessableEntity, errorBody("answer longer than 4000 characters"))
		return
	}
	id, _ := strconv.ParseInt(r.PathValue("session"), 10, 64) // 0 matches no session
	v, err := s.mock.Answer(r.Context(), user(r), id, req.Answer)
	s.mockReply(w, v, err)
}

func (s *server) mockGrade(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Points []bool `json:"points"`
	}
	if !readJSON(w, r, &req) {
		return
	}
	id, _ := strconv.ParseInt(r.PathValue("session"), 10, 64)
	v, err := s.mock.Grade(user(r).ID, id, req.Points)
	s.mockReply(w, v, err)
}

func (s *server) mockReply(w http.ResponseWriter, v mock.View, err error) {
	switch {
	case errors.Is(err, mock.ErrNoSession):
		writeJSON(w, http.StatusNotFound, errorBody(err.Error()))
	case errors.Is(err, mock.ErrState):
		writeJSON(w, http.StatusConflict, errorBody(err.Error()))
	case errors.Is(err, mock.ErrPoints):
		writeJSON(w, http.StatusBadRequest, errorBody(err.Error()))
	case err != nil:
		fail(w, err)
	default:
		writeJSON(w, http.StatusOK, v)
	}
}
