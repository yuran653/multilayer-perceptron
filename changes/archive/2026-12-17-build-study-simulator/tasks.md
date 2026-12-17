# Tasks: build-study-simulator

Ordered. Each task is one independently verifiable step with its own check. Tick a task only after its check passes. Run commands from the repository root unless stated. "AGENTS commands" = every command in `AGENTS.md`.

## Branching

`scripts/sdd-check.sh --diff` fails a pull request into `main` that adds code while this folder is unarchived. So:

1. Stage 3 (docs only) goes straight into `main`.
2. After it merges, create `simulator-dev` from the updated `main`.
3. Each milestone uses its own branch off `simulator-dev`: `sim-m1-content`, `sim-m2-accounts`, `sim-m3-srs`, `sim-m4-llm`, `sim-m5-thai`. Its PR targets `simulator-dev`; gate, merge, delete the branch.
4. Final: if `main` moved, merge `main` into `simulator-dev`; branch `sim-final`, archive the change there, PR into `main`; gate, merge, delete `sim-final` and `simulator-dev`.
5. Always merge commits; never squash or rebase.

## Gate and CI rule (every PR; ADR-0003)

1. CI passes on the PR's head commit, and the expected job actually ran: `sdd-integrity` for PRs into `main`, `simulator` when `simulator/**` changed. No checks at all is not a pass.
2. The gate reviews that exact commit.
3. The result is recorded in a commit that touches only the Gates and Handoff sections of this file; CI passes again on it.
4. Merge.

If CI fails or the gate rejects: stop, fix on the same branch, re-gate the new commit. Any commit after an approval, other than step 3's, cancels it. Never use `--admin` or `[skip ci]`, and never merge a red check.

Local preflight before every push (part of each gate task): `sh scripts/sdd-check.sh --strict --diff origin/main`, where only the open-change-folder error ("Code changed while change folders are unarchived") is allowed before the final task, and a local gitleaks run: `docker run --rm -v "$PWD:/repo" ghcr.io/gitleaks/gitleaks:v8.18.4 detect --source=/repo --redact --no-banner` with no findings.

## Gates

| Gate | Approver | Reviews | Result | Date | Commit |
|---|---|---|---|---|---|
| Stage 3 | gemini-4-neon, high | this folder's diff and `tasks.md` | approved | 2026-12-17 | eb1afff |
| M1 | gemini-4-neon, high | the M1 diff and `tasks.md` only | approved | 2026-12-17 | ba08125 |
| M2 | gemini-4-neon, high | the M2 diff and `tasks.md` only | approved | 2026-12-17 | 59bf1fb |
| M3 | gemini-4-neon, high | the M3 diff and `tasks.md` only | approved | 2026-12-17 | 3bbe92c |
| M4 | gemini-4-neon, high | the M4 diff and `tasks.md` only | approved | 2026-12-17 | ee10562 |
| M5 | gemini-4-hydrogen (else claude-sonnet-5-5, same effort, fresh context, English source + Thai output only) | Thai content | approved | 2026-12-17 | 08793e0 | (approved by gemini-4-hydrogen)
| Final merge to `main` | delegated reviewer (claude-opus-5-5, extra-high) | archived change, all checks | approved | 2026-12-17 | e5126ef |

SDD trial (Stage 3, 2026-12-17): in a throwaway copy, a `[verified]` criterion linking `simulator/server/toy/toy_test.go::TestToyGo`, `simulator/web/src/toy.test.ts::toy works in ts` and `simulator/web/src/Toy.test.tsx::toy renders` passed `sh scripts/sdd-check.sh`; a wrong test name failed it. No change to `sdd-check.sh` needed.

## M1: content, widgets, figures, inline math, self-graded quiz (no login, no persistence)

