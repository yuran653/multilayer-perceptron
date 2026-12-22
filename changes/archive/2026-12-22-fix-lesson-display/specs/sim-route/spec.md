# Delta: sim-route

## MODIFIED

### R-sim-route-03: Lessons render their blocks

Index: lesson, inline math, formula, text block, list, bullets

A lesson shows its text, formula, figure and widget blocks in file order, with inline math typeset.

- **R-sim-route-03.a** WHEN a topic opens THEN its blocks appear in file order, `$...$` in text is shown as typeset math, `\$` as a dollar sign, and formula blocks as display math.
- **R-sim-route-03.b** WHEN lines of a text block start with `- `, or with a number, a dot and a space, THEN neighboring lines of the same kind show as one bulleted or numbered list with one item per line, without the marker and with inline math and code typeset, and the lines before and after stay paragraphs; WHEN `- ` or `1. ` stands inside a line THEN it stays text.

### R-sim-route-07: Look and accessibility

Index: theme, dark theme, contrast, reduced motion, keyboard, fonts, spotlight

The app uses one dark theme that meets WCAG contrast, never signals status by color alone, respects the motion setting, works by keyboard and loads only bundled fonts.

- **R-sim-route-07.a** WHEN every text color token is paired with every background token it is used on THEN the ratio is at least 4.5:1, and at least 3:1 for control boundaries, focus rings and weight lines.
- **R-sim-route-07.b** WHEN a status (correct, wrong, warning, due, locked) is shown THEN it has a glyph and a word as well as a color.
- **R-sim-route-07.c** WHEN no motion setting is stored THEN it follows the OS reduced-motion preference; WHEN it is `off` THEN no element has a running animation or transition; WHEN it is `reduced` THEN only opacity changes of at most 150 ms remain.
- **R-sim-route-07.d** WHEN the user uses only the keyboard THEN they can move through the route, open a lesson, answer a quiz item and change a widget value, with a visible focus ring on each control.
- **R-sim-route-07.e** WHEN the built app loads THEN every font comes from the app's own files and no request leaves localhost.
- **R-sim-route-07.f** WHEN the window is 900 px or 1440 px wide, in English or Thai, THEN the route, every lesson and its widget panel show without horizontal scrolling; at 900 px the widget panel is hidden until its toggle opens it, and opened it fits the window.
- **R-sim-route-07.g** WHEN the motion setting is `full` and the pointer moves over a panel THEN that panel's spotlight follows the pointer; WHEN it is `reduced` or `off` THEN the spotlight does not move.
- **R-sim-route-07.h** WHEN any font of the built app is needed, math fonts included, THEN it loads and the content security policy blocks nothing.
