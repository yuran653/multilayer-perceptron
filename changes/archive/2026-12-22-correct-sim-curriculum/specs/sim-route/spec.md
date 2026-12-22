# Delta: sim-route

## MODIFIED

### R-sim-route-01: Content is validated before it is served

Index: content check, YAML schema, topic files, KaTeX, size caps

The simulator serves only content that passes every content rule; one broken rule stops it with a message naming the file and the rule.

- **R-sim-route-01.a** WHEN the shipped `route.yaml` and `topics/T01..T26.yaml` are loaded THEN all 26 topics load, ids are unique, every prereq exists and the prereq graph has no cycle, every MCQ answer is one of its choices, every numeric answer parses, every free-text quiz item has a rubric of 2 to 5 points, no line starts with the word `skip`, every figure and widget id is known, and every topic has a lesson of at most 400 words, at most 8 quiz items and at most 2 mock-defense items.
- **R-sim-route-01.b** WHEN a topic file breaks any rule in .a, or has an unbalanced inline `$` THEN loading fails with an error naming the file and the rule, and the server does not start.
- **R-sim-route-01.c** WHEN `route.yaml` is read THEN it lists the 26 topics exactly once in the order T01 T02 T03 T04 T26 T16 T05 T06 T07 T08 T09 T10 T11 T12 T13 T14 T15 T18 T17 T19 T20 T22 T21 T25 T23 T24, and every topic comes after all of its prereqs.
- **R-sim-route-01.d** WHEN every formula block and every inline `$...$` span is rendered with KaTeX with errors enabled THEN none fails.

### R-sim-route-02: Route and unlocking

Index: route, sidebar, unlock, prerequisites, progress

The route lists the topics in route order with their state; with sign-in, a topic opens only when all its prereqs are done or placed out.

- **R-sim-route-02.a** WHEN the route is requested THEN it returns the 26 topics in `route.yaml` order with title, prereqs and estimated minutes, and in local mode without progress every topic is open.
- **R-sim-route-02.b** WHEN a user has answered a topic's quiz with at least 70% correct THEN that topic is done, and a topic whose prereqs are not all done or placed out is locked and cannot be opened.

### R-sim-route-04: Static figures

Index: figure, activation plot, gradient descent bowl, learning curves, confusion matrix, Thai figure

Four figures illustrate topics without a live widget: `activations` (T06), `gd-bowl` (T12), `fit-curves` (T20), `confusion-matrix` (T21). Their text follows the chosen language as R-sim-route-06 states.

- **R-sim-route-04.a** WHEN a lesson has a figure block THEN the named figure renders with a text alternative describing what it shows.
- **R-sim-route-04.b** WHEN the `gd-bowl` learning rate is set to 0.1, 1.0 and 1.1 on L(w) = w^2 from w = 3 THEN the step path converges towards 0, alternates between 3 and -3, and grows in size, respectively.
- **R-sim-route-04.c** WHEN the `confusion-matrix` figure shows counts THEN its accuracy, precision, recall and F1 equal the formulas for those counts, with M as the positive class.
- **R-sim-route-04.d** WHEN the language is Thai THEN each figure's title, description, text alternative, control labels, legend and outcome words are Thai, with technical terms and formulas unchanged and the outcome glyphs (✓, !, ✕) kept; WHEN switched back to English THEN they are English again.
- **R-sim-route-04.e** WHEN the `confusion-matrix` figure opens THEN it shows the validation counts of the MLP program's default run: TP 41, FN 1, FP 1, TN 71.

### R-sim-route-05: Placement quiz

Index: placement, skip math, placement quiz

A placement quiz lets a user skip the math prerequisites they already know.

- **R-sim-route-05.a** WHEN a user answers both placement items of a topic in T01-T04 correctly THEN that topic is placed out and counts as done for unlocking; WHEN either is wrong THEN the topic stays open to learn.
- **R-sim-route-05.b** WHEN placement is offered on the shipped content THEN its two items per topic test what backpropagation needs: T01 the shape of a batch times W and one entry of a matrix product (T01-Q05, T01-Q06), T02 the chain rule twice (T02-Q07, T02-Q04), T03 a gradient added over several paths and a partial derivative at a point (T03-Q07, T03-Q02), T04 softmax and log(0) (T04-Q04, T04-Q05).
