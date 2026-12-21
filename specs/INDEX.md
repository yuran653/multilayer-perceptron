# Specs

One row per capability: a slice of behavior a user or caller can name, such as `auth` or `export`. Not a class, an endpoint, a task or a ticket. New work usually extends an existing row.

Search with `sh scripts/sdd-check.sh --index <word>...` instead of reading this file. Specs change only through `.agents/skills/sdd-change/SKILL.md` or `/compact-spec`.

- **Spec:** `specs/<capability>/spec.md`, or `not yet written` until that capability first changes.
- **Code paths:** backticked files, directories or globs, comma-separated (`` `src/auth/`, `src/api/login.py` ``).

| Capability | Spec | Code paths | Summary |
|---|---|---|---|
| sim-route | `specs/sim-route/spec.md` | `simulator/content/`, `simulator/server/catalog/`, `simulator/server/httpapi/content.go`, `simulator/server/httpapi/srs.go`, `simulator/server/srs/placement.go`, `simulator/web/src/App.tsx`, `simulator/web/src/main.tsx`, `simulator/web/src/i18n.ts`, `simulator/web/src/api/route.ts`, `simulator/web/src/api/topic.ts`, `simulator/web/src/api/placement.ts`, `simulator/web/src/content/`, `simulator/web/src/lesson/`, `simulator/web/src/figures/`, `simulator/web/src/placement/`, `simulator/web/src/shell/`, `simulator/web/src/theme/`, `simulator/web/src/assets/`, `simulator/web/e2e/`, `simulator/web/playwright.config.ts` | Study simulator: validated content, route and unlocking, lessons with inline math, figures, placement, EN/TH, theme and accessibility. |
| sim-widgets | `specs/sim-widgets/spec.md` | `simulator/server/widgets/`, `simulator/server/httpapi/widgets.go`, `simulator/web/src/widgets/`, `simulator/web/src/api/widgets.ts`, `simulator/web/e2e/` | Study simulator: backend-computed forward, backward and update steps on a 2-3-2 network, shown live in lessons. |
| sim-practice | `specs/sim-practice/spec.md` | `simulator/server/grading/`, `simulator/server/srs/`, `simulator/server/llm/`, `simulator/server/mock/`, `simulator/server/cmd/llm-eval/`, `simulator/server/httpapi/content.go`, `simulator/server/httpapi/srs.go`, `simulator/server/httpapi/mock.go`, `simulator/web/src/practice/`, `simulator/web/src/mock/`, `simulator/web/src/api/quiz.ts`, `simulator/web/src/api/review.ts`, `simulator/web/src/api/mock.ts` | Study simulator: server-graded quizzes, self-grading, spaced repetition, LLM grading with daily spend caps, mock defense. |
| sim-accounts | `specs/sim-accounts/spec.md` | `simulator/server/config/`, `simulator/server/auth/`, `simulator/server/store/`, `simulator/server/cmd/simulator/`, `simulator/server/httpapi/httpapi.go`, `simulator/server/httpapi/account.go`, `simulator/web/src/admin/`, `simulator/web/src/api/me.ts` | Study simulator: safe localhost HTTPS startup, local mode, Google sign-in with a whitelist, sessions, Origin check, admin, per-user state. |
| mlp | `specs/mlp/spec.md` | `mlp/mlp.py`, `mlp/data.py`, `mlp/network.py`, `mlp/tests/` | The subject's MLP: split the dataset, train a from-scratch network with backpropagation, predict with binary cross-entropy. |
