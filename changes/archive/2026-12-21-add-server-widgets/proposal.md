# Proposal: add-server-widgets

Change 4 of 4. Needs change 3 archived first.

## Why

Five topics describe behavior whose numbers should match the training code's definitions: optimizers (T27), mini-batches (T13), weight initialization (T14), normalization (T17) and the seeded split (T18). Like the existing network widgets, their numbers come from Go.

## What changes

Five widgets, each a side-panel widget of its topic, backed by one route `POST /api/widgets/{id}` with JSON parameters:

| Widget id | Topic | The user sets | The widget shows |
|---|---|---|---|
| `optimizer-race` | T27 | learning rate, steps, start point | SGD, momentum and Adam paths and losses on one elongated bowl |
| `minibatch` | T13 | samples, batch_size, epochs, seed | batches per epoch, last batch size, updates in total, first-epoch batches |
| `init-lab` | T14 | scheme (He-uniform, zeros, constant), seed | the 2x3 hidden weights, hidden activations and gradients; whether the units are identical (symmetry) |
| `normalize` | T17 | train size, fit on train or on all rows | mean and std, normalized table, and how far the validation mean is from 0 |
| `split-seed` | T18 | seed, validation fraction | the train and validation row indices and the class counts per side |

The data of `normalize` and `split-seed` is a made-up 12-row, 3-feature table built into the Go code and labeled "illustrative"; no dataset files are shipped.

## Capabilities affected

| Capability | New or existing | Delta |
|---|---|---|
| sim-widgets | existing | `specs/sim-widgets/spec.md` |

## Out of scope

- Changing the three existing endpoints. Using the real Wisconsin data. Any import of `mlp/` (ADR-0002): the formulas are written again in Go.

## Decisions checked

ADR-0002 (simulator never imports `mlp/`), ADR-0007 (loopback only, no change), ADR-0008 (CSS-only animation, tokens). Constitution C-08 does not apply to `simulator/`.

## Open questions

- None.
