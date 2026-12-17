# Change: harden-mlp-args

## Why

An evaluator run found that `train` accepts `--epochs 0`, `--batch_size 0` and a non-positive learning rate: it saves an untrained model or crashes with a cryptic message. Same review also fixed, against existing criteria: non-finite features (R-mlp-01.c), `--model` without `.npy` saved elsewhere than printed (R-mlp-04.d), and the R-mlp-04.b test now compares the first and last epoch.

## Capability & scope

- **Capability:** `mlp` (existing)
- **Out of scope:** everything else.
- **Open questions:** none. Approved by the user's delegation to the model reviewer (evaluation report, Opus high effort, 2026-12-17).

## Spec delta

### ADDED

### R-mlp-07: Reject invalid training arguments

Index: epochs, batch size, learning rate, invalid argument, validation

`train` refuses values that cannot train a model.

- **R-mlp-07.a** [verified] WHEN `--epochs` or `--batch_size` is below 1, or `--learning_rate` is not a positive number THEN `train` exits non-zero with a message and saves no model.
  Test: `mlp/tests/test_mlp.py::test_bad_training_arguments_exit_nonzero`

### MODIFIED

None.

### REMOVED

None.

## Checklist

- [x] Tests cite each criterion ID and fail when it is violated.
- [x] All commands in `AGENTS.md` pass.
- [x] Delta merged, folder archived, `sh scripts/sdd-check.sh` passes.

## Handoff

- **Current step:** archived
- **Last passing check:** pytest mlp 18 passed
- **Blockers / gotchas:** none
