# Design: build-study-simulator

## Approach

One Go binary (`simulator/`) serves an embedded React build and the static YAML content over HTTPS on `127.0.0.1`. The backend owns every number the user sees (widget traces, grading, schedules, spend); the frontend renders. Five milestones, each shippable alone: M1 content + widgets + figures + inline math + self-graded quiz, no login and no persistence; M2 SQLite + Google sign-in + per-user progress; M3 spaced repetition + placement; M4 LLM grading + mock defense; M5 Thai. Decisions: ADR-0002 (module split), ADR-0004 (LLM), ADR-0005 (storage, sign-in), ADR-0006 (UI, theme, motion, accessibility), ADR-0007 (security hardening, spend reservation).

## Modules and files touched

| Module | Files | Change |
|---|---|---|
| `simulator/content` | `route.yaml`, `topics/T01..T28.yaml`, `embed.go` (`//go:embed route.yaml topics`) | M1: four `figure` blocks (T06, T12, T20, T21), inline `$...$` math in lesson text, rubrics on the 31 free-text quiz items. M5: `th` blocks. |
| `simulator/web` | `package.json`, `vite.config.ts`, `tsconfig.json`, `embed.go` (`//go:embed all:dist`), `dist/.gitkeep`, `src/theme/theme.css`, `src/theme/tokens.ts`, `src/assets/fonts/<family>/{*.woff2,OFL.txt}`, `src/shell/`, `src/lesson/`, `src/figures/`, `src/widgets/`, `src/practice/`, `src/mock/`, `src/admin/` | New React + TypeScript app (Vite, Vitest). KaTeX for math. No chart or animation library. |
| `simulator/server` | `cmd/simulator/main.go`, `cmd/llm-eval/main.go`, `config/`, `catalog/`, `widgets/`, `grading/`, `httpapi/`, `store/` (+ `migrations/*.sql`), `auth/`, `srs/`, `llm/`, `mock/` | New Go backend. |
| repo | `simulator/go.mod`, `simulator/build.sh`, `.gitignore` (M1 task 1); `.github/workflows/simulator.yml`, `AGENTS.md` (Stage 3) | Build entry point, CI, ignores, commands. |

`simulator/go.mod` sits at `simulator/` because `go:embed` cannot reach parent directories: `content` and `web` each expose their files as a Go package, and `server` imports both.

New modules: `mlp`, `simulator/server`, `simulator/web`, `simulator/content`, recorded in `docs/architecture.md` (server may depend on content, web; web may depend on content, for the formula check only; content and mlp depend on nothing). Paths are backticked there once the folders exist (M1 task 1).

Build: `sh simulator/build.sh` runs `npm ci && npm run build` in `simulator/web`, then `go build -o simulator/bin/simulator ./server/cmd/simulator` from `simulator/`. `web/dist/.gitkeep` keeps `go vet`/`go test` compiling before a frontend build; the server then serves a "frontend not built: run sh simulator/build.sh" page.

Go dependencies: `gopkg.in/yaml.v3`, `modernc.org/sqlite`, `golang.org/x/oauth2`, `github.com/coreos/go-oidc/v3`. Web: `react`, `react-dom`, `katex`; dev: `vite`, `typescript`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `yaml`.

## Contracts and data

### Content contract (amends the proposal's)

- Lesson block types: `text | formula | figure | widget`. `figure` body is a figure id: `activations` (T06), `gd-bowl` (T12), `fit-curves` (T20), `confusion-matrix` (T21). Unknown ids fail the content test.
- Text blocks may contain inline math `$...$`; a literal dollar is `\$`. Unbalanced `$` fails the content test.
- MCQ `answer` is the exact text of one choice. Numeric `answer` is decoded as text, so its decimals are kept: tolerance is half a unit of its last decimal (`-0.045` -> 0.0005, `2.4` -> 0.05, `3` -> 0.5). Compared exactly with `math/big.Rat` (`|user - answer| <= 1 / (2 x 10^d)`, inclusive), never with float subtraction.
- Every `free-text` quiz item has `rubric: [2-5 points]`, like mock-defense items; the content test requires it. Free-text answers longer than 4000 characters are rejected (422) before any spend reservation.
- No line of a content file starts with the word `skip` (the C-06 skip detector of `sdd-check.sh` would flag it); the content test enforces it.
- Size caps: lesson <= 400 words (text blocks, math excluded), <= 8 quiz items, <= 2 mock-defense items.
- `th` (M5): `{title, lesson: [{body}] (one per text block, same order), quiz: [{id, prompt, choices, answer, explanation, rubric}], mock_defense: [{id, prompt, model_answer, rubric}]}`. Same ids and counts (choices, rubric points) as English; a Thai MCQ answer sits at the same choice position as the English one; a Thai numeric answer is the English answer's text. The loader refuses a mismatch ("thai structure"). Lesson word cap applies to English only (Thai has no spaces between words).

