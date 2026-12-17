# ADR-0003: Gemini 4 Neon approval gates simulator stages

- Status: accepted
- Date: 2026-12-17
- Supersedes: none
- Change: none (open: `changes/build-study-simulator/`)

## Context

`AGENTS.md` requires explicit human approval of a change proposal before implementation. For the study simulator the user chose a different gate: Opus does the work and Gemini 4 Neon validates it.

## Decision

For `changes/build-study-simulator/` only, Gemini 4 Neon's recorded approval alone gates each stage (Stage 1 analysis, Stage 2 route and content, later design and build) and the final merge. This deliberately overrides the human-approval default in `AGENTS.md` for this change. The approval is recorded in the change folder with the date and the reviewed commit. Changes to `docs/constitution.md` still need explicit human approval, as the constitution requires.

## Rejected alternatives

| Alternative | Why rejected |
|---|---|
| Human approval of every stage (AGENTS.md default) | The user chose to delegate the gate to Neon. |
| Opus self-approval | No independent check. |

## Consequences

Stages move without waiting for the user. A Neon error passes unnoticed until the user reviews. A rejection by Neon stops the stage until it is fixed and re-reviewed.

## Do not

- Do not start the next simulator stage or merge it without a recorded Gemini 4 Neon approval, and do not treat Neon approval as approval of a constitution change: ADR-0003 delegates the gate, the constitution keeps human approval. (ADR-0003)
