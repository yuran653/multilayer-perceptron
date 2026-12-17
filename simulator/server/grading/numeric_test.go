package grading

import (
	"errors"
	"testing"
)

// R-sim-practice-02.a: tolerance is half a unit of the stored answer's last decimal, exact.
func TestNumericTolerance(t *testing.T) {
	cases := []struct {
		answer, user string
		want         bool
	}{
		{"-0.045", "-0.0454", true},
		{"-0.045", "-0.0455", true}, // the bound is inclusive and exact
		{"-0.045", "-0.0456", false},
		{"-0.045", "-0.0445", true},
		{"-0.045", "-0.0444", false},
		{"2.4", "2.44", true},
		{"2.4", "2.45", true},
		{"2.4", "2.46", false},
		{"2.4", " 2.35 ", true},
		{"3", "3.5", true},
		{"3", "3.51", false},
		{"0.290", "0.29", true},
		{"0.290", "0.2906", false},
	}
	for _, c := range cases {
		got, err := Numeric(c.user, c.answer)
		if err != nil || got != c.want {
			t.Errorf("Numeric(%q, %q) = %v, %v; want %v", c.user, c.answer, got, err, c.want)
		}
	}
}

// R-sim-practice-02.b: text that is not a number is rejected with "not a number".
func TestNumericRejectsNonNumber(t *testing.T) {
	for _, s := range []string{"", "abc", "1,5", "1e3", "0x10", "1/2", "--1", ".", "NaN", "Inf"} {
		if _, err := Numeric(s, "1.5"); !errors.Is(err, ErrNotANumber) || err.Error() != "not a number" {
			t.Errorf("Numeric(%q) error = %v; want not a number", s, err)
		}
	}
}
