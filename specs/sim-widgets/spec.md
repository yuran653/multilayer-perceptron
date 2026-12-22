# Capability: sim-widgets

> Current behavior. Changed only by archiving a change or by `/compact-spec`.

## Purpose

The study simulator's live forward, backward and update steps on one fixed 2-3-2 network (sigmoid hidden layer, softmax output, labels one-hot in the order (B, M), as in the owner's program), every number computed by the backend, used by a student to see how one training step works.

## Requirements

### R-sim-widgets-01: Backend computes the full step trace

Index: widget, forward pass, backward pass, weight update, trace, class order

For given inputs, weights, biases, label and learning rate, the backend returns the forward values, loss, gradients, updated parameters and the loss after the update. Output values are in the order (B, M).

- **R-sim-widgets-01.a** [verified] WHEN a step is requested THEN the trace has z1, a1, z2, p and loss; delta2, dW2, db2, delta1, dW1 and db1; the updated W1, b1, W2 and b2; and loss_after, each with the shape of the 2-3-2 network.
  Test: `simulator/server/widgets/trace_test.go::TestTraceShape`
- **R-sim-widgets-01.b** [verified] WHEN the trace's gradients are compared with central-difference numerical gradients of the loss THEN every entry agrees within 1e-6.
  Test: `simulator/server/widgets/trace_test.go::TestGradientCheck`
- **R-sim-widgets-01.c** [verified] WHEN any valid input is stepped THEN the softmax output sums to 1 within 1e-12.
  Test: `simulator/server/widgets/trace_test.go::TestSoftmaxSumsToOne`
- **R-sim-widgets-01.d** [verified] WHEN the default network is stepped THEN the trace equals the stored golden trace within 1e-12.
  Test: `simulator/server/widgets/trace_test.go::TestGoldenTrace`
- **R-sim-widgets-01.e** [verified] WHEN the label is B THEN the one-hot label is (1, 0), and WHEN it is M THEN (0, 1), so delta2 is p minus that vector; WHEN the true class has a probability below 1e-12 THEN the loss is -ln(1e-12), about 27.631.
  Test: `simulator/server/widgets/trace_test.go::TestClassOrderAndClip`

### R-sim-widgets-02: Widget input validation

Index: widget input, validation, learning rate range

The backend rejects inputs that are not a 2-3-2 network or are out of range, and names the field.

- **R-sim-widgets-02.a** [verified] WHEN a number is not finite or its size exceeds 100, the learning rate is outside (0, 10], the label is not M or B, or a shape is wrong THEN the response is 400 naming the field and contains no trace.
  Test: `simulator/server/httpapi/widgets_test.go::TestWidgetStepRejectsBadInput`

### R-sim-widgets-03: Widget display

Index: live widget, network diagram, weight sign, animation, autoplay, widget ids, number input

The three network widgets show the backend's numbers; every widget is animated under the motion setting and labeled in the chosen language.

- **R-sim-widgets-03.a** [verified] WHEN the user edits an input, weight, bias, label or learning rate of `forward-pass`, `backward-pass` or `weight-update` THEN the widget shows the numbers of the backend's trace for the new values and computes none itself.
  Test: `simulator/web/src/widgets/Widget.test.tsx::shows backend trace values`
- **R-sim-widgets-03.b** [verified] WHEN a weight is positive THEN its edge is blue and solid; WHEN negative THEN orange and dashed.
  Test: `simulator/web/src/widgets/Widget.test.tsx::weight sign by color and line style`
- **R-sim-widgets-03.c** [verified] WHEN content names a widget THEN it is a known widget id, and each widget is used by the topics listed in its requirement or in the content map of R-sim-widgets-04.a (network widgets: `forward-pass` T05-T10, T15, T23; `backward-pass` T11; `weight-update` T12, T22).
  Test: `simulator/server/catalog/catalog_test.go::TestWidgetIdsKnown`
