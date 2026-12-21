# Tasks: restyle-bento-and-localize-route

- [x] 1. Server: `lang` on route and placement, Thai MCQ answer in `PlacedOut` (criteria: R-sim-route-06.c, .d)
  Check: `(cd simulator && go test ./...)`
- [x] 2. Web: Thai labels and `lang` on route and placement (criteria: R-sim-route-06.e)
  Check: `(cd simulator/web && npm test)`
- [x] 3. Theme tokens, shell CSS, Spotlight, Orbs, ProgressRing, language pill (criteria: R-sim-route-07.a, .c, .e, .g)
  Check: `(cd simulator/web && npx tsc --noEmit && npm test)`
- [x] 4. ADR-0008, spec merge, archive
  Check: `sh scripts/sdd-check.sh`
- [x] Final: run every command in `AGENTS.md`; archive the change.

## Handoff

- **Current step:** done, archived
- **Last passing check:** all AGENTS.md commands, 2026-12-17
- **Blockers / gotchas:** the working tree already holds unrelated uncommitted `mlp/` and `specs/mlp` work: do not touch or commit it.
