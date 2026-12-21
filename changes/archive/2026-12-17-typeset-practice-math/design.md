# Design: typeset-practice-math

## Approach

Content: wrap math fragments in `$...$` in `simulator/content/topics/T01..T28.yaml`, EN and TH, delegated to Sonnet sub-agents by topic range (T01-T07, T08-T14, T15-T21, T22-T28) with a fixed brief, then reviewed by the new lint test and by reading the diff. An MCQ answer and its choice are changed together so `answer` still equals one choice exactly; the Thai block keeps the same answer position.

Lint: a new rule in `server/catalog` next to the existing unbalanced-`$` rule: strip `$...$` spans (respecting `\$`) and backtick spans, then reject `^`, `\` and `_` in the rest. Prose may still contain `*` and `/`.

UI: `MathText` (already used by lessons, Placement and choices) is applied to every learner-visible quiz text in `Practice.tsx`, `MockDefense.tsx` and `Placement.tsx` (expected answer, explanation, reference, rubric points, model answer). Practice CSS in `shell.css`: prompt as body text, `.serial` chip, inputs `font-family: var(--font-ui)`, `.feedback` as a tinted card. Remaining English labels move to `i18n.ts` (typed EN/TH).

## Modules and files touched

| Module | Files | Change |
|---|---|---|
| simulator-content | `simulator/content/topics/*.yaml` | `$` around math in quiz and mock text |
| simulator-server | `server/catalog/catalog.go` (+ tests, testdata) | new lint rule |
| simulator-web | `practice/Practice.tsx`, `mock/MockDefense.tsx`, `placement/Placement.tsx`, `i18n.ts`, `shell/shell.css`, tests | typeset and typography |

New modules or dependencies between modules: none.

## Contracts and data

No API change. Choice and answer strings of math items change (they gain `$`); grading compares the new strings, so the client and server stay consistent. Stored attempts keep old text as history only; spaced-repetition scheduling uses item ids and results, not answer text.

## Alternatives rejected

| Alternative | Why rejected |
|---|---|
| Auto-typeset `^` and `_` in the renderer | Heuristic; mis-renders names like `batch_size` and fails silently. |

Decision record needed: no.

## Verification

| Criterion | Test |
|---|---|
| R-sim-route-08.a | `simulator/server/catalog/catalog_test.go::TestQuizMathMustBeTypeset` (broken fixtures, then the shipped content) |
| R-sim-route-08.b | `simulator/web/src/practice/Practice.test.tsx::quiz text is typeset like lessons` |
| R-sim-route-08.c | `[untested: visual]`, checked by headless-Chrome screenshot in EN and TH |
| R-sim-route-01.d (existing) | `simulator/web/src/content/katex.test.ts::renders every formula` keeps passing on the new spans |

## Risks

- A wrong `$` span changes a question's meaning: contained by the lint, KaTeX render test, Thai structure test and diff review.
- MCQ choice rendering as KaTeX makes labels narrower or wider; checked by screenshot.
