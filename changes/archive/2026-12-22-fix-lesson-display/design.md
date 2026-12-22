# Design: fix-lesson-display

## Approach

- **Lists:** `Lesson` shows a text block through `TextBlock`, which splits on `\n` only, groups neighboring lines of the same kind and emits `<p>`, `<ul>` or `<ol>`; each item goes through `MathText`. Folded YAML text has no `\n`, so "- " or "1. " inside a sentence stays text.
- **Inputs:** `.wg-fields input` had `width: 100%` plus padding and border in the default `content-box`, so it was 26 px wider than its grid column. It gets `box-sizing: border-box`.
- **Font:** Vite inlines assets under 4 KB; only `KaTeX_Size3-Regular.woff2` (3.6 KB) is that small. `build.assetsInlineLimit: 0` emits every asset as a file, because `default-src 'self'` blocks any `data:` URL.

## Modules and files touched

| Module | Files | Change |
|---|---|---|
| simulator-web | `src/lesson/Lesson.tsx`, `src/widgets/widget.css`, `vite.config.ts` | the three fixes |
| simulator-web | `src/lesson/Lesson.test.tsx`, `e2e/browser.e2e.ts` | tests |

New modules or dependencies between modules: none

## Contracts and data

None.

## Alternatives rejected

| Alternative | Why rejected |
|---|---|
| `white-space: pre-line` on lesson text | Lines break, but it is no list for a screen reader and long items do not indent. |
| A Markdown library | A new dependency for two line prefixes. |
| `font-src data:` in the policy | Loosens the policy for a build detail. |

Decision record needed: no

## Verification

| Criterion | Test |
|---|---|
| R-sim-route-03.b | `simulator/web/src/lesson/Lesson.test.tsx::shows list lines as real lists` |
| R-sim-route-07.h | `simulator/web/e2e/browser.e2e.ts::every bundled font loads under the content security policy` |
| R-sim-widgets-03.h | `simulator/web/e2e/browser.e2e.ts::network widget inputs neither overlap nor get cut off at 900 and 1440 px` |

## Risks

- A future content line that starts with "- " but is no list item would become one; the lessons have none.
