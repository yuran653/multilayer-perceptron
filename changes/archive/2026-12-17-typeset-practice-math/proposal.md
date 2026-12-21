# Proposal: typeset-practice-math

Change 1 of 4 (order: typeset-practice-math, animate-existing-widgets, add-client-widgets, add-server-widgets). Planned and approved together; each is implemented, verified and archived before the next starts.

## Why

Lessons show typeset math (`$x^2$` through KaTeX) but Practice, Placement and Mock defense show the raw quiz text, so users read `x^3`, `e^x` and `tanh^2(z)` as code-like plain text. Practice also looks unlike the lessons: mono question tags and inputs, small plain feedback, and a few English-only labels in Thai mode.

## What changes

- Every learner-visible quiz and mock-defense text in `simulator/content/topics/` (EN and TH: prompts, choices, MCQ answers, explanations, free-text references, rubric points, mock prompts and model answers) writes math inside `$...$`, as lessons do. About 112 lines are affected.
- Content validation fails, naming file and rule, when such a text has `^`, `\` or `_` outside `$...$` and backtick spans.
- Practice, Placement and Mock defense render those texts as lessons do (typeset math, backtick code), including choices, the expected answer, explanations, references and rubric points.
- Practice uses the lesson's type: prompt as body text, the `Q01` tag as a small chip, inputs and feedback in the UI sans font, feedback in a tinted card; its remaining English labels (choices legend, LLM-unavailable note, error and score labels) follow the chosen language.

## Capabilities affected

| Capability | New or existing | Delta |
|---|---|---|
| sim-route | existing | `specs/sim-route/spec.md` |

## Out of scope

- Rewriting lesson text, changing any question's meaning, answer or Thai wording (only `$` wrapping of math).
- Quiz history already stored in the database keeps its old plain strings.
- Widgets (changes 2 to 4).

## Decisions checked

ADR-0008: colors from `theme.css` only, status keeps glyph and word. ADR-0004: the runtime LLM still receives only question, reference, rubric and answer text; wrapping math in `$` changes those strings but not what is sent.

## Open questions

- None. Approved: the user's answers to the design questions Q6 (a) and Q10-Q13 on 2026-12-17.
