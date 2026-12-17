# Design: build-mlp

## Approach

Plain numpy. Layers hold `W` (in, out) and `b`; forward caches activations; backward applies the chain rule layer by layer; softmax + cross-entropy gives `dZ = p - y` at the output. Initializer: He-uniform on every layer (limit `sqrt(6/fan_in)`), biases 0. Mini-batch SGD, reshuffled each epoch with the seeded `np.random.default_rng`. Softmax subtracts the row max; log-loss clips probabilities at 1e-12. One `argparse` entry point with three subparsers.

## Modules and files touched

| Module | Files | Change |
|---|---|---|
| mlp | `mlp/mlp.py` | CLI: subcommands, argument validation, per-epoch printing, plotting |
| mlp | `mlp/data.py` | CSV read and validation, split, standardization, label encoding |
| mlp | `mlp/network.py` | layers, activations, softmax, losses, forward, backward, SGD, save/load |
| mlp | `mlp/tests/` | pytest tests |
| mlp | `mlp/requirements.txt`, `.gitignore` | numpy, matplotlib, pytest; `.venv` ignored (already listed) |
| mlp | `mlp/README.md` | usage, three commands |
| docs | `AGENTS.md`, `docs/architecture.md`, `specs/INDEX.md` | Python test command; path no longer "not yet created"; mlp row |

New modules or dependencies between modules: none. `docs/architecture.md` only drops "not yet created".

## Contracts and data

Input CSV: no header, `id,label,f1..f30`. Split outputs keep that format so `predict` reads either file. Model: a dict saved with `np.save(..., allow_pickle=True)` as `.npy` (subject's format). Fixed 2-class output; label order is [B, M].

## Alternatives rejected

| Alternative | Why rejected |
|---|---|
| `.npz` / JSON model | The subject's example saves `.npy`. |
| Single output neuron with sigmoid | Subject asks for softmax on a 2-neuron output. |
| Writing the split into a different seed per run | Subject wants repeatable results. |

Decision record needed: no.

## Verification

Tests in `mlp/tests/test_mlp.py`, run with `.venv/bin/python -m pytest mlp`.

| Criterion | Test |
|---|---|
| R-mlp-01.a | `mlp/tests/test_mlp.py::test_split_partitions_rows` |
| R-mlp-01.b | `mlp/tests/test_mlp.py::test_split_is_repeatable_per_seed` |
| R-mlp-01.c | `mlp/tests/test_mlp.py::test_split_rejects_bad_input` |
| R-mlp-02.a | `mlp/tests/test_mlp.py::test_training_features_are_standardized` |
| R-mlp-02.b | `mlp/tests/test_mlp.py::test_validation_uses_training_statistics` |
| R-mlp-03.a | `mlp/tests/test_mlp.py::test_default_has_two_hidden_layers` |
| R-mlp-03.b | `mlp/tests/test_mlp.py::test_softmax_is_distribution_without_overflow` |
| R-mlp-03.c | `mlp/tests/test_mlp.py::test_bad_layer_sizes_exit_nonzero` |
| R-mlp-04.a | `mlp/tests/test_mlp.py::test_backprop_matches_finite_differences` |
| R-mlp-04.b | `mlp/tests/test_mlp.py::test_default_training_learns_dataset` |
| R-mlp-04.c | `mlp/tests/test_mlp.py::test_epoch_lines_format` |
| R-mlp-04.d | `mlp/tests/test_mlp.py::test_model_saved_and_plots_optional` |
| R-mlp-04.e | `mlp/tests/test_mlp.py::test_same_seed_same_weights` |
| R-mlp-05.a | `mlp/tests/test_mlp.py::test_binary_cross_entropy_value_and_saturation` |
| R-mlp-05.b | `mlp/tests/test_mlp.py::test_predict_rejects_bad_model` |
| R-mlp-05.c | `mlp/tests/test_mlp.py::test_predict_matches_last_val_acc` |
| R-mlp-06.a | `mlp/tests/test_mlp.py::test_imports_are_allowlisted` |

## Risks

- The `.npy` model is loaded with pickle: loading an untrusted file can run code. Contained by documenting it; the model is the user's own output.
- R-mlp-04.b depends on the dataset and defaults reaching 95%: checked before approval of archive, defaults tuned only if they fall short.
