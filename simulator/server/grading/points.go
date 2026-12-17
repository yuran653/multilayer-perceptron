package grading

// Results of a graded attempt.
const (
	Correct = "correct"
	Partial = "partial"
	Wrong   = "wrong"
)

// Result maps rubric points to a result: all true is correct, none true is wrong,
// anything else is partial. No points at all is wrong.
func Result(points []bool) string {
	if len(points) == 0 {
		return Wrong
	}
	n := 0
	for _, p := range points {
		if p {
			n++
		}
	}
	switch n {
	case len(points):
		return Correct
	case 0:
		return Wrong
	}
	return Partial
}
