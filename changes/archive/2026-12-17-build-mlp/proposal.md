# Proposal: build-mlp

## Why

The subject's mandatory part (`SUBJECT.md`) is not started: `mlp/` holds only `data/data.csv` (569 rows, 32 columns: ID, M/B label, 30 features, no header). The simulator that teaches it is done.

## What changes

A Python CLI, `python mlp/mlp.py <split|train|predict>`:

- `split`: reads the raw CSV, writes `data_training.csv` and `data_validation.csv` (80/20, seeded shuffle).
- `train`: normalizes, trains a from-scratch MLP (default two hidden layers of 24, sigmoid, softmax output, categorical cross-entropy, mini-batch SGD with backpropagation), prints `loss`, `val_loss`, `acc`, `val_acc` per epoch, shows the loss and accuracy curves, saves `saved_model.npy`.
- `predict`: loads the model and a CSV, prints binary cross-entropy and accuracy.

Defaults: batch 8, learning rate 0.0314, 84 epochs, seed 42. All overridable by flag.

## Capabilities affected

| Capability | New or existing | Delta |
|---|---|---|
| mlp | new | `specs/mlp/spec.md` |

New capability: `mlp` - the subject's split/train/predict program has no spec; ruled out: `sim-widgets` (it only displays a 2-3-2 teaching network inside the simulator, and ADR-0002 forbids coupling), `sim-practice`, `sim-route`, `sim-accounts` (simulator concerns).

## Out of scope

- Every bonus item of `SUBJECT.md` ch. V: other optimizers, multi-model curves, metric history files, early stopping, extra metrics.
- Any use of `simulator/` by `mlp/` (ADR-0002).
- A dependency-boundary tool: `mlp/` has no sibling module to import.

## Decisions checked

ADR-0001 (stdlib, numpy, matplotlib only; no numerical-gradient or autodiff in `mlp/`) and ADR-0002 (no `mlp`/`simulator` coupling) apply and are followed. No other "Do not" line bears on this.

## Open questions

None. Approved scope: one entry point with subcommands, defaults above, tests with pytest, `mlp/requirements.txt`, git-ignored `.venv/`.
