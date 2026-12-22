package httpapi

import (
	"encoding/json"
	"fmt"
	"net/http"
	"reflect"
	"strings"
	"testing"
	"time"
)

func routeStates(t *testing.T, g *google, c *http.Cookie) (states string, due []int) {
	t.Helper()
	_, body := call(t, g.h, "GET", "/api/route", "", c)
	var got struct {
		Topics []routeTopic `json:"topics"`
	}
	if err := json.Unmarshal([]byte(body), &got); err != nil {
		t.Fatal(err)
	}
	var s []string
	for _, tp := range got.Topics {
		s = append(s, tp.State)
		due = append(due, tp.Due)
	}
	return strings.Join(s, " "), due
}

// R-sim-practice-04.b, R-sim-practice-04.a: graded answers (auto or the user's own self-grade)
// are scheduled on the injected clock; the review list holds exactly the caller's due items and
// the route shows a due count per topic.
func TestReviewDueAndRouteCounts(t *testing.T) {
	g := newGoogle(t)
	a, b := g.signIn(t, "a@example.com"), g.signIn(t, "b@example.com")
	call(t, g.h, "POST", "/api/placement", `{"answers": {"T01-Q01": "b", "T01-Q02": "-0.045"}}`, a) // opens T02
	call(t, g.h, "POST", "/api/quiz/T01-Q01/answer", `{"answer": "a"}`, a)                          // wrong: box 1, 1 day
	call(t, g.h, "POST", "/api/quiz/T01-Q02/answer", `{"answer": "-0.045"}`, a)                     // correct: box 2, 2 days
	_, body := call(t, g.h, "POST", "/api/quiz/T02-Q02/answer", `{"answer": "text"}`, a)
	id := decode(t, body)["attempt_id"]
	grade := func(points string) {
		t.Helper()
		if code, body := call(t, g.h, "POST", "/api/quiz/T02-Q02/self-grade", fmt.Sprintf(`{"attempt_id": %v, "points": %s}`, id, points), a); code != 200 {
			t.Fatalf("self-grade: %d %s", code, body)
		}
	}
	grade("[true, true]")  // correct: box 2, 2 days
	grade("[true, false]") // regraded partial: box 1, 1 day (the user's grade drives the schedule)

	type item struct{ ItemID, TopicID, DueAt string }
	due := func(c *http.Cookie) []item {
		t.Helper()
		code, body := call(t, g.h, "GET", "/api/review/due", "", c)
		var got struct {
			Items []struct {
				ItemID  string `json:"itemId"`
				TopicID string `json:"topicId"`
				DueAt   string `json:"due_at"`
			} `json:"items"`
		}
		if err := json.Unmarshal([]byte(body), &got); code != 200 || err != nil {
			t.Fatalf("review: %d %s", code, body)
		}
		out := []item{}
		for _, it := range got.Items {
			out = append(out, item(it))
		}
		return out
	}
	day1, day2 := t0.AddDate(0, 0, 1).Format(time.RFC3339), t0.AddDate(0, 0, 2).Format(time.RFC3339)
	for _, c := range []struct {
		at        time.Time
		want      []item
		wantCount []int
	}{
		{t0, []item{}, []int{0, 0, 0}},
		{t0.Add(23 * time.Hour), []item{}, []int{0, 0, 0}},
		{t0.AddDate(0, 0, 1), []item{{"T01-Q01", "T01", day1}, {"T02-Q02", "T02", day1}}, []int{1, 1, 0}},
		{t0.AddDate(0, 0, 3), []item{{"T01-Q01", "T01", day1}, {"T02-Q02", "T02", day1}, {"T01-Q02", "T01", day2}}, []int{2, 1, 0}},
	} {
		g.clock = c.at
		if got := due(a); !reflect.DeepEqual(got, c.want) {
			t.Errorf("at %v: due %v; want %v", c.at, got, c.want)
		}
		if _, counts := routeStates(t, g, a); !reflect.DeepEqual(counts, c.wantCount) {
			t.Errorf("at %v: route due counts %v; want %v", c.at, counts, c.wantCount)
		}
		if got := due(b); len(got) != 0 {
			t.Errorf("b sees a's reviews: %v", got)
		}
	}
}

