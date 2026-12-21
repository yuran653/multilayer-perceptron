# Tasks: typeset-practice-math

- [x] 1. Write the lint rule and its failing tests (files: `server/catalog/`; criteria: R-sim-route-08.a)
  Check: `(cd simulator && go test ./server/catalog)` fails on the shipped content before the rewrite
- [x] 2. Rewrite quiz and mock text by topic range with sub-agents; review diffs (files: `simulator/content/topics/`; criteria: R-sim-route-08.a)
  Check: `(cd simulator && go test ./...) && (cd simulator/web && npm test)`
- [x] 3. Typeset every quiz text in Practice, Placement, Mock defense (files: `practice/`, `mock/`, `placement/`; criteria: R-sim-route-08.b)
  Check: `(cd simulator/web && npm test)`
- [x] 4. Practice typography and Thai labels (files: `shell/shell.css`, `i18n.ts`; criteria: R-sim-route-08.c, R-sim-route-06.e)
  Check: screenshots in EN and TH; `npx tsc --noEmit`
- [x] Final: run every command in `AGENTS.md`; merge the delta into `specs/sim-route/spec.md`; archive the change.

## Handoff

- **Current step:** done, archived
- **Last passing check:** all AGENTS.md commands, 2026-12-17
- **Blockers / gotchas:** the working tree holds unrelated uncommitted `mlp/` work: do not touch or commit it.
- Note: the lint only forces `$` around text containing `^`, `\` or `_`; three MCQ lists (T02, T03, T06) were also wrapped whole so their choices read alike. Math with none of those characters (e.g. `f'(2)`, `sigmoid(0)`) outside MCQ lists is mostly still plain text.
