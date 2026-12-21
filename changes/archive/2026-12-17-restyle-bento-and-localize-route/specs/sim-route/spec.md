# Delta: sim-route

## MODIFIED

### R-sim-route-06: Content languages

Index: Thai, language, translation, EN/TH toggle, route titles, placement

A user picks English or Thai; technical terms stay English.

- **R-sim-route-06.a** WHEN the language is Thai THEN topics are served with their Thai text, and a topic without Thai text is served in English with a visible "English only" label.
- **R-sim-route-06.b** WHEN a topic has a `th` block THEN it has the same text-block count, quiz ids, mock-defense ids, choice counts and rubric counts as the English, and each Thai MCQ answer is the choice at the English answer's position.
- **R-sim-route-06.c** WHEN the language is Thai THEN the route lists each topic's title in Thai where the topic has Thai text, and in English otherwise.
- **R-sim-route-06.d** WHEN the language is Thai THEN the placement quiz shows each item in Thai where its topic has Thai text; WHEN the user answers with the Thai choice text THEN grading is the same as for the English choice text.
- **R-sim-route-06.e** WHEN the user switches to Thai THEN the header, sidebar, placement and review labels of the app are shown in Thai, and back in English when switched back.

### R-sim-route-07: Look and accessibility

Index: theme, dark theme, contrast, reduced motion, keyboard, fonts, spotlight

The app uses one dark theme that meets WCAG contrast, never signals status by color alone, respects the motion setting, works by keyboard and loads only bundled fonts.

- **R-sim-route-07.a** WHEN every text color token is paired with every background token it is used on THEN the ratio is at least 4.5:1, and at least 3:1 for control boundaries, focus rings and weight lines.
- **R-sim-route-07.b** WHEN a status (correct, wrong, warning, due, locked) is shown THEN it has a glyph and a word as well as a color.
- **R-sim-route-07.c** WHEN no motion setting is stored THEN it follows the OS reduced-motion preference; WHEN it is `off` THEN no element has a running animation or transition; WHEN it is `reduced` THEN only opacity changes of at most 150 ms remain.
- **R-sim-route-07.d** WHEN the user uses only the keyboard THEN they can move through the route, open a lesson, answer a quiz item and change a widget value, with a visible focus ring on each control.
- **R-sim-route-07.e** WHEN the built app loads THEN every font comes from the app's own files and no request leaves localhost.
- **R-sim-route-07.f** WHEN the window is 900 px or 1440 px wide THEN the route, lesson and widget panel are usable without horizontal scrolling.
- **R-sim-route-07.g** WHEN the motion setting is `full` and the pointer moves over a panel THEN that panel's spotlight follows the pointer; WHEN it is `reduced` or `off` THEN the spotlight does not move.