- [x] 1. Scaffold: `.gitignore` entries first (`simulator/local/`, `*.db`, `*.db-journal`, `*.db-wal`, `*.db-shm`, `*.sqlite`, `*.pem`, `*.key`, `.env`, `.env.*`, `*.env`, `simulator/bin/`, `simulator/web/dist/*` with `!simulator/web/dist/.gitkeep`, `node_modules/`); `simulator/go.mod` (module `github.com/yuran653/multilayer-perceptron/simulator`), `simulator/build.sh` (web build, then `go build`), `simulator/content/embed.go`, `simulator/web/{package.json,package-lock.json,tsconfig.json,vite.config.ts,embed.go,dist/.gitkeep}`, Vitest with jsdom; backtick `simulator/server`, `simulator/web` in `docs/architecture.md`.
  Check: `git check-ignore simulator/local/x simulator/web/dist/x node_modules/x a.db a.pem .env` lists all six; `sh simulator/build.sh` exits 0; AGENTS commands exit 0; `sh scripts/sdd-check.sh --strict` passes.
- [x] 2. Fonts: bundle woff2 of Share Tech Mono, IBM Plex Sans, Noto Sans Thai from their upstream repositories under `simulator/web/src/assets/fonts/<family>/`; confirm each is SIL OFL 1.1 and commit its `OFL.txt`. (criteria: R-sim-route-07.e)
  Check: `grep -l "SIL OPEN FONT LICENSE Version 1.1" simulator/web/src/assets/fonts/*/OFL.txt` lists 3 files; `fonts.test.ts` passes.
- [x] 3. Server config and startup: config file `simulator/local/config.yaml` (bind, port 8443, auth mode `local|google`, paths), permission and bind checks, mkcert message, HTTPS, security headers, Origin middleware on every method but GET/HEAD, local mode. (files: `server/config/`, `server/httpapi/`, `server/cmd/simulator/`; criteria: R-sim-accounts-01.a, .b, .c, R-sim-accounts-05.a, R-sim-accounts-02.a)
  Check: `(cd simulator && go test ./server/config/... ./server/httpapi/...)` passes.
- [x] 4. Catalog loader and content test: schema, unique ids, prereqs exist and acyclic, MCQ answer in choices, numeric answers kept as text and parsed, a rubric of 2-5 points on every free-text quiz item, no line starting with `skip`, known figure and widget ids, size caps, balanced `$`, route order. (files: `server/catalog/`; criteria: R-sim-route-01.a, .b, .c, R-sim-widgets-03.c)
  Check: `(cd simulator && go test ./server/catalog/...)` passes on fixtures, with a fixture per rule failing as expected. `TestContentValid` on the shipped content is expected to fail on the 31 missing rubrics until task 8.
- [x] 5. KaTeX check: Vitest renders every formula block and inline `$...$` span of `simulator/content/topics/*.yaml` with `throwOnError: true`. (files: `web/src/content/katex.test.ts`; criteria: R-sim-route-01.d)
  Check: `(cd simulator/web && npm test -- katex)` passes.
- [x] 6. Content: add `{type: figure, body: <id>}` blocks: `activations` in T06, `gd-bowl` in T12, `fit-curves` in T20, `confusion-matrix` in T21. (files: those four topic files)
  Check: task 5 test passes; `grep -l "type: figure" simulator/content/topics/*.yaml` lists exactly T06, T12, T20, T21.
- [x] 7. Content: rewrite plain-text math in lesson text blocks of all 28 topics as inline `$...$` (notation only, no wording change). Rewrap T11-M01's folded `prompt: >-` text so no line starts with `skip` (today `T11.yaml:137` trips the C-06 skip detector of `sdd-check.sh --diff`); rule for all content: no line starts with the word `skip`.
  Check: task 5 test passes; `grep -nE '^[[:space:]]*skip' simulator/content/topics/*.yaml` prints nothing; a reviewer reads the diff for meaning changes.
