// Package widgets computes the step trace of the fixed 2-3-2 widget network:
// sigmoid hidden layer, softmax output, labels one-hot in the order (B, M), batch of 1.
package widgets

import (
	"fmt"
	"math"
)

// Net holds the input and parameters. Slices, not arrays, so a wrong shape in JSON is
// visible to Validate instead of being padded or truncated by the decoder.
type Net struct {
	X  []float64   `json:"x"`
	W1 [][]float64 `json:"W1"`
	B1 []float64   `json:"b1"`
	W2 [][]float64 `json:"W2"`
	B2 []float64   `json:"b2"`
}

// Step is one widget request.
type Step struct {
	Net   Net     `json:"net"`
	Label string  `json:"label"`
	LR    float64 `json:"lr"`
}

type Forward struct {
	Z1   []float64 `json:"z1"`
	A1   []float64 `json:"a1"`
	Z2   []float64 `json:"z2"`
	P    []float64 `json:"p"`
	Loss float64   `json:"loss"`
}

type Backward struct {
	Delta2 []float64   `json:"delta2"`
	DW2    [][]float64 `json:"dW2"`
	DB2    []float64   `json:"db2"`
	Delta1 []float64   `json:"delta1"`
	DW1    [][]float64 `json:"dW1"`
	DB1    []float64   `json:"db1"`
}

type Update struct {
	W1 [][]float64 `json:"W1"`
	B1 []float64   `json:"b1"`
	W2 [][]float64 `json:"W2"`
	B2 []float64   `json:"b2"`
}

type Trace struct {
	Forward   Forward  `json:"forward"`
	Backward  Backward `json:"backward"`
	Update    Update   `json:"update"`
	LossAfter float64  `json:"loss_after"`
}

// Default is the network the widgets start from.
func Default() Step {
	return Step{
		Net: Net{
			X:  []float64{0.5, -1.0},
			W1: [][]float64{{0.1, -0.2, 0.3}, {0.4, 0.5, -0.6}},
			B1: []float64{0.0, 0.1, -0.1},
			W2: [][]float64{{0.2, -0.3}, {-0.4, 0.5}, {0.6, 0.1}},
			B2: []float64{0.0, 0.0},
		},
		Label: "M",
		LR:    0.5,
	}
}

// Validate checks shapes, ranges and the label, and names the first bad field.
func (s Step) Validate() error {
	if s.Label != "M" && s.Label != "B" {
		return fmt.Errorf("label: must be M or B")
	}
	if math.IsNaN(s.LR) || s.LR <= 0 || s.LR > 10 {
		return fmt.Errorf("lr: must be in (0, 10]")
	}
	if err := vector("net.x", s.Net.X, 2); err != nil {
		return err
	}
	if err := matrix("net.W1", s.Net.W1, 2, 3); err != nil {
		return err
	}
	if err := vector("net.b1", s.Net.B1, 3); err != nil {
		return err
	}
	if err := matrix("net.W2", s.Net.W2, 3, 2); err != nil {
		return err
	}
	return vector("net.b2", s.Net.B2, 2)
}

func matrix(name string, m [][]float64, rows, cols int) error {
	if len(m) != rows {
		return fmt.Errorf("%s: want %d rows, got %d", name, rows, len(m))
	}
	for i, row := range m {
		if err := vector(fmt.Sprintf("%s[%d]", name, i), row, cols); err != nil {
			return err
		}
	}
	return nil
}

func vector(name string, v []float64, n int) error {
	if len(v) != n {
		return fmt.Errorf("%s: want %d values, got %d", name, n, len(v))
	}
	for i, x := range v {
		if math.IsNaN(x) || math.IsInf(x, 0) || math.Abs(x) > 100 {
			return fmt.Errorf("%s[%d]: must be finite with size at most 100", name, i)
		}
	}
	return nil
}

func sigmoid(z float64) float64 { return 1 / (1 + math.Exp(-z)) }

func onehot(label string) []float64 {
	if label == "B" {
		return []float64{1, 0}
	}
	return []float64{0, 1}
}

// layer returns x W + b.
func layer(x []float64, w [][]float64, b []float64) []float64 {
	out := append([]float64(nil), b...)
	for i, xi := range x {
		for j := range out {
			out[j] += xi * w[i][j]
		}
	}
	return out
}

func forward(n Net, y []float64) Forward {
	z1 := layer(n.X, n.W1, n.B1)
	a1 := make([]float64, len(z1))
	for i, z := range z1 {
		a1[i] = sigmoid(z)
	}
	z2 := layer(a1, n.W2, n.B2)
	m := math.Max(z2[0], z2[1])
	p := []float64{math.Exp(z2[0] - m), math.Exp(z2[1] - m)}
	sum := p[0] + p[1]
	loss := 0.0
	for k := range p {
		p[k] /= sum
		loss -= y[k] * math.Log(math.Max(p[k], 1e-12))
	}
	return Forward{Z1: z1, A1: a1, Z2: z2, P: p, Loss: loss}
}

// outer returns a^T d, the weight gradient of a batch of 1.
func outer(a, d []float64) [][]float64 {
	out := make([][]float64, len(a))
	for i := range a {
		out[i] = make([]float64, len(d))
		for j := range d {
			out[i][j] = a[i] * d[j]
		}
	}
	return out
}

func stepVec(v, g []float64, lr float64) []float64 {
	out := make([]float64, len(v))
	for i := range v {
		out[i] = v[i] - lr*g[i]
	}
	return out
}

func stepMat(m, g [][]float64, lr float64) [][]float64 {
	out := make([][]float64, len(m))
	for i := range m {
		out[i] = stepVec(m[i], g[i], lr)
	}
	return out
}

// Run computes the full trace of a validated step.
func Run(s Step) Trace {
	y := onehot(s.Label)
	f := forward(s.Net, y)
	delta2 := []float64{f.P[0] - y[0], f.P[1] - y[1]}
	delta1 := make([]float64, 3)
	for i := range delta1 {
		back := 0.0
		for j := range delta2 {
			back += delta2[j] * s.Net.W2[i][j]
		}
		delta1[i] = back * f.A1[i] * (1 - f.A1[i])
	}
	b := Backward{
		Delta2: delta2, DW2: outer(f.A1, delta2), DB2: delta2,
		Delta1: delta1, DW1: outer(s.Net.X, delta1), DB1: delta1,
	}
	u := Update{
		W1: stepMat(s.Net.W1, b.DW1, s.LR), B1: stepVec(s.Net.B1, b.DB1, s.LR),
		W2: stepMat(s.Net.W2, b.DW2, s.LR), B2: stepVec(s.Net.B2, b.DB2, s.LR),
	}
	after := forward(Net{X: s.Net.X, W1: u.W1, B1: u.B1, W2: u.W2, B2: u.B2}, y)
	return Trace{Forward: f, Backward: b, Update: u, LossAfter: after.Loss}
}
