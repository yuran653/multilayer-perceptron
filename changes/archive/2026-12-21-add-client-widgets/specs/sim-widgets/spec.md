# Delta: sim-widgets

## MODIFIED

### R-sim-widgets-03: Widget display

Index: live widget, network diagram, weight sign, animation, autoplay, widget ids

The three network widgets show the backend's numbers; every widget is animated under the motion setting and labeled in the chosen language.

- **R-sim-widgets-03.a** WHEN the user edits an input, weight, bias, label or learning rate of `forward-pass`, `backward-pass` or `weight-update` THEN the widget shows the numbers of the backend's trace for the new values and computes none itself.
- **R-sim-widgets-03.b** WHEN a weight is positive THEN its edge is blue and solid; WHEN negative THEN orange and dashed.
- **R-sim-widgets-03.c** WHEN content names a widget THEN it is a known widget id, and each widget is used by the topics listed in its requirement or in the content map of R-sim-widgets-04.a.
- **R-sim-widgets-03.d** WHEN the motion setting is `full` and a step is shown THEN signal dots run along every edge of the active layer in step order and node values count up; WHEN it is `reduced` or `off` THEN nothing moves and the values show at once.
- **R-sim-widgets-03.e** WHEN the user presses Play THEN the widget steps through the phases about once a second and stops at the last; WHEN Pause is pressed THEN it stays on the current phase.
- **R-sim-widgets-03.f** WHEN the language is Thai THEN the widget's labels, buttons and captions are Thai, with technical terms (W, b, softmax) unchanged.

## ADDED

### R-sim-widgets-04: Browser-side explorers

Index: activation explorer, softmax lab, bce curve, learning curves, fit lab, threshold lab, gd lab, explorer

Seven widgets compute illustrative curves in the browser from pure functions and show them with a text alternative.

- **R-sim-widgets-04.a** [verified] WHEN the shipped content is loaded THEN `activation-explorer` is named by T06 and T15, `softmax-lab` by T09, `bce-curve` by T10 and T23, `learning-curves` by T19 and T28, `fit-lab` by T20, `threshold-lab` by T21, and `gd-lab` by T12 and T22.
- **R-sim-widgets-04.b** WHEN z is set THEN `activation-explorer` shows sigmoid, tanh and ReLU and their derivatives equal to the formulas at z.
- **R-sim-widgets-04.c** WHEN logits are set THEN `softmax-lab` shows probabilities that sum to 1, and for logits of 1000 the max-shifted softmax is finite while the naive one is not.
- **R-sim-widgets-04.d** WHEN p is set THEN `bce-curve` shows -log(p) with p clipped to [1e-12, 1 - 1e-12], so p = 0 gives a finite loss.
- **R-sim-widgets-04.e** WHEN the epoch is set THEN `learning-curves` shows the train and validation loss up to it and marks the epoch with the lowest validation loss.
- **R-sim-widgets-04.f** WHEN the degree is set THEN `fit-lab` shows the least-squares polynomial of that degree and its train and validation error; the train error never increases with the degree.
- **R-sim-widgets-04.g** WHEN the threshold is set THEN `threshold-lab` shows counts, precision, recall and F1 that equal the formulas for those counts, with M as the positive class.
- **R-sim-widgets-04.h** WHEN the learning rate and start are set THEN `gd-lab` steps gradient descent on L(w) = w^2 and its path matches R-sim-route-04.b for 0.1, 1.0 and 1.1.
- **R-sim-widgets-04.i** WHEN any of these widgets renders THEN it has a text alternative and, when the motion setting is not `full`, no moving element.