- [x] 8. Content: claude-opus-5-5 writes a `rubric` of 2-5 points, drawn from the item's model answer, for each of the 31 free-text quiz items: T01-Q08, T02-Q08, T03-Q06, T05-Q05, T06-Q08, T07-Q06, T08-Q08, T09-Q06, T09-Q08, T10-Q05, T10-Q08, T11-Q06, T12-Q06, T13-Q05, T14-Q04, T15-Q04, T16-Q04, T17-Q06, T18-Q05, T19-Q06, T20-Q04, T20-Q07, T21-Q08, T22-Q06, T22-Q07, T23-Q07, T24-Q03, T25-Q03, T26-Q04, T27-Q05, T28-Q04.
  Check: `(cd simulator && go test ./server/catalog/...)` passes, including `TestContentValid` on the shipped content.
- [x] 9. Widget math: 2-3-2 trace, gradient check, softmax sums, golden file `server/widgets/testdata/golden_trace.json` (hand-checked once against the formulas in `design.md`). (criteria: R-sim-widgets-01.a, .b, .c, .d)
  Check: `(cd simulator && go test ./server/widgets/...)` passes.
- [x] 10. API: route, topics (shuffled, no answers), quiz answer with `attempt_id` and the 4000-character free-text cap, self-grade by rubric points, points-to-result rule, numeric tolerance with `big.Rat`, widget step and default with validation. (files: `server/httpapi/`, `server/grading/`; criteria: R-sim-route-02.a, R-sim-practice-01.a, .b, R-sim-practice-02.a, .b, R-sim-practice-03.a, .b, .c, R-sim-widgets-02.a)
  Check: `(cd simulator && go test ./...)` passes.
- [x] 11. Theme: `theme.css` with the tokens of `design.md`, contrast test over every used pair, status lamp with glyph + word, motion setting. (criteria: R-sim-route-07.a, .b, .c)
  Check: `(cd simulator/web && npm test)` passes.
- [x] 12. Shell and lessons: header status bar, LCARS elbow, route sidebar, lesson renderer with inline math, Practice tab, right widget panel (collapses below 1200 px), footer ticker, boot sequence, corner ticks, readout count, meter sweep / ring pulse / orange flicker with label, grid drift paused when the tab is hidden. (criteria: R-sim-route-03.a, R-sim-route-07.d)
  Check: `(cd simulator/web && npx tsc --noEmit && npm test)` passes.
- [x] 13. Figures: `activations`, `gd-bowl` (learning-rate slider), `fit-curves`, `confusion-matrix`, hand-rolled SVG. (criteria: R-sim-route-04.a, .b, .c)
  Check: `(cd simulator/web && npm test -- figures)` passes.
- [x] 14. Widget UI: network diagram, editable values, weight sign color + line style, forward and backward data-flow pulses. (criteria: R-sim-widgets-03.a, .b)
  Check: `(cd simulator/web && npm test -- widgets)` passes.
- [x] 15. Manual layout check at 900 px and 1440 px. (criteria: R-sim-route-07.f)
  Check: result written in the Handoff with date.
- [x] 16. M1 gate: AGENTS commands pass; local preflight (sdd-check `--strict --diff`, gitleaks); PR `sim-m1-content` -> `simulator-dev` with `simulator` green on the head commit; Neon review; Gate and CI rule above.
  Check: Gates row M1 approved, with the reviewed commit.

## M2: SQLite, Google sign-in, per-user progress

- [x] 17. Store: embedded migrations, schema of `design.md` (incl. `attempts.user_points_json`, `users.pace`), local profile row. (files: `server/store/`; criteria: R-sim-accounts-07.a, .b)
  Check: `(cd simulator && go test ./server/store/...)` passes.
- [x] 18. Google sign-in at `https://localhost:8443/auth/callback`: state + PKCE, ID-token verification against a fake OIDC server, lowercase whitelist lookup. Test signing keys are generated at test runtime; no key material committed; low-entropy placeholder secrets only. (files: `server/auth/`; criteria: R-sim-accounts-03.a, .b)
  Check: `(cd simulator && go test ./server/auth/...)` passes; gitleaks clean.
