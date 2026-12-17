package widgets

import (
	"encoding/json"
	"fmt"
	"math"
	"math/rand/v2"
	"os"
	"testing"
)

// randomStep returns a valid step with every number in [-scale, scale].
func randomStep(r *rand.Rand, scale float64) Step {
	v := func(n int) []float64 {
		out := make([]float64, n)
		for i := range out {
			out[i] = (2*r.Float64() - 1) * scale
		}
		return out
	}
	label := "M"
	if r.IntN(2) == 1 {
		label = "B"
	}
	return Step{
		Net:   Net{X: v(2), W1: [][]float64{v(3), v(3)}, B1: v(3), W2: [][]float64{v(2), v(2), v(2)}, B2: v(2)},
		Label: label,
		LR:    0.01 + 9.99*r.Float64(),
	}
}

func shape(t *testing.T, name string, v any, rows, cols int) {
	t.Helper()
	switch x := v.(type) {
	case []float64:
		if len(x) != rows {
			t.Errorf("%s: len %d, want %d", name, len(x), rows)
		}
	case [][]float64:
		if len(x) != rows {
			t.Fatalf("%s: %d rows, want %d", name, len(x), rows)
		}
		for i, row := range x {
			if len(row) != cols {
				t.Errorf("%s[%d]: len %d, want %d", name, i, len(row), cols)
			}
		}
	}
}

// R-sim-widgets-01.a: the trace has every forward, backward and update value in 2-3-2 shapes.
func TestTraceShape(t *testing.T) {
	tr := Run(Default())
	shape(t, "z1", tr.Forward.Z1, 3, 0)
	shape(t, "a1", tr.Forward.A1, 3, 0)
	shape(t, "z2", tr.Forward.Z2, 2, 0)
	shape(t, "p", tr.Forward.P, 2, 0)
	shape(t, "delta2", tr.Backward.Delta2, 2, 0)
	shape(t, "dW2", tr.Backward.DW2, 3, 2)
	shape(t, "db2", tr.Backward.DB2, 2, 0)
	shape(t, "delta1", tr.Backward.Delta1, 3, 0)
	shape(t, "dW1", tr.Backward.DW1, 2, 3)
	shape(t, "db1", tr.Backward.DB1, 3, 0)
	shape(t, "W1", tr.Update.W1, 2, 3)
	shape(t, "b1", tr.Update.B1, 3, 0)
	shape(t, "W2", tr.Update.W2, 3, 2)
	shape(t, "b2", tr.Update.B2, 2, 0)
	if tr.Forward.Loss <= 0 || tr.LossAfter <= 0 {
		t.Errorf("loss %v, loss_after %v; want both > 0", tr.Forward.Loss, tr.LossAfter)
	}
	raw, _ := json.Marshal(tr)
	var top map[string]any
	json.Unmarshal(raw, &top)
	for _, k := range []string{"forward", "backward", "update", "loss_after"} {
		if _, ok := top[k]; !ok {
			t.Errorf("JSON trace lacks %q", k)
		}
	}
}

// R-sim-widgets-01.b: analytic gradients match central differences within 1e-6.
func TestGradientCheck(t *testing.T) {
	r := rand.New(rand.NewPCG(1, 2))
	steps := []Step{Default()}
	for range 20 {
		steps = append(steps, randomStep(r, 2))
	}
	const eps = 1e-6
	for n, s := range steps {
		tr := Run(s)
		y := onehot(s.Label)
		check := func(name string, p *float64, grad float64) {
			orig := *p
			*p = orig + eps
			up := forward(s.Net, y).Loss
			*p = orig - eps
			down := forward(s.Net, y).Loss
			*p = orig
			if num := (up - down) / (2 * eps); math.Abs(num-grad) > 1e-6 {
				t.Errorf("step %d %s: analytic %v, numeric %v", n, name, grad, num)
			}
		}
		for i := range 2 {
			for j := range 3 {
				check("W1", &s.Net.W1[i][j], tr.Backward.DW1[i][j])
			}
		}
		for j := range 3 {
			check("b1", &s.Net.B1[j], tr.Backward.DB1[j])
			for k := range 2 {
				check("W2", &s.Net.W2[j][k], tr.Backward.DW2[j][k])
			}
		}
		for k := range 2 {
			check("b2", &s.Net.B2[k], tr.Backward.DB2[k])
		}
	}
}

// R-sim-widgets-01.c: softmax sums to 1 within 1e-12 for any valid input, extremes included.
func TestSoftmaxSumsToOne(t *testing.T) {
	r := rand.New(rand.NewPCG(3, 4))
	for n := range 500 {
		s := randomStep(r, []float64{1, 10, 100}[n%3])
		p := Run(s).Forward.P
		if sum := p[0] + p[1]; math.Abs(sum-1) > 1e-12 || math.IsNaN(sum) {
			t.Fatalf("step %d: sum(p) = %v", n, sum)
		}
	}
}

// R-sim-widgets-01.d: the default step equals the golden trace within 1e-12. The golden file
// was written by an independent pure-Python implementation of design.md's formulas and its
// forward values were checked by hand.
func TestGoldenTrace(t *testing.T) {
	raw, err := os.ReadFile("testdata/golden_trace.json")
	if err != nil {
		t.Fatal(err)
	}
	var golden, got any
	if err := json.Unmarshal(raw, &golden); err != nil {
		t.Fatal(err)
	}
	b, _ := json.Marshal(Run(Default()))
	json.Unmarshal(b, &got)
	compare(t, "trace", golden, got)
}

func compare(t *testing.T, path string, want, got any) {
	t.Helper()
	switch w := want.(type) {
	case float64:
		g, ok := got.(float64)
		if !ok || math.Abs(w-g) > 1e-12 {
			t.Errorf("%s: got %v, want %v", path, got, w)
		}
	case []any:
		g, ok := got.([]any)
		if !ok || len(g) != len(w) {
			t.Fatalf("%s: got %v, want %v", path, got, w)
		}
		for i := range w {
			compare(t, fmt.Sprintf("%s[%d]", path, i), w[i], g[i])
		}
	case map[string]any:
		g, ok := got.(map[string]any)
		if !ok || len(g) != len(w) {
			t.Fatalf("%s: got keys %v, want %v", path, got, w)
		}
		for k := range w {
			compare(t, path+"."+k, w[k], g[k])
		}
	default:
		t.Fatalf("%s: unexpected %T", path, want)
	}
}
