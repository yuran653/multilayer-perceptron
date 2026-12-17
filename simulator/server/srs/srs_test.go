package srs

import (
	"os"
	"path/filepath"
	"reflect"
	"testing"
	"time"

	"github.com/yuran653/multilayer-perceptron/simulator/server/catalog"
	"github.com/yuran653/multilayer-perceptron/simulator/server/grading"
	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
)

var t0 = time.Date(2026, 12, 17, 12, 0, 0, 0, time.UTC)

func newStore(t *testing.T) *store.Store {
	t.Helper()
	st, err := store.Open(filepath.Join(t.TempDir(), "sim.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	return st
}

func fixture(t *testing.T) *catalog.Catalog {
	t.Helper()
	cat, err := catalog.Load(os.DirFS("../catalog/testdata/valid"))
	if err != nil {
		t.Fatal(err)
	}
	return cat
}

func user(t *testing.T, st *store.Store, email string) int64 {
	t.Helper()
	u, err := st.UpsertUser(email, false, t0)
	if err != nil {
		t.Fatal(err)
	}
	return u.ID
}

// R-sim-practice-04.a: correct moves an item up one box (at most 5) and it is due after 1, 2,
// 4, 8 or 16 days for boxes 1 to 5; wrong or partial returns it to box 1.
func TestLeitnerSchedule(t *testing.T) {
	for _, c := range []struct {
		box     int
		result  string
		wantBox int
		days    int
	}{
		{1, grading.Correct, 2, 2},
		{2, grading.Correct, 3, 4},
		{3, grading.Correct, 4, 8},
		{4, grading.Correct, 5, 16},
		{5, grading.Correct, 5, 16},
		{4, grading.Wrong, 1, 1},
		{5, grading.Partial, 1, 1},
		{1, grading.Wrong, 1, 1},
	} {
		box, due := Next(c.box, c.result, t0)
		if box != c.wantBox || !due.Equal(t0.AddDate(0, 0, c.days)) {
			t.Errorf("box %d %s: got box %d due %v; want box %d after %d days", c.box, c.result, box, due, c.wantBox, c.days)
		}
	}

	// Stored schedule: a new item starts in box 1; regrading the latest attempt recomputes from
	// the box before it; an older attempt changes nothing.
	st := newStore(t)
	u := user(t, st, "a@example.com")
	dueOf := func(at time.Time) []DueItem {
		t.Helper()
		d, err := Due(st, u, at)
		if err != nil {
			t.Fatal(err)
		}
		return d
	}
	steps := []struct {
		attempt int64
		result  string
		days    int
	}{
		{1, grading.Correct, 2}, // box 2
		{2, grading.Correct, 4}, // box 3
		{2, grading.Wrong, 1},   // regrade of attempt 2: from box 2 to box 1
		{2, grading.Correct, 4}, // regrade again: box 3, not 4
		{1, grading.Wrong, 4},   // older attempt: no change
		{3, grading.Partial, 1}, // box 1
	}
	for i, s := range steps {
		if err := Record(st, u, "T01-Q01", s.attempt, s.result, t0); err != nil {
			t.Fatal(err)
		}
		want := []DueItem{{"T01-Q01", t0.AddDate(0, 0, s.days)}}
		if got := dueOf(t0.AddDate(0, 0, 20)); !reflect.DeepEqual(got, want) {
			t.Errorf("step %d: due %v; want %v", i, got, want)
		}
	}
}

// R-sim-practice-04.b: the review list holds exactly the user's items whose due time has passed.
func TestDueItems(t *testing.T) {
	st := newStore(t)
	a, b := user(t, st, "a@example.com"), user(t, st, "b@example.com")
	Record(st, a, "T01-Q01", 1, grading.Wrong, t0)   // due t0+1d
	Record(st, a, "T01-Q02", 2, grading.Correct, t0) // due t0+2d
	Record(st, b, "T02-Q01", 3, grading.Wrong, t0)   // b's, due t0+1d

	for _, c := range []struct {
		at   time.Time
		want []string
	}{
		{t0, nil},
		{t0.Add(24*time.Hour - time.Second), nil},
		{t0.Add(24 * time.Hour), []string{"T01-Q01"}},
		{t0.Add(72 * time.Hour), []string{"T01-Q01", "T01-Q02"}},
	} {
		items, err := Due(st, a, c.at)
		if err != nil {
			t.Fatal(err)
		}
		var got []string
		for _, it := range items {
			got = append(got, it.ItemID)
		}
		if !reflect.DeepEqual(got, c.want) {
			t.Errorf("at %v: due %v; want %v", c.at, got, c.want)
		}
	}
}

// R-sim-practice-04.c: an attempt graded only by the LLM schedules by the LLM's result; when the
// user's grade of the same attempt differs, the schedule follows the user's.
func TestScheduleUsesUserGrade(t *testing.T) {
	st := newStore(t)
	u := user(t, st, "a@example.com")
	Record(st, u, "T02-Q02", 1, grading.Correct, t0) // box 2
	Record(st, u, "T02-Q02", 2, grading.Correct, t0) // box 3
	box := func() (b int) {
		t.Helper()
		if err := st.QueryRow(`SELECT box FROM reviews WHERE user_id = ? AND item_id = 'T02-Q02'`, u).Scan(&b); err != nil {
			t.Fatal(err)
		}
		return b
	}
	for _, c := range []struct {
		who, result string
		want        int
	}{
		{"llm", grading.Correct, 4},  // LLM only: its result, box 3 -> 4
		{"user", grading.Partial, 1}, // the user disagrees: from box 3, partial -> 1
		{"user", grading.Correct, 4}, // the user changes their mind: from box 3 again
	} {
		if err := Record(st, u, "T02-Q02", 3, c.result, t0); err != nil {
			t.Fatal(err)
		}
		if got := box(); got != c.want {
			t.Errorf("%s grades attempt 3 %s: box %d; want %d", c.who, c.result, got, c.want)
		}
	}
}
