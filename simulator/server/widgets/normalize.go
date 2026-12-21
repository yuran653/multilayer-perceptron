package widgets

import "math"

type NormalizeParams struct {
	FitOn string `json:"fit_on"` // train | all
}

type NormalizeResult struct {
	Features     []string    `json:"features"`
	TrainIdx     []int       `json:"train_idx"`
	ValIdx       []int       `json:"val_idx"`
	Mean         []float64   `json:"mean"`
	Std          []float64   `json:"std"` // population std (divide by n)
	Train        [][]float64 `json:"train"`
	Val          [][]float64 `json:"val"`
	TrainMeanAft []float64   `json:"train_mean_after"`
	TrainStdAft  []float64   `json:"train_std_after"`
	Leak         bool        `json:"leak"`
}

func validateNormalize(p *NormalizeParams) error {
	if p.FitOn != "train" && p.FitOn != "all" {
		return bad("fit_on", "must be train or all")
	}
	return nil
}

func meanStd(rows [][]float64, f int) (m, s float64) {
	for _, r := range rows {
		m += r[f]
	}
	m /= float64(len(rows))
	for _, r := range rows {
		s += (r[f] - m) * (r[f] - m)
	}
	return m, math.Sqrt(s / float64(len(rows)))
}

// Fixed split: rows 0-1 and 6-7 are validation, so both classes appear in each part.
func fixedSplit() (train, val []int) {
	for i := range table {
		if i == 0 || i == 1 || i == 6 || i == 7 {
			val = append(val, i)
		} else {
			train = append(train, i)
		}
	}
	return
}

func pick(idx []int) [][]float64 {
	out := make([][]float64, len(idx))
	for k, i := range idx {
		out[k] = table[i]
	}
	return out
}

func runNormalize(p NormalizeParams) any {
	tr, va := fixedSplit()
	trainRows, valRows := pick(tr), pick(va)
	fit := trainRows
	if p.FitOn == "all" {
		fit = table
	}
	r := NormalizeResult{Features: featureNames, TrainIdx: tr, ValIdx: va, Leak: p.FitOn == "all"}
	for f := range featureNames {
		m, s := meanStd(fit, f)
		r.Mean, r.Std = append(r.Mean, m), append(r.Std, s)
	}
	z := func(rows [][]float64) [][]float64 {
		out := make([][]float64, len(rows))
		for k, row := range rows {
			out[k] = make([]float64, len(row))
			for f, v := range row {
				out[k][f] = (v - r.Mean[f]) / r.Std[f]
			}
		}
		return out
	}
	r.Train, r.Val = z(trainRows), z(valRows)
	for f := range featureNames {
		m, s := meanStd(r.Train, f)
		r.TrainMeanAft, r.TrainStdAft = append(r.TrainMeanAft, m), append(r.TrainStdAft, s)
	}
	return r
}
