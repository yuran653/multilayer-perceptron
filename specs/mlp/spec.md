# Capability: mlp

> Current behavior. Changed only by archiving a change or by `/compact-spec`.

## Purpose

The subject's multilayer perceptron: a student or evaluator splits the Wisconsin breast-cancer dataset, trains a from-scratch network to classify malignant or benign, and predicts with the saved model.

## Requirements

### R-mlp-01: Split the dataset

Index: split, train validation, seed, separate dataset

`mlp.py split` writes two CSV files, one for training and one for validation, from the raw dataset.

- **R-mlp-01.a** [verified] WHEN `split` runs on a valid dataset THEN the two files are disjoint, together contain every row once, and the validation share is 20% rounded (`--ratio` overrides).
  Test: `mlp/tests/test_mlp.py::test_split_partitions_rows`
- **R-mlp-01.b** [verified] WHEN `split` runs twice with the same seed THEN both outputs are identical; with another seed the row order differs.
  Test: `mlp/tests/test_mlp.py::test_split_is_repeatable_per_seed`
- **R-mlp-01.c** [verified] WHEN the input file is missing, a row lacks 32 columns, a feature is not a finite number, a label is not M or B, or the split would leave either file empty THEN it exits non-zero with a message naming the problem and writes nothing.
  Test: `mlp/tests/test_mlp.py::test_split_rejects_bad_input`

### R-mlp-02: Preprocess features and labels

Index: normalize, standardize, preprocessing, label, M B

Training drops the ID column, maps M to 1 and B to 0, and standardizes each feature to zero mean and unit variance using the training rows only. The means and deviations are saved with the model and reused by `predict`.

- **R-mlp-02.a** [verified] WHEN training data is preprocessed THEN each training feature has mean 0 and standard deviation 1 (a constant feature stays finite).
  Test: `mlp/tests/test_mlp.py::test_training_features_are_standardized`
- **R-mlp-02.b** [verified] WHEN validation or prediction data is preprocessed THEN it uses the saved training means and deviations, never its own.
  Test: `mlp/tests/test_mlp.py::test_validation_uses_training_statistics`

### R-mlp-03: Configurable network with softmax output

Index: layers, hidden layer, softmax, activation, topology

The network has an input layer, one or more hidden layers whose sizes come from `--layer` (default `24 24`), and a 2-neuron softmax output.

- **R-mlp-03.a** [verified] WHEN `--layer` is omitted THEN the network has two hidden layers.
  Test: `mlp/tests/test_mlp.py::test_default_has_two_hidden_layers`
- **R-mlp-03.b** [verified] WHEN any input is propagated forward THEN each output row is a probability distribution (non-negative, sums to 1) and nothing overflows for large inputs.
  Test: `mlp/tests/test_mlp.py::test_softmax_is_distribution_without_overflow`
- **R-mlp-03.c** [verified] WHEN `--layer` has a non-positive size or a non-integer THEN it exits non-zero with a message.
  Test: `mlp/tests/test_mlp.py::test_bad_layer_sizes_exit_nonzero`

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

### R-mlp-06: Library allowlist

Index: allowlist, numpy, matplotlib, libraries, from scratch

Code in `mlp/` imports only the standard library, numpy and matplotlib (ADR-0001, constitution C-08).

- **R-mlp-06.a** [verified] WHEN any source file under `mlp/` is parsed THEN every import is standard library, `numpy`, `matplotlib` or a module of `mlp/` itself.
  Test: `mlp/tests/test_mlp.py::test_imports_are_allowlisted`

### R-mlp-07: Reject invalid training arguments

Index: epochs, batch size, learning rate, invalid argument, divergence, nan

`train` refuses values that cannot train a model, before training or as soon as they make it diverge.

- **R-mlp-07.a** [verified] WHEN `--epochs` or `--batch_size` is below 1, or `--learning_rate` is not a finite positive number THEN `train` exits non-zero with a message and saves no model.
  Test: `mlp/tests/test_mlp.py::test_bad_training_arguments_exit_nonzero`
- **R-mlp-07.b** [verified] WHEN a loss, weight or bias is no longer a finite number after an epoch THEN `train` exits non-zero with a message naming the epoch and `--learning_rate`, and an existing model file is left unchanged.
  Test: `mlp/tests/test_mlp.py::test_diverged_training_saves_no_model`
