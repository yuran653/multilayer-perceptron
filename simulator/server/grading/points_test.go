package grading

import "testing"

// R-sim-practice-03.b: all true is correct, none true is wrong, anything else partial; no
// points at all is wrong.
func TestPointsToResult(t *testing.T) {
	cases := []struct {
		points []bool
		want   string
	}{
		{[]bool{true, true}, Correct},
		{[]bool{true, true, true, true, true}, Correct},
		{[]bool{false, false}, Wrong},
		{[]bool{true, false}, Partial},
		{[]bool{false, true, true}, Partial},
		{[]bool{}, Wrong},
		{nil, Wrong},
	}
	for _, c := range cases {
		if got := Result(c.points); got != c.want {
			t.Errorf("Result(%v) = %s; want %s", c.points, got, c.want)
		}
	}
}
