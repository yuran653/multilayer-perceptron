package httpapi

import (
	"encoding/json"
	"testing"
)

// R-sim-route-02.a: the route lists the topics in route.yaml order with title, prereqs and
// minutes, and in local mode without progress every topic is open.
func TestRouteListsTopicsInOrder(t *testing.T) {
	code, body := call(t, newHandler(t), "GET", "/api/route", "")
	if code != 200 {
		t.Fatalf("status %d: %s", code, body)
	}
	var got struct {
		Topics []routeTopic `json:"topics"`
	}
	if err := json.Unmarshal([]byte(body), &got); err != nil {
		t.Fatal(err)
	}
	want := []routeTopic{
		{"T01", "Fixture one", []string{}, 10, true, "open"},
		{"T02", "Fixture two", []string{"T01"}, 12, false, "open"},
		{"T03", "Fixture three", []string{"T01", "T02"}, 15, false, "open"},
	}
	if len(got.Topics) != len(want) {
		t.Fatalf("got %+v", got.Topics)
	}
	for i, w := range want {
		g := got.Topics[i]
		if g.ID != w.ID || g.Title != w.Title || g.Minutes != w.Minutes || g.Skippable != w.Skippable ||
			g.State != w.State || len(g.Prereqs) != len(w.Prereqs) {
			t.Errorf("topic %d = %+v; want %+v", i, g, w)
		}
	}
}
