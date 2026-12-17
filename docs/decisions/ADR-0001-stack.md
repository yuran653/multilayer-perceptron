# ADR-0001: Stack and library allowlist

- Status: accepted
- Date: 2026-12-17
- Supersedes: none
- Change: none

## Context

The subject (`SUBJECT.md`, ch. III) forbids libraries that implement neural networks or the underlying algorithms. Only linear algebra and learning-curve plotting may use libraries. Evaluators check understanding of feedforward, backpropagation and gradient descent.

## Decision

Python, for the MLP module (`mlp/`; scope amended by ADR-0002). Only the standard library, `numpy` (linear algebra) and `matplotlib` (learning curves) may be imported. Data goes in as CSV and the model is saved as `.npy`. Feedforward, backpropagation, gradient descent, softmax, losses, weight initializers, normalization, metrics and the train/validation split are written in this repository.

## Rejected alternatives

| Alternative | Why rejected |
|---|---|
| `torch`, `tensorflow`, `keras`, `jax`, `autograd` | Implement networks or autodiff: forbidden by the subject. |
| `scikit-learn` (incl. `train_test_split`, `StandardScaler`, metrics) | Implements the underlying algorithms: forbidden by the subject. |
| `scipy` (e.g. `scipy.special.expit`, `softmax`) | Provides the activation and loss math that must be written here. |
| `pandas` | Neither linear algebra nor plotting; an evaluator could dispute it. The stdlib `csv` plus numpy suffices. |

## Consequences

Everything is written by hand, which costs more code and makes the learning phase explainable. Any new import outside the allowlist needs a new decision first. Constitution rule C-08 carries this; it becomes enforced by an import-allowlist test once tests exist.

## Do not

- Do not import anything but the standard library, numpy and matplotlib in `mlp/`, or use numerical-gradient or autodiff shortcuts for backpropagation: the subject forbids ML and algorithm libraries. (ADR-0001)
