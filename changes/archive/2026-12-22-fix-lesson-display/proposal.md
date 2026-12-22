# Proposal: fix-lesson-display

Approval: the owner approved these three fixes, in one pull request merged to `main` by the lead agent, on 2026-12-22.

## Why

Three display problems, found while checking `changes/archive/2026-12-22-correct-sim-curriculum/`: lists in lessons show on one line, the network widgets' number inputs overlap, and the content security policy blocks one math font, so the browser logs an error and falls back to a second file format.

## What changes

- Lines of a lesson text block that start with `- ` or with a number, a dot and a space show as a bulleted or numbered list, with inline math and code typeset; other lines stay paragraphs.
- The number inputs of the three network widgets no longer overlap and are not cut off.
- Every math font loads from its first file; the content security policy blocks none.

## Capabilities affected

| Capability | New or existing | Delta |
|---|---|---|
| sim-route | existing | `specs/sim-route/spec.md` |
| sim-widgets | existing | `specs/sim-widgets/spec.md` |

## Out of scope

- Content edits, Thai text, quiz and mock text (none of it has line breaks), nested lists or other Markdown.
- Loosening the content security policy.

## Decisions checked

ADR-0008 and ADR-0006: no new library, colors only from `theme.css`, no remote fonts. No Thai text changes, so the Thai gate of ADR-0003 does not apply.

## Open questions

None.
