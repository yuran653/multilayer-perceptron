# Capability: sim-accounts

> Current behavior. Changed only by archiving a change or by `/compact-spec`.

## Purpose

The study simulator's safe startup, local mode, Google sign-in with a whitelist, sessions, admin and per-user state, used by the person running it and the users they whitelist.

## Requirements

### R-sim-accounts-01: Startup refuses unsafe settings

Index: startup, localhost, file permissions, HTTPS, mkcert

The server starts only on 127.0.0.1, over HTTPS, with private files readable by the owner alone.

- **R-sim-accounts-01.a** [verified] WHEN the configured bind address is not 127.0.0.1 THEN the server exits non-zero without listening.
  Test: `simulator/server/config/startup_test.go::TestRefusesNonLoopbackBind`
- **R-sim-accounts-01.b** [verified] WHEN the config file, database file or TLS key file has any group or other permission bit THEN the server exits non-zero naming the file.
  Test: `simulator/server/config/startup_test.go::TestRefusesLoosePermissions`
- **R-sim-accounts-01.c** [verified] WHEN the TLS certificate or key is missing THEN the server prints the `mkcert -install && mkcert localhost` commands with the folder to run them in, and exits non-zero.
  Test: `simulator/server/config/startup_test.go::TestMissingCertPrintsMkcert`

### R-sim-accounts-02: Local mode without sign-in

Index: local mode, no login, single profile

With auth mode `local` (the default), the app works without signing in, as one local profile.

- **R-sim-accounts-02.a** [verified] WHEN auth mode is local THEN every page and API works without a session and no sign-in is offered.
  Test: `simulator/server/httpapi/local_test.go::TestLocalModeNeedsNoLogin`

### R-sim-accounts-03: Google sign-in with a whitelist

Index: sign-in, Google, OAuth, whitelist

With auth mode `google`, only verified, whitelisted Google accounts get a session.

- **R-sim-accounts-03.a** [verified] WHEN the callback at `https://localhost:8443/auth/callback` receives a state that does not match, or the PKCE exchange fails, or the ID token's signature, audience, issuer, expiry or email_verified is invalid THEN no session is created and the user sees a sign-in error.
  Test: `simulator/server/auth/oauth_test.go::TestCallbackRejectsBadToken`
- **R-sim-accounts-03.b** [verified] WHEN a verified email matches a whitelist entry ignoring letter case THEN a session is created; WHEN it matches none THEN access is refused.
  Test: `simulator/server/auth/oauth_test.go::TestWhitelistCaseInsensitive`

### R-sim-accounts-04: Sessions

Index: session, cookie, logout

A signed-in user holds a session cookie that cannot be read by scripts or reused after expiry or logout.

- **R-sim-accounts-04.a** [verified] WHEN a session is created THEN its cookie is HttpOnly, Secure and SameSite=Lax.
  Test: `simulator/server/auth/session_test.go::TestSessionCookieFlags`
- **R-sim-accounts-04.b** [verified] WHEN a session is stored THEN the database holds only a hash of its 256-bit random id, never the id.
  Test: `simulator/server/auth/session_test.go::TestSessionStoredHashed`
- **R-sim-accounts-04.c** [verified] WHEN a session is older than 7 days or the user logged out THEN its cookie is refused.
  Test: `simulator/server/auth/session_test.go::TestSessionExpiryAndLogout`

### R-sim-accounts-05: Cross-site requests are refused

Index: CSRF, Origin check

Every request other than GET or HEAD must come from the app's own origin.

- **R-sim-accounts-05.a** [verified] WHEN a request other than GET or HEAD has no Origin header or one other than the app's https localhost origin THEN it is refused with 403 and changes nothing.
  Test: `simulator/server/httpapi/middleware_test.go::TestPostRequiresOrigin`

### R-sim-accounts-06: Admin scope

Index: admin, whitelist management, caps

The admin, named only in local config or the environment, manages the whitelist and spend caps and nothing else.

- **R-sim-accounts-06.a** [verified] WHEN the admin calls the whitelist or caps endpoints THEN they succeed; WHEN another user does THEN 403; WHEN the admin requests another user's answers or progress THEN no endpoint returns them.
  Test: `simulator/server/httpapi/admin_test.go::TestAdminScope`

### R-sim-accounts-07: Per-user state

Index: progress, per-user, history, language preference

Placement, pace, route position, review schedule, quiz and mock-defense history, grader feedback and language are kept per user.

- **R-sim-accounts-07.a** [verified] WHEN two users use the app THEN neither can read or change the other's state through any endpoint.
  Test: `simulator/server/store/store_test.go::TestUserStateIsolated`
- **R-sim-accounts-07.b** [verified] WHEN the server restarts THEN each user's state is unchanged.
  Test: `simulator/server/store/store_test.go::TestStatePersistsAcrossReopen`
- **R-sim-accounts-07.c** [verified] WHEN a user saves language or pace THEN `/api/me` returns the saved values, for that user only.
  Test: `simulator/server/httpapi/me_test.go::TestPreferencesSaved`
