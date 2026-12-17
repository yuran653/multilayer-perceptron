package llm

import (
	"errors"
	"time"

	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
)

// ErrCap means the reservation would take the user's or the global spend of the UTC day past
// its cap (settings cap_per_user_usd, cap_global_usd).
var ErrCap = errors.New("daily spend cap reached")

// Reserve records usd as the worst-case cost of one call, in one BEGIN IMMEDIATE transaction
// against both daily caps; a day's spend is each row's settled cost, else its reservation.
func Reserve(st *store.Store, userID int64, usd float64, now time.Time) (id int64, err error) {
	day := now.UTC().Format(time.DateOnly)
	err = st.Tx(func(tx *store.Store) error {
		perUser, global, err := tx.Caps()
		if err != nil {
			return err
		}
		var mine, all float64
		if err := tx.QueryRow(`SELECT coalesce(sum(CASE WHEN user_id = ? THEN coalesce(settled_usd, reserved_usd) END), 0),
			coalesce(sum(coalesce(settled_usd, reserved_usd)), 0) FROM spend WHERE day = ?`, userID, day).Scan(&mine, &all); err != nil {
			return err
		}
		if mine+usd > perUser || all+usd > global {
			return ErrCap
		}
		res, err := tx.Exec(`INSERT INTO spend (user_id, day, reserved_usd, created_at) VALUES (?, ?, ?, ?)`,
			userID, day, usd, now.Unix())
		if err != nil {
			return err
		}
		id, err = res.LastInsertId()
		return err
	})
	return id, err
}

// Settle replaces a reservation by the cost the reply reported; without one (cost nil) the
// reservation stays as the spend.
func Settle(st *store.Store, id int64, cost *float64) error {
	if cost == nil || *cost < 0 {
		return nil
	}
	_, err := st.Exec(`UPDATE spend SET settled_usd = ? WHERE id = ?`, *cost, id)
	return err
}
