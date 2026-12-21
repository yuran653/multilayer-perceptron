# Tasks: add-client-widgets

- [x] 1. Widget id plumbing: Go known ids, TS `WidgetId`, dispatcher in `Widget.tsx` (criteria: R-sim-widgets-03.c, R-sim-widgets-04.a)
  Check: `(cd simulator && go test ./server/catalog)`; `npx tsc --noEmit`
- [x] 2. Pure maths modules and tests (criteria: R-sim-widgets-04.b to .h)
  Check: `(cd simulator/web && npm test)`
- [x] 3. Components: `activation-explorer`, `softmax-lab`, `bce-curve` (criteria: R-sim-widgets-04.i)
  Check: `Explorers.test.tsx`; screenshot EN and TH
- [x] 4. Components: `learning-curves`, `fit-lab`, `threshold-lab`, `gd-lab`
  Check: `Explorers.test.tsx`; screenshot EN and TH
- [x] 5. Content: place the widgets in the eleven topics (criteria: R-sim-widgets-04.a)
  Check: `(cd simulator && go test ./...)`
- [x] Final: run every command in `AGENTS.md`; merge the delta; archive.

## Handoff

- **Current step:** done, archived
- **Last passing check:** none yet
- **Blockers / gotchas:** unrelated uncommitted `mlp/` work in the tree: do not touch or commit.
