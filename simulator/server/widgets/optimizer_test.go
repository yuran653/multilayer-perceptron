package widgets

import (
	"encoding/json"
	"math"
	"os"
	"testing"
)

// R-sim-widgets-05.c: golden paths come from an independent Python implementation of the update rules.
func TestOptimizerGolden(t *testing.T) {
	raw, err := os.ReadFile("testdata/race_golden.json")
	if err != nil {
		t.Fatal(err)
	}
	var g struct {
		Params RaceParams
		Paths  map[string][][2]float64
	}
	if err := json.Unmarshal(raw, &g); err != nil {
		t.Fatal(err)
	}
	res, err := RunByID("optimizer-race", mustJSON(g.Params))
	if err != nil {
		t.Fatal(err)
	}
	r := res.(RaceResult)
	for name, got := range map[string]Path{"sgd": r.SGD, "momentum": r.Momentum, "adam": r.Adam} {
		want := g.Paths[name]
		if len(got.W) != g.Params.Steps+1 || len(got.Loss) != len(got.W) {
			t.Fatalf("%s: %d points, %d losses; want %d", name, len(got.W), len(got.Loss), g.Params.Steps+1)
		}
		for i := range want {
			for k := 0; k < 2; k++ {
				if math.Abs(got.W[i][k]-want[i][k]) > 1e-12 {
					t.Errorf("%s step %d w%d: %v want %v", name, i, k, got.W[i][k], want[i][k])
				}
			}
		}
	}
	// By hand from (2, 1), lr 0.05: SGD step 1 is (2 - 0.1, 1 - 0.5); Adam's first step moves each weight by about lr.
	if math.Abs(r.SGD.W[1][0]-1.9) > 1e-12 || math.Abs(r.SGD.W[1][1]-0.5) > 1e-12 {
		t.Errorf("sgd step 1 = %v", r.SGD.W[1])
	}
	if math.Abs(r.Adam.W[1][0]-1.95) > 1e-6 {
		t.Errorf("adam step 1 = %v", r.Adam.W[1])
	}
}

func mustJSON(v any) []byte {
	b, err := json.Marshal(v)
	if err != nil {
		panic(err)
	}
	return b
}
