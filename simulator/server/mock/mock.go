// Package mock runs a mock defense (design.md "LLM grading", R-sim-practice-07): the stored
// mock-defense questions of every topic, in route order; each answer is graded per rubric point,
// by the LLM or by the user; at most one follow-up per question, phrased from a fixed template
// around the first missed rubric point, so the LLM never writes question text (ADR-0004).
// Mock attempts carry mock_session_id: they never feed the Leitner schedule or topic progress.
package mock

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"slices"
	"time"

	"github.com/yuran653/multilayer-perceptron/simulator/server/catalog"
	"github.com/yuran653/multilayer-perceptron/simulator/server/grading"
	"github.com/yuran653/multilayer-perceptron/simulator/server/llm"
	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
)

var (
	ErrNoSession = errors.New("no such mock session")
	ErrState     = errors.New("this step does not take that request")
	ErrPoints    = errors.New("need one point per rubric line")
)

// Steps of a session.
const (
	StepAnswer   = "answer"   // the current question waits for an answer
	StepFollowUp = "followup" // its follow-up waits for an answer
	StepGrade    = "grade"    // the latest answer waits for the user's self-grade
	StepFinished = "finished"
)

type Question struct {
	ID, Topic, Prompt, ModelAnswer string
	Rubric                         []string
	Th                             *Question // the Thai text; nil when the topic has none
}

// In returns the question in lang, or in English when it has no Thai.
func (q Question) In(lang string) Question {
	if lang == "th" && q.Th != nil {
		return *q.Th
	}
	return q
}

// Questions lists the stored mock-defense questions of every topic in route order.
func Questions(cat *catalog.Catalog) []Question {
	var qs []Question
	for _, e := range cat.Route {
		for i := range cat.Topics[e.ID].MockDefense {
			m := &cat.Topics[e.ID].MockDefense[i]
			q := Question{ID: m.ID, Topic: e.ID, Prompt: m.Prompt, ModelAnswer: m.ModelAnswer, Rubric: m.Rubric}
			if th := m.In("th"); th != m {
				q.Th = &Question{ID: m.ID, Topic: e.ID, Prompt: th.Prompt, ModelAnswer: th.ModelAnswer, Rubric: th.Rubric}
			}
			qs = append(qs, q)
		}
	}
	return qs
}

// FollowUpPrompt is the only follow-up text: a fixed template, per language, around one stored
// rubric point.
func FollowUpPrompt(lang, point string) string {
	if lang == "th" {
		return "คำถามต่อเนื่อง: คำตอบของคุณยังไม่ครอบคลุมประเด็นนี้: “" + point + "” อธิบายประเด็นนี้ด้วยคำพูดของคุณเอง"
	}
	return "Follow-up: your answer did not cover this point: “" + point + "”. Explain it in your own words."
}

type Mock struct {
	Questions []Question
	Store     *store.Store
	LLM       *llm.Client // nil: the user self-grades every answer
	Now       func() time.Time
}

type Public struct {
	ID     string `json:"id"`
	Topic  string `json:"topic"`
	Prompt string `json:"prompt"`
}

type FollowUp struct {
	Prompt      string `json:"prompt"`
	RubricIndex int    `json:"rubric_index"`
	Points      []bool `json:"points"` // one point; null until graded
	LLMPoints   []bool `json:"llm_points"`
	Feedback    string `json:"feedback,omitempty"`
}

// Review is what the user may see of one answered question: the model answer only once the
// question is complete or while the user self-grades.
type Review struct {
	ID          string    `json:"id"`
	Rubric      []string  `json:"rubric"`
	Points      []bool    `json:"points"` // the user's points, else the LLM's; null until graded
	LLMPoints   []bool    `json:"llm_points"`
	Feedback    string    `json:"feedback,omitempty"`
	FollowUp    *FollowUp `json:"followup,omitempty"`
	ModelAnswer string    `json:"model_answer,omitempty"`
	Result      string    `json:"result,omitempty"` // once complete; the follow-up can recover its point
}

type View struct {
	Session   int64    `json:"session"`
	Lang      string   `json:"lang"` // en|th, fixed at start; a question without Thai stays English
	Questions []Public `json:"questions"`
	Results   []string `json:"results"` // per question: correct|partial|wrong, "" until complete
	Current   int      `json:"current"` // index of the current question; len(questions) once finished
	Step      string   `json:"step"`
	Review    *Review  `json:"review,omitempty"`   // the current question, once answered
	Previous  *Review  `json:"previous,omitempty"` // the question before the current one
	Fallback  string   `json:"fallback,omitempty"` // why the last answer needs a self-grade
}

