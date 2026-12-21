# Proposal: add-client-widgets

Change 3 of 4. Needs change 2 archived first.

## Why

Most topics beyond T12 have no interactive widget; four have only static figures. Learners should be able to move a slider and see activation curves, softmax, BCE clipping, learning curves, fits, thresholds and learning-rate steps.

## What changes

Seven new lesson widgets, computed in the browser from pure, tested functions (hand-rolled SVG, labels in EN and TH, animated under full motion):

| Widget id | Topic | Where | What the user does |
|---|---|---|---|
| `activation-explorer` | T06, T15 | inline block | slides z; sees f(z) and f'(z) for sigmoid, tanh, ReLU; flat tails show vanishing gradients |
| `softmax-lab` | T09 | inline block | sets logits; compares naive and max-shifted softmax, sees overflow at large logits |
| `bce-curve` | T10 (inline), T23 (inline) | inline block | slides p; sees -log p and the 1e-12 clip at 0 and 1 |
| `learning-curves` | T19, T28 | side panel | slides the epoch; sees train and validation loss, best epoch and early-stopping point |
| `fit-lab` | T20 | side panel | slides polynomial degree; sees under-, good and over-fit and train/validation error |
| `threshold-lab` | T21 | side panel | slides the decision threshold; sees counts, precision, recall, F1 |
| `gd-lab` | T12, T22 | inline block | sets learning rate and start; steps or plays gradient descent on a bowl |

Rule used: where a topic already has a side-panel widget the new one is an inline lesson block; otherwise it is the panel widget.

## Capabilities affected

| Capability | New or existing | Delta |
|---|---|---|
| sim-widgets | existing | `specs/sim-widgets/spec.md` |

## Out of scope

- Server-computed widgets (change 4). The static figures of R-sim-route-04 stay unchanged.
- The data in these widgets is generated, labeled "illustrative", not the Wisconsin dataset.

## Decisions checked

ADR-0008: hand-rolled SVG, no chart or animation library, tokens only. R-sim-widgets-03.a ("computes none itself") is scoped to the three network widgets, because these explorers compute their own illustrative curves from tested pure functions.

## Open questions

- None.
