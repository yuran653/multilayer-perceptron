# Capability: sim-route

> Current behavior. Changed only by archiving a change or by `/compact-spec`.

## Purpose

The study simulator's lessons, route order and unlocking, figures, inline math, placement, content languages, and the app shell's look and accessibility, used by a student preparing the oral defense.

## Requirements

### R-sim-route-01: Content is validated before it is served

Index: content check, YAML schema, topic files, KaTeX, size caps

The simulator serves only content that passes every content rule; one broken rule stops it with a message naming the file and the rule.

- **R-sim-route-01.a** [verified] WHEN the shipped `route.yaml` and `topics/T01..T26.yaml` are loaded THEN all 26 topics load, ids are unique, every prereq exists and the prereq graph has no cycle, every MCQ answer is one of its choices, every numeric answer parses, every free-text quiz item has a rubric of 2 to 5 points, no line starts with the word `skip`, every figure and widget id is known, and every topic has a lesson of at most 400 words, at most 8 quiz items and at most 2 mock-defense items.
  Test: `simulator/server/catalog/catalog_test.go::TestContentValid`
- **R-sim-route-01.b** [verified] WHEN a topic file breaks any rule in .a, or has an unbalanced inline `$` THEN loading fails with an error naming the file and the rule, and the server does not start.
  Test: `simulator/server/catalog/catalog_test.go::TestInvalidContentRejected`
- **R-sim-route-01.c** [verified] WHEN `route.yaml` is read THEN it lists the 26 topics exactly once in the order T01 T02 T03 T04 T26 T16 T05 T06 T07 T08 T09 T10 T11 T12 T13 T14 T15 T18 T17 T19 T20 T22 T21 T25 T23 T24, and every topic comes after all of its prereqs.
  Test: `simulator/server/catalog/catalog_test.go::TestRouteOrder`
- **R-sim-route-01.d** [verified] WHEN every formula block and every inline `$...$` span is rendered with KaTeX with errors enabled THEN none fails.
  Test: `simulator/web/src/content/katex.test.ts::renders every formula`

### R-sim-route-02: Route and unlocking

Index: route, sidebar, unlock, prerequisites, progress

The route lists the topics in route order with their state; with sign-in, a topic opens only when all its prereqs are done or placed out.

- **R-sim-route-02.a** [verified] WHEN the route is requested THEN it returns the 26 topics in `route.yaml` order with title, prereqs and estimated minutes, and in local mode without progress every topic is open.
  Test: `simulator/server/httpapi/route_test.go::TestRouteListsTopicsInOrder`
- **R-sim-route-02.b** [verified] WHEN a user has answered a topic's quiz with at least 70% correct THEN that topic is done, and a topic whose prereqs are not all done or placed out is locked and cannot be opened.
  Test: `simulator/server/httpapi/route_test.go::TestRouteLocksUntilPrereqsDone`

### R-sim-route-03: Lessons render their blocks

Index: lesson, inline math, formula, text block, list, bullets

A lesson shows its text, formula, figure and widget blocks in file order, with inline math typeset.

- **R-sim-route-03.a** [verified] WHEN a topic opens THEN its blocks appear in file order, `$...$` in text is shown as typeset math, `\$` as a dollar sign, and formula blocks as display math.
  Test: `simulator/web/src/lesson/Lesson.test.tsx::renders blocks in order with inline math`
- **R-sim-route-03.b** [verified] WHEN lines of a text block start with `- `, or with a number, a dot and a space, THEN neighboring lines of the same kind show as one bulleted or numbered list with one item per line, without the marker and with inline math and code typeset, and the lines before and after stay paragraphs; WHEN `- ` or `1. ` stands inside a line THEN it stays text.
  Test: `simulator/web/src/lesson/Lesson.test.tsx::shows list lines as real lists`

### R-sim-route-04: Static figures

Index: figure, activation plot, gradient descent bowl, learning curves, confusion matrix, Thai figure

Four figures illustrate topics without a live widget: `activations` (T06), `gd-bowl` (T12), `fit-curves` (T20), `confusion-matrix` (T21). Their text follows the chosen language as R-sim-route-06 states.

- **R-sim-route-04.a** [verified] WHEN a lesson has a figure block THEN the named figure renders with a text alternative describing what it shows.
  Test: `simulator/web/src/figures/Figures.test.tsx::each figure renders with a text alternative`
- **R-sim-route-04.b** [verified] WHEN the `gd-bowl` learning rate is set to 0.1, 1.0 and 1.1 on L(w) = w^2 from w = 3 THEN the step path converges towards 0, alternates between 3 and -3, and grows in size, respectively.
  Test: `simulator/web/src/figures/gdBowl.test.ts::path by learning rate`
- **R-sim-route-04.c** [verified] WHEN the `confusion-matrix` figure shows counts THEN its accuracy, precision, recall and F1 equal the formulas for those counts, with M as the positive class.
  Test: `simulator/web/src/figures/confusion.test.ts::metrics from counts`
- **R-sim-route-04.d** [verified] WHEN the language is Thai THEN each figure's title, description, text alternative, control labels, legend and outcome words are Thai, with technical terms and formulas unchanged and the outcome glyphs (✓, !, ✕) kept; WHEN switched back to English THEN they are English again.
  Test: `simulator/web/src/figures/Figures.test.tsx::figure text follows the language`
