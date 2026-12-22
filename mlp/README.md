# mlp

From-scratch multilayer perceptron (numpy + matplotlib only). Run from the repository root:

```sh
python3 -m venv .venv && .venv/bin/pip install -r mlp/requirements.txt
.venv/bin/python mlp/mlp.py split --dataset mlp/data/data.csv
.venv/bin/python mlp/mlp.py train            # --layer 24 24 --epochs 84 --loss categoricalCrossentropy --batch_size 8 --learning_rate 0.0314
.venv/bin/python mlp/mlp.py predict          # one prediction per row, then binary cross-entropy and accuracy on data_validation.csv
```

`train` saves `saved_model.npy`, then the loss and accuracy curves as `<now>_loss.png` and `<now>_accuracy.png` in the current directory (for example `20261222-143005_loss.png`). No window opens. `--no-plot` skips the images.
The model is a pickled dict: load only models you trained yourself.

## How it works (for the defense)

Notation: `a0 = x` is a batch of inputs (n × 30), layer `l` has weights `W_l` (in × out) and bias `b_l`. The program stores `W` as (previous layer, next layer), the transpose of the subject PDF's (next, previous), because batches are stored as rows: `Z = A W + b`.

**Feedforward** (`network.py`, `Network.forward`). Each layer computes `z = a·W + b`, then `a = sigmoid(z) = 1 / (1 + e^-z)`; the last layer uses `softmax(z)_k = e^(z_k - max z) / Σ e^(z_j - max z)` (the max is subtracted so `exp` cannot overflow). The output is a probability pair (benign, malignant).

**Loss** (`cross_entropy`): `L = -1/n Σ Σ_k y_k log p_k`, with `y` one-hot and `p` clipped away from 0 so `log` stays finite. `predict` reports the binary cross-entropy `E = -1/N Σ [y log p + (1-y) log(1-p)]` with `p` the malignant probability (`binary_cross_entropy`).

**Backpropagation** (`Network.gradients`) is the chain rule applied from the output backwards:
- output layer: `δ_L = (p - y) / n` (softmax followed by cross-entropy simplifies to this);
- every layer: `dW_l = a_{l-1}ᵀ · δ_l` and `db_l = Σ_rows δ_l`;
- one layer back: `δ_{l-1} = (δ_l · W_lᵀ) ⊙ a_{l-1} ⊙ (1 - a_{l-1})`, because `sigmoid'(z) = a(1 - a)`.

**Gradient descent** (`Network.train_epoch`): each epoch the training rows are shuffled (seeded), cut into mini-batches, and for each batch every parameter moves against its gradient, `W ← W - lr · dW`, `b ← b - lr · db`. The weights start with He-uniform values (`±sqrt(6 / fan_in)`) and zero biases.

**Preprocessing** (`data.py`): the id column is dropped, `M → 1`, `B → 0`, and each feature is standardized with the mean and standard deviation of the training rows only; those statistics are saved with the model and reused by `predict`, so validation data never leaks into training.

The tests check backpropagation against finite differences (`mlp/tests/test_mlp.py::test_backprop_matches_finite_differences`); the finite-difference estimate lives only in the test, never in the training code.
