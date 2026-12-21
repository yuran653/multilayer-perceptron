# Delta: sim-widgets

At merge, criteria not reworded here (03.a-c, 03.e-f) keep their current status and `Test:` line. The reworded one, 03.d, becomes `[verified]` with the `Test:` line given.

## MODIFIED

### R-sim-widgets-03: Widget display

Index: live widget, network diagram, weight sign, animation, autoplay, widget ids

The three network widgets show the backend's numbers; every widget is animated under the motion setting and labeled in the chosen language.

- **R-sim-widgets-03.a** WHEN the user edits an input, weight, bias, label or learning rate of `forward-pass`, `backward-pass` or `weight-update` THEN the widget shows the numbers of the backend's trace for the new values and computes none itself.
- **R-sim-widgets-03.b** WHEN a weight is positive THEN its edge is blue and solid; WHEN negative THEN orange and dashed.
- **R-sim-widgets-03.c** WHEN content names a widget THEN it is a known widget id, and each widget is used by the topics listed in its requirement or in the content map of R-sim-widgets-04.a (network widgets: `forward-pass` T05-T10, T15, T23; `backward-pass` T11; `weight-update` T12, T22).
- **R-sim-widgets-03.d** WHEN the motion setting is `full` and a step is shown THEN a signal pulse runs along every edge of the active layer, the pulses start in step order, and node values count up; WHEN it is `reduced` or `off` THEN no pulse is shown, nothing in the widget animates or transitions except opacity, and the values show at once.
  Test: `simulator/web/e2e/browser.e2e.ts::signal pulses and count-up run only under full motion`
- **R-sim-widgets-03.e** WHEN the user presses Play THEN the widget steps through the phases about once a second and stops at the last; WHEN Pause is pressed THEN it stays on the current phase.
- **R-sim-widgets-03.f** WHEN the language is Thai THEN the widget's labels, buttons and captions are Thai, with technical terms (W, b, softmax) unchanged.

Refers to: R-sim-widgets-04
