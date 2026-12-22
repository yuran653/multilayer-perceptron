# Proposal: correct-sim-curriculum

## Why

The simulator prepares one learner, the repository owner, to defend their own program. An audit found claims the subject PDF or the program contradicts, topics out of order, examples that do not match the program, and bonus topics the owner will not do.

## What changes

- Lessons, quizzes, rubrics and model answers state only what the subject PDF or the program supports (seven corrected claims: zero weights, sigmoid gradient scale, batch averaging, first-epoch loss, learning-rate and layer-size predictions, W layout, the two required curves).
- Examples use the owner's program: 455/114 rows, its real metrics, benign first (B = (1, 0), M = (0, 1)), clipping at 1e-12, the real contents of the saved model. Subject numbers stay only where labelled as the subject's sample.
- The route has 26 topics in a new order; no quiz item needs a topic taught later.
- The bonus topics T27 and T28 and the `optimizer-race` widget are gone. Stored reviews, progress and mock answers for removed items are ignored, not errors.
- Placement asks what backpropagation needs: matrix shapes and products, the chain rule, gradients summed over paths, softmax and log(0).
- The network widgets show the output neurons in the order (B, M).
- Every changed text is changed in Thai as well.

## Capabilities affected

| Capability | New or existing | Delta |
|---|---|---|
| sim-route | existing | `specs/sim-route/spec.md` |
| sim-widgets | existing | `specs/sim-widgets/spec.md` |
| sim-practice | existing | `specs/sim-practice/spec.md` |

## Out of scope

- `mlp/`, `SUBJECT.md` and their specs (a parallel change owns them).
- New topics, widgets or libraries; any bonus work.

## Decisions checked

- ADR-0002: simulator and MLP never import each other. Numbers from the program are measured outside the repository and written into the text.
- ADR-0003: the Thai gate applies to every Thai edit.
- ADR-0004, ADR-0008: static content only; no new chart, animation or CSS library, no color outside `theme.css`.
- New: ADR-0009 records mandatory-only content and the program as the source of examples.

## Approval

Approved by the owner on 2026-12-22, before implementation, for exactly this scope, including the branch, the pull request and the merge into `main` by the lead agent once checks are green. Relayed by the parent agent's brief (T3 thread b70cb0c9-3f5f-4549-bbc4-b5648245f0aa).

## Open questions

None.
