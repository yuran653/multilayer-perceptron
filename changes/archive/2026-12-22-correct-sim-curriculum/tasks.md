# Tasks: correct-sim-curriculum

- [x] 1. Code: class order, clipping, golden trace, optimizer race removed, rows of removed content ignored, figure defaults, strings (criteria: R-sim-widgets-01.d/.e, 03.g, 04.a, 05.a/.i/.j; R-sim-practice-04.d, 07.d; R-sim-route-04.e)
  Check: `(cd simulator && go test ./...) && (cd simulator/web && npm test)`
- [x] 2. English content: sections A, B, D, E, F, G; route order and prereqs (criteria: R-sim-route-01.a/.c, 05.b)
  Check: `go test ./server/catalog ./server/srs`
- [x] 3. Fresh-context review of the English
  Check: recorded in Gates
- [x] 4. Thai for every changed block and string
  Check: `TestThaiMatchesEnglishStructure`, KaTeX test
- [x] 5. Thai gate
  Check: recorded in Gates
- [x] 6. Built app viewed in English and Thai
- [x] Final: run every command in `AGENTS.md`; archive the change.

## Gates

| Gate | Reviewer | Date | Commit | Result |
|---|---|---|---|---|
| English content, read-only and fresh context | `gemini-4-neon`, medium | 2026-12-22 | work tree before `5f71a8a` | All 26 topics read. Three findings: T03-Q06 and T08-Q08 asked for things taught later, both fixed; `--loss` missing from the program, which PR #18 (merged into this branch) adds. No open finding. |
| Thai, first run | `openrouter/deepseek/deepseek-v4.1-flash-1214`, fresh contexts, English source and Thai output only | 2026-12-22 | `fe73ef1` | Rejected: one sentence of T18 changed the meaning; three minor notes. All fixed. |
| Thai, second run | same | 2026-12-22 | `f14227b` | Approved, four minor notes. All fixed, so run again. |
| Thai, final | same | 2026-12-22 | `75656ae` | Approved: all 26 topics and both changed interface strings (1223 pairs), no defect. |

## Handoff

- **Current step:** archived; Thai gate approved; next is the pull request, then CI and the merge
- **Last passing check:** build, go vet, tsc, go test, npm test, e2e, pytest, sdd-check --strict --diff origin/main (2026-12-22)
- **Blockers / gotchas:** found and not fixed, outside the approved scope: (1) lesson text shows `\n` lists on one line; (2) the number inputs of the network widgets overlap at 1440 px; (3) the CSP blocks one small KaTeX font that Vite inlines as a `data:` URL.
