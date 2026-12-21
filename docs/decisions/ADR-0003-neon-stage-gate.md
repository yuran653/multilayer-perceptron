# ADR-0003: Gemini 4 Neon approval gates simulator stages

- Status: accepted
- Date: 2026-12-17
- Supersedes: none
- Change: `changes/archive/2026-12-17-build-study-simulator/`

## Context

`AGENTS.md` requires explicit human approval of a change proposal before implementation. For the study simulator the user chose a different gate: Opus does the work and Gemini 4 Neon validates it.

## Decision

For `changes/archive/2026-12-17-build-study-simulator/` only, Gemini 4 Neon's recorded approval alone gates each stage (Stage 1 analysis, Stage 2 route and content, later design and build) and the final merge. This deliberately overrides the human-approval default in `AGENTS.md` for this change. The approval is recorded in the change folder with the date and the reviewed commit. Changes to `docs/constitution.md` still need explicit human approval, as the constitution requires.

## Amendment (2026-12-17, Stage 3)

- Delegated approvals: wherever the process needs human approval for this change (`AGENTS.md` "Wait for explicit approval", reviewer approval of an `[untested]` exception or a downgraded criterion, the final merge), the user delegated it to a reviewer model: `claude-opus-5-5` at extra-high effort, in a fresh context. Constitution changes are excluded and still need explicit human approval.
- Neon (`gemini-4-neon`, high) gates Stage 3 and milestones M1-M4, reviewing only the milestone diff and `tasks.md`.
- M5 (Thai): `claude-sonnet-5-5` translates and `gemini-4-hydrogen` approves; if hydrogen is not listed in the model routing, `claude-sonnet-5-5` at the same effort in a fresh context gates it, given only the English source and the Thai output.
- Gate results are recorded in the Gates table of `changes/archive/2026-12-17-build-study-simulator/tasks.md`.
- Gate vs CI, for every PR: CI passes on the head commit and the expected job actually ran (`sdd-integrity` for PRs into `main`, `simulator` when `simulator/**` changed; no checks at all is not a pass); the gate reviews that exact commit; the result is recorded in a commit touching only the Gates and Handoff sections of `tasks.md`; CI passes again; then merge, always as a merge commit. If CI fails or the gate rejects, fix on the same branch and re-gate the new commit; any other commit after an approval cancels it. Never `--admin`, `[skip ci]`, or a merge over a red check.

## Amendment (2026-12-21, Thai gate)

- The user decided on 2026-12-21 that no human Thai review will happen.
- The Thai gate, for M5 and for every later change that adds or edits Thai text, is a review by `openrouter/deepseek/deepseek-v4.1-flash-1214`, in a fresh context, given only the English source and the Thai output. Its recorded approval, with the date and the reviewed commit, is the Thai gate. It replaces `gemini-4-hydrogen` and its `claude-sonnet-5-5` fallback above, and any "native-speaker review" listed as a pending risk in a change.
- This is a development-time review of static content, not the runtime grader: ADR-0004 and ADR-0007 are unchanged. Constitution changes still need explicit human approval.

## Rejected alternatives

| Alternative | Why rejected |
|---|---|
| Human approval of every stage (AGENTS.md default) | The user chose to delegate the gate to Neon. |
| Opus self-approval | No independent check. |

## Consequences

Stages move without waiting for the user. A Neon error passes unnoticed until the user reviews. A rejection by Neon stops the stage until it is fixed and re-reviewed.

## Do not

- Do not start the next simulator stage or milestone, or merge it, without the recorded gate approval of ADR-0003 (Neon for Stage 3 and M1-M4, the Thai gate for M5 and any later Thai text (since 2026-12-21 the DeepSeek review of its amendment, never waiting for a human Thai review), the delegated reviewer elsewhere), or merge a PR whose checks are not green on its head commit, or whose gate approved a different commit, and do not treat any model approval as approval of a constitution change: the constitution keeps human approval. (ADR-0003)
