# Delta: mlp

## ADDED

### R-mlp-01: Split the dataset

Index: split, train validation, seed, separate dataset

`mlp.py split` writes two CSV files, one for training and one for validation, from the raw dataset.

- **R-mlp-01.a** WHEN `split` runs on a valid dataset THEN the two files are disjoint, together contain every row once, and the validation share is 20% rounded (`--ratio` overrides).
- **R-mlp-01.b** WHEN `split` runs twice with the same seed THEN both outputs are identical; with another seed the row order differs.
- **R-mlp-01.c** WHEN the input file is missing, a row lacks 32 columns, a feature is not a number, or a label is not M or B THEN it exits non-zero with a message naming the problem and writes nothing.

### R-mlp-02: Preprocess features and labels

Index: normalize, standardize, preprocessing, label, M B

Training drops the ID column, maps M to 1 and B to 0, and standardizes each feature to zero mean and unit variance using the training rows only. The means and deviations are saved with the model and reused by `predict`.

- **R-mlp-02.a** WHEN training data is preprocessed THEN each training feature has mean 0 and standard deviation 1 (a constant feature stays finite).
- **R-mlp-02.b** WHEN validation or prediction data is preprocessed THEN it uses the saved training means and deviations, never its own.

### R-mlp-03: Configurable network with softmax output

Index: layers, hidden layer, softmax, activation, topology

The network has an input layer, one or more hidden layers whose sizes come from `--layer` (default `24 24`), and a 2-neuron softmax output.

- **R-mlp-03.a** WHEN `--layer` is omitted THEN the network has two hidden layers.
- **R-mlp-03.b** WHEN any input is propagated forward THEN each output row is a probability distribution (non-negative, sums to 1) and nothing overflows for large inputs.
- **R-mlp-03.c** WHEN `--layer` has a non-positive size or a non-integer THEN it exits non-zero with a message.

### R-mlp-04: Train with backpropagation and gradient descent

Index: training, backpropagation, gradient descent, epoch, loss, accuracy, curves, saved model

`mlp.py train` learns on the training file by mini-batch gradient descent on categorical cross-entropy (`--epochs`, `--batch_size`, `--learning_rate`, `--seed`), reports both sets each epoch, plots two curves and saves the model.

- **R-mlp-04.a** WHEN weights are computed by backpropagation THEN every gradient matches a finite-difference estimate within 1e-5 relative error on a small network.
- **R-mlp-04.b** WHEN training runs with the defaults on the provided dataset THEN the final training loss is below the first epoch's loss and validation accuracy is at least 0.95.
- **R-mlp-04.c** WHEN each epoch ends THEN one line `epoch NN/TOTAL - loss: X - acc: X - val_loss: X - val_acc: X` is printed, after one line each with the training and validation shapes.
- **R-mlp-04.d** WHEN training ends THEN the model (topology, weights, biases, normalization) is saved to `--model` (default `saved_model.npy`) and its path is printed; with `--no-plot` the loss and accuracy curves are not displayed, otherwise both are.
- **R-mlp-04.e** WHEN the same seed and arguments are used twice THEN the saved weights are identical.

### R-mlp-05: Predict and evaluate

Index: predict, prediction, binary cross-entropy, evaluate, load model

`mlp.py predict` loads a saved model and a CSV in the dataset format, and prints the binary cross-entropy `E` and the accuracy.

- **R-mlp-05.a** WHEN predicting on a file THEN `E = -1/N * sum(y*log(p) + (1-y)*log(1-p))` with `p` the malignant probability, computed so a probability of exactly 0 or 1 does not give infinity.
- **R-mlp-05.b** WHEN the model file is missing or not a model THEN it exits non-zero with a message.
- **R-mlp-05.c** WHEN the model trained by R-mlp-04 predicts the validation file THEN accuracy equals the `val_acc` of the last epoch.

### R-mlp-06: Library allowlist

Index: allowlist, numpy, matplotlib, libraries, from scratch

Code in `mlp/` imports only the standard library, numpy and matplotlib (ADR-0001, constitution C-08).

- **R-mlp-06.a** WHEN any source file under `mlp/` is parsed THEN every import is standard library, `numpy`, `matplotlib` or a module of `mlp/` itself.
