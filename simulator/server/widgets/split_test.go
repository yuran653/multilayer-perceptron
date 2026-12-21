package widgets

import (
	"reflect"
	"slices"
	"testing"
)

// R-sim-widgets-05.g
func TestSplitSeed(t *testing.T) {
	res, err := RunByID("split-seed", []byte(`{"seed":5,"fraction":0.25}`))
	if err != nil {
		t.Fatal(err)
	}
	r := res.(SplitResult)
	if len(r.Val) != 3 || len(r.Train) != 9 {
		t.Errorf("sizes %d/%d", len(r.Train), len(r.Val))
	}
	all := slices.Sorted(slices.Values(append(slices.Clone(r.Train), r.Val...)))
	if !reflect.DeepEqual(all, []int{0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11}) {
		t.Errorf("train and val are not a partition: %v", all)
	}
	again, _ := RunByID("split-seed", []byte(`{"seed":5,"fraction":0.25}`))
	other, _ := RunByID("split-seed", []byte(`{"seed":6,"fraction":0.25}`))
	if !reflect.DeepEqual(res, again) || reflect.DeepEqual(res, other) {
		t.Error("seed must determine the split")
	}
	if res, _ := RunByID("split-seed", []byte(`{"seed":1,"fraction":0.5}`)); len(res.(SplitResult).Val) != 6 {
		t.Error("fraction 0.5 should give 6 validation rows")
	}
}
