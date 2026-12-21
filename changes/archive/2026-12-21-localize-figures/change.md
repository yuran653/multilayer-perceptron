# Change: Figure text follows the language

## Why

The four static figures of R-sim-route-04 show English titles, descriptions, text alternatives, control labels, legends and outcome text in every language, so a Thai lesson such as T06 shows an English figure inside Thai text. R-sim-route-06 promises Thai text with technical terms in English, and widgets already follow the language (R-sim-widgets-03.f); figures do not.

One of two changes split from the same review. The other, `changes/typeset-plain-math/`, is separate because it touches other files (catalog lint and 18 content files), needs its own go/no-go decision, and either can ship or be reverted alone.

## Capability & scope

- **Capability:** `sim-route` (existing)
- **Out of scope:** figure shapes, numbers, colors and math (R-sim-route-04.b, .c unchanged); lesson and quiz text; widget strings, including the drift reported below; plain-text math in quiz text (`changes/typeset-plain-math/`).
- **Open questions:**
  - [TODO-CLARIFY: Which words stay English in figures? Proposed: function and symbol names (Sigmoid, Tanh, ReLU, x, y, w, L(w), η, f(x), f'(x)), TP, FP, FN, TN, M, B, accuracy, precision, recall, F1, loss, epoch, learning rate. The existing Thai widget strings translate some of these (loss, learning rate, softmax), so the two surfaces would differ.]
  - [TODO-CLARIFY: Does the Thai figure text need a Thai review like the M5 gate of ADR-0003 (one model translates, another approves given only the English source and the Thai output), or is approval of this change enough?]

## Spec delta

### ADDED

None.

### MODIFIED

### R-sim-route-04: Static figures

Index: figure, activation plot, gradient descent bowl, learning curves, confusion matrix, Thai figure

Four figures illustrate topics without a live widget: `activations` (T06), `gd-bowl` (T12), `fit-curves` (T20), `confusion-matrix` (T21). Their text follows the chosen language as R-sim-route-06 states.

- **R-sim-route-04.a** [verified] WHEN a lesson has a figure block THEN the named figure renders with a text alternative describing what it shows.
  Test: `simulator/web/src/figures/Figures.test.tsx::each figure renders with a text alternative`
- **R-sim-route-04.b** [verified] WHEN the `gd-bowl` learning rate is set to 0.1, 1.0 and 1.1 on L(w) = w^2 from w = 3 THEN the step path converges towards 0, alternates between 3 and -3, and grows in size, respectively.
  Test: `simulator/web/src/figures/gdBowl.test.ts::path by learning rate`
- **R-sim-route-04.c** [verified] WHEN the `confusion-matrix` figure shows counts THEN its accuracy, precision, recall and F1 equal the formulas for those counts, with M as the positive class.
  Test: `simulator/web/src/figures/confusion.test.ts::metrics from counts`
- **R-sim-route-04.d** [untested: pending implementation] WHEN the language is Thai THEN each figure's title, description, text alternative, control labels, legend and outcome words are Thai, with technical terms and formulas unchanged and the outcome glyphs (✓, !, ✕) kept; WHEN switched back to English THEN they are English again.
  Test: `simulator/web/src/figures/Figures.test.tsx::figure text follows the language`

### REMOVED

None.

## Test plan

- `Figures.test.tsx::figure text follows the language` (cites R-sim-route-04.d): renders each of the four figures inside the Thai language context and asserts that the title, the description and every `img` label contain Thai script, that "ReLU", "TP" and "F1" are still present, and that the `gd-bowl` status keeps its "✓" glyph; then rerenders in English and asserts the current English title. It fails on the current code, which has no Thai text.
- The existing tests for .a to .c still pass unchanged; the .a test also runs in Thai, so the Thai text alternatives must exceed 40 characters.

## Checklist

- [ ] Tests cite each criterion ID and fail when it is violated.
- [ ] All commands in `AGENTS.md` pass.
- [ ] Delta merged, folder archived, `sh scripts/sdd-check.sh` passes.

## Handoff

- **Current step:** done and archived
- **Last passing check:** all commands in `AGENTS.md`, 2026-12-21
- **Thai review:** the Thai figure strings were checked against the English source only by `openrouter/deepseek/deepseek-v4.1-flash-1214` (variant high), chosen by the user in place of the reviewer ADR-0003 names. It asked for changes in 9 rows and all were applied. Its "มะเร็ง" for malignant was first kept as "ร้ายแรง" for consistency, then applied app-wide at the user's request (2026-12-21). Not a native-speaker human review.
- **Open:** none from this change. The softmax Thai spelling and the English diagram label were fixed afterwards under R-sim-widgets-03.f.
