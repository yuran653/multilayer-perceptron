# Multilayer perceptron

A feedforward neural network written from scratch in Python that classifies breast tumors as **malignant** or **benign** from cell-nucleus measurements.

Feedforward, backpropagation and gradient descent are implemented by hand in [`mlp/network.py`](mlp/network.py). numpy does the array math and matplotlib draws the learning curves; no machine-learning library is used.

This is a learning project, not a diagnostic tool.

## Quick start

Run everything from the repository root:

```sh
python3 -m venv .venv
.venv/bin/pip install -r mlp/requirements.txt

.venv/bin/python mlp/mlp.py split --dataset mlp/data/data.csv
.venv/bin/python mlp/mlp.py train
.venv/bin/python mlp/mlp.py predict
```

The last command prints one line per patient (id, predicted diagnosis, probability of malignant, actual diagnosis), then the totals. With the default settings, the output ends with:

```
binary cross-entropy: 0.0458 - accuracy: 0.9825
```

That is 112 of 114 validation rows classified correctly. Always answering "benign" would score about 63% on the full dataset.

## Commands

| Command | Reads | Produces |
|---|---|---|
| `split` | the raw dataset | `data_training.csv` (80%) and `data_validation.csv` (20%) |
| `train` | both split files | `saved_model.npy`, metrics for each epoch, and loss and accuracy curves saved as `<now>_loss.png` and `<now>_accuracy.png` |
| `predict` | the saved model and a labeled CSV | a prediction for each row, then binary cross-entropy and accuracy |

Files are written to the current directory. `<now>` is the local date and time, for example `20261222-143005_loss.png`. Invalid input or arguments stop the program with an error message and a non-zero exit code. So does training that diverges, for example with a learning rate that is far too high; no model is saved then.

### Options

**`split`**

| Option | Default | Meaning |
|---|---|---|
| `--dataset` | required | raw CSV file |
| `--train_out` | `data_training.csv` | training output file |
| `--valid_out` | `data_validation.csv` | validation output file |
| `--ratio` | `0.2` | share of rows used for validation |
| `--seed` | `42` | seed for the shuffle |

**`train`**

| Option | Default | Meaning |
|---|---|---|
| `--train` | `data_training.csv` | training file |
| `--valid` | `data_validation.csv` | validation file |
| `--layer` | `24 24` | hidden layer sizes, one number per layer |
| `--epochs` | `84` | passes over the training data |
| `--loss` | `categoricalCrossentropy` | training loss (the only one implemented) |
| `--batch_size` | `8` | rows per weight update |
| `--learning_rate` | `0.0314` | gradient descent step size |
| `--seed` | `42` | seed for the initial weights and batch order |
| `--model` | `saved_model.npy` | output model file |
| `--no-plot` | off | do not save the learning curves |

For example, to train three hidden layers without saving the curves:

```sh
.venv/bin/python mlp/mlp.py train --layer 32 16 8 --epochs 100 --no-plot
```

**`predict`**

| Option | Default | Meaning |
|---|---|---|
| `--model` | `saved_model.npy` | model saved by `train` |
| `--dataset` | `data_validation.csv` | labeled CSV to evaluate |

> **Warning:** the model file is a pickled dictionary, and loading a pickle can run code. Only load models you trained yourself.

## Dataset

[`mlp/data/data.csv`](mlp/data/data.csv) is the Wisconsin Diagnostic Breast Cancer dataset: 569 rows, 357 benign and 212 malignant. It has no header, and each row has 32 columns:

- an id, which is not used for training;
- the diagnosis, `M` (malignant) or `B` (benign);
- 30 numeric features: the mean, standard error and worst value of 10 nucleus measurements, such as radius, texture and concavity.

Any other CSV you pass in must follow the same layout.

## How it works

1. **Preprocessing.** Each feature is standardized with the mean and standard deviation of the training rows only. These values are saved with the model, so `predict` applies the same scaling.
2. **Feedforward.** By default, the 30 inputs pass through two hidden layers of 24 sigmoid neurons. A 2-neuron softmax output gives the probabilities of benign and malignant.
3. **Backpropagation.** The gradient of the cross-entropy loss is computed for every weight and bias, from the output layer backwards.
4. **Gradient descent.** Weights and biases are updated after each mini-batch, and the rows are reshuffled every epoch.

[`mlp/README.md`](mlp/README.md) has the formulas. [`mlp/defence.ipynb`](mlp/defence.ipynb) is the defense notebook: it runs `split`, `train` and `predict` live, shows the learning curves, derives backpropagation, and ends with a requirement checklist and Q&A. Its outputs are saved, so you can read it without running it. To run it:

```sh
.venv/bin/pip install notebook
.venv/bin/jupyter notebook mlp/defence.ipynb
```

Jupyter is not in `requirements.txt` on purpose: the program does not need it, and on a very new Python version part of it is compiled during the install.

## Files

| Path | Contents |
|---|---|
| `mlp/mlp.py` | command line, model saving and loading |
| `mlp/network.py` | the network, its training and the loss functions |
| `mlp/data.py` | CSV validation, splitting and standardization |
| `mlp/data/data.csv` | the dataset |
| `mlp/defence.ipynb` | defense notebook |
| `mlp/tests/` | tests |

## Tests

```sh
.venv/bin/python -m pytest mlp
```

The tests compare the backpropagation gradients with numerical estimates and check that default training reaches at least 95% validation accuracy.