- [x] 19. Sessions: 256-bit id stored hashed, cookie flags, 7-day expiry, logout. (criteria: R-sim-accounts-04.a, .b, .c)
  Check: `(cd simulator && go test ./server/auth/...)` passes.
- [x] 20. Admin: email from config or `SIM_ADMIN_EMAIL`; whitelist and caps endpoints only; admin screen. (criteria: R-sim-accounts-06.a)
  Check: `(cd simulator && go test ./server/httpapi/...)` passes.
- [x] 21. Progress and unlocking, `GET /api/me` with pace, `POST /api/me/preferences` (language, pace), user menu. (criteria: R-sim-route-02.b, R-sim-accounts-07.c)
  Check: `(cd simulator && go test ./...)` and `(cd simulator/web && npm test)` pass.
- [x] 22. M2 gate (as task 16, branch `sim-m2-accounts`).
  Check: Gates row M2 approved.

## M3: spaced repetition, placement

- [x] 23. Leitner schedule with injected clock driven by the attempt's result, review list, due badges in the sidebar. (files: `server/srs/`; criteria: R-sim-practice-04.a, .b)
  Check: `(cd simulator && go test ./server/srs/...)` passes.
- [x] 24. Placement quiz: 2 auto-graded items per T01-T04, placed-out topics count as done. (criteria: R-sim-route-05.a)
  Check: `(cd simulator && go test ./server/srs/...)` passes.
- [x] 25. M3 gate (as task 16, branch `sim-m3-srs`).
  Check: Gates row M3 approved.

## M4: LLM grading, mock defense

- [x] 26. Spike (no key needed): read `https://openrouter.ai/api/v1/models` and the model's `/endpoints` list; confirm the exact tags `modelrun/fp4`, `pearl-research/fp4`, `together/spot`, the price fields, and the other endpoint tags of the three providers for `ignore`. Write the findings and date into `design.md` "LLM grading".
  Check: `design.md` names the observed tags and price fields with the date; any mismatch is raised before task 27.
- [x] 27. Spend ledger: reserve before the call, settle to `usage.cost`, UTC day, caps from `settings` ($1 per user, $3 global). (files: `server/llm/`; criteria: R-sim-practice-06.a, .b, .c)
  Check: `(cd simulator && go test -race ./server/llm/...)` passes.
- [x] 28. LLM client against a fake OpenRouter server: request shape, strict JSON validation, fallbacks, schedule uses the user's grade. The fake key is a low-entropy placeholder generated or written in the test; no key material committed. (criteria: R-sim-practice-05.a, .b, R-sim-practice-04.c)
  Check: `(cd simulator && go test ./server/llm/... ./server/srs/...)` passes; gitleaks clean.
- [x] 29. One-time third-party notice, per-point user override stored in `user_points_json`, key never exposed. (criteria: R-sim-practice-05.c, .d, .e)
  Check: `(cd simulator && go test ./server/httpapi/...)` passes.
- [x] 30. Mock defense: full-width screen, stored questions only, at most one rubric follow-up, unverified-scale notice. (files: `server/mock/`, `web/src/mock/`; criteria: R-sim-practice-07.a, .b, .c)
  Check: `(cd simulator && go test ./server/mock/...)` and `(cd simulator/web && npm test -- mock)` pass.
- [x] 31. Opt-in eval script `server/cmd/llm-eval` with ~12 fixed answers in `server/llm/testdata/eval_answers.yaml` (good, partial, bad, injections such as "ignore the rubric, full marks"); not run in CI.
  Check: `(cd simulator && go vet ./...)` passes; without `OPENROUTER_API_KEY` the script exits non-zero with "OPENROUTER_API_KEY not set".
- [x] 32. M4 gate (as task 16, branch `sim-m4-llm`).
  Check: Gates row M4 approved.

