package httpapi

import (
	"net/http"
	"unicode/utf8"

	"github.com/yuran653/multilayer-perceptron/simulator/server/catalog"
	"github.com/yuran653/multilayer-perceptron/simulator/server/grading"
)

const maxFreeText = 4000

type routeTopic struct {
	ID        string   `json:"id"`
	Title     string   `json:"title"`
	Prereqs   []string `json:"prereqs"`
	Minutes   int      `json:"minutes"`
	Skippable bool     `json:"skippable"`
	State     string   `json:"state"`
}

func (s *server) route(w http.ResponseWriter, _ *http.Request) {
	topics := []routeTopic{}
	for _, e := range s.cat.Route {
		prereqs := append([]string{}, e.Prereqs...)
		// M1 has no progress, so every topic is open.
		topics = append(topics, routeTopic{e.ID, s.cat.Topics[e.ID].Title, prereqs, e.Minutes, e.Skippable, "open"})
	}
	writeJSON(w, http.StatusOK, map[string]any{"topics": topics})
}

type block struct {
	Type string `json:"type"`
	Body string `json:"body"`
}

// publicItem is what the client sees before answering: never answer, explanation or rubric.
type publicItem struct {
	ID      string   `json:"id"`
	Kind    string   `json:"kind"`
	Prompt  string   `json:"prompt"`
	Choices []string `json:"choices,omitempty"`
}

func (s *server) topic(w http.ResponseWriter, r *http.Request) {
	t, ok := s.cat.Topics[r.PathValue("id")]
	if !ok {
		writeJSON(w, http.StatusNotFound, errorBody("no such topic"))
		return
	}
	lesson := []block{}
	for _, b := range t.Lesson {
		lesson = append(lesson, block(b))
	}
	quiz := []publicItem{}
	for _, it := range t.Quiz {
		choices := append([]string(nil), it.Choices...)
		s.mu.Lock()
		s.rnd.Shuffle(len(choices), func(i, j int) { choices[i], choices[j] = choices[j], choices[i] })
		s.mu.Unlock()
		quiz = append(quiz, publicItem{it.ID, it.Kind, it.Prompt, choices})
	}
	var widget any
	if t.Widget != "" {
		widget = t.Widget
	}
	// shortcut: always English until M5 adds the th blocks and the ?lang switch.
	writeJSON(w, http.StatusOK, map[string]any{
		"id": t.ID, "title": t.Title, "lang": "en", "widget": widget, "lesson": lesson, "quiz": quiz,
	})
}

func (s *server) item(w http.ResponseWriter, r *http.Request) (*catalog.Item, bool) {
	it, ok := s.cat.Items[r.PathValue("itemId")]
	if !ok {
		writeJSON(w, http.StatusNotFound, errorBody("no such quiz item"))
	}
	return it, ok
}

func (s *server) answer(w http.ResponseWriter, r *http.Request) {
	it, ok := s.item(w, r)
	if !ok {
		return
	}
	var req struct {
		Answer string `json:"answer"`
	}
	if !readJSON(w, r, &req) {
		return
	}
	switch it.Kind {
	case "mcq":
		writeJSON(w, http.StatusOK, map[string]any{"attempt_id": s.attempts.Add(1),
			"correct": req.Answer == it.Answer, "expected": it.Answer, "explanation": it.Explanation})
	case "numeric":
		correct, err := grading.Numeric(req.Answer, it.Answer)
		if err != nil {
			writeJSON(w, http.StatusUnprocessableEntity, errorBody(err.Error()))
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"attempt_id": s.attempts.Add(1),
			"correct": correct, "expected": it.Answer, "explanation": it.Explanation})
	default: // free-text
		if utf8.RuneCountInString(req.Answer) > maxFreeText {
			writeJSON(w, http.StatusUnprocessableEntity, errorBody("answer longer than 4000 characters"))
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"attempt_id": s.attempts.Add(1),
			"reference": it.Answer, "rubric": it.Rubric, "explanation": it.Explanation, "grade": nil})
	}
}

func (s *server) selfGrade(w http.ResponseWriter, r *http.Request) {
	it, ok := s.item(w, r)
	if !ok {
		return
	}
	var req struct {
		AttemptID int64  `json:"attempt_id"`
		Points    []bool `json:"points"`
	}
	if !readJSON(w, r, &req) {
		return
	}
	if len(it.Rubric) == 0 {
		writeJSON(w, http.StatusBadRequest, errorBody("item has no rubric"))
		return
	}
	if req.AttemptID < 1 || len(req.Points) != len(it.Rubric) {
		writeJSON(w, http.StatusBadRequest, errorBody("need attempt_id and one point per rubric line"))
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"result": grading.Result(req.Points)})
}
