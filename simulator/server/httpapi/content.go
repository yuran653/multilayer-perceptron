package httpapi

import (
	"encoding/json"
	"net/http"
	"unicode/utf8"

	"github.com/yuran653/multilayer-perceptron/simulator/server/catalog"
	"github.com/yuran653/multilayer-perceptron/simulator/server/grading"
	"github.com/yuran653/multilayer-perceptron/simulator/server/llm"
	"github.com/yuran653/multilayer-perceptron/simulator/server/srs"
	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
)

const maxFreeText = 4000

type routeTopic struct {
	ID        string   `json:"id"`
	Title     string   `json:"title"`
	Prereqs   []string `json:"prereqs"`
	Minutes   int      `json:"minutes"`
	Skippable bool     `json:"skippable"`
	State     string   `json:"state"`
	Due       int      `json:"due"` // review items due now
}

// states returns each topic's state for the user: done or placed_out from progress, else
// locked while a prereq is neither, else open. Local mode never locks (R-sim-route-02.a).
func (s *server) states(u store.User) (map[string]string, error) {
	prog, err := s.st.Progress(u.ID)
	if err != nil {
		return nil, err
	}
	states := map[string]string{}
	for _, e := range s.cat.Route {
		states[e.ID] = prog[e.ID]
		if states[e.ID] != "" {
			continue
		}
		states[e.ID] = "open"
		for _, p := range e.Prereqs {
			if prog[p] == "" && s.auth != nil {
				states[e.ID] = "locked"
			}
		}
	}
	return states, nil
}

// locked answers 403 when the topic is locked for the request's user.
func (s *server) locked(w http.ResponseWriter, r *http.Request, topicID string) bool {
	states, err := s.states(user(r))
	if err != nil {
		fail(w, err)
		return true
	}
	if states[topicID] == "locked" {
		writeJSON(w, http.StatusForbidden, errorBody("topic locked"))
		return true
	}
	return false
}

// graded applies an attempt's result (the grade rule's), inside the transaction tx that stored
// it: it schedules the item for review and marks the topic done once its quiz has at least
// 70% correct latest results.
func (s *server) graded(tx *store.Store, u store.User, itemID string, attemptID int64, result string) error {
	if err := srs.Record(tx, u.ID, itemID, attemptID, result, s.now()); err != nil {
		return err
	}
	topicID := s.itemTopic[itemID]
	results, err := tx.LatestResults(u.ID)
	if err != nil {
		return err
	}
	quiz := s.cat.Topics[topicID].Quiz
	correct := 0
	for _, it := range quiz {
		if results[it.ID] == grading.Correct {
			correct++
		}
	}
	if len(quiz) == 0 || correct*10 < len(quiz)*7 {
		return nil
	}
	return tx.MarkTopic(u.ID, topicID, "done", s.now())
}

