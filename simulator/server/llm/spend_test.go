package llm

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"sync"
	"testing"
	"time"

	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
)

// daySpend sums the UTC day's spend as the ledger counts it: settled, else reserved.
func daySpend(t *testing.T, st *store.Store, day string) (sum float64, rows int) {
	t.Helper()
	if err := st.QueryRow(`SELECT coalesce(sum(coalesce(settled_usd, reserved_usd)), 0), count(*) FROM spend WHERE day = ?`,
		day).Scan(&sum, &rows); err != nil {
		t.Fatal(err)
	}
	return sum, rows
}

// addUsers creates users so ids 1 (the local profile) to n exist.
func addUsers(t *testing.T, st *store.Store, n int) {
	t.Helper()
	for i := 2; i <= n; i++ {
		if _, err := st.UpsertUser(fmt.Sprintf("u%d@example.com", i), false, t0); err != nil {
			t.Fatal(err)
		}
	}
}

// R-sim-practice-06.a: the worst case is reserved before the call; a reservation that would
// pass the user's or the global cap of the UTC day makes no call.
func TestReserveBeforeCall(t *testing.T) {
	st := newStore(t)
	addUsers(t, st, 4)
	if err := st.SetCaps(0.01, 0.02); err != nil {
		t.Fatal(err)
	}
	for i, c := range []struct {
		user int64
		at   time.Time
		ok   bool
	}{
		{1, t0, true},                     // user 1: 0.006
		{1, t0, false},                    // user 1 would reach 0.012 > 0.01
		{2, t0, true},                     // global 0.012
		{3, t0, true},                     // global 0.018
		{4, t0, false},                    // global would reach 0.024 > 0.02
		{1, t0.Add(12 * time.Hour), true}, // next UTC day starts at zero
	} {
		_, err := Reserve(st, c.user, 0.006, c.at)
		if (err == nil) != c.ok || (err != nil && !errors.Is(err, ErrCap)) {
			t.Errorf("reservation %d: %v; want ok %v", i, err, c.ok)
		}
	}
	if sum, rows := daySpend(t, st, "2026-12-17"); rows != 3 || sum > 0.02 {
		t.Errorf("day spend %v in %d rows", sum, rows)
	}

	// The grader's reservation exists, unsettled, when the chat request arrives.
	f, srv := newFake(t)
	st = newStore(t)
	var during int
	f.reply = func(w http.ResponseWriter, r *http.Request) {
		st.QueryRow(`SELECT count(*) FROM spend WHERE user_id = 1 AND settled_usd IS NULL AND reserved_usd > 0`).Scan(&during)
		content(`{"points":[true,true]}`, "")(w, r)
	}
	if g := newClient(t, st, srv).Grade(context.Background(), 1, item); g.Fallback != "" {
		t.Fatalf("fallback %q", g.Fallback)
	}
	if during != 1 {
		t.Errorf("%d reservations during the call; want 1", during)
	}
}

// R-sim-practice-06.b: a reported usage.cost replaces the reservation; without one the
// reservation stays as the spend.
func TestSettleToUsageCost(t *testing.T) {
	for _, c := range []struct {
		cost    string
		settled bool
	}{{"0.00002", true}, {"", false}} {
		f, srv := newFake(t)
		f.reply = content(`{"points":[true,false]}`, c.cost)
		st := newStore(t)
		newClient(t, st, srv).Grade(context.Background(), 1, item)
		var reserved float64
		var settled *float64
		if err := st.QueryRow(`SELECT reserved_usd, settled_usd FROM spend`).Scan(&reserved, &settled); err != nil {
			t.Fatal(err)
		}
		// The worst case of this request: at least (its bytes / 3 + 300) tokens at the top pinned price.
		if reserved < 300*0.0000003 {
			t.Errorf("reservation %v below max_tokens x price", reserved)
		}
		sum, _ := daySpend(t, st, "2026-12-17")
		switch {
		case c.settled && (settled == nil || *settled != 0.00002 || sum != 0.00002):
			t.Errorf("settled %v, day spend %v; want 0.00002", settled, sum)
		case !c.settled && (settled != nil || sum != reserved):
			t.Errorf("settled %v, day spend %v; want the reservation %v", settled, sum, reserved)
		}
	}
}

// R-sim-practice-06.c: concurrent reservations never take the day's spend past either cap.
func TestConcurrentReservationsStayUnderCap(t *testing.T) {
	st := newStore(t)
	addUsers(t, st, 8)
	if err := st.SetCaps(0.01, 0.05); err != nil {
		t.Fatal(err)
	}
	var wg sync.WaitGroup
	var mu sync.Mutex
	okBy := map[int64]int{}
	for i := range 80 {
		user := int64(i%8) + 1
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, err := Reserve(st, user, 0.003, t0); err == nil {
				mu.Lock()
				okBy[user]++
				mu.Unlock()
			} else if !errors.Is(err, ErrCap) {
				t.Error(err)
			}
		}()
	}
	wg.Wait()
	total := 0
	for u, n := range okBy {
		if n > 3 { // 3 x 0.003 = 0.009 <= 0.01 < 0.012
			t.Errorf("user %d got %d reservations", u, n)
		}
		total += n
	}
	if total != 16 { // 16 x 0.003 = 0.048 <= 0.05 < 0.051
		t.Errorf("%d reservations; want 16", total)
	}
	if sum, _ := daySpend(t, st, "2026-12-17"); sum > 0.05 {
		t.Errorf("day spend %v over the global cap", sum)
	}
}
