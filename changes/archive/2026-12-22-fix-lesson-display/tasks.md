# Tasks: fix-lesson-display

- [x] 1. The three tests, failing on the current code (criteria: R-sim-route-03.b, 07.h; R-sim-widgets-03.h)
  Check: `npm test` and `npm run e2e` fail in exactly these tests
- [x] 2. The three fixes (files: `Lesson.tsx`, `widget.css`, `vite.config.ts`)
  Check: `(cd simulator/web && npm test && npm run e2e)`
- [x] 3. Built app viewed: T16, T20, T22 and the three network widgets at 900 and 1440 px, English and Thai
- [x] Final: run every command in `AGENTS.md`; archive the change.

## Handoff

- **Current step:** archived; next is the pull request, then CI and the merge
- **Last passing check:** every AGENTS.md command and sdd-check --strict --diff origin/main (2026-12-22)
- **Blockers / gotchas:** none
