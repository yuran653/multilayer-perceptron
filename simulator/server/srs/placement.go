package srs

import (
	"database/sql"
	"encoding/json"
	"errors"
	"time"

	"github.com/yuran653/multilayer-perceptron/simulator/server/catalog"
	"github.com/yuran653/multilayer-perceptron/simulator/server/grading"
	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
)

// PlacementItem is one placement question and the topic it can place out.
type PlacementItem struct {
	Topic string
	Item  *catalog.Item
}

// PlacementItems returns, in route order, the first two auto-graded (mcq or numeric) quiz
// items of each topic flagged skippable_by_placement; a topic with fewer is not offered.
func PlacementItems(cat *catalog.Catalog) []PlacementItem {
	var out []PlacementItem
	for _, e := range cat.Route {
		if !e.Skippable {
			continue
		}
		var two []PlacementItem
		for i := range cat.Topics[e.ID].Quiz {
			it := &cat.Topics[e.ID].Quiz[i]
			if (it.Kind == "mcq" || it.Kind == "numeric") && len(two) < 2 {
				two = append(two, PlacementItem{e.ID, it})
			}
		}
		if len(two) == 2 {
			out = append(out, two...)
		}
	}
	return out
}

// PlacedOut grades answers (by item id) and returns the topics whose two placement items were
// both correct. A missing answer, or a numeric answer that does not parse, is wrong.
func PlacedOut(cat *catalog.Catalog, answers map[string]string) []string {
	var order []string
	wrong := map[string]bool{}
	for _, p := range PlacementItems(cat) {
		if len(order) == 0 || order[len(order)-1] != p.Topic {
			order = append(order, p.Topic)
		}
		a, ok := answers[p.Item.ID]
		correct := ok && (a == p.Item.Answer || a == p.Item.In("th").Answer) // the shown choice may be the Thai text
		if ok && p.Item.Kind == "numeric" {
			correct, _ = grading.Numeric(a, p.Item.Answer)
		}
		if !correct {
			wrong[p.Topic] = true
		}
	}
	out := []string{}
	for _, t := range order {
		if !wrong[t] {
			out = append(out, t)
		}
	}
	return out
}

// Placement reports whether the user has taken placement and which topics it placed out.
func Placement(st *store.Store, userID int64) (taken bool, placedOut []string, err error) {
	placedOut = []string{}
	err = st.Tx(func(tx *store.Store) error {
		var raw string
		err := tx.QueryRow(`SELECT placed_out_json FROM placement WHERE user_id = ?`, userID).Scan(&raw)
		if errors.Is(err, sql.ErrNoRows) {
			return nil
		}
		if err != nil {
			return err
		}
		taken = true
		return json.Unmarshal([]byte(raw), &placedOut)
	})
	return taken, placedOut, err
}

// SavePlacement stores the user's one placement result and marks its topics placed_out (a
// topic already done stays done); ok is false when the user has taken placement before.
func SavePlacement(st *store.Store, userID int64, placedOut []string, now time.Time) (ok bool, err error) {
	raw, _ := json.Marshal(placedOut)
	err = st.Tx(func(tx *store.Store) error {
		res, err := tx.Exec(`INSERT INTO placement (user_id, taken_at, placed_out_json) VALUES (?, ?, ?)
			ON CONFLICT DO NOTHING`, userID, now.Unix(), string(raw))
		if err != nil {
			return err
		}
		if n, err := res.RowsAffected(); err != nil || n == 0 {
			return err
		}
		ok = true
		for _, t := range placedOut {
			if _, err := tx.Exec(`INSERT INTO progress (user_id, topic_id, state, updated_at) VALUES (?, ?, 'placed_out', ?)
				ON CONFLICT DO NOTHING`, userID, t, now.Unix()); err != nil {
				return err
			}
		}
		return nil
	})
	return ok, err
}