type attempt struct {
	id        int64
	item      string
	points    []bool // user's, else LLM's; nil until graded
	llmPoints []bool
	feedback  string
}

// Start opens a new session for the user in lang (en unless th).
func (m *Mock) Start(userID int64, lang string) (View, error) {
	if lang != "th" {
		lang = "en"
	}
	var v View
	err := m.Store.Tx(func(tx *store.Store) error {
		res, err := tx.Exec(`INSERT INTO mock_sessions (user_id, started_at, lang) VALUES (?, ?, ?)`, userID, m.Now().Unix(), lang)
		if err != nil {
			return err
		}
		id, err := res.LastInsertId()
		if err != nil {
			return err
		}
		v, _, err = m.load(tx, userID, id)
		return err
	})
	return v, err
}

// Answer grades the answer to the current question or its follow-up. The LLM call (with its
// spend reservation) runs outside the transaction; the step is checked again inside it.
func (m *Mock) Answer(ctx context.Context, u store.User, session int64, text string) (View, error) {
	v, _, err := m.load(m.Store, u.ID, session)
	if err != nil {
		return View{}, err
	}
	if v.Step != StepAnswer && v.Step != StepFollowUp {
		return View{}, ErrState
	}
	q := m.Questions[v.Current].In(v.Lang)
	prompt, rubric := q.Prompt, q.Rubric
	if v.Step == StepFollowUp {
		prompt, rubric = v.Review.FollowUp.Prompt, []string{q.Rubric[v.Review.FollowUp.RubricIndex]}
	}
	var g llm.Grade
	switch {
	case m.LLM == nil:
	case !u.LLMNoticeAck:
		g.Fallback = "third-party notice not acknowledged"
	default:
		g = m.LLM.Grade(ctx, u.ID, llm.Item{Question: prompt, Reference: q.ModelAnswer, Rubric: rubric, Answer: text})
	}
	var out View
	err = m.Store.Tx(func(tx *store.Store) error {
		now, _, err := m.load(tx, u.ID, session)
		if err != nil {
			return err
		}
		// A concurrent request moved the session on, or a concurrent Grade changed which point
		// the follow-up asks about: the answer was graded against another rubric point.
		if now.Step != v.Step || now.Current != v.Current ||
			v.Step == StepFollowUp && now.Review.FollowUp.RubricIndex != v.Review.FollowUp.RubricIndex {
			return ErrState
		}
		var llmPoints, result any // NULL unless the LLM graded
		if g.Points != nil {
			b, _ := json.Marshal(g.Points)
			llmPoints, result = string(b), grading.Result(g.Points)
		}
		if _, err := tx.Exec(`INSERT INTO attempts (user_id, item_id, mock_session_id, answer_text, llm_points_json,
			llm_feedback, result, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
			u.ID, q.ID, session, text, llmPoints, g.Feedback, result, m.Now().Unix()); err != nil {
			return err
		}
		out, err = m.save(tx, u.ID, session)
		return err
	})
	out.Fallback = g.Fallback
	return out, err
}

// Grade stores the user's points on the session's latest answer: a self-grade, or an override
// of the LLM's points as in Practice. Later steps follow from the new points.
func (m *Mock) Grade(userID, session int64, points []bool) (View, error) {
	var out View
	err := m.Store.Tx(func(tx *store.Store) error {
		_, atts, err := m.load(tx, userID, session)
		if err != nil {
			return err
		}
		if len(atts) == 0 {
			return ErrState
		}
		last := atts[len(atts)-1]
		n := 1 // a follow-up has the one missed point
		if atts[slices.IndexFunc(atts, func(a attempt) bool { return a.item == last.item })].id == last.id {
			n = len(m.Questions[slices.IndexFunc(m.Questions, func(q Question) bool { return q.ID == last.item })].Rubric)
		}
		if len(points) != n {
			return ErrPoints
		}
		b, _ := json.Marshal(points)
		if _, err := tx.Exec(`UPDATE attempts SET user_points_json = ?, result = ? WHERE id = ?`,
			string(b), grading.Result(points), last.id); err != nil {
			return err
		}
		out, err = m.save(tx, userID, session)
		return err
	})
	return out, err
}

// save reloads the view and stamps the session finished the first time it is; an override
// that reopens a question (a new follow-up) clears the stamp until the session finishes again.
func (m *Mock) save(tx *store.Store, userID, session int64) (View, error) {
	v, _, err := m.load(tx, userID, session)
	if err == nil {
		_, err = tx.Exec(`UPDATE mock_sessions SET finished_at = CASE WHEN ? THEN coalesce(finished_at, ?) END WHERE id = ?`,
			v.Step == StepFinished, m.Now().Unix(), session)
	}
	return v, err
}

// load reads the user's session and derives its view from its attempts.
func (m *Mock) load(st *store.Store, userID, session int64) (View, []attempt, error) {
	var owner int64
	var lang string
	if err := st.QueryRow(`SELECT user_id, lang FROM mock_sessions WHERE id = ?`, session).Scan(&owner, &lang); errors.Is(err, sql.ErrNoRows) || owner != userID {
		return View{}, nil, ErrNoSession
	} else if err != nil {
		return View{}, nil, err
	}
	rows, err := st.Query(`SELECT id, item_id, user_points_json, llm_points_json, coalesce(llm_feedback, '')
		FROM attempts WHERE mock_session_id = ? AND user_id = ? ORDER BY id`, session, userID)
	if err != nil {
		return View{}, nil, err
	}
	defer rows.Close()
	known := make(map[string]bool, len(m.Questions))
	for _, q := range m.Questions {
		known[q.ID] = true
	}
	var atts []attempt
	byItem := map[string][]attempt{}
	for rows.Next() {
		var a attempt
		var user, llmPts sql.NullString
		if err := rows.Scan(&a.id, &a.item, &user, &llmPts, &a.feedback); err != nil {
			return View{}, nil, err
		}
		if !known[a.item] {
			continue
		}
		if llmPts.Valid {
			json.Unmarshal([]byte(llmPts.String), &a.llmPoints)
		}
		a.points = a.llmPoints
		if user.Valid {
			json.Unmarshal([]byte(user.String), &a.points)
		}
		atts = append(atts, a)
		byItem[a.item] = append(byItem[a.item], a)
	}
	if err := rows.Err(); err != nil {
		return View{}, nil, err
	}
	v := View{Session: session, Lang: lang, Questions: []Public{}, Results: make([]string, len(m.Questions)),
		Current: len(m.Questions), Step: StepFinished}
	for _, q := range m.Questions {
		q = q.In(lang)
		v.Questions = append(v.Questions, Public{q.ID, q.Topic, q.Prompt})
	}
	var prev *Review
	for i, q := range m.Questions {
		ql := lang // the follow-up template in the language its rubric point is in
		if q.Th == nil {
			ql = "en"
		}
		r, step := review(q.In(ql), ql, byItem[q.ID])
		if step == "" {
			v.Results[i], prev = r.Result, r
			continue
		}
		v.Current, v.Step, v.Review = i, step, r
		break
	}
	v.Previous = prev
	return v, atts, nil
}

// review derives one question's state from its attempts in the session: the first is the
// answer, the second (only when the answer missed a point) the follow-up. step is "" once the
// question is complete.
func review(q Question, lang string, atts []attempt) (*Review, string) {
	if len(atts) == 0 {
		return nil, StepAnswer
	}
	a := atts[0]
	r := &Review{ID: q.ID, Rubric: q.Rubric, Points: a.points, LLMPoints: a.llmPoints, Feedback: a.feedback}
	if a.points == nil {
		r.ModelAnswer = q.ModelAnswer
		return r, StepGrade
	}
	points := slices.Clone(a.points)
	if missed := slices.Index(points, false); missed >= 0 {
		r.FollowUp = &FollowUp{Prompt: FollowUpPrompt(lang, q.Rubric[missed]), RubricIndex: missed}
		if len(atts) < 2 {
			return r, StepFollowUp
		}
		f := atts[1]
		r.FollowUp.Points, r.FollowUp.LLMPoints, r.FollowUp.Feedback = f.points, f.llmPoints, f.feedback
		r.ModelAnswer = q.ModelAnswer
		if f.points == nil {
			return r, StepGrade
		}
		points[missed] = f.points[0]
	}
	r.ModelAnswer, r.Result = q.ModelAnswer, grading.Result(points)
	return r, ""
}
