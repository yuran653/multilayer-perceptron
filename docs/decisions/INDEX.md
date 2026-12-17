# Decisions

Read this before planning any change.

## Do not

Approaches that were tried or considered and rejected. Each line is binding until a newer decision supersedes it. To go against one, propose a new decision first.

Format: `- Do not <approach>: <one-line reason>. (ADR-NNNN)`

- Do not import anything but the standard library, numpy and matplotlib, or use numerical-gradient or autodiff shortcuts for backpropagation: the subject forbids ML and algorithm libraries. (ADR-0001)

## Log

One row per decision record in this folder. Files are named `ADR-NNNN-<slug>.md`, numbered in sequence.

| ADR | Title | Status | Date |
|---|---|---|---|
| ADR-0001 | Stack and library allowlist | accepted | 2026-12-17 |