// R-sim-route-05.a: placement offers two auto-graded items per skippable topic, once; both right
// places the topic out, which unlocks its dependents; a skipped or failed placement leaves it open.
func TestPlacementEndpoint(t *testing.T) {
	g := newGoogle(t)
	a, b := g.signIn(t, "a@example.com"), g.signIn(t, "b@example.com")
	code, body := call(t, g.h, "GET", "/api/placement", "", a)
	var got struct {
		Taken     bool     `json:"taken"`
		PlacedOut []string `json:"placed_out"`
		Items     []map[string]any
	}
	json.Unmarshal([]byte(body), &got)
	if code != 200 || got.Taken || len(got.PlacedOut) != 0 || len(got.Items) != 2 ||
		got.Items[0]["id"] != "T01-Q01" || got.Items[0]["topic"] != "T01" || got.Items[1]["kind"] != "numeric" {
		t.Fatalf("placement offer: %d %s", code, body)
	}
	if strings.Contains(body, "answer") || strings.Contains(body, "explanation") {
		t.Errorf("placement offer leaks the key: %s", body)
	}

	if code, body := call(t, g.h, "POST", "/api/placement", `{"answers": {"T01-Q01": "b", "T01-Q02": "-0.045"}}`, a); code != 200 || body != `{"placed_out":["T01"]}`+"\n" {
		t.Errorf("take: %d %s", code, body)
	}
	if states, _ := routeStates(t, g, a); states != "placed_out open locked" {
		t.Errorf("states after placing out T01: %q", states)
	}
	if code, _ := call(t, g.h, "POST", "/api/placement", `{"answers": {}}`, a); code != 409 {
		t.Errorf("second placement: status %d", code)
	}
	if _, body := call(t, g.h, "GET", "/api/placement", "", a); body != `{"items":[],"placed_out":["T01"],"taken":true}`+"\n" {
		t.Errorf("placement after taking: %s", body)
	}

	if _, body := call(t, g.h, "POST", "/api/placement", `{"answers": {"T01-Q01": "b", "T01-Q02": "1"}}`, b); body != `{"placed_out":[]}`+"\n" {
		t.Errorf("one wrong: %s", body)
	}
	if states, _ := routeStates(t, g, b); states != "open locked locked" {
		t.Errorf("states after a failed placement: %q", states)
	}
	if code, _ := call(t, g.h, "POST", "/api/placement", `{"answer": {}}`, b); code != 400 {
		t.Errorf("bad body: status %d", code)
	}
}

// R-sim-practice-04.d: review and progress rows for removed items or topics are ignored.
func TestRemovedContentRowsIgnored(t *testing.T) {
	g := newGoogle(t)
	a := g.signIn(t, "a@example.com")
	var uid int64
	if err := g.st.QueryRow(`SELECT id FROM users WHERE email = ?`, "a@example.com").Scan(&uid); err != nil {
		t.Fatal(err)
	}
	call(t, g.h, "POST", "/api/quiz/T01-Q01/answer", `{"answer": "a"}`, a) // wrong: box 1, due in 1 day
	dueAt := t0.Add(-time.Hour).Unix()
	for _, id := range []string{"T27-Q01", "T15-Q01"} {
		if _, err := g.st.Exec(`INSERT INTO reviews (user_id, item_id, box, due_at) VALUES (?, ?, 1, ?)`,
			uid, id, dueAt); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := g.st.Exec(`INSERT INTO progress (user_id, topic_id, state, updated_at) VALUES (?, 'T27', 'done', ?)`,
		uid, dueAt); err != nil {
		t.Fatal(err)
	}
	g.clock = t0.AddDate(0, 0, 2)
	code, body := call(t, g.h, "GET", "/api/review/due", "", a)
	var got struct {
		Items []struct {
			ItemID string `json:"itemId"`
		} `json:"items"`
	}
	if err := json.Unmarshal([]byte(body), &got); code != 200 || err != nil {
		t.Fatalf("review: %d %s", code, body)
	}
	if len(got.Items) != 1 || got.Items[0].ItemID != "T01-Q01" {
		t.Fatalf("due items = %+v; want only T01-Q01", got.Items)
	}
	code, _ = call(t, g.h, "GET", "/api/route", "", a)
	if code != 200 {
		t.Fatalf("route: %d", code)
	}
	if states, counts := routeStates(t, g, a); states != "open locked locked" || !reflect.DeepEqual(counts, []int{1, 0, 0}) {
		t.Errorf("route states %q, counts %v; want %q, [1 0 0]", states, counts, "open locked locked")
	}
}
