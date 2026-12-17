# Decisions

Read this before planning any change.

## Do not

Approaches that were tried or considered and rejected. Each line is binding until a newer decision supersedes it. To go against one, propose a new decision first.

Format: `- Do not <approach>: <one-line reason>. (ADR-NNNN)`

- Do not import anything but the standard library, numpy and matplotlib, or use numerical-gradient or autodiff shortcuts for backpropagation: the subject forbids ML and algorithm libraries. (ADR-0001)
- Do not make the MLP import, call or read anything under `simulator/`, or apply the ADR-0001 allowlist to `simulator/`: the allowlist exists for the subject's MLP rule only. (ADR-0002)
- Do not bind the simulator to any address other than localhost: it serves user data and holds the LLM key. (ADR-0002)
- Do not start the next simulator stage or merge it without a recorded Gemini 4 Neon approval, and do not treat Neon approval as approval of a constitution change: ADR-0003 delegates the gate, the constitution keeps human approval. (ADR-0003)
- Do not let the runtime LLM write lessons or questions, route to providers other than ModelRun, Pearl Research and Together, or send anything but the question, reference, rubric and answer text: content stays static and user data stays local. (ADR-0004)
- Do not commit the admin identity, any whitelist entry, OAuth credentials or the database file, and do not add an ORM or a cgo SQLite driver: identities and secrets stay out of the repository. (ADR-0005)

## Log

One row per decision record in this folder. Files are named `ADR-NNNN-<slug>.md`, numbered in sequence.

| ADR | Title | Status | Date |
|---|---|---|---|
| ADR-0001 | Stack and library allowlist | accepted | 2026-12-17 |
| ADR-0002 | Study simulator as a separate module | accepted | 2026-12-17 |
| ADR-0003 | Gemini 4 Neon approval gates simulator stages | accepted | 2026-12-17 |
| ADR-0004 | Runtime LLM only grades free-text answers | accepted | 2026-12-17 |
| ADR-0005 | SQLite storage and Google sign-in with a whitelist | accepted | 2026-12-17 |
