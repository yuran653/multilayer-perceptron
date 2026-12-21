package widgets

import (
	"math"
	"math/rand/v2"
	"slices"
)

type InitParams struct {
	Scheme   string  `json:"scheme"` // he_uniform | zeros | constant
	FanIn    int     `json:"fan_in"`
	Hidden   int     `json:"hidden"`
	Seed     int64   `json:"seed"`
	Constant float64 `json:"constant"` // used by "constant" only
}

type InitResult struct {
	Weights     [][]float64 `json:"weights"`     // hidden x fan_in
	Activations []float64   `json:"activations"` // sigmoid(w . x) for the fixed input
	Deltas      []float64   `json:"deltas"`      // a(1-a), the gradient factor with unit output weights
	Symmetric   bool        `json:"symmetric"`   // every hidden unit has the same weights
}

func validateInit(p *InitParams) error {
	if !slices.Contains([]string{"he_uniform", "zeros", "constant"}, p.Scheme) {
		return bad("scheme", "must be he_uniform, zeros or constant")
	}
	if err := intRange("fan_in", p.FanIn, 1, 64); err != nil {
		return err
	}
	if err := intRange("hidden", p.Hidden, 1, 16); err != nil {
		return err
	}
	return inRange("constant", p.Constant, -5, 5)
}

func runInit(p InitParams) any {
	rng := rand.New(rand.NewPCG(uint64(p.Seed), 0))
	limit := math.Sqrt(6 / float64(p.FanIn))
	x := make([]float64, p.FanIn) // fixed input 0.5, -0.5, 0.5, ...
	for i := range x {
		x[i] = 0.5 - float64(i%2)
	}
	r := InitResult{Symmetric: true}
	for j := 0; j < p.Hidden; j++ {
		w := make([]float64, p.FanIn)
		z := 0.0
		for i := range w {
			switch p.Scheme {
			case "he_uniform":
				w[i] = (2*rng.Float64() - 1) * limit
			case "constant":
				w[i] = p.Constant
			}
			z += w[i] * x[i]
		}
		a := 1 / (1 + math.Exp(-z))
		r.Weights = append(r.Weights, w)
		r.Activations = append(r.Activations, a)
		r.Deltas = append(r.Deltas, a*(1-a))
		if !slices.Equal(w, r.Weights[0]) {
			r.Symmetric = false
		}
	}
	return r
}