- **R-sim-widgets-03.d** [verified] WHEN the motion setting is `full` and a step is shown THEN a signal pulse runs along every edge of the active layer, the pulses start in step order, and node values count up; WHEN it is `reduced` or `off` THEN no pulse is shown, nothing in the widget animates or transitions except opacity, and the values show at once.
  Test: `simulator/web/e2e/browser.e2e.ts::signal pulses and count-up run only under full motion`
- **R-sim-widgets-03.e** [verified] WHEN the user presses Play THEN the widget steps through the phases about once a second and stops at the last; WHEN Pause is pressed THEN it stays on the current phase.
  Test: `simulator/web/src/widgets/Widget.test.tsx::play steps to the last phase and pause holds`
- **R-sim-widgets-03.f** [verified] WHEN the language is Thai THEN the widget's labels, buttons and captions are Thai, with technical terms (W, b, softmax) unchanged.
  Test: `simulator/web/src/widgets/Widget.test.tsx::widget labels follow the language`
- **R-sim-widgets-03.g** [verified] WHEN a network widget is shown THEN its output neurons are labeled B, then M, from top to bottom, and the label vector in the loss step is (1, 0) for B and (0, 1) for M.
  Test: `simulator/web/src/widgets/Widget.test.tsx::output neurons are benign then malignant`
- **R-sim-widgets-03.h** [verified] WHEN a network widget is shown at 900 px or 1440 px, in English or Thai, THEN none of its inputs overlaps another or leaves its frame, and a value such as -0.045 is fully visible.
  Test: `simulator/web/e2e/browser.e2e.ts::network widget inputs neither overlap nor get cut off at 900 and 1440 px`

### R-sim-widgets-04: Browser-side explorers

Index: activation explorer, softmax lab, bce curve, learning curves, fit lab, threshold lab, gd lab, explorer

Seven widgets compute illustrative curves in the browser from pure functions and show them with a text alternative.

- **R-sim-widgets-04.a** [verified] WHEN the shipped content is loaded THEN `activation-explorer` is named by T06 and T15, `softmax-lab` by T09, `bce-curve` by T10 and T23, `learning-curves` by T19, `fit-lab` by T20, `threshold-lab` by T21, and `gd-lab` by T12 and T22.
  Test: `simulator/server/catalog/catalog_test.go::TestExplorerWidgetsPlaced`
- **R-sim-widgets-04.b** [verified] WHEN z is set THEN `activation-explorer` shows sigmoid, tanh and ReLU and their derivatives equal to the formulas at z.
  Test: `simulator/web/src/widgets/explorers/maths.test.ts::activation values match formulas`
- **R-sim-widgets-04.c** [verified] WHEN logits are set THEN `softmax-lab` shows probabilities that sum to 1, and for logits of 1000 the max-shifted softmax is finite while the naive one is not.
  Test: `simulator/web/src/widgets/explorers/maths.test.ts::softmax is stable for large logits`
- **R-sim-widgets-04.d** [verified] WHEN p is set THEN `bce-curve` shows -log(p) with p clipped to [1e-12, 1 - 1e-12], so p = 0 gives a finite loss.
  Test: `simulator/web/src/widgets/explorers/maths.test.ts::bce clips at zero`
- **R-sim-widgets-04.e** [verified] WHEN the epoch is set THEN `learning-curves` shows the train and validation loss up to it and marks the epoch with the lowest validation loss.
  Test: `simulator/web/src/widgets/explorers/maths.test.ts::learning curves mark the best epoch`
- **R-sim-widgets-04.f** [verified] WHEN the degree is set THEN `fit-lab` shows the least-squares polynomial of that degree and its train and validation error; the train error never increases with the degree.
  Test: `simulator/web/src/widgets/explorers/maths.test.ts::train error never rises with degree`
- **R-sim-widgets-04.g** [verified] WHEN the threshold is set THEN `threshold-lab` shows counts, precision, recall and F1 that equal the formulas for those counts, with M as the positive class.
  Test: `simulator/web/src/widgets/explorers/maths.test.ts::threshold metrics equal the formulas`
