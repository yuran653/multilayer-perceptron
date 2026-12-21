# Delta: sim-route

## ADDED

### R-sim-route-08: Quiz and mock text is typeset like lessons

Index: math in quiz, typeset, practice font, placement text, mock text

Math in quiz and mock-defense text is written between `$` and shown typeset wherever the text is shown; Practice uses the lesson's type.

- **R-sim-route-08.a** [verified] WHEN any quiz item (prompt, choices, answer, explanation, reference, rubric) or mock-defense item (prompt, model answer, rubric), in English or Thai, has `^`, `\` or `_` outside `$...$` and backtick spans THEN content loading fails with an error naming the file and the rule.
- **R-sim-route-08.b** [verified] WHEN Practice, Placement or Mock defense show a prompt, choice, expected answer, explanation, reference, model answer or rubric point containing `$...$` THEN the math is shown typeset and a backtick span as code.
- **R-sim-route-08.c** [untested: visual] WHEN a Practice item is shown THEN its prompt, choices, inputs and feedback use the same font family and body size as lesson text, and no label stays English while Thai is selected.
