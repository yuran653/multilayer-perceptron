# Proposal: build-study-simulator

## Why

The defense is oral: the corrector scores how clearly the student explains feedforward, backpropagation and gradient descent (`SUBJECT.md` IV.1), plus data preparation, softmax, cross-entropy, curves and overfitting. Reading the code is not practice for explaining it. A local simulator that teaches these topics in order, shows the math step by step and rehearses the defense closes that gap. The topics are in `topic-map.md`.

## What changes

A new, separate app in `simulator/` (one Go binary with an embedded React frontend, served over HTTPS on 127.0.0.1 only, dark theme only, desktop first, keyboard accessible; ADR-0006, ADR-0007):

- Route: short lessons over the 28 topics of `topic-map.md`, unlocked by prerequisites. A placement quiz lets a user skip T01-T04.
- Live widgets: on a tiny fixed network the user steps through the forward pass, the backward pass and the weight update. Every number is computed by the Go backend. Widgets serve the 8 topics marked Y in `topic-map.md` (T05-T12): one fixed 2-3-2 network, `forward-pass` (T05-T10), `backward-pass` (T11), `weight-update` (T12). Four static figures: activations (T06), gradient-descent bowl with a learning-rate slider (T12), under/over-fit curves (T20), confusion matrix with metrics (T21).
- Quizzes graded on the server (MCQ shuffled and graded by answer text; numeric within half a unit of the answer's last decimal), with spaced repetition, and a mock-defense mode that asks corrector-style questions. The LLM evaluator persona only asks the stored mock-defense questions, with at most one follow-up drawn from the stored rubric; it never invents curriculum questions.
- Free-text answers are graded by an LLM (ADR-0004). Without the LLM, the user grades themselves against a reference answer. The LLM never writes lessons or questions.
- Content is static and versioned (YAML/JSON), English first, then Thai; technical terms stay English.
- Without sign-in (M1, auth mode `local`) the app runs as one local profile. Multi-user: Google sign-in against a whitelist, session cookie, per-user state (placement, pace, route position, review schedule, history, grader feedback, language) in SQLite (ADR-0005).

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

1. Stage 1: `topic-map.md`, this proposal, ADR-0002 to ADR-0005.
2. Stage 2: route and knowledge base (lesson and question content), English only, per the content contract below.
3. Stage 3: `design.md`, `tasks.md`, the four delta specs, ADR-0006, ADR-0007 and the repo amendments below.
4. Build, all in scope: M1 content loader, widgets, figures, inline math, self-graded quiz (no login); M2 SQLite, Google sign-in, per-user progress; M3 spaced repetition, placement; M4 LLM grading, mock defense; M5 Thai. Tasks in `tasks.md`.

Gates per ADR-0003 (amended): Neon for Stage 3 and M1-M4, the Thai gate for M5, the delegated reviewer model wherever the process asks for human approval. Results go in the Gates table of `tasks.md`.

## Amendments (made in Stage 3)

- `docs/constitution.md` C-08: scope it to the MLP module; the simulator follows ADR-0002. The user gave the explicit human approval the constitution requires (recorded in ADR-0002).
- `docs/decisions/ADR-0001-stack.md` and its "Do not" line in `docs/decisions/INDEX.md`: scope "import only stdlib, numpy, matplotlib" to the MLP; point to ADR-0002.
- `docs/architecture.md` Modules: rows `mlp` (`mlp/`), `simulator-content`, `simulator-server`, `simulator-web` with their dependency rules. The MLP must not list a simulator module.
- `AGENTS.md`: Stack line (add Go, React for `simulator/`), Commands (Go test/vet, frontend build), and a pointer to ADR-0003 next to "Wait for explicit approval".
- `.gitignore`: simulator local config, database, certificates and keys, env files, build output, `node_modules` (M1 task 1, before any of them exists).
- `.github/workflows/simulator.yml`: build, lint, type-check, test on `simulator/**` changes.

## Content contract for Stage 2

Stage 2 wrote one YAML file per topic, `simulator/content/topics/<id>.yaml`, English only; Thai is a later pass. Locked schema:

```yaml
id: T11                      # from topic-map.md
title: Backpropagation
prereqs: [T03, T08, T10]     # IDs only, acyclic
depth: 3                     # 1 recognise, 2 explain, 3 derive/implement
subject_ref: [IV.1, IV.4]
widget: backward-pass        # widget ref, or null
lesson:                      # ordered blocks
  - type: text               # text | formula | figure | widget
    body: "..."            # text may hold inline math $...$ (literal dollar: \$)
  - type: figure
    body: gd-bowl            # activations | gd-bowl | fit-curves | confusion-matrix
quiz:
  - id: T11-Q01
    kind: mcq                # mcq | numeric | free-text
    prompt: "..."
    choices: ["...", "..."]  # mcq only
    answer: "..."            # mcq: exact choice text; numeric: number, tolerance half a unit of its last decimal; free-text: model answer
    rubric: ["point 1"]       # free-text only, required, 2-5 points
    explanation: "..."
mock_defense:
  - id: T11-M01
    prompt: "..."
    model_answer: "..."
    rubric: ["point 1", "point 2"]   # what a full answer must cover
th: null                     # translations placeholder
```

Stage 3 additions (applied in M1 tasks 6-8): `figure` blocks in T06, T12, T20, T21; plain-text math in lesson text rewritten as inline `$...$`; no content line starts with the word `skip` (it trips the C-06 skip detector of `sdd-check.sh`); a `rubric` of 2-5 points on each of the 31 free-text quiz items. Free-text answers are capped at 4000 characters. The `th` block shape is in `design.md`.

Size cap per topic: lesson <= 400 words, up to 8 quiz items, up to 2 mock-defense items (0 allowed) (topic-map counts are upper estimates and are trimmed to this cap).

Dataset fact for content: `SUBJECT.md` IV.2 gives 32 columns with the diagnosis label, and the IV.4 example shows 30 features (`x_train shape : (342, 30)`), so one non-feature column (an ID) is dropped along with the label.

## Out of scope

- Any change to the MLP code or its behavior.
- LLM-generated lessons, questions or hints.
- Hosting beyond localhost, light theme, languages other than English and Thai.

## Decisions checked

- ADR-0001: now scoped to `mlp/` (ADR-0002, C-08 amended).
- ADR-0002: no imports between `mlp/` and `simulator/`; bind localhost only (ADR-0007 narrows it to 127.0.0.1).
- ADR-0004: the LLM never writes questions; mock-defense follow-ups come from the stored rubric.
- ADR-0005: no ORM, no cgo SQLite, no committed identities or secrets.
- ADR-0006, ADR-0007: new in Stage 3.

## Open questions

- Official 42 evaluation scale: unavailable; mock-defense questions are marked unverified in the UI (R-sim-practice-07.c) and do not block.
- Spend caps: $1 per user, $3 global per UTC day (ADR-0007). Resolved.
- Provider tags: `modelrun/fp4`, `pearl-research/fp4`, `together/spot`; confirmed by the M4 spike (task 26). Resolved.
- Thai: claude-sonnet-5-5 translates, gemini-4-hydrogen approves (ADR-0003). Resolved.
- Real secrets (Google OAuth client, OpenRouter key) come from the user later; see "Live verification" in `tasks.md`.
