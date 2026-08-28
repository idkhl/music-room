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

### One-command demo

```bash
make start
```

Starts the backend, exports a **production** web build (minified + gzip),
and serves it on port 8080 with an API reverse-proxy (same origin). The QR
is `http://<lan-ip>:8080` — scan with the **phone Camera**. This avoids
Metro's first-compile, which is so slow Safari aborts the page.
`Ctrl+C` stops both.

For a **web-only** demo (e.g. no dev build, just a browser on a phone or
another PC), use Docker instead:

```bash
make docker-demo
```

Builds and starts the backend + web containers, waits for both to answer,
then prints a scannable QR for `http://<your-lan-ip>:8080`. Scan it with
the **phone Camera** (Safari / Chrome) — **not Expo Go**. The web build
talks to the backend on the **same origin** (nginx reverse-proxies `/auth`,
`/users`, `/logs`, etc. to the backend container — see
[`docker/nginx-web.conf`](docker/nginx-web.conf)), so a phone only ever
needs to reach port 8080, not 3000 directly.

For **Expo tunnel without cargo/Rust on your machine** (backend in Docker,
Expo on the host):

```bash
make start-tunnel
```

Starts **only** the `backend` Docker container on `:3000`, then runs
`npx expo start -c --tunnel` locally. No `cargo`, no web container, no
Metro build inside Docker. Scan Expo's QR or press `w` for web. Stop Expo
with Ctrl+C; stop the backend with `make docker-down`.

On a phone (same Wi‑Fi), set « Adresse du serveur » to `http://<lan-ip>:3000`
if login fails (`make lan-ip` prints your IP).

**QR scans fine but the phone page loads forever / "crashes"?** Both
commands print troubleshooting tips after the QR (also in
`scripts/network-tips.sh`). This is essentially never an app bug once the
URL loads from this machine's own browser — the request never reaches the
Mac, so the phone just waits until it times out. In order of likelihood:

1. **Same Wi-Fi**: the phone and this machine must be on the exact same
   network (not a guest network, not eduroam).
2. **iCloud Private Relay (iPhone)**: Settings -> Wi-Fi -> (i) next to the
   network -> Private Relay -> turn it off for this network. Private Relay
   routes Safari through Apple's servers, which cannot reach a private LAN
   IP (`192.168.x.x`) -- this produces exactly an infinite "loading" state.
3. **VPN / ad-blocker apps** on the phone (personal VPN, MDM/work profile,
   AdGuard, NextDNS, 1.1.1.1...) also intercept local traffic -- turn them off.
4. **Client-isolated Wi-Fi** (hotels, some offices/schools): devices can't
   see each other even on the same SSID. Fallback: turn on Personal Hotspot
   on the phone and connect this Mac to it instead, then re-run the command.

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

**Backend in Docker only** (no Rust/cargo on the host):

```bash
make docker-backend
```

Starts just the `backend` service on port 3000. Stop with `make docker-down`.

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

**Automatic fallback:** if the native flow fails for a device-specific
reason (missing Android SHA-1 registration, outdated Play Services, missing
iOS URL scheme — the classic "Google error, something's missing" symptom on
a phone) rather than the user cancelling, the app automatically retries with
the browser flow instead of leaving the user stuck. See
`src/lib/auth/google.ts` (`getGoogleIdToken`).

Configuration (`.env`, see `.env.example`):

- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` — a **Web application** OAuth client ID
  from Google Cloud Console. Used by both the native SDK (as `webClientId`,
  required even on iOS/Android to get a verifiable ID token) and the
  browser-based flow (as `clientId`). Must match the backend's
  `GOOGLE_CLIENT_ID` (same Google Cloud project).
- `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` — optional, only if you registered a
  separate iOS OAuth client for the native SDK. When set, `app.config.js`
  automatically derives the required iOS URL scheme
  (`com.googleusercontent.apps.<id>`) and registers it via the
  `@react-native-google-signin/google-signin` plugin — without this, native
  Google Sign-In on an iOS dev build silently fails right after the account
  picker (nothing to hand the OAuth redirect back to the app).
- In Google Cloud Console, on that Web OAuth client, add your web app's
  **exact** origin to both **"Authorized JavaScript origins"** and
  **"Authorized redirect URIs"** — not the backend's origin, the
  **frontend's**. `expo-auth-session` builds the `redirect_uri` from
  `window.location.origin` at click time, so it must match whatever URL is
  actually in the browser's address bar:
  - `http://localhost:8080` — testing on the same machine (`make start` /
    `make docker-demo`, both serve the web app on port 8080).
  - `http://localhost:8081` — only if you also use plain `npx expo start
    --web` (Metro) for local dev instead of `make start`.
  - **A phone reached via its LAN IP (`http://192.168.x.x:8080`) cannot be
    registered at all.** Google's redirect-URI rules ban raw IP addresses
    as hosts (only `localhost`/`127.0.0.1` are exempt), and this applies
    regardless of `http` vs `https` — see
    [Google's redirect URI rules](https://support.google.com/cloud/answer/15549257?hl=en).
    So the "Continuer avec Google" **web** flow only works on the machine
    itself (`localhost`), never on a phone via LAN IP, no matter what you
    configure. For a real phone + Google demo, use either:
    1. a **native dev build** (`expo run:ios` / `run:android`) — the native
       SDK uses a separate iOS/Android OAuth client type, not subject to
       this rule, or
    2. **`make start-tunnel`** — backend in Docker + `expo start -c --tunnel`
       locally (no cargo on the host), or
    3. any other tunnel (ngrok, Cloudflare, Tailscale) registered as the
       redirect URI instead of the LAN IP.
    Otherwise, demo Google on the laptop's own browser and use
    email/password on the phone — that flow has no Google restriction.
  - For Expo Go, you would need to register your machine's
    `exp://<lan-ip>:8081` URI, which changes with your network — this makes
    Expo Go support best-effort; Web and native dev builds are the reliable
    demo paths.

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
make docker-demo
# builds + starts backend and web, waits for both, prints a QR code for
# http://<your-lan-ip>:8080 (scan it from a phone on the same Wi-Fi)

# or, without the QR / waiting / LAN detection:
make docker-up
# or: docker compose up --build -d
```

| Service | URL |
|---------|-----|
| Web app | http://localhost:8080 |
| API + Swagger | http://localhost:3000/docs |

**Same-origin API:** the web container's nginx (`docker/nginx-web.conf`)
reverse-proxies `/auth`, `/users`, `/friends`, `/logs`, `/playlists`,
`/devices`, `/deezer`, `/docs`, `/api-docs` straight to the backend
container. The web build is compiled with `EXPO_PUBLIC_API_URL=""`
(same-origin, relative fetches), so opening `http://<your-lan-ip>:8080` from
a phone browser "just works" without pointing it at port 3000 separately —
this is what `make docker-demo` gives you automatically. To build the web
image against a *different* backend origin instead, set
`WEB_DOCKER_API_URL=https://your-api` before `docker compose up --build`.

Verification emails go to your **real inbox** if `backend/.env` has your Gmail SMTP settings (same as `cargo run`).

**Mailpit instead of real SMTP** (optional, catches mail locally):

```bash
make docker-up-mailpit
# emails at http://localhost:8025
```

Stop: `make docker-down`

**Physical device via Expo Go (not the Docker web build):** keep the backend
container running and point the app at your machine using the in-app
"Adresse du serveur" field (see
[Configurable backend address](#configurable-backend-address-subject-v5))
or `EXPO_PUBLIC_API_URL=http://<your-lan-ip>:3000 npx expo start -c`.

Google Sign-In native flow still requires a dev build (falls back to the
browser flow on Expo Go/web — see [Google Sign-In](#google-sign-in));
email/password works with Mailpit for verification tokens.

- **Backend:** 31 integration tests in `backend/tests/` (auth, security incl. `GET /logs`, playlists, devices, events backend, journeys)
- **Frontend:** Jest unit tests in `src/lib/__tests__/` (API client, session, Deezer helpers, playlist permissions)
- **CI:** `.github/workflows/ci.yml` runs both on every push
