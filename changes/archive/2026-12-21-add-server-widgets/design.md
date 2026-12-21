# Design: add-server-widgets

## Approach

Go: new file per widget in `simulator/server/widgets/` (`optimizer.go`, `minibatch.go`, `init.go`, `normalize.go`, `split.go`), each a pure function from a params struct (with `Validate`) to a result struct, plus `registry.go`: `var Registry = map[string]Runner{...}` where `Runner` decodes, validates and runs. `httpapi/widgets.go` adds `POST /api/widgets/{id}` which looks the id up (404), decodes with the existing `readJSON` size cap, returns 400 with the field name on `Validate` errors and 200 with the result. The existing `default` and `step` routes stay. Randomness is a seeded `math/rand/v2` PCG generator; results are labeled illustrative (the Python run uses numpy, so shuffles differ, only the definitions match).

Formulas (written independently of `mlp/`): bowl `L(w) = 0.5 * (w1^2 + 10 w2^2)`; momentum `v = 0.9 v - lr g; w += v`; Adam bias-corrected with the constants above; He-uniform `U(-1,1) * sqrt(6/fan_in)` as in `mlp/network.py`; z-score with population std; batches `ceil(n/b)`.

Web: one component per widget in `widgets/explorers/` next to those of change 3, a typed client `api/widgets.ts::runWidget(id, params)`, debounced calls, error text under the field, EN/TH labels in `i18n.ts`, motion via `data-anim`. YAML: `widget:` in T13, T14, T17, T18, T27. Go `widgetIDs` and TS `WidgetId` gain the five ids.

## Modules and files touched

| Module | Files | Change |
|---|---|---|
| simulator-server | `server/widgets/*.go` (+ tests, testdata golden), `server/httpapi/widgets.go`, `httpapi.go`, `server/catalog/catalog.go` | five pure widgets, registry, route, known ids |
| simulator-web | `widgets/explorers/*`, `api/widgets.ts`, `widgets/phases.ts`, `i18n.ts`, tests | five components and client |
| simulator-content | `topics/T13,T14,T17,T18,T27.yaml` | `widget:` ids |

New modules or dependencies between modules: none.

## Contracts and data

New route `POST /api/widgets/{id}`; request and response are per-widget JSON documented in the Go structs and mirrored in `api/widgets.ts`. No stored data. Body size cap and loopback-only binding are unchanged (ADR-0007).

## Alternatives rejected

| Alternative | Why rejected |
|---|---|
| One endpoint per widget | Five handlers repeating the same decode, validate and error code. |
| Import `mlp/` for the maths | ADR-0002 forbids it. |
| Real Wisconsin rows | Needs shipping dataset files; the made-up table shows the same effect more clearly. |

Decision record needed: no.

## Verification

| Criterion | Test |
|---|---|
| R-sim-widgets-05.a, .b | `simulator/server/httpapi/widgets_test.go::TestWidgetRegistryRoute` |
| R-sim-widgets-05.c | `simulator/server/widgets/optimizer_test.go::TestOptimizerGolden` |
| R-sim-widgets-05.d | `simulator/server/widgets/minibatch_test.go::TestMinibatchCounts` |
| R-sim-widgets-05.e | `simulator/server/widgets/init_test.go::TestInitSchemes` |
| R-sim-widgets-05.f | `simulator/server/widgets/normalize_test.go::TestNormalizeFitOnTrain` |
| R-sim-widgets-05.g | `simulator/server/widgets/split_test.go::TestSplitSeed` |
| R-sim-widgets-05.h | `[untested: visual]` until the component tests exist; then `simulator/web/src/widgets/explorers/ServerWidgets.test.tsx::server widgets show backend numbers` |
| R-sim-widgets-05.i | `simulator/server/catalog/catalog_test.go::TestWidgetIdsKnown` |

## Risks

- Golden numbers for optimizers are produced by the Go code itself; they are cross-checked once by hand against the update formulas.
- Seeded shuffles differ from numpy's: the UI says "illustrative".
