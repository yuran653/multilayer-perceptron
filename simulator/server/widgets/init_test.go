package widgets

import (
	"math"
	"reflect"
	"testing"
)

// R-sim-widgets-05.e
func TestInitSchemes(t *testing.T) {
	run := func(body string) InitResult {
		t.Helper()
		res, err := RunByID("init-lab", []byte(body))
		if err != nil {
			t.Fatal(err)
		}
		return res.(InitResult)
	}
	he := run(`{"scheme":"he_uniform","fan_in":4,"hidden":5,"seed":3}`)
	limit := math.Sqrt(6.0 / 4)
	for _, row := range he.Weights {
		for _, w := range row {
			if math.Abs(w) > limit {
				t.Errorf("weight %v outside +-%v", w, limit)
			}
		}
	}
	if he.Symmetric {
		t.Error("he_uniform must break symmetry")
	}
	if !reflect.DeepEqual(he, run(`{"scheme":"he_uniform","fan_in":4,"hidden":5,"seed":3}`)) {
		t.Error("same seed gave different weights")
	}
	for _, body := range []string{`{"scheme":"zeros","fan_in":4,"hidden":3,"seed":1}`, `{"scheme":"constant","fan_in":4,"hidden":3,"seed":1,"constant":0.7}`} {
		r := run(body)
		if !r.Symmetric {
			t.Errorf("%s: want symmetric", body)
		}
		for j := range r.Activations {
			if r.Activations[j] != r.Activations[0] || r.Deltas[j] != r.Deltas[0] {
				t.Errorf("%s: unit %d differs from unit 0", body, j)
			}
		}
	}
}
