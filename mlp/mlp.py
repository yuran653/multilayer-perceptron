"""Multilayer perceptron: python mlp.py split | train | predict."""
import argparse
import math
import sys
from datetime import datetime

import numpy as np

import data
from network import Network, binary_cross_entropy, one_hot


class Fail(Exception):
    pass


def layer_sizes(values):
    if any(v <= 0 for v in values):
        raise Fail("--layer sizes must be positive integers")
    return values


def cmd_split(a):
    rows = data.read_rows(a.dataset)
    train, valid = data.split_rows(rows, a.ratio, a.seed)
    data.write_rows(a.train_out, train)
    data.write_rows(a.valid_out, valid)
    print(f"{len(train)} rows -> {a.train_out}, {len(valid)} rows -> {a.valid_out}")


def plot(history):
    """Save each curve as <now>_<name>.png in the current folder; no window is opened."""
    from matplotlib.figure import Figure  # lazy: only this needs matplotlib; without pyplot no display is needed
    now = datetime.now().strftime("%Y%m%d-%H%M%S")
    for key, name in (("loss", "loss"), ("acc", "accuracy")):
        fig = Figure()
        ax = fig.subplots()
        ax.plot(history[key], label="training")
        ax.plot(history["val_" + key], label="validation")
        ax.set(title=name.capitalize(), xlabel="epoch", ylabel=name)
        ax.legend()
        path = f"{now}_{name}.png"
        fig.savefig(path)
        print(f"> saving {name} curve '{path}' to disk...")


def cmd_train(a):
    sizes_hidden = layer_sizes(a.layer)
    xt, yt = data.to_xy(data.read_rows(a.train))
    xv, yv = data.to_xy(data.read_rows(a.valid))
    mean, std = data.fit_standardizer(xt)
    xt, xv = data.standardize(xt, mean, std), data.standardize(xv, mean, std)
    print(f"x_train shape : {xt.shape}\nx_valid shape : {xv.shape}")
    rng = np.random.default_rng(a.seed)
    net = Network([xt.shape[1], *sizes_hidden, 2], rng)
    yt1 = one_hot(yt)
    history = {k: [] for k in ("loss", "acc", "val_loss", "val_acc")}
    width = len(str(a.epochs))
    for e in range(1, a.epochs + 1):
        net.train_epoch(xt, yt1, a.learning_rate, a.batch_size, rng)
        (l, ac), (vl, vac) = net.evaluate(xt, yt), net.evaluate(xv, yv)
        # weights too: the clipped sigmoid can hide an infinite one behind a finite loss
        if not all(np.isfinite(v).all() for v in (l, vl, *net.weights, *net.biases)):
            raise Fail(f"training diverged at epoch {e}, no model saved: try a smaller --learning_rate")
        for k, v in zip(history, (l, ac, vl, vac)):
            history[k].append(v)
        print(f"epoch {e:0{width}d}/{a.epochs} - loss: {l:.4f} - acc: {ac:.4f}"
              f" - val_loss: {vl:.4f} - val_acc: {vac:.4f}")
    model = {"sizes": net.sizes, "weights": net.weights, "biases": net.biases,
             "mean": mean, "std": std}
    with open(a.model, "wb") as f:  # a file object keeps np.save from appending ".npy"
        np.save(f, model, allow_pickle=True)
    print(f"> saving model '{a.model}' to disk...")
    if not a.no_plot:
        plot(history)


def load_model(path):
    # allow_pickle: the .npy holds a dict; only load models you trained yourself
    try:
        m = np.load(path, allow_pickle=True).item()
        s = [int(v) for v in m["sizes"]]
        w = [np.asarray(x, dtype=float) for x in m["weights"]]
        b = [np.asarray(x, dtype=float) for x in m["biases"]]
        mean, std = np.asarray(m["mean"], dtype=float), np.asarray(m["std"], dtype=float)
        shapes = list(zip(s[:-1], s[1:]))
        ok = (len(s) >= 2 and s[0] == data.N_COLS - 2 and s[-1] == 2 and len(w) == len(b) == len(shapes)
              and all(np.shape(x) == sh for x, sh in zip(w, shapes))
              and all(np.shape(x) == (sh[1],) for x, sh in zip(b, shapes))
              and mean.shape == std.shape == (s[0],) and (std > 0).all()
              and all(np.isfinite(x).all() for x in (*w, *b, mean, std)))
        if not ok:
            raise ValueError("inconsistent model")
        return Network(s, weights=w, biases=b), mean, std
    except Exception:  # any unreadable or malformed file is "not a model"
        raise Fail(f"{path} is missing or is not a saved model")


def cmd_predict(a):
    net, mean, std = load_model(a.model)
    rows = data.read_rows(a.dataset)
    x, y = data.to_xy(rows)
    p = net.predict_proba(data.standardize(x, mean, std))
    pred = p.argmax(axis=1)
    for r, k, pm in zip(rows, pred, p[:, 1]):
        print(f"{r[0]} - predicted: {'BM'[k]} - p(M): {pm:.4f} - actual: {r[1]}")
    acc = float(np.mean(pred == y))
    print(f"binary cross-entropy: {binary_cross_entropy(p[:, 1], y):.4f} - accuracy: {acc:.4f}")


def parser():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("split", help="split the raw dataset into training and validation files")
    s.add_argument("--dataset", required=True)
    s.add_argument("--train_out", default="data_training.csv")
    s.add_argument("--valid_out", default="data_validation.csv")
    s.add_argument("--ratio", type=float, default=0.2, help="validation share")
    s.add_argument("--seed", type=int, default=42)
    s.set_defaults(fn=cmd_split)
    t = sub.add_parser("train", help="train and save a model")
    t.add_argument("--train", default="data_training.csv")
    t.add_argument("--valid", default="data_validation.csv")
    t.add_argument("--layer", type=int, nargs="+", default=[24, 24], help="hidden layer sizes")
    t.add_argument("--epochs", type=int, default=84)
    t.add_argument("--loss", choices=["categoricalCrossentropy"], default="categoricalCrossentropy",
                   help="training loss (the only one implemented)")
    t.add_argument("--batch_size", type=int, default=8)
    t.add_argument("--learning_rate", type=float, default=0.0314)
    t.add_argument("--seed", type=int, default=42)
    t.add_argument("--model", default="saved_model.npy")
    t.add_argument("--no-plot", action="store_true", help="do not save the curves")
    t.set_defaults(fn=cmd_train)
    r = sub.add_parser("predict", help="evaluate a saved model on a dataset")
    r.add_argument("--model", default="saved_model.npy")
    r.add_argument("--dataset", default="data_validation.csv")
    r.set_defaults(fn=cmd_predict)
    return p


def main(argv=None):
    a = parser().parse_args(argv)
    if a.cmd == "split" and not 0 < a.ratio < 1:
        sys.exit("error: --ratio must be between 0 and 1")
    if a.cmd == "train" and (a.epochs < 1 or a.batch_size < 1 or not (math.isfinite(a.learning_rate) and a.learning_rate > 0)):
        sys.exit("error: --epochs and --batch_size must be at least 1 and --learning_rate positive")
    if getattr(a, "seed", 0) < 0:
        sys.exit("error: --seed must be non-negative")
    try:
        a.fn(a)
    except (Fail, ValueError, OSError) as e:
        sys.exit(f"error: {e}")


if __name__ == "__main__":
    main()
