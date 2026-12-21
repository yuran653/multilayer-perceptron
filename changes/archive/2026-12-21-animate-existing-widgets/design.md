# Design: animate-existing-widgets

## Approach

`widget.css` is rewritten with tokens only (rounded tile, sans labels, `font-variant-numeric: tabular-nums` for numbers). In `Widget.tsx` the single pulse becomes a pulse per active edge with an animation delay of `index * 90 ms` from the layer's start, so the signal reads layer by layer; node `<text>` values use the existing `Readout` count-up; `weight-update` edges animate `stroke-width` and `stroke` with CSS transitions between the old and new weight (full motion only). Play/Pause is a button plus an interval of 1000 ms that advances the phase and clears itself at the last phase and on unmount. New strings go to `i18n.ts` (EN and TH, enforced by the `Strings` type). All animated elements carry `data-anim` so the global motion rules in `theme.css` stop them.

Content: `T15.yaml` gets `widget: forward-pass`, `T22.yaml` `widget: weight-update`, `T23.yaml` `widget: forward-pass`, plus a lesson `widget` block naming it where the text refers to the network.

## Modules and files touched

| Module | Files | Change |
|---|---|---|
| simulator-web | `widgets/Widget.tsx`, `widgets/widget.css`, `widgets/phases.ts`, `i18n.ts`, tests | look, animation, autoplay, labels |
| simulator-content | `topics/T15.yaml`, `T22.yaml`, `T23.yaml` | panel widget and block |

New modules or dependencies between modules: none.

## Contracts and data

None (no API change; the three widget ids stay valid for content).

## Alternatives rejected

| Alternative | Why rejected |
|---|---|
| SVG SMIL or an animation library | Not under the CSS motion rules; ADR-0008 forbids libraries. |

Decision record needed: no.

## Verification

| Criterion | Test |
|---|---|
| R-sim-widgets-03.a, .b | existing `Widget.test.tsx` tests keep passing |
| R-sim-widgets-03.c | `simulator/server/catalog/catalog_test.go::TestWidgetIdsKnown` (extended to T15, T22, T23) |
| R-sim-widgets-03.d | `simulator/web/src/widgets/Widget.test.tsx::signal animates only under full motion` |
| R-sim-widgets-03.e | `simulator/web/src/widgets/Widget.test.tsx::play steps to the last phase and pause holds` |
| R-sim-widgets-03.f | `simulator/web/src/widgets/Widget.test.tsx::widget labels follow the language` |

## Risks

- Timers in tests: use fake timers; the interval is cleared on unmount.
- Animation feel cannot be asserted: checked by screenshots only.
