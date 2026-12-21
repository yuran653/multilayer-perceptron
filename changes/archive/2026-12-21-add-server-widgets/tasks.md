# Tasks: add-server-widgets

- [x] 1. Registry, route and validation with `optimizer-race` first (criteria: R-sim-widgets-05.a, .b, .c)
  Check: `(cd simulator && go test ./server/widgets ./server/httpapi)`
- [x] 2. `minibatch`, `init-lab` (criteria: R-sim-widgets-05.d, .e)
  Check: `(cd simulator && go test ./server/widgets)`
- [x] 3. `normalize`, `split-seed` (criteria: R-sim-widgets-05.f, .g)
  Check: `(cd simulator && go test ./server/widgets)`
- [x] 4. Known ids and content: T13, T14, T17, T18, T27 (criteria: R-sim-widgets-05.i)
  Check: `(cd simulator && go test ./...)`
- [x] 5. Typed client and five components with EN/TH labels (criteria: R-sim-widgets-05.h)
  Check: `(cd simulator/web && npx tsc --noEmit && npm test)`; screenshots
- [x] Final: run every command in `AGENTS.md`; merge the delta; archive.

## Handoff

- **Current step:** done, archived
- **Last passing check:** none yet
- **Blockers / gotchas:** unrelated uncommitted `mlp/` work in the tree: do not touch or commit.
