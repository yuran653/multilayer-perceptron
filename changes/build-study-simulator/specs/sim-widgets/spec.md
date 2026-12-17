# Delta: sim-widgets

New capability: live forward, backward and update steps on one fixed 2-3-2 network (sigmoid hidden layer, softmax output, labels one-hot in the order (M, B)), every number computed by the backend. [M1]

## ADDED

### R-sim-widgets-01: Backend computes the full step trace

Index: widget, forward pass, backward pass, weight update, trace

For given inputs, weights, biases, label and learning rate, the backend returns the forward values, loss, gradients, updated parameters and the loss after the update.

- **R-sim-widgets-01.a** WHEN a step is requested THEN the trace has z1, a1, z2, p and loss; delta2, dW2, db2, delta1, dW1 and db1; the updated W1, b1, W2 and b2; and loss_after, each with the shape of the 2-3-2 network.
  Test: `simulator/server/widgets/trace_test.go::TestTraceShape`
- **R-sim-widgets-01.b** WHEN the trace's gradients are compared with central-difference numerical gradients of the loss THEN every entry agrees within 1e-6.
  Test: `simulator/server/widgets/trace_test.go::TestGradientCheck`
- **R-sim-widgets-01.c** WHEN any valid input is stepped THEN the softmax output sums to 1 within 1e-12.
  Test: `simulator/server/widgets/trace_test.go::TestSoftmaxSumsToOne`
- **R-sim-widgets-01.d** WHEN the default network is stepped THEN the trace equals the stored golden trace within 1e-12.
  Test: `simulator/server/widgets/trace_test.go::TestGoldenTrace`

### R-sim-widgets-02: Widget input validation

Index: widget input, validation, learning rate range

The backend rejects inputs that are not a 2-3-2 network or are out of range, and names the field.

- **R-sim-widgets-02.a** WHEN a number is not finite or its size exceeds 100, the learning rate is outside (0, 10], the label is not M or B, or a shape is wrong THEN the response is 400 naming the field and contains no trace.
  Test: `simulator/server/httpapi/widgets_test.go::TestWidgetStepRejectsBadInput`

### R-sim-widgets-03: Widget display

Index: live widget, network diagram, weight sign

Lessons T05-T10 show `forward-pass`, T11 `backward-pass` and T12 `weight-update`; the widget shows the backend's numbers.

- **R-sim-widgets-03.a** WHEN the user edits an input, weight, bias, label or learning rate THEN the widget shows the numbers of the backend's trace for the new values and computes none itself.
  Test: `simulator/web/src/widgets/Widget.test.tsx::shows backend trace values`
- **R-sim-widgets-03.b** WHEN a weight is positive THEN its edge is blue and solid; WHEN negative THEN orange and dashed.
  Test: `simulator/web/src/widgets/Widget.test.tsx::weight sign by color and line style`
- **R-sim-widgets-03.c** WHEN content names a widget THEN it is one of `forward-pass`, `backward-pass`, `weight-update`, used by T05-T10, T11 and T12 respectively.
  Test: `simulator/server/catalog/catalog_test.go::TestWidgetIdsKnown`
