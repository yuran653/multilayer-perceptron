# Proposal: animate-existing-widgets

Change 2 of 4. Needs change 1 archived first.

## Why

The three network widgets (`forward-pass`, `backward-pass`, `weight-update`) still have the old square look, hard-coded mono fonts, English-only labels and only one dashed pulse on the active edges. They appear in lessons T05-T12 only.

## What changes

- The widgets use the new tile look (tokens only, UI sans font, mono only for numbers) and their labels, buttons and captions are English or Thai.
- Animation under the motion setting `full`: signal dots travel along every edge in step order, layer by layer; node values count up and glow as a layer activates; `weight-update` tweens each edge's thickness and color from the old to the new weight; a Play/Pause button steps through the phases about once a second and stops at the last one.
- `forward-pass` also appears in T15 and T23 and `weight-update` in T22, as the topic's side-panel widget.

## Capabilities affected

| Capability | New or existing | Delta |
|---|---|---|
| sim-widgets | existing | `specs/sim-widgets/spec.md` |

## Out of scope

- New widgets (changes 3 and 4); any change to the backend trace.
- An inline widget inside Practice items (the side panel stays as is).

## Decisions checked

ADR-0008: CSS/SVG only, no animation library, all motion under `full | reduced | off`, colors only in `theme.css`, status keeps glyph and word.

## Open questions

- None.
