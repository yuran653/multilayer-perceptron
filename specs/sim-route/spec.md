# Capability: sim-route

> Current behavior. Changed only by archiving a change or by `/compact-spec`.

## Purpose

The study simulator's lessons, route order and unlocking, figures, inline math, placement, content languages, and the app shell's look and accessibility, used by a student preparing the oral defense.

## Requirements

### R-sim-route-01: Content is validated before it is served

Index: content check, YAML schema, topic files, KaTeX, size caps

The simulator serves only content that passes every content rule; one broken rule stops it with a message naming the file and the rule.

- **R-sim-route-01.a** [verified] WHEN the shipped `route.yaml` and `topics/T01..T28.yaml` are loaded THEN all 28 topics load, ids are unique, every prereq exists and the prereq graph has no cycle, every MCQ answer is one of its choices, every numeric answer parses, every free-text quiz item has a rubric of 2 to 5 points, no line starts with the word `skip`, every figure and widget id is known, and every topic has a lesson of at most 400 words, at most 8 quiz items and at most 2 mock-defense items.
  Test: `simulator/server/catalog/catalog_test.go::TestContentValid`
- **R-sim-route-01.b** [verified] WHEN a topic file breaks any rule in .a, or has an unbalanced inline `$` THEN loading fails with an error naming the file and the rule, and the server does not start.
  Test: `simulator/server/catalog/catalog_test.go::TestInvalidContentRejected`
- **R-sim-route-01.c** [verified] WHEN `route.yaml` is read THEN it lists each of the 28 topics exactly once and every topic comes after all of its prereqs.
  Test: `simulator/server/catalog/catalog_test.go::TestRouteOrder`
- **R-sim-route-01.d** [verified] WHEN every formula block and every inline `$...$` span is rendered with KaTeX with errors enabled THEN none fails.
  Test: `simulator/web/src/content/katex.test.ts::renders every formula`

### R-sim-route-02: Route and unlocking

Index: route, sidebar, unlock, prerequisites, progress

The route lists the topics in route order with their state; with sign-in, a topic opens only when all its prereqs are done or placed out.

- **R-sim-route-02.a** [verified] WHEN the route is requested THEN it returns the 28 topics in `route.yaml` order with title, prereqs and estimated minutes, and in local mode without progress every topic is open.
  Test: `simulator/server/httpapi/route_test.go::TestRouteListsTopicsInOrder`
- **R-sim-route-02.b** [verified] WHEN a user has answered a topic's quiz with at least 70% correct THEN that topic is done, and a topic whose prereqs are not all done or placed out is locked and cannot be opened.
  Test: `simulator/server/httpapi/route_test.go::TestRouteLocksUntilPrereqsDone`

### R-sim-route-03: Lessons render their blocks

Index: lesson, inline math, formula, text block

A lesson shows its text, formula, figure and widget blocks in file order, with inline math typeset.

- **R-sim-route-03.a** [verified] WHEN a topic opens THEN its blocks appear in file order, `$...$` in text is shown as typeset math, `\$` as a dollar sign, and formula blocks as display math.
  Test: `simulator/web/src/lesson/Lesson.test.tsx::renders blocks in order with inline math`

### R-sim-route-04: Static figures

Index: figure, activation plot, gradient descent bowl, learning curves, confusion matrix

Four figures illustrate topics without a live widget: `activations` (T06), `gd-bowl` (T12), `fit-curves` (T20), `confusion-matrix` (T21).

- **R-sim-route-04.a** [verified] WHEN a lesson has a figure block THEN the named figure renders with a text alternative describing what it shows.
  Test: `simulator/web/src/figures/Figures.test.tsx::each figure renders with a text alternative`
- **R-sim-route-04.b** [verified] WHEN the `gd-bowl` learning rate is set to 0.1, 1.0 and 1.1 on L(w) = w^2 from w = 3 THEN the step path converges towards 0, alternates between 3 and -3, and grows in size, respectively.
  Test: `simulator/web/src/figures/gdBowl.test.ts::path by learning rate`
- **R-sim-route-04.c** [verified] WHEN the `confusion-matrix` figure shows counts THEN its accuracy, precision, recall and F1 equal the formulas for those counts, with M as the positive class.
  Test: `simulator/web/src/figures/confusion.test.ts::metrics from counts`

### R-sim-route-05: Placement quiz

Index: placement, skip math, placement quiz

A placement quiz lets a user skip the math prerequisites they already know.

- **R-sim-route-05.a** [verified] WHEN a user answers both placement items of a topic in T01-T04 correctly THEN that topic is placed out and counts as done for unlocking; WHEN either is wrong THEN the topic stays open to learn.
  Test: `simulator/server/srs/placement_test.go::TestPlacementSkipsMasteredTopics`

### R-sim-route-06: Content languages

Index: Thai, language, translation, EN/TH toggle

A user picks English or Thai; technical terms stay English.

- **R-sim-route-06.a** [verified] WHEN the language is Thai THEN topics are served with their Thai text, and a topic without Thai text is served in English with a visible "English only" label.
  Test: `simulator/server/catalog/lang_test.go::TestThaiServedWhenPresent`
- **R-sim-route-06.b** [verified] WHEN a topic has a `th` block THEN it has the same text-block count, quiz ids, mock-defense ids, choice counts and rubric counts as the English, and each Thai MCQ answer is the choice at the English answer's position.
  Test: `simulator/server/catalog/lang_test.go::TestThaiMatchesEnglishStructure`

### R-sim-route-07: Look and accessibility

Index: theme, dark theme, contrast, reduced motion, keyboard, fonts

The app uses one dark theme that meets WCAG contrast, never signals status by color alone, respects the motion setting, works by keyboard and loads only bundled fonts.

- **R-sim-route-07.a** [verified] WHEN every text color token is paired with every background token it is used on THEN the ratio is at least 4.5:1, and at least 3:1 for control boundaries, focus rings and weight lines.
  Test: `simulator/web/src/theme/contrast.test.ts::every token pair meets WCAG`
- **R-sim-route-07.b** [verified] WHEN a status (correct, wrong, warning, due, locked) is shown THEN it has a glyph and a word as well as a color.
  Test: `simulator/web/src/shell/StatusLamp.test.tsx::status shows glyph and word`
- **R-sim-route-07.c** [verified] WHEN no motion setting is stored THEN it follows the OS reduced-motion preference; WHEN it is `off` THEN no element has a running animation or transition; WHEN it is `reduced` THEN only opacity changes of at most 150 ms remain.
  Test: `simulator/web/src/shell/motion.test.ts::motion setting follows the OS and off disables animation`
- **R-sim-route-07.d** [verified] WHEN the user uses only the keyboard THEN they can move through the route, open a lesson, answer a quiz item and change a widget value, with a visible focus ring on each control.
  Test: `simulator/web/src/shell/keyboard.test.tsx::route lesson and practice work by keyboard`
- **R-sim-route-07.e** [verified] WHEN the built app loads THEN every font comes from the app's own files and no request leaves localhost.
  Test: `simulator/web/src/theme/fonts.test.ts::fonts load only from bundled files`
- **R-sim-route-07.f** [untested: manual layout check, passed at 900 px and 1440 px on 2026-12-17] WHEN the window is 900 px or 1440 px wide THEN the route, lesson and widget panel are usable without horizontal scrolling.
  Test: none
