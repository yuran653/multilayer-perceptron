# ADR-0002: Study simulator as a separate module

- Status: accepted
- Date: 2026-12-17
- Supersedes: none
- Change: `changes/archive/2026-12-17-build-study-simulator/`

## Context

ADR-0001 and constitution rule C-08 allow only the standard library, numpy and matplotlib, because the subject forbids ML libraries in the MLP. The user wants a study simulator in this repository, built in Go and React, to prepare the oral defense. Read literally, ADR-0001 forbids it.

## Decision

The import allowlist of ADR-0001 and C-08 applies to the MLP module only; this amends their scope, and ADR-0001 stays accepted for the MLP. The simulator is a separate module at `simulator/`: Go backend, React frontend, one binary via `go:embed`. The MLP never imports, calls or reads anything under `simulator/`. The simulator does not import the MLP either: its widgets compute their own numbers in Go.

Approval: the user gave explicit human approval in conversation on 2026-12-17 to scope C-08 to the MLP only, with `simulator/` as a separate Go/React module. This is the approval `docs/constitution.md` requires for the C-08 amendment.

The simulator binds to localhost (127.0.0.1 / ::1) only.

## Rejected alternatives

| Alternative | Why rejected |
|---|---|
| Separate repository | The user chose `simulator/` in this repo. |
| Simulator in Python with the MLP's allowlist | Python cannot give a single embedded binary with a React UI; the stack was already agreed. |
| Widgets that call the Python MLP | Couples the two modules and makes the simulator depend on unfinished code. |

## Consequences

The MLP stays checkable against the subject's rule on its own. C-08, ADR-0001's "Do not" line and `docs/architecture.md` must be amended to name the MLP scope (listed in the change proposal). The repository now needs Go and Node tooling for the simulator only.

## Do not

- Do not make the MLP import, call or read anything under `simulator/`, or apply the ADR-0001 allowlist to `simulator/`: the allowlist exists for the subject's MLP rule only. (ADR-0002)
- Do not bind the simulator to any address other than localhost: it serves user data and holds the LLM key. (ADR-0002)
