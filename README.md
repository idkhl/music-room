# Music Room

Music, Collaboration and mobility — a mobile app for shared listening, built as a
client/server project: an Expo (React Native) app acting purely as a remote
control over a Rust/Axum REST API, which is the single source of truth.

Implemented mandatory services (2 of the 3 required by the subject):

- **Music Playlist Editor** — collaborative playlists with public/private
  visibility and everyone/invited-only editing licenses, Deezer search, and
  polling-based multi-user updates.
- **Music Control Delegation** — per-device registration, control delegation
  to friends, command mailbox (play/pause/next) with polled state.

Music Track Vote is implemented on the **backend** (events, suggestions,
votes, geo/time licensing) but has no mobile screens yet — see
[Known limitations](#known-limitations).

## Architecture

```
Expo app (src/)  ── REST + JSON, Bearer JWT ──>  Axum backend (backend/)
      |                                                  |
   Deezer search (client-side, public API)         SQLite (source of truth)
```

- **Backend:** Rust + Axum + SQLite (`sqlx`), JWT auth (HS256), bcrypt
  passwords, Google Sign-In (ID token verification), Swagger/OpenAPI docs.
  Chosen for type-safety, performance, and a single static binary — no
  runtime/interpreter needed on the server.
- **Frontend:** Expo SDK 54 (React Native), file-based routing
  (`expo-router`). The app never stores its own "truth"; every screen reads
  and writes through the backend API.
- **Transport:** REST over JSON (simple, well-understood, easy to document
  with Swagger) with client polling every 2–5s for near-real-time updates
  instead of WebSockets (simpler ops, acceptable latency for this use case).
- **Social login:** **Google only**. The subject allows Facebook *or*
  Google; we standardized on Google Sign-In. Two code paths share the same
  backend endpoints (`POST /auth/google`, `POST /auth/google/link`):
  `@react-native-google-signin` for native dev builds, and
  `expo-auth-session` + `expo-web-browser` for Web and Expo Go (see
  [Google Sign-In](#google-sign-in) below).

## Prerequisites

- Node.js 18+, npm
- Rust toolchain (`cargo`) — see [rust-lang.org](https://rust-lang.org)
- A Google Cloud OAuth client ID (for Google Sign-In) — optional for the
  email/password flow

## Setup

```bash
make install
```

This installs backend Rust dependencies and frontend npm dependencies (see
[`Makefile`](Makefile) for the individual targets, or run `cargo fetch` /
`npm install` yourself).

### Backend

```bash
cd backend
cp .env.example .env
# fill JWT_SECRET, GOOGLE_CLIENT_ID, SMTP_*, etc.
cargo run
```

- Swagger UI: `http://localhost:3000/docs`
- OpenAPI JSON: `http://localhost:3000/api-docs/openapi.json`
- Full env var reference and auth flows: [`backend/README.md`](backend/README.md)
  and [`backend/docs/FRONTEND_AUTH.md`](backend/docs/FRONTEND_AUTH.md)

### Frontend

```bash
cp .env.example .env
# set EXPO_PUBLIC_API_URL (use your LAN IP for a physical device)
npm install
npx expo start
```

Open in Expo Go, the web browser (`npx expo start --web`), or a
[development build](https://docs.expo.dev/develop/development-builds/introduction/).
Email/password works everywhere; Google Sign-In availability depends on the
platform (see below).

## Google Sign-In

The "Continuer avec Google" / "Associer mon compte Google" buttons appear as
soon as **at least one** working path is configured:

1. **Native dev build (iOS/Android):** `@react-native-google-signin/google-signin`.
   Requires `npx expo prebuild && npx expo run:ios` (or `run:android`) — this
   native module does not run in Expo Go.
2. **Web / Expo Go fallback:** `expo-auth-session` + `expo-web-browser` open
   Google's OAuth screen in a browser and read back an `id_token` (implicit
   flow, no client secret involved). This works out of the box on
   `npx expo start --web`.

Both paths call the same backend endpoints (`POST /auth/google`,
`POST /auth/google/link`) with the resulting `id_token`.

Configuration (`.env`, see `.env.example`):

- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` — a **Web application** OAuth client ID
  from Google Cloud Console. Used by both the native SDK (as `webClientId`,
  required even on iOS/Android to get a verifiable ID token) and the
  browser-based flow (as `clientId`). Must match the backend's
  `GOOGLE_CLIENT_ID` (same Google Cloud project).
- `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` — optional, only if you registered a
  separate iOS OAuth client for the native SDK.
- In Google Cloud Console, add your web app's origin as an **Authorized
  redirect URI** on that Web OAuth client, e.g. `http://localhost:8081` for
  `npx expo start --web` (Expo 54 default web port). For Expo Go, you would
  need to register your machine's `exp://<lan-ip>:8081` URI, which changes
  with your network — this makes Expo Go support best-effort; Web and native
  dev builds are the reliable demo paths.

Until Google is configured, use the email/password flow (register → verify
email → sign in).

## Configurable backend address (subject V.5)

The mobile app is a remote control, so its backend URL must be changeable
without a rebuild. `EXPO_PUBLIC_API_URL` (plus LAN auto-detection via Metro)
is only the **default**; a user-set override is persisted on-device
(`AsyncStorage`) and takes priority on every subsequent API call — no app
restart needed.

- Set it from the **login screen** ("Adresse du serveur", collapsible) before
  signing in, or from **Profil → Adresse du serveur** once logged in.
- "Réinitialiser" clears the override and falls back to
  `EXPO_PUBLIC_API_URL` / LAN auto-detect / `http://localhost:3000`.
- To point a **phone** at your dev machine: run the backend on your Mac/PC,
  then set the app's server address to `http://<your-lan-ip>:3000` from the
  in-app field (works over Expo Go or a dev build, same Wi‑Fi).
- To point at **another PC** (e.g. a teammate's backend during peer-eval):
  same field, just use their reachable address (`http://<their-ip>:3000`).

## Friend profiles (subject V.1)

From **Amis**, tap any accepted friend (or pending request) to open
`/user/[email]`, which calls `GET /users/{email}` and renders exactly what
the backend's privacy tiers return: email/display name/avatar always, the
friends-only bio only if you're friends (or it's you), and phone/notes/music
preferences only when viewing your own profile. No field is faked or shown
as a fake "private" placeholder for other users.

## Action logs (subject V.6)

Every authenticated (and anonymous) request is recorded server-side with
platform/device/app-version (`backend/src/middleware/mod.rs`). `GET /logs`
(JWT-protected, filtered to the caller's own `user_email`) exposes them; the
app's **Profil → Journal d'activité** screen lists the last 100 entries
(date, verb, path, platform, device, app version).

## Security (subject V.6)

- JWT Bearer auth (1-day expiry); passwords hashed with bcrypt.
- Login rate limiting (10 attempts / 60s per email) to slow brute force.
- Every request is logged with platform/device/app-version headers
  (`X-Platform`, `X-Device`, `X-App-Version`) for the mandatory action log.
- Users can only read/edit their own private data; playlist/device access is
  checked against visibility + license rules on every request.
- Residual risks and mitigations: see [`backend/docs/SECURITY.md`](backend/docs/SECURITY.md).

## Ramp-up (subject V.7)

Load-testing script and measured capacity report:
[`backend/docs/RAMPUP.md`](backend/docs/RAMPUP.md) (see
[`backend/scripts/bench.sh`](backend/scripts/bench.sh) to reproduce).

## Known limitations

- **Music Track Vote** has a full backend API but no mobile screens (we
  implemented the 2 mandatory services required by the subject).
- **Facebook login** is not implemented (Google Sign-In only).
- No WebSocket/real-time push — updates rely on client polling.
- Device "control" is a command mailbox (no real Spotify/Deezer playback
  SDK integration), consistent with the subject's instruction that an SDK
  must not do the work for you.

## Testing

```bash
make test-all
# backend integration + frontend unit tests + typecheck
```

Subject requirement traceability: [`docs/SUBJECT_TEST_MATRIX.md`](docs/SUBJECT_TEST_MATRIX.md).

## Docker

Uses the same config as local dev: **`backend/.env`** (JWT, SMTP, Google, …).  
Only the DB path is overridden inside the container (`/data/music_room.db`).

```bash
# backend/.env must exist (copy from backend/.env.example)
make docker-up
# or: docker compose up --build -d
```

| Service | URL |
|---------|-----|
| Web app | http://localhost:8080 |
| API + Swagger | http://localhost:3000/docs |

Verification emails go to your **real inbox** if `backend/.env` has your Gmail SMTP settings (same as `cargo run`).

**Mailpit instead of real SMTP** (optional, catches mail locally):

```bash
make docker-up-mailpit
# emails at http://localhost:8025
```

Stop: `make docker-down`

**Physical device (Expo Go):** keep Docker running and point the app at your machine:

```bash
EXPO_PUBLIC_API_URL=http://<your-lan-ip>:3000 npx expo start -c
```

Google Sign-In still requires a native dev build; email/password works with Mailpit for verification tokens.

- **Backend:** 31 integration tests in `backend/tests/` (auth, security incl. `GET /logs`, playlists, devices, events backend, journeys)
- **Frontend:** Jest unit tests in `src/lib/__tests__/` (API client, session, Deezer helpers, playlist permissions)
- **CI:** `.github/workflows/ci.yml` runs both on every push
