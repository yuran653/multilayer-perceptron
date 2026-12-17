# ADR-0007: Simulator security hardening and LLM spend reservation

- Status: accepted
- Date: 2026-12-17
- Supersedes: none
- Change: `changes/archive/2026-12-17-build-study-simulator/`

## Context

The simulator holds an OpenRouter key, Google OAuth credentials and user answers, and may be hosted later. ADR-0004 left the spend caps and provider slugs open; ADR-0005 left the cookie `Secure` flag open. Charging after a call cannot stop concurrent calls from overshooting a cap.

## Decision

- Transport: HTTPS on `127.0.0.1` only, with a mkcert certificate whose paths sit in the gitignored `simulator/local/`; when missing, startup prints `mkcert -install && mkcert localhost` and the folder, and exits. Cookies are `Secure`.
- Startup refuses to run when the bind address is not `127.0.0.1` or the config, database or TLS key file has group/other permission bits.
- Sign-in: OAuth `state` + PKCE; ID token verified on the server (signature, `aud`, `iss`, `exp`, `email_verified`); emails compared lowercase. Session id: 256 random bits, stored as a SHA-256 hash; cookie `HttpOnly; Secure; SameSite=Lax`. Every POST checks `Origin`. The admin manages only the whitelist and caps.
- LLM request: model `deepseek/deepseek-v4.1-flash-1214`; `provider: {order: ["modelrun/fp4", "pearl-research/fp4", "together/spot"], only: ["modelrun", "pearl-research", "together"], ignore: <other endpoint tags of those three, by exact tag>, allow_fallbacks: false, data_collection: "deny"}`; low `max_tokens`; key from the environment, backend only. An M4 spike confirms the tags and the `usage.cost` field.
- Spend: caps $1 per user and $3 global per UTC day (admin-editable). Before each call the server reserves the worst case, `(estimated input tokens + max_tokens) x the higher per-token price from /api/v1/models`, in one transaction against both caps; past a cap there is no call and the user self-grades. After the call the reservation settles to `usage.cost` when returned. The user also sets a credit limit on the key at OpenRouter.
- Grading output: strict JSON, one boolean per rubric point, validated and clamped by the server; anything else falls back to self-grading. The LLM grade is advisory; the user's grade drives the schedule when they disagree. Users see a one-time notice that answers go to a third party.

## Amendment (2026-12-17, M4)

- Provider `ignore` stays empty: `provider: {order: ["modelrun/fp4", "pearl-research/fp4", "together/spot"], only: ["modelrun", "pearl-research", "together"], ignore: [], allow_fallbacks: false, data_collection: "deny"}`. The M4 spike found that the only other endpoint of the three providers is Together's base tag `together`, and OpenRouter's base-slug matching makes a bare provider name in `ignore` block every endpoint of that provider, including the pinned `together/spot`. `order` with `allow_fallbacks: false` already pins the three endpoints. This replaces the "ignore by exact tag" rule above.
- Price source: the reservation uses the highest `pricing.prompt` or `pricing.completion` of the pinned tags in the model's public endpoint list `/api/v1/models/deepseek/deepseek-v4.1-flash-1214/endpoints`, not `/api/v1/models` (whose single model-level price belongs to another endpoint); no pinned tag listed means no call.

## Rejected alternatives

| Alternative | Why rejected |
|---|---|
| Plain HTTP on localhost | `Secure` cookies and OAuth would differ from a later hosted setup. |
| Plain session ids in the database | A leaked database would yield live sessions. |
| Charge after the call | Concurrent calls overshoot the cap. |
| Trust the provider's spending limit alone | No per-user cap, and no fallback to self-grading. |
| Free-form LLM feedback as the grade | Unverifiable and open to prompt injection; booleans per rubric point can be validated. |

## Consequences

Users must install mkcert once. Reservations over-count until settled, so a cap can be reached slightly early. Hosting later needs a real certificate and a bind change, which this ADR's startup check then has to be amended for.

## Do not

- Do not call the LLM without first reserving its worst-case cost against both daily caps, serve over plain HTTP, store raw session ids, or start with a non-loopback bind or group/world-readable secret files: spend and user data stay bounded. (ADR-0007)
