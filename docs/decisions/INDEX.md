# Decisions

Read this before planning any change.

## Do not

Approaches that were tried or considered and rejected. Each line is binding until a newer decision supersedes it. To go against one, propose a new decision first.

Format: `- Do not <approach>: <one-line reason>. (ADR-NNNN)`

- Do not import anything but the standard library, numpy and matplotlib in `mlp/`, or use numerical-gradient or autodiff shortcuts for backpropagation: the subject forbids ML and algorithm libraries. (ADR-0001)
- Do not make the MLP import, call or read anything under `simulator/`, or apply the ADR-0001 allowlist to `simulator/`: the allowlist exists for the subject's MLP rule only. (ADR-0002)
- Do not bind the simulator to any address other than localhost: it serves user data and holds the LLM key. (ADR-0002)
- Do not start the next simulator stage or milestone, or merge it, without the recorded gate approval of ADR-0003 (Neon for Stage 3 and M1-M4, the Thai gate for M5 and any later Thai text (since 2026-12-21 the DeepSeek review of its amendment, never waiting for a human Thai review), the delegated reviewer elsewhere), or merge a PR whose checks are not green on its head commit, or whose gate approved a different commit, and do not treat any model approval as approval of a constitution change: the constitution keeps human approval. (ADR-0003)
- Do not let the runtime LLM write lessons or questions, route to providers other than ModelRun, Pearl Research and Together, or send anything but the question, reference, rubric and answer text: content stays static and user data stays local. (ADR-0004)
- Do not commit the admin identity, any whitelist entry, OAuth credentials or the database file, and do not add an ORM or a cgo SQLite driver: identities and secrets stay out of the repository. (ADR-0005)
- Do not add a chart, animation or CSS-in-JS library, a light theme, colors outside `theme.css`, remote fonts, or status shown by color alone: the simulator stays one themable, accessible, offline bundle. (ADR-0006)
- Do not add a chart, animation or CSS-in-JS library, a light theme, colors outside `theme.css`, remote fonts, or status shown by color alone: the simulator stays one themable, accessible, offline bundle. (ADR-0008)
- Do not call the LLM without first reserving its worst-case cost against both daily caps, serve over plain HTTP, store raw session ids, or start with a non-loopback bind or group/world-readable secret files: spend and user data stay bounded. (ADR-0007)
- Do not add bonus topics or widgets to the simulator, show the classes malignant first, or state a number or behavior of the subject or the owner's program without checking it against the subject PDF or a run of the program: the simulator prepares the owner's defense of the mandatory part. (ADR-0009)
- Do not open a plot window from `train`: the owner chose saved image files only. (ADR-0010)

## Log

One row per decision record in this folder. Files are named `ADR-NNNN-<slug>.md`, numbered in sequence.

| ADR | Title | Status | Date |
|---|---|---|---|
| ADR-0001 | Stack and library allowlist | accepted | 2026-12-17 |
| ADR-0002 | Study simulator as a separate module | accepted | 2026-12-17 |
| ADR-0003 | Gemini 4 Neon approval gates simulator stages | accepted | 2026-12-17 |
| ADR-0004 | Runtime LLM only grades free-text answers | accepted | 2026-12-17 |
| ADR-0005 | SQLite storage and Google sign-in with a whitelist | accepted | 2026-12-17 |
| ADR-0006 | Simulator UI: hand-rolled SVG, one dark theme, accessible motion | superseded by ADR-0008 | 2026-12-17 |
| ADR-0007 | Simulator security hardening and LLM spend reservation | accepted | 2026-12-17 |
| ADR-0008 | Simulator UI: bento dark tiles, still one dark theme and accessible motion | accepted | 2026-12-17 |
| ADR-0009 | The simulator teaches the mandatory part with the owner's program | accepted | 2026-12-22 |
| ADR-0010 | Training saves the learning curves and opens no window | accepted | 2026-12-22 |
