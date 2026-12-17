"""Dense network from scratch: feedforward, backpropagation, mini-batch gradient descent."""
import numpy as np


def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))


def softmax(z):
    e = np.exp(z - z.max(axis=1, keepdims=True))  # row max keeps exp from overflowing
    return e / e.sum(axis=1, keepdims=True)


def cross_entropy(p, y_onehot):
    """Mean categorical cross-entropy; probabilities are clipped so log(0) never happens."""
    return float(-np.mean(np.sum(y_onehot * np.log(np.clip(p, 1e-12, 1.0)), axis=1)))


def binary_cross_entropy(p, y):
    """E = -1/N sum(y log p + (1-y) log(1-p)), p = probability of class 1."""
    p = np.clip(p, 1e-12, 1 - 1e-12)
    return float(-np.mean(y * np.log(p) + (1 - y) * np.log(1 - p)))


def one_hot(y, n=2):
    return np.eye(n)[y]


class Network:
    def __init__(self, sizes, rng=None, weights=None, biases=None):
        """sizes = [inputs, hidden..., outputs]; He-uniform weights, zero biases."""
        self.sizes = list(sizes)
        if weights is not None:
            self.weights, self.biases = weights, biases
            return
        self.weights = [rng.uniform(-1, 1, (a, b)) * np.sqrt(6.0 / a)
                        for a, b in zip(sizes[:-1], sizes[1:])]
        self.biases = [np.zeros(b) for b in sizes[1:]]

    def forward(self, x):
        """Return the activation of every layer, input first; the last one is the softmax output."""
        acts = [x]
        for i, (w, b) in enumerate(zip(self.weights, self.biases)):
            z = acts[-1] @ w + b
            acts.append(softmax(z) if i == len(self.weights) - 1 else sigmoid(z))
        return acts

    def predict_proba(self, x):
        return self.forward(x)[-1]

    def gradients(self, x, y_onehot):
        """Backpropagation of the mean cross-entropy: returns (dW list, db list)."""
        acts = self.forward(x)
        n = len(x)
        delta = (acts[-1] - y_onehot) / n  # softmax + cross-entropy: dL/dz = p - y
        dws, dbs = [], []
        for i in range(len(self.weights) - 1, -1, -1):
            dws.insert(0, acts[i].T @ delta)
            dbs.insert(0, delta.sum(axis=0))
            if i > 0:
                delta = (delta @ self.weights[i].T) * acts[i] * (1 - acts[i])  # sigmoid' = a(1-a)
        return dws, dbs

    def train_epoch(self, x, y_onehot, lr, batch_size, rng):
        order = rng.permutation(len(x))
        for s in range(0, len(x), batch_size):
            idx = order[s:s + batch_size]
            dws, dbs = self.gradients(x[idx], y_onehot[idx])
            for w, b, dw, db in zip(self.weights, self.biases, dws, dbs):
                w -= lr * dw
                b -= lr * db

    def evaluate(self, x, y):
        """Return (categorical cross-entropy, accuracy) on labels y in {0, 1}."""
        p = self.predict_proba(x)
        return cross_entropy(p, one_hot(y)), float(np.mean(p.argmax(axis=1) == y))
