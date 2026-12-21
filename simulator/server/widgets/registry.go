package widgets

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"slices"
)

// ErrUnknown means no registered widget has the requested id.
var ErrUnknown = errors.New("unknown widget")

// BadParams is a validation failure; the message starts with the field name.
type BadParams struct{ Msg string }

func (e BadParams) Error() string { return e.Msg }

func bad(field, format string, a ...any) error {
	return BadParams{field + ": " + fmt.Sprintf(format, a...)}
}

// runner decodes params into a struct, validates it and computes the result.
type runner struct {
	required []string // JSON keys that must be present; a missing key is an error, not a zero
	run      func(dec *json.Decoder) (any, error)
}

func decode[P any](validate func(*P) error, compute func(P) any) func(*json.Decoder) (any, error) {
	return func(dec *json.Decoder) (any, error) {
		var p P
		if err := dec.Decode(&p); err != nil {
			return nil, BadParams{"body: " + err.Error()}
		}
		if err := validate(&p); err != nil {
			return nil, err
		}
		return compute(p), nil
	}
}

var registry = map[string]runner{
	"optimizer-race": {[]string{"lr", "steps", "start"}, decode(validateRace, runRace)},
	"minibatch":      {[]string{"n", "batch_size", "epochs", "seed"}, decode(validateMinibatch, runMinibatch)},
	"init-lab":       {[]string{"scheme", "fan_in", "hidden", "seed"}, decode(validateInit, runInit)},
	"normalize":      {[]string{"fit_on"}, decode(validateNormalize, runNormalize)},
	"split-seed":     {[]string{"seed", "fraction"}, decode(validateSplit, runSplit)},
}

// IDs lists the registered widget ids, for tests and the catalog.
func IDs() []string {
	ids := make([]string, 0, len(registry))
	for id := range registry {
		ids = append(ids, id)
	}
	slices.Sort(ids)
	return ids
}

// RunByID runs the widget `id` on a JSON body. Errors are ErrUnknown or BadParams.
func RunByID(id string, body []byte) (any, error) {
	r, ok := registry[id]
	if !ok {
		return nil, ErrUnknown
	}
	var keys map[string]json.RawMessage
	if err := json.Unmarshal(body, &keys); err != nil {
		return nil, BadParams{"body: " + err.Error()}
	}
	for _, k := range r.required {
		if _, ok := keys[k]; !ok {
			return nil, bad(k, "is required")
		}
	}
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	res, err := r.run(dec)
	if err != nil {
		return nil, err
	}
	if _, err := dec.Token(); err != io.EOF {
		return nil, BadParams{"body: unexpected data after the JSON value"}
	}
	return res, nil
}

func inRange(field string, v, lo, hi float64) error {
	if !(v >= lo && v <= hi) { // also rejects NaN
		return bad(field, "must be between %g and %g", lo, hi)
	}
	return nil
}

func intRange(field string, v, lo, hi int) error {
	if v < lo || v > hi {
		return bad(field, "must be a whole number from %d to %d", lo, hi)
	}
	return nil
}
