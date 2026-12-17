# Topic map: defending the Multilayer Perceptron subject

Source: `SUBJECT.md` v5.1. Depth: 1 recognise, 2 explain, 3 derive/implement. Q = quiz questions, M = mock-defense questions (estimates). Widget = live step-through of a fixed tiny network (forward, backward, update), computed by the Go backend; Y on T05-T12 only.

## Math prerequisites (skippable via placement)

| ID | Topic | Why needed to defend | Prereqs | Depth | Subject ref | Widget | Q/M |
|---|---|---|---|---|---|---|---|
| T01 | Vectors, matrices, matrix product, shapes | Weights are matrices, e.g. W(3,4); forward pass is matrix products | - | 2 | II, I.2 | N | 8/1 |
| T02 | Derivatives and the chain rule | Backprop is the chain rule applied layer by layer | - | 3 | II | N | 8/1 |
| T03 | Partial derivatives and the gradient | Gradient descent follows the gradient of the loss w.r.t. each weight | T02 | 2 | II | N | 6/1 |
| T04 | exp, log, probability distributions | Softmax outputs a distribution; cross-entropy uses log | - | 2 | IV.3, IV.4 | N | 5/0 |

## Core MLP theory

| ID | Topic | Why needed to defend | Prereqs | Depth | Subject ref | Widget | Q/M |
|---|---|---|---|---|---|---|---|
| T05 | Perceptron: weighted sum + bias | The unit the network is built from; formula given in subject | T01 | 3 | I.3 | Y | 5/2 |
| T06 | Activations (sigmoid, tanh, ReLU) and their derivatives | Student must justify the chosen activation and use its derivative in backprop | T02, T05 | 3 | I.3 | Y | 8/2 |
| T07 | Dense layers, weight-matrix shapes, bias as a neuron | Explain topology and why W is (n_l, n_l+1) | T01, T05 | 3 | I.2 | Y | 6/2 |
| T08 | Feedforward (batched) | Named in IV.1: must be explained to the corrector | T06, T07 | 3 | I.2, IV.1 | Y | 8/3 |
| T09 | Softmax output, 2-neuron binary output, numerical stability | Softmax on output is mandatory | T04, T08 | 3 | I.2, IV.3 | Y | 6/2 |
| T10 | Cross-entropy loss (categorical vs binary) | Training loss and the mandatory evaluation formula; with 2 softmax outputs, p_n of the IV.4 BCE is the probability of the positive class (M) | T04, T09 | 3 | IV.3, IV.4 | Y | 6/2 |
| T11 | Backpropagation (deltas per layer; softmax+CE gives p - y) | Named in IV.1: must be explained to the corrector | T03, T08, T10 | 3 | IV.1, IV.4 | Y | 10/4 |
| T12 | Gradient descent and learning rate | Named in IV.1: must be explained to the corrector | T03, T11 | 3 | IV.1, IV.4 | Y | 8/3 |
| T13 | Mini-batch, epochs, batch_size | `--batch_size`, `--epochs` are in the subject's examples | T12 | 2 | IV.3 | N | 5/1 |
| T14 | Weight initialization (heUniform, symmetry breaking) | `weights_initializer='heUniform'` appears in the subject | T06, T07 | 2 | IV.3 | N | 4/1 |
| T15 | Why hidden layers: non-linearity, perceptron limits; vanishing gradients | Hidden layers add non-linear power (IV.3 requires >= 2 by default); sigmoid's vanishing gradients motivate ReLU and He init | T06, T11 | 2 | I.1, I.2, IV.3 | N | 4/1 |

## Data and preprocessing

| ID | Topic | Why needed to defend | Prereqs | Depth | Subject ref | Widget | Q/M |
|---|---|---|---|---|---|---|---|
| T16 | Dataset understanding and exploration (32 columns, M/B label) | Subject calls exploring and graphing the data good practice before training | - | 2 | IV.2 | N | 4/1 |
| T17 | Preprocessing: label encoding, feature normalization (fit on train only) | "The data is raw and should be preprocessed" | T01, T16, T18 | 3 | IV.2 | N | 6/2 |
| T18 | Train/validation split, seed, reproducibility | Separate program required; seed allowed | T16 | 3 | IV.2, IV.3, IV.4 | N | 5/2 |

## Training practice and evaluation

| ID | Topic | Why needed to defend | Prereqs | Depth | Subject ref | Widget | Q/M |
|---|---|---|---|---|---|---|---|
| T19 | Learning curves: loss and accuracy, train vs validation per epoch | Two curves and per-epoch metrics are mandatory | T10, T13, T18 | 2 | IV.3, IV.4 | N | 5/2 |
| T20 | Overfitting, underfitting, generalisation | Reading val_loss vs loss in the output example | T19 | 2 | IV.3, IV.4 | N | 6/2 |
| T21 | Metrics: accuracy, precision, recall, F1, confusion matrix | Accuracy is mandatory; multiple metrics is a bonus | T09, T18 | 2 | IV.3, V | N | 6/1 |
| T22 | Hyperparameters and their effect (lr, batch size, epochs, layer sizes) | Modularity via file or CLI arguments is required | T12, T13 | 2 | IV.3 | N | 5/2 |
| T23 | Prediction phase and BCE evaluation (log(0) clipping) | Prediction program must report the given BCE formula, with p_n taken from the M output of the softmax and y_n = 1 for M | T09, T10 | 3 | IV.4 | N | 4/2 |

## Project-defense specifics

| ID | Topic | Why needed to defend | Prereqs | Depth | Subject ref | Widget | Q/M |
|---|---|---|---|---|---|---|---|
| T24 | Program structure: split / train / predict, modular network definition, >= 2 hidden layers default | Three programs (or one with modes) are mandatory | T08, T18 | 2 | IV.3, IV.4 | N | 3/2 |
| T25 | Model persistence: topology and weights saved, then loaded | Training must save, prediction must load | T07 | 2 | IV.4 | N | 3/1 |
| T26 | From-scratch rule: which libraries are allowed | Forbidden libraries void the project | - | 1 | III | N | 3/1 |
| T27 | Bonus optimizers: momentum, Nesterov, RMSprop, Adam | Listed bonus | T12 | 2 | V | N | 5/1 |
| T28 | Bonus: early stopping, metric history, multiple curves on one graph | Listed bonuses | T19, T20 | 2 | V | N | 4/1 |

Total: 28 topics, about 156 quiz and 46 mock-defense questions.

## 10 most likely corrector questions

Estimate from IV.1 and the mandatory list; the official evaluation sheet was not read. [TODO-CLARIFY: is the 42 evaluation scale for this project available? It would replace this estimate.]

1. Explain feedforward on your network. (T08, T07)
2. Explain backpropagation; where does the chain rule appear? (T11, T02)
3. Explain gradient descent; what does the learning rate do? (T12, T22)
4. Why softmax on the output, and what does it return? (T09)
5. What loss do you use, and what does the BCE value in prediction mean? (T10, T23)
6. How and why did you preprocess the data? (T17)
7. Why a validation set, and how did you split? (T18)
8. Read your learning curves: is the model overfitting? (T19, T20)
9. Which activation did you choose, and what is its derivative? (T06)
10. How are weights initialized, and why not all zeros? (T14)

## Recommended route

Placement may skip T01-T04.

T01, T02, T03, T04 -> T26, T16, T18, T17 -> T05, T06, T07, T14, T08, T09, T10 -> T11, T12, T13, T22 -> T19, T20, T21, T23 -> T15, T24, T25 -> T27, T28 -> mock defense.
