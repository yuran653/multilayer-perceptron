# Change: sync-subject-pdf-loss-flag

## Why

The official subject PDF is the source of truth for the defense. Its example command passes `--loss categoricalCrossentropy`, which `train` rejected as an unrecognized argument, and `SUBJECT.md` had drifted from the PDF (reversed layer sizes in I.2, an invented sentence in IV.3, missing links and figure captions).

## Capability & scope

- **Capability:** `mlp` (existing)
- **Also changed, documentation only:** `SUBJECT.md` matched to the PDF; `mlp/README.md` and `mlp/defence.ipynb` state that weights are stored as (previous, next), the transpose of the PDF's (next, previous).
- **Out of scope:** the weight layout in the code (the owner keeps it), any other loss, bonus features, `simulator/`.
- **Open questions:** none.
- **Approval:** the repository owner approved this exact change on 2026-12-22, including the branch, the pull request and its merge into `main` once checks pass.

## Spec delta

### ADDED

None.

### MODIFIED

### R-mlp-04: Train with backpropagation and gradient descent

Index: training, backpropagation, gradient descent, epoch, loss, accuracy, curves, saved model

`mlp.py train` learns on the training file by mini-batch gradient descent on categorical cross-entropy (`--loss`, `--epochs`, `--batch_size`, `--learning_rate`, `--seed`), reports both sets each epoch, plots two curves and saves the model.

- **R-mlp-04.a** [verified] WHEN weights are computed by backpropagation THEN every gradient matches a finite-difference estimate within 1e-5 relative error on a small network.
  Test: `mlp/tests/test_mlp.py::test_backprop_matches_finite_differences`
- **R-mlp-04.b** [verified] WHEN training runs with the defaults on the provided dataset THEN the final training loss is below the first epoch's loss and validation accuracy is at least 0.95.
  Test: `mlp/tests/test_mlp.py::test_default_training_learns_dataset`
- **R-mlp-04.c** [verified] WHEN each epoch ends THEN one line `epoch NN/TOTAL - loss: X - acc: X - val_loss: X - val_acc: X` is printed, after one line each with the training and validation shapes.
  Test: `mlp/tests/test_mlp.py::test_epoch_lines_format`
- **R-mlp-04.d** [verified] WHEN training ends THEN the model (topology, weights, biases, normalization) is saved to `--model` (default `saved_model.npy`) and its path is printed; with `--no-plot` the loss and accuracy curves are not displayed, otherwise both are.
  Test: `mlp/tests/test_mlp.py::test_model_saved_and_plots_optional`
- **R-mlp-04.e** [verified] WHEN the same seed and arguments are used twice THEN the saved weights are identical.
  Test: `mlp/tests/test_mlp.py::test_same_seed_same_weights`
- **R-mlp-04.f** [verified] WHEN `--loss categoricalCrossentropy` is given THEN training gives the same model as when `--loss` is omitted; WHEN `--loss` has any other value THEN `train` exits non-zero with a message naming the value and saves no model.
  Test: `mlp/tests/test_mlp.py::test_loss_flag_accepts_only_categorical_crossentropy`

### REMOVED

None.

## Checklist

- [x] Tests cite each criterion ID and fail when it is violated.
- [x] All commands in `AGENTS.md` pass.
- [x] Delta merged, folder archived, `sh scripts/sdd-check.sh` passes.

## Handoff

- **Current step:** archived
- **Last passing check:** all `AGENTS.md` commands (pytest mlp 19 passed, e2e 3 passed); `train` curve window viewed, final values match the printed ones
- **Blockers / gotchas:** none
