package srs

import (
	"reflect"
	"testing"

	"github.com/yuran653/multilayer-perceptron/simulator/content"
	"github.com/yuran653/multilayer-perceptron/simulator/server/catalog"
)

// R-sim-route-05.a: both placement items of a skippable topic right places it out, which is
// stored as placed_out (done for unlocking); either wrong leaves the topic open to learn.
// Placement is taken once.
func TestPlacementSkipsMasteredTopics(t *testing.T) {
	cat := fixture(t)
	var ids []string
	for _, p := range PlacementItems(cat) {
		ids = append(ids, p.Topic+":"+p.Item.ID)
	}
	if want := []string{"T01:T01-Q01", "T01:T01-Q02"}; !reflect.DeepEqual(ids, want) {
		t.Fatalf("placement items %v; want %v (only topics flagged skippable)", ids, want)
	}
	for _, c := range []struct {
		answers map[string]string
		want    []string
	}{
		{map[string]string{"T01-Q01": "b", "T01-Q02": "-0.0453"}, []string{"T01"}},
		{map[string]string{"T01-Q01": "b", "T01-Q02": "-0.05"}, []string{}},
		{map[string]string{"T01-Q01": "a", "T01-Q02": "-0.045"}, []string{}},
		{map[string]string{"T01-Q01": "b", "T01-Q02": "x"}, []string{}},
		{map[string]string{"T01-Q01": "b"}, []string{}},
		{map[string]string{"T02-Q01": "2.4"}, []string{}}, // not a placement topic
		{nil, []string{}}, // skipped
	} {
		if got := PlacedOut(cat, c.answers); !reflect.DeepEqual(got, c.want) {
			t.Errorf("%v: placed out %v; want %v", c.answers, got, c.want)
		}
	}

	st := newStore(t)
	a, b := user(t, st, "a@example.com"), user(t, st, "b@example.com")
	if taken, _, _ := Placement(st, a); taken {
		t.Error("placement taken before any answer")
	}
	if ok, err := SavePlacement(st, a, []string{"T01"}, t0); !ok || err != nil {
		t.Fatalf("save: %v %v", ok, err)
	}
	if ok, err := SavePlacement(st, a, []string{}, t0); ok || err != nil {
		t.Errorf("second placement accepted: %v %v", ok, err)
	}
	if taken, out, _ := Placement(st, a); !taken || !reflect.DeepEqual(out, []string{"T01"}) {
		t.Errorf("stored placement %v %v", taken, out)
	}
	if p, _ := st.Progress(a); p["T01"] != "placed_out" {
		t.Errorf("progress %v", p)
	}
	SavePlacement(st, b, []string{}, t0)
	if p, _ := st.Progress(b); len(p) != 0 {
		t.Errorf("failed placement changed progress: %v", p)
	}
}

// The shipped route offers placement for exactly T01-T04, two items each.
func TestPlacementCoversMathTopics(t *testing.T) {
	cat, err := catalog.Load(content.FS)
	if err != nil {
		t.Fatal(err)
	}
	n := map[string]int{}
	for _, p := range PlacementItems(cat) {
		n[p.Topic]++
	}
	if want := map[string]int{"T01": 2, "T02": 2, "T03": 2, "T04": 2}; !reflect.DeepEqual(n, want) {
		t.Errorf("placement items per topic %v; want %v", n, want)
	}
}

// R-sim-route-06.d: the Thai choice text of a placement MCQ is graded like the English one.
func TestPlacementAcceptsThaiChoice(t *testing.T) {
	cat := fixture(t)
	for answer, want := range map[string][]string{"b": {"T01"}, "ข": {"T01"}, "ก": {}} {
		got := PlacedOut(cat, map[string]string{"T01-Q01": answer, "T01-Q02": "-0.045"})
		if !reflect.DeepEqual(got, want) {
			t.Errorf("answer %q: placed out %v; want %v", answer, got, want)
		}
	}
}

// R-sim-route-05.b: placement asks the eight items backpropagation needs, in order.
func TestPlacementAsksWhatBackpropNeeds(t *testing.T) {
	cat, err := catalog.Load(content.FS)
	if err != nil {
		t.Fatal(err)
	}
	var got []string
	for _, p := range PlacementItems(cat) {
		got = append(got, p.Item.ID)
	}
	want := []string{"T01-Q05", "T01-Q06", "T02-Q07", "T02-Q04", "T03-Q07", "T03-Q02", "T04-Q04", "T04-Q05"}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("placement items %v; want %v", got, want)
	}
}
