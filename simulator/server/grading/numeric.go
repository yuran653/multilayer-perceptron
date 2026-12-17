// Package grading decides whether quiz answers are correct.
package grading

import (
	"errors"
	"math/big"
	"regexp"
	"strings"
)

// ErrNotANumber is returned for a numeric answer that is not a plain decimal.
var ErrNotANumber = errors.New("not a number")

// Plain decimals only: no exponent, so user input cannot ask big.Rat for a huge power of ten.
var decimal = regexp.MustCompile(`^[+-]?(\d+\.?\d*|\.\d+)$`)

// ParseDecimal parses a plain decimal such as "-0.045" and returns its value and the
// tolerance of its text: half a unit of its last decimal (design.md, content contract).
func ParseDecimal(s string) (value, tolerance *big.Rat, err error) {
	s = strings.TrimSpace(s)
	if len(s) > 40 || !decimal.MatchString(s) {
		return nil, nil, ErrNotANumber
	}
	value, ok := new(big.Rat).SetString(s)
	if !ok {
		return nil, nil, ErrNotANumber
	}
	d := 0
	if i := strings.IndexByte(s, '.'); i >= 0 {
		d = len(s) - i - 1
	}
	ten := new(big.Int).Exp(big.NewInt(10), big.NewInt(int64(d)), nil)
	tolerance = new(big.Rat).SetFrac(big.NewInt(1), ten.Mul(ten, big.NewInt(2)))
	return value, tolerance, nil
}

// Numeric reports whether user is within the tolerance of the stored answer text,
// compared exactly: |user - answer| <= 1 / (2 x 10^d).
func Numeric(user, answer string) (bool, error) {
	want, tol, err := ParseDecimal(answer)
	if err != nil {
		return false, errors.New("stored answer: " + err.Error())
	}
	got, _, err := ParseDecimal(user)
	if err != nil {
		return false, err
	}
	diff := new(big.Rat).Sub(got, want)
	return diff.Abs(diff).Cmp(tol) <= 0, nil
}