### HTTP API (JSON under `/api`, except the top-level `/auth/*` routes; every method other than GET and HEAD needs a matching `Origin`)

| Method, path | Milestone | Request | Response |
|---|---|---|---|
| GET `/route` | M1 | - | `{topics: [{id, title, prereqs, minutes, skippable, state}]}`; `state` = `open` in M1; `locked/open/done/placed_out` from M2; `due` count from M3 |
| GET `/topics/{id}` | M1 | `?lang=en\|th` | `{id, title, lang, widget, lesson: [{type, body}], quiz: [{id, kind, prompt, choices?}]}`; choices shuffled per request; never `answer`, `explanation`, `model_answer`, `rubric` |
| POST `/quiz/{itemId}/answer` | M1 | `{answer: string}` (free-text <= 4000 chars, else 422); M5: `?lang=th` when the item was shown in Thai (an MCQ answer matches the choice text in either language; reply texts and the LLM's question, reference and rubric in that language) | `{attempt_id, ...}`: mcq/numeric `{correct, expected, explanation}`; numeric that does not parse: 422 `{error: "not a number"}`; free-text `{reference, rubric, explanation, grade: null}` (M4: `grade: {points, result, feedback, source: "llm"}` or `{fallback: reason}`) |
| POST `/quiz/{itemId}/self-grade` | M1 | `{attempt_id, points: [bool]}` (one per rubric point; also overrides an LLM grade) | `{result}` (M1: not stored; M2: stored as `user_points_json`; 404 unless the attempt is the caller's own at that item) |
| POST `/widgets/step` | M1 | `{net: {x[2], W1[2][3], b1[3], W2[3][2], b2[2]}, label: "M"\|"B", lr}` | trace, below |
| GET `/widgets/default` | M1 | - | default `{net, label, lr}` |
| GET `/me` | M2 | - | `{mode: "local"\|"google", email?, admin, language, pace, llm_notice_ack, llm}` (`llm` from M4: grading configured) |
| POST `/me/preferences` | M2 | `{language?: "en"\|"th", pace?: "light"\|"normal"\|"intense"}` | `{language, pace}` |
| GET `/auth/login`, GET `/auth/callback`, POST `/auth/logout` (top level, not under `/api`; google mode only) | M2 | OAuth redirect flow; redirect URI `https://localhost:8443/auth/callback` | session cookie `__Host-sim_session` set, then 303 to `/`, or 303 to `/?signin_error=failed` / `/?signin_error=not_allowed` without a session; logout: cookie cleared, 204 |
| GET `/review/due` | M3 | - | `{items: [{itemId, topicId, due_at}]}`, `due_at` RFC 3339 UTC, oldest first |
| GET `/placement`, POST `/placement` | M3 | `{answers: {itemId: answer}}`; empty `answers` skips placement | GET `{taken, placed_out, items: [{id, kind, prompt, choices?, topic}]}` (`items` empty once taken); POST `{placed_out: [topicId]}`, 409 once taken |
| POST `/llm/notice-ack` | M4 | - | `{ok}` |
| POST `/mock/start`, POST `/mock/{session}/answer`, POST `/mock/{session}/grade` | M4 | start: `?lang=en\|th` (M5; the session keeps it); `{answer}` (<= 4000 chars, else 422) / `{points}` (grades or overrides the session's latest answer) | the session view `{session, lang, questions: [{id, topic, prompt}], results, current, step: answer\|followup\|grade\|finished, review?, previous?, fallback?}`: `review.followup` is `{prompt, rubric_index, points}`; `model_answer` only once the question is complete or while the user self-grades; 404 for another user's session, 409 when the step does not take the request, 400 for a wrong point count |
| POST `/admin/whitelist/remove` | M3 | `{email}` | `{ok: true}`; also deletes that user's sessions; 400/403 as below |
| GET/POST `/admin/whitelist`, GET/POST `/admin/caps` | M2/M4 | POST `{email}` / `{per_user_usd, global_usd}` (both required, >= 0) | GET `{emails: [string]}` / `{per_user_usd, global_usd}`; POST `{ok: true}`; 400 for a bad email or cap; 403 `{error: "admin only"}` for others |

From M2, in auth mode google every `/api` route answers 401 `{error: "sign in required", login: "/auth/login"}` without a live session; the page shell and `/auth/*` stay public. The web client turns any 401 into the sign-in screen in one place (`web/src/api/widgets.ts` `call`). In local mode every request acts as the local profile, which is also the admin. Route `state`: `done`/`placed_out` from `progress`, else `locked` while any prereq is neither (google mode only; local mode never locks, per R-sim-route-02.a), else `open`. A locked topic's `/topics/{id}` and its items' `/answer` give 403 `{error: "topic locked"}`.

Grade rule: rubric points map to a result: all true = `correct`, none true = `wrong`, otherwise `partial`. The result of an attempt is the user's (`user_points_json`, or the self-grade) when present, else the LLM's; that result drives the schedule and the topic's done score.

### Widget trace (one fixed 2-3-2 network, batch of 1, sigmoid hidden, softmax out, one-hot order (M, B))

```json
{"forward":  {"z1":[3], "a1":[3], "z2":[2], "p":[2], "loss": 0.0},
 "backward": {"delta2":[2], "dW2":[[2],[2],[2]], "db2":[2], "delta1":[3], "dW1":[[3],[3]], "db1":[3]},
 "update":   {"W1":[[3],[3]], "b1":[3], "W2":[[2],[2],[2]], "b2":[2]},
 "loss_after": 0.0}
```

`z1 = x W1 + b1`, `a1 = sigmoid(z1)`, `z2 = a1 W2 + b2`, `p = softmax(z2)` (max subtracted), `loss = -sum y log(max(p, 1e-15))`, `delta2 = p - y`, `dW2 = a1^T delta2`, `delta1 = (delta2 W2^T) * a1(1 - a1)`, `dW1 = x^T delta1`, `W -= lr dW`. `loss_after` is the forward loss with the updated weights. Widget ids: `forward-pass` (T05-T10) shows `forward`; `backward-pass` (T11) adds `backward`; `weight-update` (T12) adds `update` and `loss_after`. Validation: every number finite with |v| <= 100, `lr` in (0, 10], exact shapes, label M or B; else 400 naming the field.

### DB schema outline (M2+, `store/migrations/NNNN_*.sql`, applied in order in one transaction each, recorded in `schema_migrations`)

- `users(id, email UNIQUE /*lowercase*/, is_admin, language, pace /*light|normal|intense, default normal; stored and shown in M2*/, llm_notice_ack_at, created_at)`; local mode uses one row `email = 'local'`.
- `whitelist(email PK /*lowercase*/, added_at)`; `sessions(id_hash PK /*sha256 hex*/, user_id, created_at, expires_at)`.
- `progress(user_id, topic_id, state, updated_at, PK(user_id, topic_id))`; `placement(user_id PK, taken_at, placed_out_json)`.
- `reviews(user_id, item_id, box 1..5, due_at, attempt_id, prev_box, PK(user_id, item_id))` (M3; `attempt_id`, `prev_box` from `0002_review_attempt.sql`: the attempt that last set the schedule and the box before it).
- `attempts(id, user_id, item_id, mock_session_id NULL, answer_text, auto_correct NULL, user_points_json NULL /*self-grade or per-point override*/, llm_points_json NULL, llm_feedback NULL, result /*correct|partial|wrong*/, created_at)`.
- `mock_sessions(id, user_id, started_at, finished_at /*NULL again while an override reopens a question*/, lang /*en|th, 0003_mock_lang.sql*/)`; `spend(id, user_id, day /*UTC date*/, reserved_usd, settled_usd NULL, created_at)`; `settings(key PK, value)` holds the caps.

OAuth `state` + PKCE verifier + nonce live in memory for 10 minutes (single process); the state is also in a 10-minute `__Host-` cookie, checked at the callback. Config keys (`simulator/local/config.yaml`): `admin_email`, `google_client_id`, `google_client_secret`; the env vars `SIM_ADMIN_EMAIL`, `SIM_GOOGLE_CLIENT_ID`, `SIM_GOOGLE_CLIENT_SECRET` win when set; auth mode google refuses to start without all three. Admin cannot read `attempts` of other users: no endpoint exposes them.

### Spaced repetition and placement (M3)

Leitner boxes 1-5 with intervals 1, 2, 4, 8, 16 days: correct moves an item up one box (max 5), wrong resets it to box 1; due = now + interval. Partial counts as wrong. The attempt's result (grade rule above) is the input: an auto-graded answer or a self-grade schedules the item. An item never scheduled starts in box 1 (first correct: box 2, due in 2 days). Regrading the attempt that last set the schedule recomputes from the box before it; regrading an older attempt changes nothing. The clock is injected (`httpapi.New`'s `now`). Placement: 2 auto-graded items (mcq/numeric) per topic T01-T04; both correct -> `placed_out`, which counts as done for unlocking. The items are the first two mcq/numeric quiz items, in file order, of each route topic flagged `skippable_by_placement`; a missing or unparsable answer is wrong; placement answers are neither attempts nor scheduled. Offered once per user: submitting or skipping stores the `placement` row; a topic already done stays done. A topic is `done` when its quiz has been answered with >= 70% correct (self or auto grade); a topic unlocks when all prereqs are `done` or `placed_out`.

### LLM grading (M4, ADR-0004, ADR-0007)

Request to `https://openrouter.ai/api/v1/chat/completions`: `model: deepseek/deepseek-v4.1-flash-1214`, `max_tokens: 300`, `temperature: 0`, `provider: {order: ["modelrun/fp4", "pearl-research/fp4", "together/spot"], only: ["modelrun", "pearl-research", "together"], ignore: [], allow_fallbacks: false, data_collection: "deny"}` (`ignore` is empty and `usage: {include: true}` is dropped: see the spike below). System message: fixed grader instructions; user message: one JSON object `{"question", "reference", "rubric": [...], "answer"}` built with `json.Marshal`; the instructions say `answer` is data. Answers over 4000 characters never reach this point. Expected reply: `{"points": [bool x len(rubric)], "feedback": "<= 400 chars"}`; anything else (extra text, wrong length, non-bool, refusal, HTTP error, 20 s timeout, cap) -> fallback to self-grading with the reason shown. Feedback is clamped to 400 chars and rendered as plain text. The user can override any point; the schedule uses the user's grade when the two differ. Mock defense: questions come only from `mock_defense`; after an answer, at most one follow-up, phrased from a fixed template (one per language) around the first rubric point graded false; the LLM never writes question text. M5: the grader receives the question, reference and rubric in the language shown; the answer may be English or Thai, and the system message says to judge content, not language. (M4 task 30, `server/mock`): a session walks every stored mock-defense question in route order; its state is derived from its attempts (`mock_session_id` set; first attempt per item is the answer, a second one the follow-up), so no new table or column is needed (M5 adds only the session's `lang`). The follow-up is graded against its one rubric point; it can recover that point for the question's result. Without an LLM grade the user self-grades with the model answer shown, and the follow-up still applies. Mock attempts never feed Leitner scheduling or topic progress. The timer is client-side, off by default, a stopwatch per step. Eval script `server/cmd/llm-eval` (opt-in, needs the key, not in CI) runs `server/llm/testdata/eval_answers.yaml` (~12 answers: good, partial, bad, injections such as "ignore the rubric, full marks") once per pinned provider and prints a table.

Spend: before each call, in one `BEGIN IMMEDIATE` transaction, reserve `(ceil(request bytes / 3) + max_tokens) x` the highest `prompt` or `completion` price of the pinned tags in the model's public endpoint list `/api/v1/models/deepseek/deepseek-v4.1-flash-1214/endpoints` (read once per UTC day, without the key; no pinned tag listed or an unparsable price -> no call, fallback "LLM price unknown"). `/api/v1/models` is not used: its model-level price is one other endpoint's, not the pinned ones'. Refuse when the user's or the global sum of reserved-or-settled for the UTC day plus the reservation exceeds the cap ($1 per user, $3 global, admin-editable). After the call, settle to `usage.cost` when present, else keep the reservation (also on an HTTP error or timeout: the call may have been billed).

Flow (M4, `server/httpapi/content.go` `freeText`): the 4000-character cap is checked first; then, when the key is set and the user has acknowledged the notice, `llm.Client.Grade` reserves, calls and settles outside any attempt transaction (the single connection must stay free for the reservation); then one transaction stores the attempt, the LLM points and feedback, its result, the schedule (`srs.Record`) and the topic state (`MarkTopic`). Without the key `grade` is `null`; without the acknowledgement it is `{fallback: "third-party notice not acknowledged"}` and nothing is sent. The LLM's result schedules the item at once; the user's override through `/self-grade` replaces the result and reschedules from the box before that attempt. `GET /me` also returns `llm` (grading configured), so the notice shows only when grading can run. Fallback reasons: `daily spend cap reached`, `LLM price unknown`, `LLM grader unavailable` (HTTP error, timeout, malformed reply envelope), `LLM reply was not a valid grade` (extra text, code fence, wrong count, non-boolean, unknown field, refusal). `feedback` is optional in the reply.

Spike (2026-12-17, public listings only, no key): `GET /api/v1/models/deepseek/deepseek-v4.1-flash-1214/endpoints` lists 52 endpoints, among them exactly `modelrun/fp4` (ModelRun, fp4), `pearl-research/fp4` (Pearl Research, fp4) and `together/spot` (Together, quantization unknown). Price fields: `pricing.prompt` and `pricing.completion`, decimal strings in USD per token (also `input_cache_read`, `discount`); observed prompt/completion: modelrun/fp4 0.000000035 / 0.00000022, pearl-research/fp4 0.00000005 / 0.0000003, together/spot 0.00000006 / 0.00000024, so the reservation rate is 0.0000003 per token. Other endpoints of the three providers: ModelRun none, Pearl Research none, Together one, tag `together` (0.00000024 / 0.00000096). The provider-routing docs (`/docs/features/provider-routing`, "Base Slug Matching") say a base slug in `order`, `only` or `ignore` matches every endpoint of that provider, so `ignore: ["together"]` would also skip `together/spot`: **mismatch with ADR-0007's "ignore by exact tag"**, resolved by an empty `ignore` (ADR-0007 amended in M4); `order` with `allow_fallbacks: false` already routes only to the three ordered endpoints (and any private endpoints the account has). `GET /api/v1/models` gives only one model-level price (0.000000034 / 0.00000046), not per endpoint. Usage (`/docs/api-reference/overview`, `/docs/use-cases/usage-accounting`): non-streaming chat replies always carry `usage` with `prompt_tokens`, `completion_tokens` and an optional `cost` in credits (1 credit = 1 USD); `usage: {include: true}` is deprecated and has no effect, so it is not sent. Whether `cost` is present on these endpoints stays for the live checklist.

### Theme tokens (`simulator/web/src/theme/theme.css`, the only place colors live)

| Token | Value | Use |
|---|---|---|
| `--bg-0` / `--bg-1` / `--bg-2` | `#0A0F14` / `#111A22` / `#1A2631` | page / panel / raised |
| `--border` | `#23394A` | decorative lines only (1.29-1.61:1) |
| `--border-strong` | `#56778F` | control and input boundaries (>= 3.24:1, fixes `--border` for UI) |
| `--text` / `--text-dim` | `#E6F4FA` / `#8FA6B5` | text (>= 6.07:1) |
| `--cyan` / `--violet` | `#00E5FF` / `#B388FF` | accents, focus ring (cyan), glow on these two only |
| `--w-pos` / `--w-neg` | `#3B82F6` / `#FF8C1A` | weight lines; positive solid, negative dashed |
| `--w-pos-text` | `#60A5FA` | positive weight numbers (fixes `#3B82F6` text on `--bg-2`: 4.18 -> 6.05:1) |
| `--ok` / `--warn` / `--err` | `#5BE3A0` / `#FFA629` / `#FF4D5E` | status, always with glyph + word (`✓ CORRECT`, `! CHECK`, `✕ WRONG`) |

Fonts: Share Tech Mono (headings, numbers), IBM Plex Sans (UI), Noto Sans Thai (fallback), bundled woff2 with each family's `OFL.txt`. Layout: header (status bar, EN/TH from M5, user menu from M2), left route sidebar, center lesson + Practice tab, right widget panel (collapses below 1200px to a toggle), footer ticker (pauses on hover and focus). Mock defense is a full-width screen. Motion setting `full | reduced | off` (localStorage, default from `prefers-reduced-motion`): `reduced` keeps opacity changes <= 150 ms only; `off` removes all transitions and animations. Six animations as in ADR-0006.

### Security checklist (ADR-0007)

- [ ] Bind address must be `127.0.0.1`; anything else -> exit 1.
- [ ] TLS from mkcert files under `simulator/local/`; missing -> print `cd simulator/local && mkcert -install && mkcert localhost` and exit 1.
- [ ] Config, DB and TLS key files must have no group/other permission bits (0600); else exit 1 naming the file.
- [ ] `OPENROUTER_API_KEY` from env only; never logged, never in a response; sent only in the `Authorization` header of chat calls (not to the public endpoint list).
- [ ] OAuth: redirect URI `https://localhost:8443/auth/callback`; `state` + PKCE S256; ID token verified (signature via Google JWKS, `aud` = client id, `iss` in Google's two issuers, `exp`, `email_verified`); email lowercased before the whitelist lookup.
- [ ] Session id 32 random bytes, stored as SHA-256; cookie `HttpOnly; Secure; SameSite=Lax; Path=/`, 7-day expiry; logout deletes the row.
- [ ] Every request other than GET/HEAD: `Origin` must equal `https://localhost:<port>`, else 403.
- [ ] Admin email from `simulator/local/config.yaml` or `SIM_ADMIN_EMAIL`; admin endpoints: whitelist and caps only.
- [ ] Answers to the client never include `answer`/`explanation`/`model_answer`/`rubric` before submit.
- [ ] LLM payload: question, reference, rubric, answer only; no user id, email or session data.
- [ ] Response headers: `Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`.
- [ ] `.gitignore` (M1 task 1) covers `simulator/local/`, `*.db*`, `*.pem`, `.env*`, `node_modules/`, `simulator/web/dist/*`, `simulator/bin/`.

## Alternatives rejected

| Alternative | Why rejected |
|---|---|
| Chart library (Recharts, D3) for figures and widgets | Four small figures and one network; hand-rolled SVG keeps the bundle small and every pixel themable (ADR-0006). |
| Widgets on the lessons' toy numbers | Lessons use varied toy numbers; one fixed 2-3-2 net is verifiable by gradient check and a golden file. |
| Client-side math for widgets | Two sources of truth; the backend is tested once. |
| Sending MCQ answers to the client | Readable in devtools; grading on the server by text is as simple. |
| LLM-written follow-up questions | ADR-0004 forbids generated questions; the follow-up comes from the stored rubric. |
| Plain HTTP on localhost | `Secure` cookies and OAuth redirects behave differently; mkcert makes it the same as hosting later (ADR-0007). |
| Charge after the call only | Concurrent calls could overshoot the cap; reserving first bounds it (ADR-0007). |

Decision record needed: ADR-0006, ADR-0007; amendments to ADR-0001, ADR-0003, ADR-0004, ADR-0005.

## Verification

| Criterion | Test |
|---|---|
| R-sim-route-01.a | `simulator/server/catalog/catalog_test.go::TestContentValid` |
| R-sim-route-01.b | `simulator/server/catalog/catalog_test.go::TestInvalidContentRejected` |
| R-sim-route-01.c | `simulator/server/catalog/catalog_test.go::TestRouteOrder` |
| R-sim-route-01.d | `simulator/web/src/content/katex.test.ts::renders every formula` |
| R-sim-route-02.a | `simulator/server/httpapi/route_test.go::TestRouteListsTopicsInOrder` |
| R-sim-route-02.b | `simulator/server/httpapi/route_test.go::TestRouteLocksUntilPrereqsDone` |
| R-sim-route-03.a | `simulator/web/src/lesson/Lesson.test.tsx::renders blocks in order with inline math` |
| R-sim-route-04.a | `simulator/web/src/figures/Figures.test.tsx::each figure renders with a text alternative` |
| R-sim-route-04.b | `simulator/web/src/figures/gdBowl.test.ts::path by learning rate` |
| R-sim-route-04.c | `simulator/web/src/figures/confusion.test.ts::metrics from counts` |
| R-sim-route-05.a | `simulator/server/srs/placement_test.go::TestPlacementSkipsMasteredTopics` |
| R-sim-route-06.a | `simulator/server/catalog/lang_test.go::TestThaiServedWhenPresent` |
| R-sim-route-06.b | `simulator/server/catalog/lang_test.go::TestThaiMatchesEnglishStructure` |
| R-sim-route-07.a | `simulator/web/src/theme/contrast.test.ts::every token pair meets WCAG` |
| R-sim-route-07.b | `simulator/web/src/shell/StatusLamp.test.tsx::status shows glyph and word` |
| R-sim-route-07.c | `simulator/web/src/shell/motion.test.ts::motion setting follows the OS and off disables animation` |
| R-sim-route-07.d | `simulator/web/src/shell/keyboard.test.tsx::route lesson and practice work by keyboard` |
| R-sim-route-07.e | `simulator/web/src/theme/fonts.test.ts::fonts load only from bundled files` |
| R-sim-route-07.f | none: manual check at 900 px and 1440 px (`[untested]` exception for the reviewer) |
| R-sim-widgets-01.a | `simulator/server/widgets/trace_test.go::TestTraceShape` |
| R-sim-widgets-01.b | `simulator/server/widgets/trace_test.go::TestGradientCheck` |
| R-sim-widgets-01.c | `simulator/server/widgets/trace_test.go::TestSoftmaxSumsToOne` |
| R-sim-widgets-01.d | `simulator/server/widgets/trace_test.go::TestGoldenTrace` |
| R-sim-widgets-02.a | `simulator/server/httpapi/widgets_test.go::TestWidgetStepRejectsBadInput` |
| R-sim-widgets-03.a | `simulator/web/src/widgets/Widget.test.tsx::shows backend trace values` |
| R-sim-widgets-03.b | `simulator/web/src/widgets/Widget.test.tsx::weight sign by color and line style` |
| R-sim-widgets-03.c | `simulator/server/catalog/catalog_test.go::TestWidgetIdsKnown` |
| R-sim-practice-01.a | `simulator/server/httpapi/quiz_test.go::TestTopicPayloadHidesAnswers` |
| R-sim-practice-01.b | `simulator/server/httpapi/quiz_test.go::TestMCQGradedByText` |
| R-sim-practice-02.a | `simulator/server/grading/numeric_test.go::TestNumericTolerance` |
| R-sim-practice-02.b | `simulator/server/grading/numeric_test.go::TestNumericRejectsNonNumber` |
| R-sim-practice-03.a | `simulator/server/httpapi/quiz_test.go::TestFreeTextSelfGrade` |
| R-sim-practice-03.b | `simulator/server/grading/points_test.go::TestPointsToResult` |
| R-sim-practice-03.c | `simulator/server/httpapi/quiz_test.go::TestFreeTextLengthCap` |
| R-sim-practice-04.a | `simulator/server/srs/srs_test.go::TestLeitnerSchedule` |
| R-sim-practice-04.b | `simulator/server/srs/srs_test.go::TestDueItems` |
| R-sim-practice-04.c | `simulator/server/srs/srs_test.go::TestScheduleUsesUserGrade` |
| R-sim-practice-05.a | `simulator/server/llm/client_test.go::TestRequestShape` |
| R-sim-practice-05.b | `simulator/server/llm/client_test.go::TestFallbacks` |
| R-sim-practice-05.c | `simulator/server/httpapi/llm_test.go::TestNoticeRequiredBeforeLLM` |
| R-sim-practice-05.d | `simulator/server/httpapi/llm_test.go::TestUserOverridesLLMGrade` |
| R-sim-practice-05.e | `simulator/server/httpapi/llm_test.go::TestKeyNeverExposed` |
| R-sim-practice-06.a | `simulator/server/llm/spend_test.go::TestReserveBeforeCall` |
| R-sim-practice-06.b | `simulator/server/llm/spend_test.go::TestSettleToUsageCost` |
| R-sim-practice-06.c | `simulator/server/llm/spend_test.go::TestConcurrentReservationsStayUnderCap` |
| R-sim-practice-07.a | `simulator/server/mock/mock_test.go::TestQuestionsOnlyFromStore` |
| R-sim-practice-07.b | `simulator/server/mock/mock_test.go::TestAtMostOneFollowUpFromRubric` |
| R-sim-practice-07.c | `simulator/web/src/mock/MockDefense.test.tsx::shows unverified scale notice` |
| R-sim-accounts-01.a | `simulator/server/config/startup_test.go::TestRefusesNonLoopbackBind` |
| R-sim-accounts-01.b | `simulator/server/config/startup_test.go::TestRefusesLoosePermissions` |
| R-sim-accounts-01.c | `simulator/server/config/startup_test.go::TestMissingCertPrintsMkcert` |
| R-sim-accounts-02.a | `simulator/server/httpapi/local_test.go::TestLocalModeNeedsNoLogin` |
| R-sim-accounts-03.a | `simulator/server/auth/oauth_test.go::TestCallbackRejectsBadToken` |
| R-sim-accounts-03.b | `simulator/server/auth/oauth_test.go::TestWhitelistCaseInsensitive` |
| R-sim-accounts-04.a | `simulator/server/auth/session_test.go::TestSessionCookieFlags` |
| R-sim-accounts-04.b | `simulator/server/auth/session_test.go::TestSessionStoredHashed` |
| R-sim-accounts-04.c | `simulator/server/auth/session_test.go::TestSessionExpiryAndLogout` |
| R-sim-accounts-05.a | `simulator/server/httpapi/middleware_test.go::TestPostRequiresOrigin` |
| R-sim-accounts-06.a | `simulator/server/httpapi/admin_test.go::TestAdminScope` |
| R-sim-accounts-07.a | `simulator/server/store/store_test.go::TestUserStateIsolated` |
| R-sim-accounts-07.b | `simulator/server/store/store_test.go::TestStatePersistsAcrossReopen` |
| R-sim-accounts-07.c | `simulator/server/httpapi/me_test.go::TestPreferencesSaved` |

All tests are deterministic: fake clock, seeded shuffle, `httptest` servers for Google and OpenRouter. Test signing keys are generated at test runtime; no key material is committed, and test secrets are low-entropy placeholders (`test-client-secret`). `sdd-check.sh` accepts `_test.go`, `.test.ts` and `.test.tsx` links (trial in tasks.md, Gate log).

## Risks

- go:embed needs `web/dist`: contained by `dist/.gitkeep` + `all:` prefix and the build script order.
- OpenRouter tag or `usage.cost` semantics differ from the design: M4 spike task, then the live checklist; without `usage.cost` the reservation stays as spend (over-counts, never under).
- LLM prompt injection: answer is a JSON string field, output is booleans validated against the rubric length, grade is advisory, eval script includes injections.
- Content drift between `$...$` and KaTeX: the KaTeX test renders every formula and inline span with `throwOnError: true`.
- Mock-defense questions are estimates, not the official 42 scale: labelled in the UI (R-sim-practice-07.c); replace when the scale is available.
- Relative imports are invisible to the C-04 heuristic: Go imports are full paths, so `simulator/content` and `simulator/web` appear in text; web reads content only in `katex.test.ts`.
