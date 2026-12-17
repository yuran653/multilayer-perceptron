# Architecture

How multilayer-perceptron is divided and which parts may depend on which. Read this before adding a module or a dependency between modules.

## Modules

| Module | Path | Responsibility | May depend on |
|---|---|---|---|
| mlp | mlp/ (not yet created; backtick when it exists) | The subject's MLP: split, train, predict (ADR-0001) | - |
| simulator-content | `simulator/content` | Static versioned lesson, quiz and route YAML, embedded as a Go package | - |
| simulator-server | simulator/server (created in M1 task 1; backtick then) | Go backend: content loading, widget math, grading, storage, auth, LLM | simulator-content, simulator-web |
| simulator-web | simulator/web (created in M1 task 1; backtick then) | React frontend, embedded build; reads content files only in its formula test | simulator-content |

`mlp` and the `simulator-*` modules never depend on each other (ADR-0002). `simulator/go.mod` and `simulator/build.sh` sit at `simulator/`, outside the modules, because `go:embed` cannot reach parent folders. The C-04 check is case-sensitive, so "MLP" in lesson text does not count as naming `mlp`.

## Dependency rules

- A module depends only on the modules listed in its "May depend on" column. Anything else is a violation, including a transitive shortcut.
- Dependencies point one way. No cycles.
- External resources (network, filesystem, clock, randomness, database, model) are passed in from the outside, not created inside core logic.
- Entry points (UI, CLI, API) call the core and display results. Logic lives in the core.

## Enforcement

`scripts/sdd-check.sh` fails when a module's files name the path of a module outside its "May depend on" list, as `src/billing` or `src.billing`. Write module paths in backticks and dependencies as module names, comma-separated, or `-` for none. A deliberate exception carries `sdd:allow-dep` on the same line.

The check cannot see relative imports (`../billing`). For full coverage add a stack tool: [TODO-CLARIFY: dependency-boundary tool, e.g. `import-linter` for Python, `dependency-cruiser` for JS/TS, `ArchUnit` for JVM]. Go imports are full module paths, so the check sees them in `simulator/server`.

## Changing this file

Adding a module, or changing a "May depend on" entry, is a design decision: record it in `docs/decisions/` in the same change.
