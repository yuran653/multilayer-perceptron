package widgets

import "math"

// RaceParams: the three optimizers race down the bowl L(w) = 0.5 * (w1^2 + 10 w2^2).
type RaceParams struct {
	LR    float64   `json:"lr"`
	Steps int       `json:"steps"`
	Start []float64 `json:"start"`
}

type Path struct {
	W    [][2]float64 `json:"w"`
	Loss []float64    `json:"loss"`
}

type RaceResult struct {
	SGD      Path `json:"sgd"`
	Momentum Path `json:"momentum"`
	Adam     Path `json:"adam"`
}

const (
	momentumBeta = 0.9
	adamB1       = 0.9
	adamB2       = 0.999
	adamEps      = 1e-8
)

func bowl(w [2]float64) float64        { return 0.5 * (w[0]*w[0] + 10*w[1]*w[1]) }
func bowlGrad(w [2]float64) [2]float64 { return [2]float64{w[0], 10 * w[1]} }

func validateRace(p *RaceParams) error {
	if err := inRange("lr", p.LR, 1e-4, 0.2); err != nil {
		return err
	}
	if err := intRange("steps", p.Steps, 1, 100); err != nil {
		return err
	}
	if len(p.Start) != 2 {
		return bad("start", "must have two numbers")
	}
	for _, v := range p.Start {
		if err := inRange("start", v, -10, 10); err != nil {
			return err
		}
	}
	return nil
}

func runRace(p RaceParams) any {
	start := [2]float64{p.Start[0], p.Start[1]}
	newPath := func() Path { return Path{W: [][2]float64{start}, Loss: []float64{bowl(start)}} }
	add := func(pa *Path, w [2]float64) {
		pa.W = append(pa.W, w)
		pa.Loss = append(pa.Loss, bowl(w))
	}
	r := RaceResult{newPath(), newPath(), newPath()}
	sgd, mom, adam := start, start, start
	var v, m, s [2]float64
	for t := 1; t <= p.Steps; t++ {
		g := bowlGrad(sgd)
		for i := range sgd {
			sgd[i] -= p.LR * g[i]
		}
		add(&r.SGD, sgd)

		g = bowlGrad(mom)
		for i := range mom {
			v[i] = momentumBeta*v[i] - p.LR*g[i]
			mom[i] += v[i]
		}
		add(&r.Momentum, mom)

		g = bowlGrad(adam)
		for i := range adam {
			m[i] = adamB1*m[i] + (1-adamB1)*g[i]
			s[i] = adamB2*s[i] + (1-adamB2)*g[i]*g[i]
			mh := m[i] / (1 - math.Pow(adamB1, float64(t)))
			sh := s[i] / (1 - math.Pow(adamB2, float64(t)))
			adam[i] -= p.LR * mh / (math.Sqrt(sh) + adamEps)
		}
		add(&r.Adam, adam)
	}
	return r
}
