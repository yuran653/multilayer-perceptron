# ADR-0005: SQLite storage and Google sign-in with a whitelist

- Status: accepted
- Date: 2026-12-17
- Supersedes: none
- Change: `changes/archive/2026-12-17-build-study-simulator/`

## Context

Several users share the simulator, each with their own placement, pace, route position, review schedule, history, grader feedback and language. The app is one local binary.

## Decision

- Storage: SQLite through `modernc.org/sqlite` (pure Go, no cgo), SQL migrations embedded in the binary, plain SQL, no ORM.
- Sign-in: Google sign-in; only whitelisted accounts get a session. Session in an HttpOnly cookie.
- Admin: the first user (admin) comes from a gitignored config file or environment variable, never from a committed file. The admin manages the whitelist in the database.

## Rejected alternatives

| Alternative | Why rejected |
|---|---|
| `mattn/go-sqlite3` | Needs cgo; complicates the single binary. |
| An ORM | Hides SQL; a few tables do not need it. |
| Local passwords | Password storage and reset to maintain. |
| Single-user, no sign-in | The user wants several users with separate progress. |

## Consequences

One database file holds all user state; it must be gitignored and backed up by the user. Google OAuth client credentials become secrets held like the LLM key. The app is served over HTTPS with a mkcert certificate, so the cookie is `Secure` (ADR-0007).

## Do not

- Do not commit the admin identity, any whitelist entry, OAuth credentials or the database file, and do not add an ORM or a cgo SQLite driver: identities and secrets stay out of the repository. (ADR-0005)
