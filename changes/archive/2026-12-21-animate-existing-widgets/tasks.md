# Tasks: animate-existing-widgets

- [x] 1. Restyle `widget.css` with tokens and sans labels (criteria: R-sim-widgets-03.b)
  Check: `(cd simulator/web && npm test)`; screenshot
- [x] 2. Per-edge signal animation, node count-up, weight tween, all under `data-anim` (criteria: R-sim-widgets-03.d)
  Check: `Widget.test.tsx::signal animates only under full motion`
- [x] 3. Play/Pause autoplay (criteria: R-sim-widgets-03.e)
  Check: `Widget.test.tsx::play steps to the last phase and pause holds`
- [x] 4. Labels in EN and TH (criteria: R-sim-widgets-03.f)
  Check: `Widget.test.tsx::widget labels follow the language`
- [x] 5. Widgets in T15, T22, T23 (criteria: R-sim-widgets-03.c)
  Check: `(cd simulator && go test ./server/catalog)`
- [x] Final: run every command in `AGENTS.md`; merge the delta; archive.

## Handoff

- **Current step:** done, archived
- **Last passing check:** none yet
- **Blockers / gotchas:** unrelated uncommitted `mlp/` work in the tree: do not touch or commit.
