# ADR-0009: The simulator teaches the mandatory part with the owner's program

- Status: accepted
- Date: 2026-12-22
- Supersedes: none
- Change: `changes/archive/2026-12-22-correct-sim-curriculum/`

## Context

The simulator has one learner, who defends their own program and does the mandatory part of the subject only. The first curriculum had two bonus topics and an optimizer widget, showed the malignant class first, and used the subject's sample output as if it were the learner's. An audit also found claims that neither the subject PDF nor the program supports.

## Decision

- The route covers the mandatory part only. Early stopping appears only as a one-line remedy for overfitting; precision, recall and F1 stay as theory, stated as something the program does not report.
- The subject PDF is the only source for statements about the subject. Its numbers appear only where labelled as its sample.
- Examples come from the owner's program and its measured output: benign first (B = (1, 0), M = (0, 1)), W with one row per neuron of the previous layer, clipping at 1e-12, the real metrics. The network widgets use the same class order.
- A behavior of the network is stated as a prediction only after it was measured.

## Rejected alternatives

| Alternative | Why rejected |
|---|---|
| Keep the bonus topics as optional | The owner does no bonus work; they cost study time before the defense. |
| Keep malignant first in widgets and lessons | The program prints and stores benign first; two orders side by side cause mistakes at the board. |

## Consequences

When the program's defaults, seed or output change, the lessons' numbers must be measured again. The measured table is in the change's `design.md`.

## Do not

- Do not add bonus topics or widgets to the simulator, show the classes malignant first, or state a number or behavior of the subject or the owner's program without checking it against the subject PDF or a run of the program: the simulator prepares the owner's defense of the mandatory part. (ADR-0009)