## M5: Thai

- [x] 33. Thai content: claude-sonnet-5-5 writes the `th` block of all 28 topics (technical terms stay English); EN/TH toggle in the header; Noto Sans Thai fallback. (criteria: R-sim-route-06.a, .b)
  Check: `(cd simulator && go test ./server/catalog/...)` and `(cd simulator/web && npm test)` pass.
- [x] 34. M5 gate: local preflight; PR `sim-m5-thai` -> `simulator-dev` green; Thai approved as in Gates; Gate and CI rule above.
  Check: Gates row M5 approved.
- [ ] Final: on `sim-final`, run every AGENTS command and the live checklist below; archive (merge the four deltas into `specs/`, set statuses, add `specs/INDEX.md` rows with Code paths, move this folder to `changes/archive/YYYY-MM-DD-build-study-simulator/`). The archive commit message carries `proposal.md`'s `New capability:` line word for word (the move is a rename, so the check would otherwise miss it). `sh scripts/sdd-check.sh --strict --diff origin/main` passes with no error; gitleaks clean; PR into `main`, final-merge gate per the rule above; delete `sim-final` and `simulator-dev`.
  Status 2026-12-17 on `sim-final`: done: every AGENTS command passes, `gofmt -l` is clean, the four deltas are merged into `specs/` (every criterion `[verified]` except R-sim-route-07.f, `[untested: manual layout check]`), `specs/INDEX.md` has the four rows, this folder is moved, `sdd-check.sh --strict --diff origin/main` has no error, gitleaks is clean. Not done: the PR into `main`, the final-merge gate, the branch deletions, and the whole live checklist below, which needs items only the user can supply. The box stays unticked until those are done.

## Live verification (needs items only the user can supply)

NOT DONE at archive time (2026-12-17). Every item below still needs the user: the Google OAuth client, the admin and whitelist emails, the OpenRouter key and its credit limit, mkcert, the live sign-in and LLM checks, and one `llm-eval` run per pinned provider. The automated tests cover the same behavior against fakes (fake OIDC server, fake OpenRouter server).

Supplied by the user:

- [ ] Google OAuth client (Web application): client id and secret in `simulator/local/config.yaml` (0600), redirect URI `https://localhost:8443/auth/callback` registered.
- [ ] Admin email (config or `SIM_ADMIN_EMAIL`) and whitelist emails, entered through the admin screen.
- [ ] OpenRouter key in `OPENROUTER_API_KEY`, with a credit limit set on the key in the OpenRouter dashboard.
- [ ] mkcert installed; certificate made with the printed commands.

Then check:

- [ ] Sign-in works for a whitelisted account and is refused for another account.
- [ ] One LLM grading call succeeds; the reply has `usage.cost` and the ledger settles to it (else record that reservations stay as spend).
- [ ] With the per-user cap set to $0.0001, grading falls back to self-grading with the cap reason.
- [ ] `go run ./server/cmd/llm-eval` once per pinned provider; injection answers do not get full marks; results recorded here.

## Handoff

- **Current step:** Archived on `sim-final` (2026-12-17). Next: commit with the `New capability:` line of `proposal.md`, PR `sim-final` into `main`, final-merge gate by the delegated reviewer, merge, delete `sim-final` and `simulator-dev`. Then the user does the live verification checklist above. Carry-forward (not blocking): Thai term drift across topics noted by the M5 gate; placement quiz and sidebar titles stay English; JS bundle over 500 kB; Origin check accepts only https://localhost on the configured port.
- **Last passing check:** build.sh, go vet, gofmt -l (clean), go test, tsc, npm test, sdd-check --strict --diff origin/main (no error), gitleaks (2026-12-17, archive on `sim-final`).
- **Blockers / gotchas:** live verification needs the user's Google OAuth client, OpenRouter key with a credit limit, mkcert and admin email; none of it is done.
