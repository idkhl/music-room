# Music Room — Backend API

Axum backend for Music Room: auth (email/password + Google), profiles/friends, track vote events, collaborative playlists, music control delegation. REST + polling (no WebSocket).

## Setup

```bash
cp .env.example .env
# fill JWT_SECRET, GOOGLE_CLIENT_ID, SMTP_* , etc.
cargo run
```

- Swagger UI: `http://localhost:3000/docs`
- OpenAPI JSON: `http://localhost:3000/api-docs/openapi.json`

## Frontend auth integration

**Read [`docs/FRONTEND_AUTH.md`](docs/FRONTEND_AUTH.md)** before wiring the mobile app (register/login, Google ID token, link account, headers, errors).

## Environment variables

| Variable | Purpose |
|----------|---------|
| `JWT_SECRET` | HS256 signing secret (≥ 16 chars) |
| `DATABASE_URL` | SQLite URL (default `sqlite:my.db?mode=rwc`) |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID (ID token `aud`) |
| `GOOGLE_VERIFY_MODE` | `live` (real Google) or `test` (`id_token` = `test:<sub>:<email>`) |
| `MAIL_BACKEND` | `smtp` (default) or `memory` (no network, for tests) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_FROM` | Outbound mail (required when `MAIL_BACKEND=smtp`) |
| `APP_BASE_URL` | Base URL embedded in verification/reset emails |
| `BIND_ADDR` | Listen address (default `0.0.0.0:3000`) |
| `SMTP_TLS` | `true` (default, STARTTLS) or `false` for plain SMTP (e.g. Mailpit in Docker) |

Keep secrets in `.env` only (never commit them). Social login is **Google only** (no Facebook).

## Docker

From the repo root (reads **`backend/.env`** — same SMTP/JWT as `cargo run`):

```bash
docker compose up --build -d
```

See the root [`README.md`](../README.md#docker) for service URLs.  
Optional Mailpit override: `docker compose -f docker-compose.yml -f docker-compose.mailpit.yml --profile mailpit up --build -d`

## Tests & CI

Integration suite lives in `tests/api_suite.rs` (auth, friends, events, playlists, devices). Tests use an in-process router, temp SQLite, `MAIL_BACKEND=memory`, and `GOOGLE_VERIFY_MODE=test` — no real SMTP/Google required.

```bash
cargo test
```

GitHub Actions runs the same on every push/PR (`../.github/workflows/ci.yml` at the repo root).

## Ramp-up (subject V.7)

Load smoke with Apache Bench (script **not** run automatically):

```bash
chmod +x scripts/bench.sh
cargo run   # other terminal
./scripts/bench.sh
```

Measured numbers and machine specs are in [`docs/RAMPUP.md`](docs/RAMPUP.md) (re-run and update if your hardware differs).

## Auth endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/auth/register` | — | Register + send verification email |
| POST | `/auth/login` | — | Login → JWT (requires verified email) |
| POST | `/auth/verify-email` | — | Consume verification token |
| POST | `/auth/resend-verification` | — | Resend verification email |
| POST | `/auth/forgot-password` | — | Start password reset |
| POST | `/auth/reset-password` | — | Set new password with token |
| POST | `/auth/google` | — | Google ID token → JWT |
| POST | `/auth/google/link` | Bearer | Link Google to current account |
| GET/PATCH | `/user/me` | Bearer | Current user profile |

### Google (mobile)

```json
POST /auth/google
{ "id_token": "<google-id-token>" }
```

Link: same body to `/auth/google/link` with `Authorization: Bearer <jwt>`.
