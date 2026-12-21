# Design: add-client-widgets

## Approach

One file per widget in `simulator/web/src/widgets/explorers/` with a pure module (`*.ts`: the maths, unit-tested) and a component (`*.tsx`: SVG plot, sliders, labels from `i18n.ts`). They reuse `figures/activations.ts`, `figures/gdBowl.ts` and `figures/confusion.ts`. Synthetic data (fit and learning curves) comes from fixed arrays so tests are deterministic. `Widget.tsx` dispatches on the id: the three network ids keep the backend flow, the seven new ids render their explorer. Go `catalog.widgetIDs` and the TS `WidgetId` union gain the seven ids; YAML: `widget:` for T19, T20, T21, T28 and inline `type: widget` blocks for T06, T09, T10, T12, T15, T22, T23. Sliders are native `<input type="range">` with labels; animation (gd-lab Play, dots, count-up) uses `data-anim` and CSS only.

## Modules and files touched

| Module | Files | Change |
|---|---|---|
| simulator-web | `widgets/explorers/*`, `widgets/Widget.tsx`, `widgets/phases.ts`, `i18n.ts`, `widget.css`, tests | seven explorers |
| simulator-server | `server/catalog/catalog.go` (+ tests) | known widget ids |
| simulator-content | `topics/T06,T09,T10,T12,T15,T19,T20,T21,T22,T23,T28.yaml` | widget blocks and panel ids |

New modules or dependencies between modules: none.

## Contracts and data

Content contract: seven new valid widget ids. No API change.

## Alternatives rejected

| Alternative | Why rejected |
|---|---|
| Extend the static figures with sliders | Figures are specified as static (R-sim-route-04); widgets keep that contract. |
| Compute these on the server | Pure illustrative maths; a round trip per slider move adds nothing. |

Decision record needed: no.

## Verification

| Criterion | Test |
|---|---|
| R-sim-widgets-04.a | `simulator/server/catalog/catalog_test.go::TestExplorerWidgetsPlaced` |
| R-sim-widgets-04.b | `simulator/web/src/widgets/explorers/explorers.test.ts::activation values match formulas` |
| R-sim-widgets-04.c | `explorers.test.ts::softmax is stable for large logits` |
| R-sim-widgets-04.d | `explorers.test.ts::bce clips at zero` |
| R-sim-widgets-04.e | `explorers.test.ts::learning curves mark the best epoch` |
| R-sim-widgets-04.f | `explorers.test.ts::train error never rises with degree` |
| R-sim-widgets-04.g | `explorers.test.ts::threshold metrics equal the formulas` |
| R-sim-widgets-04.h | `explorers.test.ts::gd lab path matches the figure` |
| R-sim-widgets-04.i | `simulator/web/src/widgets/explorers/Explorers.test.tsx::explorers have alt text and stay still without full motion` |

## Risks

- Seven widgets is a lot of UI: each is kept to one plot and one or two sliders.
- Thai labels need a native-speaker review (unchanged risk of ADR-0003's Thai gate).
