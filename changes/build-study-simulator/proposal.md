# Proposal: build-study-simulator

## Why

The defense is oral: the corrector scores how clearly the student explains feedforward, backpropagation and gradient descent (`SUBJECT.md` IV.1), plus data preparation, softmax, cross-entropy, curves and overfitting. Reading the code is not practice for explaining it. A local simulator that teaches these topics in order, shows the math step by step and rehearses the defense closes that gap. The topics are in `topic-map.md`.

## What changes

A new, separate app in `simulator/` (one Go binary with an embedded React frontend, served on localhost only, dark theme only):

- Route: short lessons over the 28 topics of `topic-map.md`, unlocked by prerequisites. A placement quiz lets a user skip T01-T04.
- Live widgets: on a tiny fixed network the user steps through the forward pass, the backward pass and the weight update. Every number is computed by the Go backend. Widgets serve the 8 topics marked Y in `topic-map.md` (T05-T12); other topics use static figures.
- Quizzes with spaced repetition, and a mock-defense mode that asks corrector-style questions. The LLM evaluator persona only asks the stored mock-defense questions, with at most one follow-up drawn from the stored rubric; it never invents curriculum questions.
- Free-text answers are graded by an LLM (ADR-0004). Without the LLM, the user grades themselves against a reference answer. The LLM never writes lessons or questions.
- Content is static and versioned (YAML/JSON), English first, then Thai; technical terms stay English.
- Multi-user: Google sign-in against a whitelist, session cookie, per-user state (placement, pace, route position, review schedule, history, grader feedback, language) in SQLite (ADR-0005).

The MLP (Python) does not change and never depends on `simulator/` (ADR-0002).

## Capabilities affected

| Capability | New or existing | Delta |
|---|---|---|
| sim-route | new | `specs/sim-route/spec.md` |
| sim-widgets | new | `specs/sim-widgets/spec.md` |
| sim-practice | new | `specs/sim-practice/spec.md` |
| sim-accounts | new | `specs/sim-accounts/spec.md` |

New capability: `sim-route` - lessons, prerequisites, placement, content languages; `sim-widgets` - backend-computed forward/backward/update steps; `sim-practice` - quizzes, spaced repetition, mock defense, LLM and self grading; `sim-accounts` - sign-in, whitelist, sessions, per-user state. Ruled out: no existing capability (`specs/INDEX.md` is empty); the MLP's future capabilities cover the Python program, not a study tool.

## Stages and gates

1. Stage 1 (this folder): `topic-map.md`, this proposal, ADR-0002 to ADR-0005 (proposed).
2. Stage 2: route and knowledge base (lesson and question content) for the topics, English only, per the content contract below.
3. Later: `design.md`, `tasks.md` and the four delta specs, then the app.

Each stage and the final merge are gated by Gemini 4 Neon approval alone (ADR-0003).

## Amendments needed (not made here)

- `docs/constitution.md` C-08: scope it to the MLP module; the simulator follows ADR-0002. The user gave the explicit human approval the constitution requires (recorded in ADR-0002).
- `docs/decisions/ADR-0001-stack.md` and its "Do not" line in `docs/decisions/INDEX.md`: scope "import only stdlib, numpy, matplotlib" to the MLP; point to ADR-0002.
- `docs/architecture.md` Modules: add a row for the MLP (path [TODO-CLARIFY: MLP source path, not yet created]) with "May depend on: -", and a row `simulator` | `simulator/` | study simulator | `-`. The MLP must not list `simulator`.
- `AGENTS.md`: Stack line (add Go, React for `simulator/`), Commands (Go test/vet, frontend build), and a pointer to ADR-0003 next to "Wait for explicit approval".
- `.gitignore` (none exists): add the simulator env/config file, the SQLite database file and frontend build output.

## Content contract for Stage 2

Stage 2 writes one YAML file per topic, `simulator/content/topics/<id>.yaml`, English only; Thai is a later pass. Locked schema:

```yaml
id: T11                      # from topic-map.md
title: Backpropagation
prereqs: [T03, T08, T10]     # IDs only, acyclic
depth: 3                     # 1 recognise, 2 explain, 3 derive/implement
subject_ref: [IV.1, IV.4]
widget: backward-pass        # widget ref, or null
lesson:                      # ordered blocks
  - type: text               # text | formula | figure | widget
    body: "..."
quiz:
  - id: T11-Q01
    kind: mcq                # mcq | numeric | free-text
    prompt: "..."
    choices: ["...", "..."]  # mcq only
    answer: "..."            # choice, number or model answer
    explanation: "..."
mock_defense:
  - id: T11-M01
    prompt: "..."
    model_answer: "..."
    rubric: ["point 1", "point 2"]   # what a full answer must cover
th: null                     # translations placeholder
```

Size cap per topic: lesson <= 400 words, up to 8 quiz items, up to 2 mock-defense items (0 allowed) (topic-map counts are upper estimates and are trimmed to this cap).

Dataset fact for content: `SUBJECT.md` IV.2 gives 32 columns with the diagnosis label, and the IV.4 example shows 30 features (`x_train shape : (342, 30)`), so one non-feature column (an ID) is dropped along with the label.

## Out of scope

- Any change to the MLP code or its behavior.
- LLM-generated lessons, questions or hints.
- Hosting beyond localhost, light theme, languages other than English and Thai.
- `design.md`, `tasks.md` and delta specs: written in a later stage.

## Decisions checked

- "Do not import anything but the standard library, numpy and matplotlib ... (ADR-0001)": read literally it forbids Go and React anywhere in the repo. ADR-0002 proposes scoping it to the MLP; see "Amendments needed".

## Open questions

- [TODO-CLARIFY: is the official 42 evaluation scale available, to replace the estimated corrector questions in `topic-map.md`?]
- [TODO-CLARIFY: per-user and global daily spend caps for the LLM, in USD.]
- [TODO-CLARIFY: exact OpenRouter provider slugs for ModelRun, Pearl Research and Together.]
- [TODO-CLARIFY: source of the Thai translation and who reviews it.]
