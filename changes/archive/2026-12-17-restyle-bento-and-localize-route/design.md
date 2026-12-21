# Design: restyle-bento-and-localize-route

## Approach

Thai: `GET /api/route?lang=` and `GET /api/placement?lang=` resolve titles and items through the existing `Topic.In` / `Item.In`. `srs.PlacedOut` accepts the Thai choice text as well as the English one. The web client passes `lang` to both and refetches the route when the language changes; fixed labels move into `i18n.ts` (the `th: Strings` type forces both languages to stay complete).

Look: new tokens in `theme.css` (neutral near-black tiles, one indigo accent `--accent` replacing `--cyan`, mint `--ok`), rewritten `shell.css` (rounded tiles, pill controls, sentence-case headings), a `Spotlight` effect and an `Orbs` background in `fx.tsx` replacing `Boot`/`GridDrift`, a `ProgressRing` in the sidebar, and a sliding pill on the language switch. All animation is CSS, gated by the existing `data-motion` rules in `theme.css`.

## Modules and files touched

| Module | Files | Change |
|---|---|---|
| server | `httpapi/content.go`, `httpapi/srs.go`, `srs/placement.go` (+ tests) | `lang` on route and placement; Thai MCQ answer accepted |
| web | `App.tsx`, `i18n.ts`, `api/route.ts`, `api/placement.ts`, `placement/Placement.tsx`, `shell/fx.tsx`, `shell/shell.css`, `shell/fakeApi.ts`, `theme/theme.css`, `widgets/widget.css`, `figures/Figures.tsx`, tests | restyle, Thai labels |
| docs | `docs/decisions/ADR-0008-*.md`, `INDEX.md`, ADR-0006 status | decision record |

New modules or dependencies between modules: none.

## Contracts and data

`GET /api/route` and `GET /api/placement` gain an optional `lang=en|th` query (default English, as before); response shapes are unchanged. `POST /api/placement` accepts either language's choice text. No stored data changes.

## Alternatives rejected

| Alternative | Why rejected |
|---|---|
| Translate titles in the browser from the topic payloads | Needs every topic fetched up front; the server already holds the Thai. |
| Keep `--cyan` as a token name with indigo value | Misleading name; one mechanical rename is cheaper than the confusion. |
| Animation library for the effects | ADR-0006 forbids it; CSS covers them. |

Decision record needed: ADR-0008 (supersedes the look and animation list of ADR-0006).

## Verification

| Criterion | Test |
|---|---|
| R-sim-route-06.c | `simulator/server/httpapi/lang_test.go::TestRouteAndPlacementServeThai` |
| R-sim-route-06.d | `simulator/server/srs/placement_test.go::TestPlacementAcceptsThaiChoice` |
| R-sim-route-06.e | `simulator/web/src/App.test.tsx::switching to Thai translates the app labels` |
| R-sim-route-07.a | `simulator/web/src/theme/contrast.test.ts::every token pair meets WCAG` |
| R-sim-route-07.c | `simulator/web/src/shell/motion.test.ts::motion setting follows the OS and off disables animation` |
| R-sim-route-07.e | `simulator/web/src/theme/fonts.test.ts::fonts load only from bundled files` |
| R-sim-route-07.g | `simulator/web/src/shell/spotlight.test.tsx::spotlight follows the pointer only under full motion` |

## Risks

- Contrast: new tokens are checked by the existing test, which also pins two quoted ratios; those are recomputed for the new `--bg-2`.
- Visual result cannot be asserted by tests; checked in a browser screenshot (07.f stays a manual check at 900 and 1440 px).
