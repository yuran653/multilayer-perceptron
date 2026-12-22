# Tasks: correct-sim-curriculum

- [ ] 1. Code: class order, clipping, golden trace, optimizer race removed, rows of removed content ignored, figure defaults, strings (criteria: R-sim-widgets-01.d/.e, 03.g, 04.a, 05.a/.i/.j; R-sim-practice-04.d, 07.d; R-sim-route-04.e)
  Check: `(cd simulator && go test ./...) && (cd simulator/web && npm test)`
- [ ] 2. English content: sections A, B, D, E, F, G; route order and prereqs (criteria: R-sim-route-01.a/.c, 05.b)
  Check: `go test ./server/catalog ./server/srs`
- [ ] 3. Fresh-context review of the English
  Check: recorded in Gates
- [ ] 4. Thai for every changed block and string
  Check: `TestThaiMatchesEnglishStructure`, KaTeX test
- [ ] 5. Thai gate
  Check: recorded in Gates
- [ ] 6. Built app viewed in English and Thai
- [ ] Final: run every command in `AGENTS.md`; archive the change.

## Gates

| Gate | Reviewer | Date | Commit | Result |
|---|---|---|---|---|

## Handoff

- **Current step:** 1 and 2
- **Last passing check:** none yet
- **Blockers / gotchas:** none
