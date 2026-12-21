# Proposal: browser-tests

## Why

Three simulator criteria stay `[untested]` because they are visual and jsdom cannot see layout, computed fonts or running CSS animations: R-sim-route-07.f (no horizontal scroll), R-sim-route-08.c (Practice uses the lesson's type) and R-sim-widgets-03.d (pulses only under `full` motion). Each was rechecked by hand on 2026-12-21; nothing keeps them true afterwards. The user approved the approach: real browser tests with Playwright on the installed Google Chrome, against the built binary.

Separately, the user decided on 2026-12-21 that no human Thai review will happen. ADR-0003 still names `gemini-4-hydrogen` (fallback `claude-sonnet-5-5`) as the M5 Thai gate, and later changes list "Thai needs a native-speaker review" as an open risk. The record must say what gates Thai text now.

## What changes

- `cd simulator/web && npm run e2e` starts the built simulator on a throwaway HTTPS setup in a temporary folder and drives Google Chrome through the route, lessons, the widget panel and Practice, in English and Thai, at 900 px and 1440 px. It never reads or writes `simulator/local/`; its database lives and dies in the temporary folder.
- R-sim-route-07.f, R-sim-route-08.c and R-sim-widgets-03.d become `[verified]` with those tests. Their wording is sharpened to what the tests check (see the deltas): the widget panel opens through its toggle at 900 px; Practice feedback shows a glyph and a word; under `reduced` or `off` no pulse is shown and nothing in the widget animates or transitions except opacity.
- The `Test:` command in `AGENTS.md` and the CI workflow run the e2e tests too.
- ADR-0003 records the new Thai gate: a review by `openrouter/deepseek/deepseek-v4.1-flash-1214`, given only the English source and the Thai output, counts as the Thai gate for M5 and every later change that adds or edits Thai text. No human Thai review is expected.

No user-visible behavior of the simulator changes.

## Capabilities affected

| Capability | New or existing | Delta |
|---|---|---|
| sim-route | existing | `specs/sim-route/spec.md` (R-sim-route-07, R-sim-route-08) |
| sim-widgets | existing | `specs/sim-widgets/spec.md` (R-sim-widgets-03) |

## Out of scope

- Any change to the app's code, CSS or content. If a new test fails on the current code, that is a bug and it is fixed in this change against the criterion as worded here (Bug path), or reported back if the fix is large.
- Browser tests for other criteria, other browsers, screenshot or visual-diff testing, a Playwright browser download.
- `docs/constitution.md` (untouched: the Thai gate is a process decision, not a rule change).
- Re-gating Thai text that was already merged.

## Decisions checked

- ADR-0002, ADR-0007: the test server binds `127.0.0.1` only, serves HTTPS, and its `config.yaml` and TLS key are mode 600; the existing startup checks enforce all three.
- ADR-0004, ADR-0007: the binary starts without `OPENROUTER_API_KEY`, so no LLM call and no spend; free-text answers self-grade. The Thai review model is a development-time review of static content, not the runtime grader, so ADR-0004's provider pin does not apply to it.
- ADR-0005: the generated certificate, key and database stay in the temporary folder and are deleted; nothing is committed.
- ADR-0006/ADR-0008 "no animation library": `@playwright/test` is a dev dependency that never enters the bundle.
- ADR-0003: amended, not superseded (see `design.md`). Its "Do not" line is reworded in both places; the constitution keeps human approval.

## Open questions

- [TODO-CLARIFY: `.agents/skills/model-routing/SKILL.md` names `gemini-4-hydrogen` or M5. The author of this proposal was told not to read it. Should the implementation update its Thai-gate line to the DeepSeek reviewer?]