- **R-sim-route-04.e** [verified] WHEN the `confusion-matrix` figure opens THEN it shows the validation counts of the MLP program's default run: TP 41, FN 1, FP 1, TN 71.
  Test: `simulator/web/src/figures/Figures.test.tsx::confusion matrix opens with the program's validation counts`

### R-sim-route-05: Placement quiz

Index: placement, skip math, placement quiz

A placement quiz lets a user skip the math prerequisites they already know.

- **R-sim-route-05.a** [verified] WHEN a user answers both placement items of a topic in T01-T04 correctly THEN that topic is placed out and counts as done for unlocking; WHEN either is wrong THEN the topic stays open to learn.
  Test: `simulator/server/srs/placement_test.go::TestPlacementSkipsMasteredTopics`
- **R-sim-route-05.b** [verified] WHEN placement is offered on the shipped content THEN its two items per topic test what backpropagation needs: T01 the shape of a batch times W and one entry of a matrix product (T01-Q05, T01-Q06), T02 the chain rule twice (T02-Q07, T02-Q04), T03 a gradient added over several paths and a partial derivative at a point (T03-Q07, T03-Q02), T04 softmax and log(0) (T04-Q04, T04-Q05).
  Test: `simulator/server/srs/placement_test.go::TestPlacementAsksWhatBackpropNeeds`

### R-sim-route-06: Content languages

Index: Thai, language, translation, EN/TH toggle, route titles, placement

A user picks English or Thai; technical terms stay English.

- **R-sim-route-06.a** [verified] WHEN the language is Thai THEN topics are served with their Thai text, and a topic without Thai text is served in English with a visible "English only" label.
  Test: `simulator/server/catalog/lang_test.go::TestThaiServedWhenPresent`
- **R-sim-route-06.b** [verified] WHEN a topic has a `th` block THEN it has the same text-block count, quiz ids, mock-defense ids, choice counts and rubric counts as the English, and each Thai MCQ answer is the choice at the English answer's position.
  Test: `simulator/server/catalog/lang_test.go::TestThaiMatchesEnglishStructure`
- **R-sim-route-06.c** [verified] WHEN the language is Thai THEN the route lists each topic's title in Thai where the topic has Thai text, and in English otherwise.
  Test: `simulator/server/httpapi/lang_test.go::TestRouteAndPlacementServeThai`
- **R-sim-route-06.d** [verified] WHEN the language is Thai THEN the placement quiz shows each item in Thai where its topic has Thai text; WHEN the user answers with the Thai choice text THEN grading is the same as for the English choice text.
  Test: `simulator/server/srs/placement_test.go::TestPlacementAcceptsThaiChoice`
- **R-sim-route-06.e** [verified] WHEN the user switches to Thai THEN the header, sidebar, placement and review labels of the app are shown in Thai, and back in English when switched back.
  Test: `simulator/web/src/App.test.tsx::switching to Thai translates the app labels`

### R-sim-route-07: Look and accessibility

Index: theme, dark theme, contrast, reduced motion, keyboard, fonts, spotlight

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
- **R-sim-route-07.f** [verified] WHEN the window is 900 px or 1440 px wide, in English or Thai, THEN the route, every lesson and its widget panel show without horizontal scrolling; at 900 px the widget panel is hidden until its toggle opens it, and opened it fits the window.
  Test: `simulator/web/e2e/browser.e2e.ts::route lessons and widget panel fit 900 and 1440 px without horizontal scroll`
  Test: none
- **R-sim-route-07.g** [verified] WHEN the motion setting is `full` and the pointer moves over a panel THEN that panel's spotlight follows the pointer; WHEN it is `reduced` or `off` THEN the spotlight does not move.
  Test: `simulator/web/src/shell/spotlight.test.tsx::spotlight follows the pointer only under full motion`
- **R-sim-route-07.h** [verified] WHEN any font of the built app is needed, math fonts included, THEN it loads and the content security policy blocks nothing.
  Test: `simulator/web/e2e/browser.e2e.ts::every bundled font loads under the content security policy`

### R-sim-route-08: Quiz and mock text is typeset like lessons

Index: math in quiz, typeset, practice font, placement text, mock text

Math in quiz and mock-defense text is written between `$` and shown typeset wherever the text is shown; Practice uses the lesson's type.

- **R-sim-route-08.a** [verified] WHEN any quiz item (prompt, choices, answer, explanation, reference, rubric) or mock-defense item (prompt, model answer, rubric), in English or Thai, has `^`, `\` or `_` outside `$...$` and backtick spans, or an unbalanced `$`, THEN content loading fails with an error naming the file and the rule.
  Test: `simulator/server/catalog/catalog_test.go::TestQuizMathMustBeTypeset`
- **R-sim-route-08.b** [verified] WHEN Practice, Placement or Mock defense show a prompt, choice, expected answer, explanation, reference, model answer or rubric point containing `$...$` THEN the math is shown typeset and a backtick span as code.
  Test: `simulator/web/src/practice/Practice.test.tsx::quiz text is typeset like lessons`
- **R-sim-route-08.c** [verified] WHEN a Practice item is shown, in English or Thai, THEN its prompt, choices, inputs and the feedback of a correct and a wrong answer use the same font family and body size as lesson text; the feedback shows a glyph and a word; and while Thai is selected none of Practice's English labels remains.
  Test: `simulator/web/e2e/browser.e2e.ts::practice uses lesson type with Thai labels and glyph and word feedback`
  Test: none