func (s *server) route(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	states, err := s.states(u)
	var due []srs.DueItem
	if err == nil {
		due, err = srs.Due(s.st, u.ID, s.now())
	}
	if err != nil {
		fail(w, err)
		return
	}
	dueBy := map[string]int{}
	for _, d := range due {
		dueBy[s.itemTopic[d.ItemID]]++
	}
	topics := []routeTopic{}
	for _, e := range s.cat.Route {
		prereqs := append([]string{}, e.Prereqs...)
		title, _ := s.cat.Topics[e.ID].In(r.URL.Query().Get("lang")) // Thai title where the topic has Thai (R-sim-route-06.c)
		topics = append(topics, routeTopic{e.ID, title.Title, prereqs, e.Minutes, e.Skippable, states[e.ID], dueBy[e.ID]})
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

// public is the item as the client may see it, with its choices freshly shuffled.
func (s *server) public(it *catalog.Item) publicItem {
	choices := append([]string(nil), it.Choices...)
	s.mu.Lock()
	s.rnd.Shuffle(len(choices), func(i, j int) { choices[i], choices[j] = choices[j], choices[i] })
	s.mu.Unlock()
	return publicItem{it.ID, it.Kind, it.Prompt, choices}
}

// topic serves the topic in ?lang=en|th; lang reports the language served: English when the
// topic has no Thai (R-sim-route-06.a).
func (s *server) topic(w http.ResponseWriter, r *http.Request) {
	t, ok := s.cat.Topics[r.PathValue("id")]
	if !ok {
		writeJSON(w, http.StatusNotFound, errorBody("no such topic"))
		return
	}
	if s.locked(w, r, t.ID) {
		return
	}
	t, lang := t.In(r.URL.Query().Get("lang"))
	lesson := []block{}
	for _, b := range t.Lesson {
		lesson = append(lesson, block(b))
	}
	quiz := []publicItem{}
	for i := range t.Quiz {
		quiz = append(quiz, s.public(&t.Quiz[i]))
	}
	var widget any
	if t.Widget != "" {
		widget = t.Widget
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"id": t.ID, "title": t.Title, "lang": lang, "widget": widget, "lesson": lesson, "quiz": quiz,
	})
}

func (s *server) item(w http.ResponseWriter, r *http.Request) (*catalog.Item, bool) {
	it, ok := s.cat.Items[r.PathValue("itemId")]
	if !ok {
		writeJSON(w, http.StatusNotFound, errorBody("no such quiz item"))
	}
	return it, ok
}

// answer grades an answer to an item shown in ?lang=en|th: an MCQ answer may be the stored
// choice text in either language; the reply's texts come in the item's language.
func (s *server) answer(w http.ResponseWriter, r *http.Request) {
	en, ok := s.item(w, r)
	if !ok {
		return
	}
	it := en.In(r.URL.Query().Get("lang"))
	var req struct {
		Answer string `json:"answer"`
	}
	if !readJSON(w, r, &req) {
		return
	}
	topicID := s.itemTopic[it.ID]
	if s.locked(w, r, topicID) {
		return
	}
	u := user(r)
	if it.Kind == "free-text" {
		if utf8.RuneCountInString(req.Answer) > maxFreeText {
			writeJSON(w, http.StatusUnprocessableEntity, errorBody("answer longer than 4000 characters"))
			return
		}
		s.freeText(w, r, it, req.Answer)
		return
	}
	correct := req.Answer == it.Answer || req.Answer == en.Answer
	if it.Kind == "numeric" {
		var err error
		if correct, err = grading.Numeric(req.Answer, en.Answer); err != nil {
			writeJSON(w, http.StatusUnprocessableEntity, errorBody(err.Error()))
			return
		}
	}
	result := grading.Wrong
	if correct {
		result = grading.Correct
	}
	var id int64
	err := s.st.Tx(func(tx *store.Store) error {
		var err error
		if id, err = tx.AddAttempt(u.ID, it.ID, req.Answer, &correct, result, s.now()); err != nil {
			return err
		}
		return s.graded(tx, u, it.ID, id, result)
	})
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"attempt_id": id,
		"correct": correct, "expected": it.Answer, "explanation": it.Explanation})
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
	u := user(r)
	points, _ := json.Marshal(req.Points)
	result := grading.Result(req.Points)
	err := s.st.Tx(func(tx *store.Store) error {
		var err error
		if ok, err = tx.GradeAttempt(req.AttemptID, u.ID, it.ID, string(points), result); err != nil || !ok {
			return err
		}
		return s.graded(tx, u, it.ID, req.AttemptID, result)
	})
	if err != nil {
		fail(w, err)
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, errorBody("no such attempt"))
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"result": result})
}

// freeText stores a free-text attempt and returns the reference, rubric and explanation with the
// LLM's grade: null when LLM grading is off, {fallback: reason} when the user self-grades. The
// LLM call (with its spend reservation) runs before the attempt's transaction, never inside it.
// The user's self-grade, if any, later replaces the LLM's result (R-sim-practice-04.c).
func (s *server) freeText(w http.ResponseWriter, r *http.Request, it *catalog.Item, answer string) {
	u := user(r)
	var grade any
	var g llm.Grade
	switch {
	case s.llm == nil:
	case !u.LLMNoticeAck:
		g.Fallback = "third-party notice not acknowledged"
	default:
		g = s.llm.Grade(r.Context(), u.ID, llm.Item{Question: it.Prompt, Reference: it.Answer, Rubric: it.Rubric, Answer: answer})
	}
	if g.Fallback != "" {
		grade = map[string]string{"fallback": g.Fallback}
	}
	result := ""
	if g.Points != nil {
		result = grading.Result(g.Points)
		grade = map[string]any{"points": g.Points, "result": result, "feedback": g.Feedback, "source": "llm"}
	}
	var id int64
	err := s.st.Tx(func(tx *store.Store) error {
		var err error
		if id, err = tx.AddAttempt(u.ID, it.ID, answer, nil, "", s.now()); err != nil || result == "" {
			return err
		}
		points, _ := json.Marshal(g.Points)
		if err := tx.SetLLMGrade(id, string(points), g.Feedback, result); err != nil {
			return err
		}
		return s.graded(tx, u, it.ID, id, result)
	})
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"attempt_id": id,
		"reference": it.Answer, "rubric": it.Rubric, "explanation": it.Explanation, "grade": grade})
}
