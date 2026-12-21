# Delta: sim-widgets

## MODIFIED

### R-sim-widgets-03: Widget display

Index: live widget, network diagram, weight sign, animation, autoplay

Lessons T05-T10 and T15 and T23 show `forward-pass`, T11 `backward-pass` and T12 and T22 `weight-update`; the widget shows the backend's numbers, animates the signal under the motion setting, and is labeled in the chosen language.

- **R-sim-widgets-03.a** WHEN the user edits an input, weight, bias, label or learning rate THEN the widget shows the numbers of the backend's trace for the new values and computes none itself.
- **R-sim-widgets-03.b** WHEN a weight is positive THEN its edge is blue and solid; WHEN negative THEN orange and dashed.
- **R-sim-widgets-03.c** WHEN content names a widget THEN it is one of `forward-pass`, `backward-pass`, `weight-update`, used by T05-T10, T15 and T23; T11; T12 and T22 respectively.
- **R-sim-widgets-03.d** WHEN the motion setting is `full` and a step is shown THEN signal dots run along every edge of the active layer in step order and node values count up; WHEN it is `reduced` or `off` THEN nothing moves and the values show at once.
- **R-sim-widgets-03.e** WHEN the user presses Play THEN the widget steps through the phases about once a second and stops at the last; WHEN Pause is pressed THEN it stays on the current phase.
- **R-sim-widgets-03.f** WHEN the language is Thai THEN the widget's labels, buttons and captions are Thai, with technical terms (W, b, softmax) unchanged.
