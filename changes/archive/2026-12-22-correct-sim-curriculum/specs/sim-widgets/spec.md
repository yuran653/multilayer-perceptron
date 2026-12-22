# Delta: sim-widgets

Purpose text: the labels are one-hot in the order (B, M), as in the owner's program.

## MODIFIED

### R-sim-widgets-01: Backend computes the full step trace

Index: widget, forward pass, backward pass, weight update, trace, class order

For given inputs, weights, biases, label and learning rate, the backend returns the forward values, loss, gradients, updated parameters and the loss after the update. Output values are in the order (B, M).

- **R-sim-widgets-01.a** WHEN a step is requested THEN the trace has z1, a1, z2, p and loss; delta2, dW2, db2, delta1, dW1 and db1; the updated W1, b1, W2 and b2; and loss_after, each with the shape of the 2-3-2 network.
- **R-sim-widgets-01.b** WHEN the trace's gradients are compared with central-difference numerical gradients of the loss THEN every entry agrees within 1e-6.
- **R-sim-widgets-01.c** WHEN any valid input is stepped THEN the softmax output sums to 1 within 1e-12.
- **R-sim-widgets-01.d** WHEN the default network is stepped THEN the trace equals the stored golden trace within 1e-12.
- **R-sim-widgets-01.e** WHEN the label is B THEN the one-hot label is (1, 0), and WHEN it is M THEN (0, 1), so delta2 is p minus that vector; WHEN the true class has a probability below 1e-12 THEN the loss is -ln(1e-12), about 27.631.

### R-sim-widgets-03: Widget display

Index: live widget, network diagram, weight sign, animation, autoplay, widget ids

The three network widgets show the backend's numbers; every widget is animated under the motion setting and labeled in the chosen language.

- **R-sim-widgets-03.a** WHEN the user edits an input, weight, bias, label or learning rate of `forward-pass`, `backward-pass` or `weight-update` THEN the widget shows the numbers of the backend's trace for the new values and computes none itself.
- **R-sim-widgets-03.b** WHEN a weight is positive THEN its edge is blue and solid; WHEN negative THEN orange and dashed.
- **R-sim-widgets-03.c** WHEN content names a widget THEN it is a known widget id, and each widget is used by the topics listed in its requirement or in the content map of R-sim-widgets-04.a (network widgets: `forward-pass` T05-T10, T15, T23; `backward-pass` T11; `weight-update` T12, T22).
- **R-sim-widgets-03.d** WHEN the motion setting is `full` and a step is shown THEN a signal pulse runs along every edge of the active layer, the pulses start in step order, and node values count up; WHEN it is `reduced` or `off` THEN no pulse is shown, nothing in the widget animates or transitions except opacity, and the values show at once.
- **R-sim-widgets-03.e** WHEN the user presses Play THEN the widget steps through the phases about once a second and stops at the last; WHEN Pause is pressed THEN it stays on the current phase.
- **R-sim-widgets-03.f** WHEN the language is Thai THEN the widget's labels, buttons and captions are Thai, with technical terms (W, b, softmax) unchanged.
- **R-sim-widgets-03.g** WHEN a network widget is shown THEN its output neurons are labeled B, then M, from top to bottom, and the label vector in the loss step is (1, 0) for B and (0, 1) for M.

### R-sim-widgets-04: Browser-side explorers

Index: activation explorer, softmax lab, bce curve, learning curves, fit lab, threshold lab, gd lab, explorer

Seven widgets compute illustrative curves in the browser from pure functions and show them with a text alternative.

- **R-sim-widgets-04.a** WHEN the shipped content is loaded THEN `activation-explorer` is named by T06 and T15, `softmax-lab` by T09, `bce-curve` by T10 and T23, `learning-curves` by T19, `fit-lab` by T20, `threshold-lab` by T21, and `gd-lab` by T12 and T22.
- **R-sim-widgets-04.b** WHEN z is set THEN `activation-explorer` shows sigmoid, tanh and ReLU and their derivatives equal to the formulas at z.
- **R-sim-widgets-04.c** WHEN logits are set THEN `softmax-lab` shows probabilities that sum to 1, and for logits of 1000 the max-shifted softmax is finite while the naive one is not.
- **R-sim-widgets-04.d** WHEN p is set THEN `bce-curve` shows -log(p) with p clipped to [1e-12, 1 - 1e-12], so p = 0 gives a finite loss.
- **R-sim-widgets-04.e** WHEN the epoch is set THEN `learning-curves` shows the train and validation loss up to it and marks the epoch with the lowest validation loss.
- **R-sim-widgets-04.f** WHEN the degree is set THEN `fit-lab` shows the least-squares polynomial of that degree and its train and validation error; the train error never increases with the degree.
- **R-sim-widgets-04.g** WHEN the threshold is set THEN `threshold-lab` shows counts, precision, recall and F1 that equal the formulas for those counts, with M as the positive class.
- **R-sim-widgets-04.h** WHEN the learning rate and start are set THEN `gd-lab` steps gradient descent on L(w) = w^2 and its path matches R-sim-route-04.b for 0.1, 1.0 and 1.1.
- **R-sim-widgets-04.i** WHEN any of these widgets renders THEN it has a text alternative and, when the motion setting is not `full`, no moving element.

### R-sim-widgets-05: Server-computed explorers

Index: minibatch, init lab, normalize, split seed, widget registry, symmetry

Four widgets show numbers computed by the backend from validated parameters sent to `POST /api/widgets/{id}`.

- **R-sim-widgets-05.a** WHEN a request names `minibatch`, `init-lab`, `normalize` or `split-seed` with valid parameters THEN the response is 200 with that widget's result; WHEN the id is unknown, the removed `optimizer-race` included, THEN 404.
- **R-sim-widgets-05.b** WHEN a parameter is missing, not finite, outside its range or of the wrong shape THEN the response is 400 naming the field and contains no result.
- **R-sim-widgets-05.d** WHEN `minibatch` runs for n samples, batch_size b and e epochs THEN batches per epoch is ceil(n/b), the last batch has n - b*(that - 1) samples, updates is e times batches per epoch, and the first epoch's batches cover every sample index exactly once; the same seed gives the same batches.
- **R-sim-widgets-05.e** WHEN `init-lab` runs with `he_uniform` THEN every weight lies within +-sqrt(6/fan_in) and the same seed gives the same weights; WHEN the scheme is `zeros` or `constant` THEN all hidden units have identical activations and gradients and `symmetric` is true.
- **R-sim-widgets-05.f** WHEN `normalize` runs with `fit_on` train THEN each feature of the training rows has mean 0 and standard deviation 1 within 1e-12 and the validation rows use the training mean and std; WHEN `fit_on` is all THEN the response flags the leak.
- **R-sim-widgets-05.g** WHEN `split-seed` runs THEN train and validation indices are disjoint, together cover all 12 rows, the validation size is round(12 * fraction) and the same seed gives the same split.
- **R-sim-widgets-05.h** WHEN a widget of R-sim-widgets-05 is shown THEN it displays only the backend's numbers, is labeled in the chosen language, has a text alternative and, when the motion setting is not `full`, has no moving element.
- **R-sim-widgets-05.i** WHEN the shipped content is loaded THEN `minibatch` is named by T13, `init-lab` by T14, `normalize` by T17 and `split-seed` by T18.
- **R-sim-widgets-05.j** WHEN `init-lab` shows identical units THEN its text, in English and Thai, says that they stay identical only if the weights leaving them are equal too.

R-sim-widgets-05.c (the optimizer race) is removed: the owner does no bonus work. Its id is not reused.
