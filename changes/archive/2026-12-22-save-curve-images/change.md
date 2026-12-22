# Change: save-curve-images

## Why

The learning curves exist only in a window: they are lost when it closes and never seen on a computer without a graphical display. The owner asked for files named `<now>_<visualization_name>.<file_extension>`.

## Capability & scope

- **Capability:** `mlp` (existing)
- **Also changed:** `README.md` and `mlp/README.md` describe the files; `.gitignore` ignores them; ADR-0010 records why the window was removed; `mlp/defence.ipynb` becomes the main defense tool: it runs the three phases live, shows the two saved curves, derives the output gradient, works one full cycle on a tiny network, tests ten other splits, and has a requirement checklist; simulator lessons T19 and T24 describe the saved files, in English and Thai (ADR-0009), and T24 also the per-row output of `predict`. No simulator requirement changes.
- **Out of scope:** other image formats, an output-folder option, Jupyter in `mlp/requirements.txt` (part of it is compiled on Python 3.15; a failed build would also block numpy).
- **Open questions:** none.
- **Approval:** on 2026-12-22 the repository owner chose "save only" from the written proposal, after being told that the subject PDF (IV.3) asks for the graphs to be displayed, and then asked for everything reported to be fixed, simulator lessons and notebook included.

## Spec delta

### ADDED

None.

### MODIFIED

### R-mlp-04: Train with backpropagation and gradient descent

Index: training, backpropagation, gradient descent, epoch, loss, accuracy, curves, plot file, saved model

`mlp.py train` learns on the training file by mini-batch gradient descent on categorical cross-entropy (`--loss`, `--epochs`, `--batch_size`, `--learning_rate`, `--seed`), reports both sets each epoch, saves the model and saves two curves as images.

- **R-mlp-04.a** [verified] WHEN weights are computed by backpropagation THEN every gradient matches a finite-difference estimate within 1e-5 relative error on a small network.
  Test: `mlp/tests/test_mlp.py::test_backprop_matches_finite_differences`
- **R-mlp-04.b** [verified] WHEN training runs with the defaults on the provided dataset THEN the final training loss is below the first epoch's loss and validation accuracy is at least 0.95.
  Test: `mlp/tests/test_mlp.py::test_default_training_learns_dataset`
- **R-mlp-04.c** [verified] WHEN each epoch ends THEN one line `epoch NN/TOTAL - loss: X - acc: X - val_loss: X - val_acc: X` is printed, after one line each with the training and validation shapes.
  Test: `mlp/tests/test_mlp.py::test_epoch_lines_format`
- **R-mlp-04.d** [verified] WHEN training ends THEN the model (topology, weights, biases, normalization) is saved to `--model` (default `saved_model.npy`) and its path is printed; with `--no-plot` the loss and accuracy curves are not drawn, otherwise both are.
  Test: `mlp/tests/test_mlp.py::test_model_saved_and_plots_optional`
- **R-mlp-04.e** [verified] WHEN the same seed and arguments are used twice THEN the saved weights are identical.
  Test: `mlp/tests/test_mlp.py::test_same_seed_same_weights`
- **R-mlp-04.f** [verified] WHEN `--loss categoricalCrossentropy` is given THEN training gives the same model as when `--loss` is omitted; WHEN `--loss` has any other value THEN `train` exits non-zero with a message naming the value and saves no model.
  Test: `mlp/tests/test_mlp.py::test_loss_flag_accepts_only_categorical_crossentropy`
- **R-mlp-04.g** [verified] WHEN training ends without `--no-plot` THEN each curve is saved in the current directory as `<now>_loss.png` and `<now>_accuracy.png`, with the same local time `YYYYMMDD-HHMMSS` as `<now>`, each name is printed and no window opens; with `--no-plot` no image is saved.
  Test: `mlp/tests/test_mlp.py::test_curves_saved_as_timestamped_files_without_window`

### REMOVED

None.

## Gates

| Gate | Reviewer | Date | Commit | Result |
|---|---|---|---|---|
| Thai, first run | `openrouter/deepseek/deepseek-v4.1-flash-1214`, fresh context, only the English source and Thai output of the 5 changed texts | 2026-12-22 | `2f6df17` | Approved, one minor note on T19-M01. Fixed, so run again. |
| Thai, final | same | 2026-12-22 | `5a5e0b8` | Approved. Two minor style notes on wording from before this change ("Subject ขอ" in T19, "ค่าตั้งของ network" in T24-M01), not changed and reported to the owner. |

## Checklist

- [x] Tests cite each criterion ID and fail when it is violated.
- [x] All commands in `AGENTS.md` pass.
- [x] Delta merged, folder archived, `sh scripts/sdd-check.sh` passes.

## Handoff

- **Current step:** archived; Thai gate approved; next is the pull request, then CI and the merge
- **Last passing check:** all `AGENTS.md` commands (pytest mlp 22 passed, vitest 78 passed, e2e 5 passed); a real `train` run saved both images and exited without a window; the notebook ran from start to end with `jupyter nbconvert --execute`
- **Blockers / gotchas:** none
