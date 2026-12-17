// Package srs schedules quiz items for review in Leitner boxes and runs the placement quiz
// (design.md "Spaced repetition and placement"). Times come from the caller's injected clock.
package srs

import (
	"database/sql"
	"errors"
	"time"

	"github.com/yuran653/multilayer-perceptron/simulator/server/grading"
	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
)

// intervals are the review delays of boxes 1 to 5.
var intervals = [5]time.Duration{1, 2, 4, 8, 16}

const day = 24 * time.Hour

// Next moves box (1-5; an item never scheduled starts in box 1) up one on a correct result
// and back to 1 on any other, and returns the new box and its due time.
func Next(box int, result string, now time.Time) (int, time.Time) {
	if result == grading.Correct {
		box = min(box+1, 5)
	} else {
		box = 1
	}
	return box, now.Add(intervals[box-1] * day)
}

// Record schedules the user's item after a graded attempt. Regrading the attempt that last set
// the schedule recomputes from the box before it; an older attempt changes nothing.
func Record(st *store.Store, userID int64, itemID string, attemptID int64, result string, now time.Time) error {
	return st.Tx(func(tx *store.Store) error {
		box, prev, last := 1, 1, int64(0)
		err := tx.QueryRow(`SELECT box, prev_box, attempt_id FROM reviews WHERE user_id = ? AND item_id = ?`,
			userID, itemID).Scan(&box, &prev, &last)
		if err != nil && !errors.Is(err, sql.ErrNoRows) {
			return err
		}
		if attemptID < last {
			return nil
		}
		if attemptID == last {
			box = prev
		}
		next, due := Next(box, result, now)
		_, err = tx.Exec(`INSERT INTO reviews (user_id, item_id, box, due_at, prev_box, attempt_id) VALUES (?, ?, ?, ?, ?, ?)
			ON CONFLICT (user_id, item_id) DO UPDATE SET box = excluded.box, due_at = excluded.due_at,
			prev_box = excluded.prev_box, attempt_id = excluded.attempt_id`,
			userID, itemID, next, due.Unix(), box, attemptID)
		return err
	})
}

type DueItem struct {
	ItemID string
	Due    time.Time
}

// Due lists the user's items whose due time has passed at now, oldest first.
func Due(st *store.Store, userID int64, now time.Time) ([]DueItem, error) {
	items := []DueItem{}
	err := st.Tx(func(tx *store.Store) error {
		rows, err := tx.Query(`SELECT item_id, due_at FROM reviews WHERE user_id = ? AND due_at <= ?
			ORDER BY due_at, item_id`, userID, now.Unix())
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var d DueItem
			var at int64
			if err := rows.Scan(&d.ItemID, &at); err != nil {
				return err
			}
			d.Due = time.Unix(at, 0).UTC()
			items = append(items, d)
		}
		return rows.Err()
	})
	return items, err
}
