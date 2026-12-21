# ADR-0008: Simulator UI: bento dark tiles, still one dark theme and accessible motion

- Status: accepted
- Date: 2026-12-17
- Supersedes: ADR-0006
- Change: `changes/archive/2026-12-17-restyle-bento-and-localize-route/`

## Context

The "Bridge Night" look of ADR-0006 (LCARS elbow, clipped corners, dashed rules, all-caps mono headings, boot text) was rejected by the user as dated. They chose the "bento dark" sample on 2026-12-17. The rules of ADR-0006 about libraries, tokens, contrast, status and fonts still hold and are restated here so one record states the whole UI decision.

## Decision

- Look: dark rounded tiles on a neutral near-black ground; one indigo accent (`--accent`) and mint for success; sentence-case sans headings, Share Tech Mono only for ids and numbers; pill controls; a sliding EN/TH pill; no clipped corners, dashed rules, scanlines or terminal boot text.
- Figures and widgets: hand-rolled SVG; math with KaTeX. No chart, animation or CSS-in-JS library.
- One dark theme whose colors live only in `simulator/web/src/theme/theme.css`. Every text/background pair is at least 4.5:1 and every control boundary, focus ring and weight line at least 3:1, checked by a test.
- Status always shows a glyph and a word, never color alone; the word follows the chosen language.
- Fonts are self-hosted and bundled (Share Tech Mono, IBM Plex Sans, Noto Sans Thai).
- Animations are CSS/SVG, marked `data-anim="spot | orbs | ring | pulse | readout | meter"`: tile entrance and slow gradient edge, cursor spotlight, background orbs (paused when the tab is hidden), progress-ring fill, widget data-flow pulses, ~300 ms readout counts, meter sweep with a label. All run under the `full | reduced | off` setting that defaults to the OS reduced-motion preference. No screen shake, glitch or constant blinking.
- Desktop first, usable down to about 900 px; keyboard accessible with visible focus.

## Rejected alternatives

| Alternative | Why rejected |
|---|---|
| Keep Bridge Night | Rejected by the user as dated. |
| Light theme or theme switch | Out of scope; doubles contrast testing. |
| Animation library (Framer Motion, GSAP) | CSS covers the effects and the motion setting is one attribute on the root. |
| Fonts from a CDN or system-only fonts | Requests leave localhost; breaks offline use. |

## Consequences

Any new color goes through `theme.css` and the contrast test; new motion goes under the motion setting. The quoted ratios in `contrast.test.ts` are those of the new `--bg-2`.

## Do not

- Do not add a chart, animation or CSS-in-JS library, a light theme, colors outside `theme.css`, remote fonts, or status shown by color alone: the simulator stays one themable, accessible, offline bundle. (ADR-0008)