- **R-sim-widgets-04.h** [verified] WHEN the learning rate and start are set THEN `gd-lab` steps gradient descent on L(w) = w^2 and its path matches R-sim-route-04.b for 0.1, 1.0 and 1.1.
  Test: `simulator/web/src/widgets/explorers/maths.test.ts::gd lab path matches the figure`
- **R-sim-widgets-04.i** [verified] WHEN any of these widgets renders THEN it has a text alternative and, when the motion setting is not `full`, no moving element.
  Test: `simulator/web/src/widgets/explorers/Explorers.test.tsx::explorers have alt text and stay still without full motion`

### R-sim-widgets-05: Server-computed explorers

Index: minibatch, init lab, normalize, split seed, widget registry, symmetry

Four widgets show numbers computed by the backend from validated parameters sent to `POST /api/widgets/{id}`.

- **R-sim-widgets-05.a** [verified] WHEN a request names `minibatch`, `init-lab`, `normalize` or `split-seed` with valid parameters THEN the response is 200 with that widget's result; WHEN the id is unknown, the removed `optimizer-race` included, THEN 404.
  Test: `simulator/server/httpapi/widgets_test.go::TestWidgetRegistryRoute`
- **R-sim-widgets-05.b** [verified] WHEN a parameter is missing, not finite, outside its range or of the wrong shape THEN the response is 400 naming the field and contains no result.
  Test: `simulator/server/httpapi/widgets_test.go::TestWidgetRegistryRoute`
- **R-sim-widgets-05.d** [verified] WHEN `minibatch` runs for n samples, batch_size b and e epochs THEN batches per epoch is ceil(n/b), the last batch has n - b*(that - 1) samples, updates is e times batches per epoch, and the first epoch's batches cover every sample index exactly once; the same seed gives the same batches.
  Test: `simulator/server/widgets/minibatch_test.go::TestMinibatchCounts`
- **R-sim-widgets-05.e** [verified] WHEN `init-lab` runs with `he_uniform` THEN every weight lies within +-sqrt(6/fan_in) and the same seed gives the same weights; WHEN the scheme is `zeros` or `constant` THEN all hidden units have identical activations and gradients and `symmetric` is true.
  Test: `simulator/server/widgets/init_test.go::TestInitSchemes`
- **R-sim-widgets-05.f** [verified] WHEN `normalize` runs with `fit_on` train THEN each feature of the training rows has mean 0 and standard deviation 1 within 1e-12 and the validation rows use the training mean and std; WHEN `fit_on` is all THEN the response flags the leak.
  Test: `simulator/server/widgets/normalize_test.go::TestNormalizeFitOnTrain`
- **R-sim-widgets-05.g** [verified] WHEN `split-seed` runs THEN train and validation indices are disjoint, together cover all 12 rows, the validation size is round(12 * fraction) and the same seed gives the same split.
  Test: `simulator/server/widgets/split_test.go::TestSplitSeed`
- **R-sim-widgets-05.h** [verified] WHEN a widget of R-sim-widgets-05 is shown THEN it displays only the backend's numbers, is labeled in the chosen language, has a text alternative and, when the motion setting is not `full`, has no moving element.
  Test: `simulator/web/src/widgets/explorers/ServerWidgets.test.tsx::server widgets show backend numbers`
- **R-sim-widgets-05.i** [verified] WHEN the shipped content is loaded THEN `minibatch` is named by T13, `init-lab` by T14, `normalize` by T17 and `split-seed` by T18.
  Test: `simulator/server/catalog/catalog_test.go::TestWidgetIdsKnown`
- **R-sim-widgets-05.j** [verified] WHEN `init-lab` shows identical units THEN its text, in English and Thai, says that they stay identical only if the weights leaving them are equal too.
  Test: `simulator/web/src/widgets/explorers/ServerWidgets.test.tsx::init lab says when identical units stay identical`
