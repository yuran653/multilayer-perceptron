# Design: browser-tests

## Approach

One Playwright test file drives the real built binary in the installed Google Chrome. Nothing in the app changes.

**Dependency.** `@playwright/test` `1.66.1` (latest on 2026-12-21; re-check with `npm view @playwright/test version` and pin exactly, no `^`) in `simulator/web` devDependencies, `package-lock.json` updated by `npm install --save-exact`. It downloads no browser on install; nobody runs `npx playwright install`. Script: `"e2e": "playwright test"`.

**Config** `simulator/web/playwright.config.ts`: `testDir: "e2e"`, `testMatch: "*.e2e.ts"` (the `.e2e.ts` suffix keeps the file out of Vitest's default `*.test.*`/`*.spec.*` glob, so `npm test` is unchanged), `workers: 1`, `reporter: "list"`, `outputDir` under `os.tmpdir()` (no `test-results/` in the repo), `use: { channel: "chrome", headless: true, ignoreHTTPSErrors: true, reducedMotion: "no-preference" }`.

**Harness** (top of `simulator/web/e2e/browser.e2e.ts`, `test.beforeAll` / `test.afterAll`, run serially):

1. `fs.mkdtemp(os.tmpdir()/sim-e2e-)`: the only folder the run writes to.
2. Throwaway self-signed certificate there: `openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=localhost -keyout localhost-key.pem -out localhost.pem` (cwd = temp dir), then `chmod 600` the key.
3. A free port: listen on `127.0.0.1:0` with `node:net`, read the port, close.
4. `config.yaml`, written with mode `0o600`: `bind: 127.0.0.1`, `port: <free>`, `auth: local`, `db: e2e.db`. TLS names are the defaults; relative paths resolve inside the `-local` folder, so the database and its `-wal`/`-shm` files land in the temp dir.
5. Spawn the absolute path of `simulator/bin/simulator` (resolved from the test file's URL) with `["-local", tmp]`, `cwd: tmp`, and an env of only `PATH` and `HOME=tmp`: no `OPENROUTER_API_KEY` (no LLM call, no spend) and no `SIM_*`. Missing binary: fail with "run `sh simulator/build.sh` first".
6. Wait up to 15 s for the log line `serving https://localhost:<port>`; on exit or timeout, fail with the captured output.
7. `afterAll`: kill the process, wait for exit, `fs.rm(tmp, { recursive: true })`.

The base URL is `https://localhost:<port>` (the server's Origin check expects exactly that). A fresh database shows the placement first: the harness opens one page and presses its Skip button once; the result is stored only in `e2e.db`. Each test gets a fresh browser context; motion and language are set through the app's own controls or, before load, the `localStorage` keys the app reads (`motion`, `language`).

**Tests** (each cites its criterion ID in a comment above it):

| Test name | Criterion | What it checks |
|---|---|---|
| `route lessons and widget panel fit 900 and 1440 px without horizontal scroll` | R-sim-route-07.f | For widths 900 and 1440 (height 900), EN and TH: the route and every topic's lesson (topic ids from `GET /api/route`) have `scrollWidth <= clientWidth` on the document and the main and side columns. Where a lesson has a widget: at 1440 the panel is visible and does not overflow; at 900 the panel is hidden, its toggle (`aria-controls="widget-panel"`) is visible, a click sets `aria-expanded="true"`, the panel shows inside the viewport and neither it nor the document scrolls horizontally. |
| `practice uses lesson type with Thai labels and glyph and word feedback` | R-sim-route-08.c | In EN then TH, on a topic whose Practice has a choice item and a typed-answer item: computed `font-family` and `font-size` of the prompt, choices, text input and the feedback of one correct and one wrong answer equal those of a lesson paragraph; each feedback's status starts with a glyph (✓, ✕ or !) followed by a word. Labels: the texts of Practice's buttons, labels and headings outside the item content, collected in EN, must not appear in Practice's text in TH. |
| `signal pulses and count-up run only under full motion` | R-sim-widgets-03.d | On a `forward-pass` lesson at 1440 px, after Next: under `full`, every `.wg-pulse` of the active layer has a running `CSSAnimation` named `wg-flow` (`el.getAnimations()`, `playState === "running"`), their animation delays do not decrease in DOM (step) order, and a node value sampled on successive animation frames passes through an intermediate value. Under `reduced` and `off`: no `.wg-pulse` is displayed (computed `display: none` or absent), `getAnimations()` on the widget subtree has no `CSSAnimation` and no `CSSTransition` whose `transitionProperty` is not `opacity`, and node values are final on the first frame. |

**Proof that each test can fail** (Test rules): each test is run once against a temporary local sabotage that is reverted, not committed: a `width: 2000px` rule on the widget panel (07.f), a different `font-size` on the Practice prompt (08.c), removing the `display: none` rule for pulses under `off` (03.d). Record the three red runs in the Handoff.

**Docs and CI.**

- `AGENTS.md`, `Test:` line becomes: ``(cd simulator && go test ./...) && (cd simulator/web && npm test && npm run e2e)``, followed by: "(e2e needs `sh simulator/build.sh` first and Google Chrome installed)".
- `.github/workflows/simulator.yml`: after the `Test` step, add:
  ```yaml
      # R-sim-route-07.f, R-sim-route-08.c, R-sim-widgets-03.d in the runner's preinstalled Google Chrome; no browser download.
      - name: E2E
        run: (cd simulator/web && npm run e2e)
  ```
  GitHub's `ubuntu-latest` image ships Google Chrome stable at the path Playwright's `chrome` channel looks for, and `openssl`; the Build step already made `simulator/bin/simulator`. Keeping `Test` and `E2E` as separate steps shows which one failed; together they run the `AGENTS.md` line.
- `docs/architecture.md`, `simulator-web` row, Responsibility: append "; its e2e test (`e2e/`) runs the built binary from `simulator/bin/`". The test talks to the server over HTTPS only and imports nothing from the server module, so "May depend on" is unchanged. The test file must not spell the server module's path, or the C-04 check flags it.

**Thai gate record.** In `docs/decisions/ADR-0003-neon-stage-gate.md`, after the Stage 3 amendment, add:

> ## Amendment (2026-12-21, Thai gate)
>
> - The user decided on 2026-12-21 that no human Thai review will happen.
> - The Thai gate, for M5 and for every later change that adds or edits Thai text, is a review by `openrouter/deepseek/deepseek-v4.1-flash-1214`, in a fresh context, given only the English source and the Thai output. Its recorded approval, with the date and the reviewed commit, is the Thai gate. It replaces `gemini-4-hydrogen` and its `claude-sonnet-5-5` fallback above, and any "native-speaker review" listed as a pending risk in a change.
> - This is a development-time review of static content, not the runtime grader: ADR-0004 and ADR-0007 are unchanged. Constitution changes still need explicit human approval.

The "Do not" line, identical in the ADR and in `docs/decisions/INDEX.md`, replaces "the Thai gate for M5" with "the Thai gate for M5 and any later Thai text (since 2026-12-21 the DeepSeek review of its amendment, never waiting for a human Thai review)". The Log row is unchanged.

**Amendment, not a new ADR.** ADR-0003 already holds the decision "which reviewer gates which step" and was amended once for exactly this kind of change (Stage 3 reviewers); only one reviewer changes and everything else in it (Neon for M1-M4, the delegated reviewer, the CI-before-merge rules, the constitution exclusion) stays in force. A new ADR would either supersede ADR-0003, which `sdd-check.sh` treats as whole-record (`Status: superseded`), wrongly retiring those still-binding rules, or sit beside it without superseding, leaving two records that name different Thai reviewers. C-05 is still met: the amendment records why the old reviewer was replaced and the Do-not line says it.

## Modules and files touched

| Module | Files | Change |
|---|---|---|
| simulator-web | `simulator/web/package.json`, `simulator/web/package-lock.json` | `@playwright/test` 1.66.1 exact; `e2e` script |
| simulator-web | `simulator/web/playwright.config.ts` (new) | Chrome channel, HTTPS errors ignored, temp output |
| simulator-web | `simulator/web/e2e/browser.e2e.ts` (new) | harness and the three tests |
| CI | `.github/workflows/simulator.yml` | `E2E` step |
| docs | `AGENTS.md`, `docs/architecture.md`, `docs/decisions/ADR-0003-neon-stage-gate.md`, `docs/decisions/INDEX.md` | test command, module note, Thai gate amendment, Do-not line |
| specs (at archive) | `specs/sim-route/spec.md`, `specs/sim-widgets/spec.md`, `specs/INDEX.md` | merged deltas with `[verified]`; add `` `simulator/web/e2e/` `` and `` `simulator/web/playwright.config.ts` `` to the sim-route Code paths and `` `simulator/web/e2e/` `` to sim-widgets |
| (open) | `.agents/skills/model-routing/SKILL.md` | only if the answer to the proposal's TODO-CLARIFY is yes |

`tsconfig.json` is not changed: the e2e file uses `node:` modules, and type-checking it would need `@types/node`, a second dependency the user did not approve. Playwright strips the types when it runs the file.

New modules or dependencies between modules: none (see the architecture note above).

## Contracts and data

None. No API, schema or stored data changes. The test database is created and deleted in the temporary folder.

## Alternatives rejected

| Alternative | Why rejected |
|---|---|
| Playwright's bundled Chromium (`npx playwright install`) | A large download per machine and CI run; the user chose the installed Chrome. |
| Playwright `webServer` to start the binary | The temp folder, certificate and config must exist first, and its start order relative to `globalSetup` is easy to get wrong; a `beforeAll` in the one file is shorter and obvious. |
| Vite preview or a stubbed API instead of the binary | Would not test the real embedded build, CSP and fonts; the earlier stubbed check is what left 07.f untested. |
| Reusing `simulator/local/` and its mkcert files | The run must never touch the user's config, database or keys. |
| Generating the certificate in Node | Node's `crypto` cannot issue X.509 certificates; `openssl` is on macOS and on the CI image. |
| Screenshot comparison | Brittle across fonts and OS versions; computed styles and `getAnimations()` assert the criterion directly. |

Decision record needed: no new ADR; an amendment to ADR-0003 (reasons above).

## Verification

| Criterion | Test |
|---|---|
| R-sim-route-07.f | `simulator/web/e2e/browser.e2e.ts::route lessons and widget panel fit 900 and 1440 px without horizontal scroll` |
| R-sim-route-08.c | `simulator/web/e2e/browser.e2e.ts::practice uses lesson type with Thai labels and glyph and word feedback` |
| R-sim-widgets-03.d | `simulator/web/e2e/browser.e2e.ts::signal pulses and count-up run only under full motion` |

## Risks

- A test fails on the current code (for example the count-up still runs under `reduced`, or a Thai Practice label was missed). That is a real bug: fix it in this change against the worded criterion; if the fix grows beyond a small CSS or i18n edit, stop and report.
- GitHub's runner image drops or moves Google Chrome: the E2E step fails loudly; the fix is a `browser-actions/setup-chrome` step, not a Playwright download.
- Count-up sampling depends on frame timing: sample on successive `requestAnimationFrame`s for up to 1 s and look for any intermediate value, not a fixed frame count.
- Free-port race between closing the probe socket and the binary binding: rare; the harness fails with the binary's own message.
- The e2e file is not type-checked by `npx tsc --noEmit` (see above).
- Developers must build before `npm run e2e`; the harness names the build command when the binary is missing.
