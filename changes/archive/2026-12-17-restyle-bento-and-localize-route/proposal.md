# Proposal: restyle-bento-and-localize-route

## Why

The simulator looks like a 1990s terminal (LCARS elbow, clipped corners, dashed rules, all-caps mono headings, boot text). The user rejected it and chose the "bento dark" sample (`mlp-design-2-bento-dark.html`) on 2026-12-17. Separately, the EN/TH switch only translates a topic's lesson: the route titles, the placement quiz and most fixed labels stay English, and a Thai placement answer is graded against the English choice text only.

## What changes

- The app is restyled as dark rounded tiles: floating header pill, sidebar tile with a progress ring, main and widget tiles with a cursor spotlight and a slowly rotating gradient border, a sliding EN/TH pill, sans-serif sentence-case headings, soft background glow. The boot sequence, elbow, grid drift and clipped corners are removed.
- With Thai selected: route titles, placement questions and choices, and the header, sidebar, placement and review labels are Thai (English where a topic has no Thai text). Answering a Thai placement choice places the topic out exactly like the English one.

## Capabilities affected

| Capability | New or existing | Delta |
|---|---|---|
| sim-route | existing | `specs/sim-route/spec.md` |

## Out of scope

- Rewriting any lesson text or Thai translations (still unreviewed by a native speaker).
- Translating the event-log lines in the footer and error messages from the server.
- A light theme; new fonts (Noto Sans Thai SemiBold is not bundled, so Thai bold is synthesized).
- Layout changes to the lesson, figures or widgets beyond their tokens.

## Decisions checked

ADR-0006 "Do not": no animation library (CSS only), no light theme, colors only in `theme.css`, no remote fonts, no status by color alone: all kept. ADR-0006's look and animation list is replaced, so ADR-0008 supersedes it (C-05). ADR-0003 names a Thai gate for M5; this change does not alter Thai content.

## Open questions

- None. Approval: the user's message "Implement design 2. Fix Thai language switch. Go till the end." on 2026-12-17.
