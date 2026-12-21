package widgets

import "math/rand/v2"

type MinibatchParams struct {
	N         int   `json:"n"`
	BatchSize int   `json:"batch_size"`
	Epochs    int   `json:"epochs"`
	Seed      int64 `json:"seed"`
}

type MinibatchResult struct {
	BatchesPerEpoch int     `json:"batches_per_epoch"`
	LastBatchSize   int     `json:"last_batch_size"`
	Updates         int     `json:"updates"`
	FirstEpoch      [][]int `json:"first_epoch"`
}

func validateMinibatch(p *MinibatchParams) error {
	if err := intRange("n", p.N, 1, 1000); err != nil {
		return err
	}
	if err := intRange("batch_size", p.BatchSize, 1, p.N); err != nil {
		return err
	}
	return intRange("epochs", p.Epochs, 1, 100)
}

func runMinibatch(p MinibatchParams) any {
	per := (p.N + p.BatchSize - 1) / p.BatchSize
	perm := rand.New(rand.NewPCG(uint64(p.Seed), 0)).Perm(p.N)
	var batches [][]int
	for i := 0; i < p.N; i += p.BatchSize {
		batches = append(batches, perm[i:min(i+p.BatchSize, p.N)])
	}
	return MinibatchResult{per, p.N - p.BatchSize*(per-1), p.Epochs * per, batches}
}
