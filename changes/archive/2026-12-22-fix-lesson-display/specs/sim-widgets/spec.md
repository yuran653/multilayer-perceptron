# Delta: sim-widgets

## MODIFIED

### R-sim-widgets-03: Widget display

Index: live widget, network diagram, weight sign, animation, autoplay, widget ids, number input

The three network widgets show the backend's numbers; every widget is animated under the motion setting and labeled in the chosen language.

- **R-sim-widgets-03.a** WHEN the user edits an input, weight, bias, label or learning rate of `forward-pass`, `backward-pass` or `weight-update` THEN the widget shows the numbers of the backend's trace for the new values and computes none itself.
- **R-sim-widgets-03.b** WHEN a weight is positive THEN its edge is blue and solid; WHEN negative THEN orange and dashed.
- **R-sim-widgets-03.c** WHEN content names a widget THEN it is a known widget id, and each widget is used by the topics listed in its requirement or in the content map of R-sim-widgets-04.a (network widgets: `forward-pass` T05-T10, T15, T23; `backward-pass` T11; `weight-update` T12, T22).
- **R-sim-widgets-03.d** WHEN the motion setting is `full` and a step is shown THEN a signal pulse runs along every edge of the active layer, the pulses start in step order, and node values count up; WHEN it is `reduced` or `off` THEN no pulse is shown, nothing in the widget animates or transitions except opacity, and the values show at once.
- **R-sim-widgets-03.e** WHEN the user presses Play THEN the widget steps through the phases about once a second and stops at the last; WHEN Pause is pressed THEN it stays on the current phase.
- **R-sim-widgets-03.f** WHEN the language is Thai THEN the widget's labels, buttons and captions are Thai, with technical terms (W, b, softmax) unchanged.
- **R-sim-widgets-03.g** WHEN a network widget is shown THEN its output neurons are labeled B, then M, from top to bottom, and the label vector in the loss step is (1, 0) for B and (0, 1) for M.
- **R-sim-widgets-03.h** WHEN a network widget is shown at 900 px or 1440 px, in English or Thai, THEN none of its inputs overlaps another or leaves its frame, and a value such as -0.045 is fully visible.
