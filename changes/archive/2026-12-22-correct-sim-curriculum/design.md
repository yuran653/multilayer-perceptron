# Design: correct-sim-curriculum

## Approach

- **Content:** `simulator/content/route.yaml` and `topics/T01..T26.yaml` are edited in place; ids are kept. T06-Q08 moves to `T15.yaml` with its id, so its review rows follow it. T27, T28, T15-Q01 and T15-Q02 are deleted. T03-Q07 is new.
- **Numbers:** measured with the owner's program (`split`, `train`, `predict` at their defaults, seed 42) and a script outside the repository that calls its `Network`. The table is below.
- **Class order:** `onehot` in `trace.go`, the label vector in `phases.ts`, the output nodes in `Widget.tsx`. The default network's weights do not change, so W2's first column now feeds B.
- **Golden trace:** recomputed by the owner's `Network.forward`, `gradients` and update rule (numpy), not by the Go code.
- **Removed rows:** `reviewDue` leaves out items without a topic; `mock.load` leaves out attempts on unknown questions, because `Grade` indexes the question of the latest attempt. Progress rows of unknown topics are already never read. No migration: user data is not deleted.
- **Bonus widget:** `optimizer.go`, its test and golden, the registry entry, the React component and its strings are deleted.

## Measured numbers (2026-12-22, numpy, seed 42 unless stated)

| Run | Result |
|---|---|
| Split | 455 training rows (285 B, 170 M), 114 validation rows (72 B, 42 M); 57 updates per epoch, 4788 in 84 |
| Default train (24 24, 84 epochs, batch 8, lr 0.0314) | epoch 1 loss 0.5409 / val 0.5411 / val_acc 0.7193; final 0.0551 / 0.0458 / 0.9825; lowest val_loss 0.0402 at epoch 57 (loss 0.0624) |
| Confusion matrix on validation | TP 41, FN 1, FP 1, TN 71 |
| lr 0.314 | final loss 0.0027, val_loss 0.1086; lowest val_loss 0.0362 at epoch 9; no nan (nor at 3.14) |
| lr 0.00314 | final loss 0.1696, val_loss 0.1519, val_acc 0.9737 |
| batch 64, lr 0.0314 | final loss 0.1307 |
| batch 64, lr 0.2512 | final loss 0.0620 |
| `--layer 2 2` | final loss 0.0617, val_loss 0.0441, val_acc 0.9825 |
| `--layer 500 500` | 267002 parameters; val_loss lowest 0.0350 at epoch 38, final 0.0522; val_acc 0.9737 |
| Untrained loss, 200 seeds | mean 0.81, from 0.56 to 1.79 |
| W1 set to zero | the 24 neurons diverge; val_acc 0.9825 |
| All weights zero | neurons stay identical; every row predicted B, val_acc 0.6316 |
| Delta norms output -> hidden 2 -> hidden 1, untrained, all training rows | initial weights: 19.7, 7.2, 1.9; weights x10: 23.7, 33.3, 34.7 |

The brief's own measurements for batch sizes (0.049, 0.115, 0.048) differ in value, not in conclusion; the lessons print the numbers above.

## Tests

| Criterion | Test |
|---|---|
| R-sim-route-01.a, .c | `catalog_test.go::TestContentValid`, `TestRouteOrder` |
| R-sim-route-04.e | `Figures.test.tsx::confusion matrix opens with the program's validation counts` |
| R-sim-route-05.b | `placement_test.go::TestPlacementAsksWhatBackpropNeeds` |
| R-sim-practice-04.d | `srs_test.go (httpapi)::TestRemovedContentRowsIgnored` |
| R-sim-practice-07.d | `mock_test.go::TestRemovedQuestionIgnored` |
| R-sim-widgets-01.d, .e | `trace_test.go::TestGoldenTrace`, `TestClassOrderAndClip` |
| R-sim-widgets-03.g | `Widget.test.tsx::output neurons are benign then malignant` |
| R-sim-widgets-04.a, 05.i | `catalog_test.go::TestExplorerWidgetsPlaced`, `TestWidgetIdsKnown` |
| R-sim-widgets-05.a | `widgets_test.go::TestWidgetRegistryRoute` |
| R-sim-widgets-05.j | `ServerWidgets.test.tsx::init lab says when identical units stay identical` |

Statements about theory, the subject and the program are checked by a fresh-context review of the final English; the Thai by the gate of ADR-0003.

## Alternatives rejected

- Deleting rows of removed items with a migration: destroys user data for no gain.
- Changing the program's W layout to the subject's (next, previous): the owner keeps rows as examples; the lessons teach both layouts instead.
