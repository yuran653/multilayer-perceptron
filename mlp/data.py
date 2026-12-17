"""CSV reading, validation, splitting and standardization. No header: id,label,30 features."""
import csv
import math

import numpy as np

N_COLS = 32


def read_rows(path):
    """Return the raw CSV rows after checking each one; raise ValueError naming the first problem."""
    try:
        with open(path, newline="") as f:
            rows = [r for r in csv.reader(f) if r]
    except OSError as e:
        raise ValueError(f"cannot read {path}: {e.strerror}")
    if not rows:
        raise ValueError(f"{path} is empty")
    for i, r in enumerate(rows, 1):
        if len(r) != N_COLS:
            raise ValueError(f"{path} line {i}: expected {N_COLS} columns, got {len(r)}")
        if r[1] not in ("M", "B"):
            raise ValueError(f"{path} line {i}: label must be M or B, got {r[1]!r}")
        try:
            finite = all(math.isfinite(float(v)) for v in r[2:])
        except ValueError:
            finite = False
        if not finite:
            raise ValueError(f"{path} line {i}: a feature is not a finite number")
    return rows


def to_xy(rows):
    """Features (n, 30) as floats and labels (n,) with M=1, B=0; the id column is dropped."""
    x = np.array([[float(v) for v in r[2:]] for r in rows])
    y = np.array([1 if r[1] == "M" else 0 for r in rows])
    return x, y


def split_rows(rows, ratio, seed):
    """Seeded shuffle; the last round(n*ratio) rows are the validation set."""
    order = np.random.default_rng(seed).permutation(len(rows))
    n_valid = round(len(rows) * ratio)
    if not 0 < n_valid < len(rows):
        raise ValueError(f"{len(rows)} rows cannot be split with ratio {ratio}: a side would be empty")
    shuffled = [rows[i] for i in order]
    return shuffled[: len(rows) - n_valid], shuffled[len(rows) - n_valid:]


def write_rows(path, rows):
    with open(path, "w", newline="") as f:
        csv.writer(f, lineterminator="\n").writerows(rows)


def fit_standardizer(x):
    """Mean and std per feature; a constant feature gets std 1 so it stays finite.

    Features range from 0 to about 4000: unscaled, large ones saturate the sigmoids.
    Callers fit on training rows only, so validation data never leaks into the statistics.
    """
    std = x.std(axis=0)
    if not (np.isfinite(std).all() and np.isfinite(x.mean(axis=0)).all()):
        raise ValueError("features are too large to standardize")
    return x.mean(axis=0), np.where(std == 0, 1.0, std)


def standardize(x, mean, std):
    return (x - mean) / std
