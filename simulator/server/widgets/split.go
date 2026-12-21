package widgets

import (
	"math"
	"math/rand/v2"
	"slices"
)

type SplitParams struct {
	Seed     int64   `json:"seed"`
	Fraction float64 `json:"fraction"` // validation share
}

type SplitResult struct {
	Train        []int `json:"train"`
	Val          []int `json:"val"`
	ValMalignant int   `json:"val_malignant"`
}

func validateSplit(p *SplitParams) error {
	n := float64(len(table))
	if err := inRange("fraction", p.Fraction, 0.1, 0.9); err != nil {
		return err
	}
	if k := math.Round(n * p.Fraction); k < 1 || k > n-1 {
		return bad("fraction", "leaves an empty part")
	}
	return nil
}

func runSplit(p SplitParams) any {
	k := int(math.Round(float64(len(table)) * p.Fraction))
	perm := rand.New(rand.NewPCG(uint64(p.Seed), 0)).Perm(len(table))
	r := SplitResult{Val: slices.Clone(perm[:k]), Train: slices.Clone(perm[k:])}
	slices.Sort(r.Val)
	slices.Sort(r.Train)
	for _, i := range r.Val {
		r.ValMalignant += tableLabel[i]
	}
	return r
}
