# Tasks: browser-tests

Ordered. Each task is one independently verifiable step with its own check. Tick a task only after its check passes. Never write to `simulator/local/`.

- [x] 1. Add `@playwright/test` exact-pinned (`npm install --save-dev --save-exact @playwright/test@<latest>`), the `e2e` script and `playwright.config.ts` (files: `simulator/web/package.json`, `simulator/web/package-lock.json`, `simulator/web/playwright.config.ts`)
  Check: the version in `package.json` has no `^` or `~`; `npm ci` downloads no browser; `(cd simulator/web && npm test)` runs the same Vitest files as before.
- [x] 2. Harness in `simulator/web/e2e/browser.e2e.ts`: temp folder, openssl certificate, free port, `config.yaml` mode 600, spawn `simulator/bin/simulator -local <tmp>` with a scrubbed env, skip placement, clean up (files: `simulator/web/e2e/browser.e2e.ts`)
  Check: `sh simulator/build.sh && (cd simulator/web && npm run e2e)` starts and stops the server; afterwards the temp folder is gone, `git status --porcelain` is unchanged, and `simulator/local/` has no file newer than the run (`find simulator/local -newer simulator/bin/simulator` lists nothing; do not open its files).
- [x] 3. Test `route lessons and widget panel fit 900 and 1440 px without horizontal scroll` (files: `simulator/web/e2e/browser.e2e.ts`; criteria: R-sim-route-07.f)
  Check: passes; fails once with a temporary `width: 2000px` on `.widget-panel` (reverted).
- [x] 4. Test `practice uses lesson type with Thai labels and glyph and word feedback` (files: `simulator/web/e2e/browser.e2e.ts`; criteria: R-sim-route-08.c)
  Check: passes; fails once with a temporary different `font-size` on the Practice prompt (reverted).
- [x] 5. Test `signal pulses and count-up run only under full motion` (files: `simulator/web/e2e/browser.e2e.ts`; criteria: R-sim-widgets-03.d)
  Check: passes; fails once with the `off` pulse `display: none` rule removed (reverted).
- [x] 6. `AGENTS.md` `Test:` line, `E2E` step in `.github/workflows/simulator.yml`, `simulator-web` note in `docs/architecture.md` (files: those three)
  Check: the `AGENTS.md` Test command passes locally; the PR's `simulator` job runs the E2E step green.
- [x] 7. ADR-0003 Thai-gate amendment and the reworded Do-not line in the ADR and `docs/decisions/INDEX.md`, text as in `design.md` (files: `docs/decisions/ADR-0003-neon-stage-gate.md`, `docs/decisions/INDEX.md`; plus `.agents/skills/model-routing/SKILL.md` only if the proposal's TODO-CLARIFY says so)
  Check: `sh scripts/sdd-check.sh` passes (C-05: the ADR's Do-not line matches the index).
- [x] Final: run every command in `AGENTS.md` (Build first); merge the deltas with 07.f, 08.c and 03.d `[verified]` and their `Test:` lines; add the Code paths to `specs/INDEX.md`; move this folder to `changes/archive/YYYY-MM-DD-browser-tests/`; re-run `sh scripts/sdd-check.sh`.

## Handoff

- **Current step:** done and archived; deltas merged into `specs/sim-route/spec.md`, `specs/sim-widgets/spec.md`, `specs/INDEX.md`; 07.f, 08.c, 03.d are `[verified]`.
- **Last passing check:** all `AGENTS.md` commands; `npm run e2e` green twice in a row (about 30 s).
- **Red runs (temporary, reverted):** `width: 2000px` on the open widget panel failed 07.f (panel left the viewport); a `1.3rem` Practice prompt failed 08.c (20.8px vs 16px); `display: block` for pulses under `off` failed 03.d.
- **Bug fixed:** `.panel-toggle` sat under the title (`.panel > *` gives every child z-index 1, the later title won), so at 900 px a long title (T18) blocked the click; `z-index: 2` on `.panel-toggle` in `shell.css`.
- **Found and fixed afterwards (outside the criteria):** at 900 px the open widget panel (fixed, z-index 20) covered its own toggle, so it could not be closed. A `.panel-close` button inside the open panel (shown below 1200 px, z-index 2 so the heading does not intercept it) now closes it, and the e2e clicks it instead of reloading the page.
- **Test notes:** the status lamp is compared by font family only (it is a 0.85em chip by design). Open question from the proposal (model-routing skill's Thai-gate line) was not touched.
- **Gotchas:** tests need `sh simulator/build.sh` first and Google Chrome; they never touch `simulator/local/`.
