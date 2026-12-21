# ADR-0006: Simulator UI: hand-rolled SVG, one dark theme, accessible motion

- Status: superseded by ADR-0008
- Date: 2026-12-17
- Supersedes: none
- Change: `changes/archive/2026-12-17-build-study-simulator/`

## Context

The simulator needs figures, a live network widget and a distinctive look ("spaceship control panel") while staying readable, keyboard-usable and calm for users sensitive to motion. Charts, animation and theming libraries are a choice a later session could make differently.

## Decision

- Figures and widgets: hand-rolled SVG; math with KaTeX (display formulas and inline `$...$`). No chart, animation or CSS-in-JS library.
- One dark theme, "Bridge Night", whose colors live only in `simulator/web/src/theme/theme.css` (tokens in `changes/archive/2026-12-17-build-study-simulator/design.md`). Every text/background pair is at least 4.5:1 and every control boundary, focus ring and weight line at least 3:1, checked by a test; failing tokens get an added token (`--border-strong`, `--w-pos-text`) rather than an exception.
- Status always shows a glyph and a word, never color alone. Weight sign shows color and line style (positive blue solid, negative orange dashed).
- Fonts are self-hosted and bundled (Share Tech Mono, IBM Plex Sans, Noto Sans Thai), each with its OFL license file.
- Six CSS/SVG animations (boot sequence once per session, focus corner ticks, widget data-flow pulses, ~300 ms readout counts, meter sweep with correct pulse / wrong flicker plus label, idle grid drift paused when hidden) under a `full | reduced | off` setting that defaults to the OS reduced-motion preference. No screen shake, glitch or constant blinking. Scanlines and vignette only on the page background.
- Desktop first, usable down to about 900 px; keyboard accessible with visible focus.

## Rejected alternatives

| Alternative | Why rejected |
|---|---|
| Chart library (Recharts, D3, Chart.js) | Four small figures and one network do not need it; harder to theme and adds bundle weight. |
| Animation library (Framer Motion, GSAP) | CSS/SVG covers six simple effects and the motion setting is one class on the root. |
| Light theme or theme switch | Out of scope (proposal); doubles contrast testing. |
| Fonts from a CDN | Requests leave localhost; breaks offline use. |
| Color-only status and weight sign | Fails color-blind users and WCAG 1.4.1. |

## Consequences

Figures are code to maintain and test. Any new color must go through `theme.css` and the contrast test. Adding motion means adding it under the motion setting.

## Do not

- Do not add a chart, animation or CSS-in-JS library, a light theme, colors outside `theme.css`, remote fonts, or status shown by color alone: the simulator stays one themable, accessible, offline bundle. (ADR-0006)
