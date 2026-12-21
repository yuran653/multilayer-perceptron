package widgets

import (
	"reflect"
	"slices"
	"testing"
)

// R-sim-widgets-05.d
func TestMinibatchCounts(t *testing.T) {
	body := `{"n":10,"batch_size":4,"epochs":3,"seed":7}`
	res, err := RunByID("minibatch", []byte(body))
	if err != nil {
		t.Fatal(err)
	}
	r := res.(MinibatchResult)
	if r.BatchesPerEpoch != 3 || r.LastBatchSize != 2 || r.Updates != 9 {
		t.Errorf("got %+v", r)
	}
	var all []int
	for _, b := range r.FirstEpoch {
		all = append(all, b...)
	}
	slices.Sort(all)
	if !reflect.DeepEqual(all, []int{0, 1, 2, 3, 4, 5, 6, 7, 8, 9}) || len(r.FirstEpoch[2]) != 2 {
		t.Errorf("batches %v", r.FirstEpoch)
	}
	again, _ := RunByID("minibatch", []byte(body))
	if !reflect.DeepEqual(res, again) {
		t.Error("same seed gave different batches")
	}
	if res, _ := RunByID("minibatch", []byte(`{"n":8,"batch_size":8,"epochs":1,"seed":0}`)); res.(MinibatchResult).LastBatchSize != 8 {
		t.Error("full batch: last batch must hold all samples")
	}
}
