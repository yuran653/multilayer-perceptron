package httpapi

import (
	"encoding/json"
	"net/http"
	"unicode/utf8"

	"github.com/yuran653/multilayer-perceptron/simulator/server/catalog"
	"github.com/yuran653/multilayer-perceptron/simulator/server/grading"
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

// graded applies an attempt's result (the grade rule's): it schedules the item for review and
// marks the topic done once its quiz has at least 70% correct latest results.
func (s *server) graded(u store.User, itemID string, attemptID int64, result string) error {
	if err := srs.Record(s.st, u.ID, itemID, attemptID, result, s.now()); err != nil {
		return err
	}
	topicID := s.itemTopic[itemID]
	results, err := s.st.LatestResults(u.ID)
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
	return s.st.MarkTopic(u.ID, topicID, "done", s.now())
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
		topics = append(topics, routeTopic{e.ID, s.cat.Topics[e.ID].Title, prereqs, e.Minutes, e.Skippable, states[e.ID], dueBy[e.ID]})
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

func (s *server) topic(w http.ResponseWriter, r *http.Request) {
	t, ok := s.cat.Topics[r.PathValue("id")]
	if !ok {
		writeJSON(w, http.StatusNotFound, errorBody("no such topic"))
		return
	}
	if s.locked(w, r, t.ID) {
		return
	}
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
		id, err := s.st.AddAttempt(u.ID, it.ID, req.Answer, nil, "", s.now()) // graded by self-grade
		if err != nil {
			fail(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"attempt_id": id,
			"reference": it.Answer, "rubric": it.Rubric, "explanation": it.Explanation, "grade": nil})
		return
	}
	correct := req.Answer == it.Answer
	if it.Kind == "numeric" {
		var err error
		if correct, err = grading.Numeric(req.Answer, it.Answer); err != nil {
			writeJSON(w, http.StatusUnprocessableEntity, errorBody(err.Error()))
			return
		}
	}
	result := grading.Wrong
	if correct {
		result = grading.Correct
	}
	id, err := s.st.AddAttempt(u.ID, it.ID, req.Answer, &correct, result, s.now())
	if err == nil {
		err = s.graded(u, it.ID, id, result)
	}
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
	ok, err := s.st.GradeAttempt(req.AttemptID, u.ID, it.ID, string(points), result)
	if err == nil && ok {
		err = s.graded(u, it.ID, req.AttemptID, result)
	}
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
