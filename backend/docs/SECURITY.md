# Security (subject V.6)

This document describes what the backend does to protect user data, and the
residual risks we accept for a school/demo project.

## Authentication & session

- Passwords are hashed with **bcrypt** (`bcrypt` crate, default cost); the
  plaintext password is never stored or logged.
- Login requires a **verified email**; verification and password-reset
  tokens are single-use, random UUIDs stored server-side and consumed on use.
- Sessions are stateless **JWT (HS256)** bearer tokens with a **1-day
  expiry** (`backend/src/auth/jwt.rs`). There is no refresh-token flow: once
  expired, the user logs in again.
- `JWT_SECRET` must be set via environment variable (never hardcoded, never
  committed — see `backend/.gitignore`).
- Google Sign-In is verified server-side against `GOOGLE_CLIENT_ID` (the ID
  token's `aud` claim), so a token minted for a different app cannot be
  replayed against this API.

## Abuse mitigation

- **Login rate limiting**: 10 attempts per 60 seconds per email
  (`middleware::check_login_rate`), to slow down credential-stuffing /
  brute-force attempts. This is in-memory (per-process), which is
  acceptable for a single-instance deployment but would need a shared store
  (e.g. Redis) behind a load balancer.
- Registration requires a working email address (verification link), which
  raises the cost of creating throwaway accounts.

## Authorization / data isolation

- Every authenticated route requires a valid Bearer JWT
  (`TokenClaims` extractor, `backend/src/auth/jwt.rs`); there is no
  session/cookie fallback.
- **Profile privacy tiers**: `bio_friends` is only returned to the user
  themself or accepted friends; `phone`, `private_notes`, and
  `music_preferences` are only returned to the user themself
  (`users/handlers.rs::get_user_handler`).
- **Playlists**: visibility (`public`/`private`) gates who can *view* a
  playlist; license (`everyone`/`invited`) gates who can *edit* it. Both are
  checked server-side on every read/write (`db.rs::can_view_playlist`,
  `can_edit_playlist`), not just hidden in the UI.
- **Devices**: only the owner can register/delete a device, grant/revoke
  control, or list grants. A friend can only send commands / read state
  once explicitly granted control (`db.rs::can_control_device`).
- The mobile app never talks to the database directly — it only has a JWT
  and the REST API, so all authorization is enforced server-side and can't
  be bypassed by a modified client.

## Auditability

- Every request is logged to an `action_logs` table with the caller's email
  (if authenticated), HTTP method + path, and the mandatory device headers
  (`X-Platform`, `X-Device`, `X-App-Version`) — see
  `middleware::action_log_middleware`. This satisfies the subject's
  requirement to be able to answer "who did what, from which device."
- `GET /logs` (JWT-protected) lets a user read back their **own** action log
  entries only (filtered by `user_email = claims.email`), surfaced in the app
  under Profil → Journal d'activité. There is no cross-user/admin log view in
  scope for this project.

## Transport & secrets

- Local/dev setup uses plain HTTP (`http://localhost:3000`); in a real
  deployment this must sit behind TLS (reverse proxy / Axum + `rustls`).
- All secrets (`JWT_SECRET`, `GOOGLE_CLIENT_ID`, `SMTP_*`) live in `.env`,
  which is git-ignored (`backend/.gitignore`); `backend/.env.example`
  documents the required variables without real values.

## Known residual risks (honesty for defense)

- No refresh tokens / revocation list: a stolen JWT is valid until it
  expires (max 24h). Acceptable trade-off for this project's scope.
- Rate limiting is in-memory and per-process; restarting the server or
  scaling horizontally resets/splits the counters.
- No CAPTCHA or email-domain allowlist on registration.
- SQLite is a single file with OS-level permissions as its only
  access control outside the app; fine for this project's scale (see
  [`RAMPUP.md`](RAMPUP.md)), not for a multi-tenant production system.
