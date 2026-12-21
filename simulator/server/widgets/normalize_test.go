package widgets

import (
	"math"
	"testing"
)

// R-sim-widgets-05.f
func TestNormalizeFitOnTrain(t *testing.T) {
	res, err := RunByID("normalize", []byte(`{"fit_on":"train"}`))
	if err != nil {
		t.Fatal(err)
	}
	r := res.(NormalizeResult)
	for f := range r.Features {
		if math.Abs(r.TrainMeanAft[f]) > 1e-12 || math.Abs(r.TrainStdAft[f]-1) > 1e-12 {
			t.Errorf("%s: train mean %v std %v", r.Features[f], r.TrainMeanAft[f], r.TrainStdAft[f])
		}
		m, s := meanStd(pick(r.TrainIdx), f)
		if r.Mean[f] != m || r.Std[f] != s {
			t.Errorf("%s: statistics are not the training ones", r.Features[f])
		}
		if want := (table[r.ValIdx[0]][f] - m) / s; math.Abs(r.Val[0][f]-want) > 1e-12 {
			t.Errorf("%s: validation row not scaled with train statistics", r.Features[f])
		}
	}
	if r.Leak {
		t.Error("fit on train must not flag a leak")
	}
	all, _ := RunByID("normalize", []byte(`{"fit_on":"all"}`))
	if !all.(NormalizeResult).Leak {
		t.Error("fit on all must flag the leak")
	}
}
