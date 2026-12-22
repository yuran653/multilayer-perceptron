# ADR-0010: Training saves the learning curves and opens no window

- Status: accepted
- Date: 2026-12-22
- Supersedes: none
- Change: `changes/archive/2026-12-22-save-curve-images/`

## Context

`train` displayed the loss and accuracy curves in a matplotlib window. They were lost when it closed, it blocked the terminal, and nothing appeared on a computer without a graphical display. The owner asked for files instead. The subject PDF (IV.3) says the two graphs are "displayed at the end of the training phase".

## Decision

`train` saves `<now>_loss.png` and `<now>_accuracy.png` in the current directory and opens no window. The owner chose this knowing the PDF's wording.

## Rejected alternatives

| Alternative | Why rejected |
|---|---|
| Display a window only | Implemented first; the curves were lost when it closed. |
| Save the files and display a window | Recommended because it meets the PDF's wording; the owner chose files only. |

## Consequences

Training never waits for a window and needs no display. An evaluator who reads "displayed" strictly may object: at the defense, open the two images right after training.

## Do not

- Do not open a plot window from `train`: the owner chose saved image files only. (ADR-0010)
