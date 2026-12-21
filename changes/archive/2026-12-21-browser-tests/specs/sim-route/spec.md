# Delta: sim-route

At merge, criteria not reworded here (07.a-e, 07.g, 08.a-b) keep their current status and `Test:` line. The reworded ones, 07.f and 08.c, become `[verified]` with the `Test:` lines given.

## MODIFIED

### R-sim-route-07: Look and accessibility

Index: theme, dark theme, contrast, reduced motion, keyboard, fonts, spotlight

The app uses one dark theme that meets WCAG contrast, never signals status by color alone, respects the motion setting, works by keyboard and loads only bundled fonts.

- **R-sim-route-07.a** WHEN every text color token is paired with every background token it is used on THEN the ratio is at least 4.5:1, and at least 3:1 for control boundaries, focus rings and weight lines.
- **R-sim-route-07.b** WHEN a status (correct, wrong, warning, due, locked) is shown THEN it has a glyph and a word as well as a color.
- **R-sim-route-07.c** WHEN no motion setting is stored THEN it follows the OS reduced-motion preference; WHEN it is `off` THEN no element has a running animation or transition; WHEN it is `reduced` THEN only opacity changes of at most 150 ms remain.
- **R-sim-route-07.d** WHEN the user uses only the keyboard THEN they can move through the route, open a lesson, answer a quiz item and change a widget value, with a visible focus ring on each control.
- **R-sim-route-07.e** WHEN the built app loads THEN every font comes from the app's own files and no request leaves localhost.
- **R-sim-route-07.f** WHEN the window is 900 px or 1440 px wide, in English or Thai, THEN the route, every lesson and its widget panel show without horizontal scrolling; at 900 px the widget panel is hidden until its toggle opens it, and opened it fits the window.
  Test: `simulator/web/e2e/browser.e2e.ts::route lessons and widget panel fit 900 and 1440 px without horizontal scroll`
- **R-sim-route-07.g** WHEN the motion setting is `full` and the pointer moves over a panel THEN that panel's spotlight follows the pointer; WHEN it is `reduced` or `off` THEN the spotlight does not move.

### R-sim-route-08: Quiz and mock text is typeset like lessons

Index: math in quiz, typeset, practice font, placement text, mock text

Math in quiz and mock-defense text is written between `$` and shown typeset wherever the text is shown; Practice uses the lesson's type.

- **R-sim-route-08.a** WHEN any quiz item (prompt, choices, answer, explanation, reference, rubric) or mock-defense item (prompt, model answer, rubric), in English or Thai, has `^`, `\` or `_` outside `$...$` and backtick spans, or an unbalanced `$`, THEN content loading fails with an error naming the file and the rule.
- **R-sim-route-08.b** WHEN Practice, Placement or Mock defense show a prompt, choice, expected answer, explanation, reference, model answer or rubric point containing `$...$` THEN the math is shown typeset and a backtick span as code.
- **R-sim-route-08.c** WHEN a Practice item is shown, in English or Thai, THEN its prompt, choices, inputs and the feedback of a correct and a wrong answer use the same font family and body size as lesson text; the feedback shows a glyph and a word; and while Thai is selected none of Practice's English labels remains.
  Test: `simulator/web/e2e/browser.e2e.ts::practice uses lesson type with Thai labels and glyph and word feedback`
