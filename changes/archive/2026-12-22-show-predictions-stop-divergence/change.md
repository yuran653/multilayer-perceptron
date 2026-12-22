# Change: show-predictions-stop-divergence

## Why

An evaluation of `mlp/` against the subject PDF found three weak points. `predict` printed only totals, although the PDF asks it to perform a prediction on a given set and then evaluate it. A diverged training saved an unusable model as if it had succeeded, and `predict` then called the file "missing or not a saved model". The root README did not list `--loss`.

## Capability & scope

- **Capability:** `mlp` (existing)
- **Also changed, documentation only:** `README.md` and `mlp/README.md` describe the new output, `README.md` lists `--loss`, and `mlp/defence.ipynb` has the new output of its `predict` cell.
- **Out of scope:** predicting on unlabeled files, bonus features, `simulator/` (its lessons quote the last line of `predict`, which is unchanged).
- **Open questions:** none.
- **Approval:** on 2026-12-22 the repository owner asked for these three weak points to be fixed, which pre-authorizes this Light change.

## Spec delta

### ADDED

None.

### MODIFIED

### R-mlp-05: Predict and evaluate

Index: predict, prediction, binary cross-entropy, evaluate, load model

`mlp.py predict` loads a saved model and a CSV in the dataset format, and prints a prediction for each row, then the binary cross-entropy `E` and the accuracy.

- **R-mlp-05.a** [verified] WHEN predicting on a file THEN `E = -1/N * sum(y*log(p) + (1-y)*log(1-p))` with `p` the malignant probability, computed so a probability of exactly 0 or 1 does not give infinity.
  Test: `mlp/tests/test_mlp.py::test_binary_cross_entropy_value_and_saturation`
- **R-mlp-05.b** [verified] WHEN the model file is missing or not a model THEN it exits non-zero with a message.
  Test: `mlp/tests/test_mlp.py::test_predict_rejects_bad_model`
- **R-mlp-05.c** [verified] WHEN the model trained by R-mlp-04 predicts the validation file THEN accuracy equals the `val_acc` of the last epoch.
  Test: `mlp/tests/test_mlp.py::test_predict_matches_last_val_acc`
- **R-mlp-05.d** [verified] WHEN predicting on a file THEN one line `ID - predicted: M|B - p(M): X - actual: M|B` is printed per row, in file order, and the last line is `binary cross-entropy: X - accuracy: X`.
  Test: `mlp/tests/test_mlp.py::test_predict_prints_each_row`

### R-mlp-07: Reject invalid training arguments

Index: epochs, batch size, learning rate, invalid argument, divergence, nan

`train` refuses values that cannot train a model, before training or as soon as they make it diverge.

- **R-mlp-07.a** [verified] WHEN `--epochs` or `--batch_size` is below 1, or `--learning_rate` is not a finite positive number THEN `train` exits non-zero with a message and saves no model.
  Test: `mlp/tests/test_mlp.py::test_bad_training_arguments_exit_nonzero`
- **R-mlp-07.b** [verified] WHEN a loss, weight or bias is no longer a finite number after an epoch THEN `train` exits non-zero with a message naming the epoch and `--learning_rate`, and an existing model file is left unchanged.
  Test: `mlp/tests/test_mlp.py::test_diverged_training_saves_no_model`

### REMOVED

None.

## Checklist

- [x] Tests cite each criterion ID and fail when it is violated.
- [x] All commands in `AGENTS.md` pass.
- [x] Delta merged, folder archived, `sh scripts/sdd-check.sh` passes.

## Handoff

- **Current step:** archived
- **Last passing check:** all `AGENTS.md` commands (pytest mlp 21 passed, vitest 78 passed, e2e 5 passed); real `split`, `train`, `predict` run printed 114 rows with 2 wrong, matching accuracy 0.9825
- **Blockers / gotchas:** none
