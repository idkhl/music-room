# Implementation plan — one-command demo + QR + same-origin API + Google phone fix

Hand this file to Claude Sonnet. **Implement this plan. Do not rewrite the app.** Playlist Editor, Music Control, friends, logs, runtime API URL, mini-player stay as-is.

Expo version is **54** / RN **0.81** (`package.json`). Read https://docs.expo.dev/versions/v54.0.0/ before adding Expo APIs.

At the end: `make test-all`, no secrets committed.

---

## Why this work exists (root causes)

### A. No single “run the demo” command that also shows a QR

Today:

- `make` has no default demo target (first target is `install`).
- `make backend` / `make frontend` are two terminals.
- `npx expo start` prints a QR, but the backend is a separate process, and the phone often still talks to `localhost:3000` (itself).

### B. Docker web frontend cannot reach the backend from a phone

This is the “frontend not finding the backend” bug.

- `Dockerfile.web` **bakes** `EXPO_PUBLIC_API_URL=http://localhost:3000` at **build time**.
- `docker/nginx-web.conf` only serves static files. **No reverse proxy** to the `backend` service.
- Opening `http://<lan-ip>:8080` on a **phone**: JS calls `http://localhost:3000` on the **phone**, which is wrong.
- Opening `http://localhost:8080` on the laptop works (localhost:3000 is published on the host).

Fix: proxy the API through the **web** nginx container (same origin). Then the phone only needs port **8080**.

### C. Google Sign-In error on phone (“something missing”)

Almost certainly one of these (map native errors to French, then **fall back**):

1. **iOS URL scheme missing** — classic Google SDK message:
   `Your app is missing support for the following URL schemes: com.googleusercontent.apps.…`
   `app.json` plugin is just `"@react-native-google-signin/google-signin"` with **no** `iosUrlScheme`. `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` is empty in `.env.example`.
2. **Android `DEVELOPER_ERROR`** — SHA-1 of the debug keystore not in Google Cloud.
3. **Expo Go + browser OAuth** — `AuthSession.makeRedirectUri()` becomes `exp://<lan>:8081`, which is **not** in Google Cloud authorized redirect URIs → `redirect_uri_mismatch`.
4. **`aud` mismatch** — backend `GOOGLE_CLIENT_ID` must be the **Web** client ID. Native SDK must use that as `webClientId` so the ID token `aud` matches.

Native Google Sign-In **cannot** work reliably in Expo Go. Phone demo path must be: **Docker web on LAN:8080** (browser Google) **or** Expo Go email/password, **or** a native dev build with URL scheme + SHA-1.

---

## Goal (what “done” looks like)

1. **`make start`** (and document `make` as the human entry — see below): one command starts the API on `0.0.0.0:3000`, starts Expo, prints the **Expo QR**, and prints the LAN API URL the phone should use.
2. **`make docker-up`**: builds backend + web, **nginx proxies API**, prints a **QR of `http://<lan-ip>:8080`** so a phone browser hits a frontend that **already finds the backend**.
3. **Google**: no more opaque SDK crash. Prefer browser OAuth on web / Expo Go; native only on real native builds; on native failure (URL scheme / `DEVELOPER_ERROR` / Play Services), **fall back to browser**. Clear French errors. Document Google Cloud redirect URIs for **web ports 8080 and 8081**.

---

## Task 1 — Makefile: one command + QR

### 1.1 Helper: detect LAN IP

Add `scripts/lan-ip.sh` (macOS + Linux):

- macOS: `ipconfig getifaddr en0` then `en1`
- Linux: `hostname -I` first non-loopback IPv4
- Fallback: print a warning and use `127.0.0.1`

Do **not** commit secrets. Script is tiny and executable (`chmod +x`).

### 1.2 `make start` — local defense / Expo Go

New target, **foreground**, two processes with a trap to kill both on Ctrl+C (or start backend in background and Expo in foreground so the QR stays on screen).

Suggested behavior:

```text
1. Ensure npm deps exist (if no node_modules, npm install).
2. Start backend: `cd backend && cargo run` (already BIND_ADDR=0.0.0.0:3000).
3. Wait until http://127.0.0.1:3000/ returns 200 (curl loop, ~15s timeout).
4. LAN=$(scripts/lan-ip.sh)
5. Print clearly:
   - API: http://$LAN:3000
   - Web (Expo): press `w` or http://localhost:8081
   - Phone: same Wi‑Fi, scan QR, then if login fails set « Adresse du serveur » to http://$LAN:3000
6. EXPO_PUBLIC_API_URL=http://$LAN:3000 npx expo start
   (Expo prints the QR itself — do not reinvent QR in Make.)
```

Use `EXPO_PUBLIC_API_URL=http://$LAN:3000` so **new** Metro bundles default to the Mac, not phone-localhost. Existing AsyncStorage override still wins (already implemented in `src/lib/api/client.ts`) — that is OK.

Optional: `npx expo start --lan` (default) — **do not** force `--tunnel` unless documented as `make start-tunnel` (extra ngrok-like dependency / Expo account).

### 1.3 Default `make`

Change the **first** real target so `make` with no args is useful for defense:

- Either: `all: start` as first target
- Or: `all: docker-demo` if the user prefers Docker as the phone path

**Prefer two documented commands** (do both):

| Command | Who | What |
|---------|-----|------|
| `make start` | Dev / Expo Go | cargo + Expo QR |
| `make docker-demo` | Phone browser, no Expo Go | compose + QR of `:8080` |

Keep `make install`, `make test-all`, existing docker targets.

`make docker-demo` = `docker-up` + print QR (task 2).

### 1.4 QR for Docker web URL

After `docker compose up --build -d` is healthy:

- Compute `http://$LAN:8080`
- Print a QR in the terminal.

Options (pick one that needs no new heavy deps if possible):

1. `npx --yes qrcode-terminal "http://$LAN:8080"` (devDependency or npx)
2. Python: `python3 -c` with a tiny stdlib-only fallback that at least prints the URL if qrcode is missing

Always print the URL in large ASCII even if QR fails.

Wait for `backend` healthcheck (compose already has it) before printing “ready”.

---

## Task 2 — Put the API behind the web container (same origin)

This is the fix for “frontend not finding the backend”.

### 2.1 Nginx reverse proxy

Edit `docker/nginx-web.conf`:

- Keep `location /` as SPA `try_files`.
- Add `location` blocks that **proxy to `http://backend:3000`** for API prefixes used by the app:

  `/auth`, `/user`, `/users`, `/friends`, `/logs`, `/playlists`, `/devices`, `/deezer`, `/docs`, `/api-docs`

- Proxy headers: `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`, and **pass through** `Authorization`, `X-Platform`, `X-Device`, `X-App-Version`, `Content-Type`.
- CORS: backend already uses `CorsLayer::permissive()`. Same-origin means CORS is unused for the docker web app — good.

Do **not** proxy everything to backend (that would break static JS). Prefix list is enough; `/` stays static.

### 2.2 Bake a same-origin API URL in the web image

In `Dockerfile.web` and `docker-compose.yml` `web.build.args`:

- Set `EXPO_PUBLIC_API_URL` to **empty string** or to the public origin of the web container.

Empty string: `fetch("/auth/login")` hits nginx on 8080 → backend. **This is the right docker default.**

`src/lib/api/client.ts` today: if env is empty, it falls through to Metro LAN or `http://localhost:3000`. That would **break** the docker static export (Metro host is absent; localhost on phone is wrong).

**Required client change (docker + relative URL):**

In `resolveApiBaseUrl()`:

- If `EXPO_PUBLIC_API_URL` is set to empty and `Platform.OS === "web"`: return `""` (same origin).
- If env is a full `http(s)://…` URL: keep current strip-slash behavior.
- Native / Expo: keep Metro LAN auto-detect + localhost fallback + user override.

Also: when `baseUrl` is `""`, error messages should say “this page’s server” not `http://localhost:3000`.

`normalizeApiBaseUrl` for the in-app override can stay requiring `http://` — that’s for pointing a **phone Expo app** at a machine, not for docker same-origin.

Update `src/lib/__tests__/client.test.ts` if the default on “ios + no env” is unchanged (it should be).

### 2.3 Compose wiring

`web.depends_on.backend.condition: service_healthy` already exists. Nginx must resolve hostname `backend` (compose service name). No extra env needed if API URL is empty.

Optional: `APP_BASE_URL=http://localhost:8080` is already set for emails — fine.

### 2.4 CORS / cookies

No cookies. JWT in `Authorization`. Same-origin POST JSON works.

---

## Task 3 — Google Sign-In (phone / web)

Read current `src/lib/auth/google.ts`. Keep: ID token → `POST /auth/google` / `POST /auth/google/link`. Never log the token. No Facebook.

### 3.1 Prefer browser OAuth unless native is actually viable

Change `getGoogleIdToken()`:

1. If **web** → always browser (`expo-auth-session`).
2. If **Expo Go** (`Constants.appOwnership === "expo"`) → always browser (native module is a lie).
3. If **native dev/prod build** → try native first; on failure codes below, **fall back to browser** instead of throwing the raw SDK string.

Map and catch at least:

- Message containing `URL schemes` / `missing support`
- `statusCodes.PLAY_SERVICES_NOT_AVAILABLE` (if present in this SDK version)
- Android `DEVELOPER_ERROR` / `10:` (common numeric)
- Native module missing (`Native module … is null`)

French messages, e.g. « Google n’est pas configuré sur cet appareil (schéma d’URL iOS ou empreinte Android manquante). Nouvelle tentative via le navigateur… »

### 3.2 Browser flow: stable redirect URI

For **web** (Expo web + docker static on :8080):

```ts
AuthSession.makeRedirectUri({
  // web uses window.location origin
});
```

Document in README + `.env.example` **Authorized JavaScript origins** and **Authorized redirect URIs** on the Google **Web** OAuth client:

- `http://localhost:8081` (Expo web)
- `http://localhost:8080` (docker nginx)
- `http://127.0.0.1:8080` / `8081` if they use 127.0.0.1

For **Expo Go on a phone**, `exp://…` redirect will still fail unless they add that URI (it changes with LAN IP). **Do not promise Expo Go Google.** Document: Google on phone for eval = open the **docker QR (`:8080`)** or laptop browser, not Expo Go.

Optional improvement (only if quick): on Expo Go, if redirect URI starts with `exp:`, throw a **clear** French message: « Connexion Google indisponible dans Expo Go. Ouvrez l’app web (make docker-demo) ou utilisez e-mail / mot de passe. » instead of Google’s opaque mismatch page.

### 3.3 Plugin / iOS URL scheme (native builds only)

In `app.json` plugins, configure the official plugin extra (Expo 54 / library 16):

```json
[
  "@react-native-google-signin/google-signin",
  {
    "iosUrlScheme": "com.googleusercontent.apps.YOUR_IOS_CLIENT_ID_WITHOUT_SUFFIX"
  }
]
```

`iosUrlScheme` is the **reversed** iOS client ID (Google iOS plist `REVERSED_CLIENT_ID`), e.g. client `123-abc.apps.googleusercontent.com` → `com.googleusercontent.apps.123-abc`.

**Do not hardcode a real client ID in git.** Use a placeholder and document:

- Set `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` in `.env`
- Plugin values are compile-time — Expo config plugin cannot read `.env` unless using `app.config.js`

If you switch `app.json` → `app.config.js` to inject `iosUrlScheme` from env, keep the same expo config fields. Only do this if it stays small.

If env is empty, leave plugin unconfigured and rely on browser fallback (task 3.1).

### 3.4 Backend `aud`

Keep verifying `aud == GOOGLE_CLIENT_ID`. README already says this must be the **Web** client. Repeat in `.env.example`: native `webClientId` **and** browser `clientId` **and** `GOOGLE_CLIENT_ID` are the **same** Web client ID.

If `aud` check is too strict for iOS-issued tokens, **do not** disable verification. Fix the client to request an ID token for the Web client (`webClientId` in `GoogleSignin.configure` — already there).

### 3.5 `describeGoogleAuthError`

Extend mapping: `redirect_uri_mismatch`, `invalid_client`, `access_denied`, URL-scheme text, Play Services.

---

## Files to touch (expected)

| File | Change |
|------|--------|
| `Makefile` | `start`, `docker-demo`, maybe `all`; QR print |
| `scripts/lan-ip.sh` | **new** |
| `docker/nginx-web.conf` | proxy API prefixes → `backend:3000` |
| `Dockerfile.web` | default `EXPO_PUBLIC_API_URL` empty |
| `docker-compose.yml` | pass empty API URL arg |
| `src/lib/api/client.ts` | same-origin `""` on web when env empty |
| `src/lib/__tests__/client.test.ts` | cover empty web base if needed |
| `src/lib/auth/google.ts` | fallback + errors + Expo Go message |
| `app.json` or `app.config.js` | google-signin `iosUrlScheme` placeholder |
| `.env.example` | redirect URIs 8080/8081; iOS scheme note |
| `README.md` | `make start` vs `make docker-demo`; Google on phone |
| `docs/DEFENSE_CHECKLIST.md` | one-command + phone opens `:8080` QR |

No new markdown besides those updates (this plan file may stay).

---

## Out of scope

- Track Vote mobile UI
- Facebook
- Rewriting playlist / delegation
- `git commit` unless the user asks
- Forcing `--tunnel` as default

---

## Test plan (you must run)

1. `make test-all`
2. **Same-origin docker (the original bug):**
   - `make docker-demo` (or `docker-up` + curl)
   - From the host: `curl -s http://localhost:8080/auth/login` should **not** be `index.html` (must be JSON error from Axum, e.g. 400/405 — proves proxy).
   - Browser: `http://localhost:8080` → login with email/password against **same host** (Network tab: requests to `:8080/auth/login`, not `:3000`).
3. **`make start`:** backend up, Expo QR visible, `EXPO_PUBLIC_API_URL` is `http://<lan>:3000`.
4. **Google:**
   - Web localhost:8081 or docker :8080: button visible; cancel → French cancel message.
   - If Google Cloud not configured: French “not configured”, no raw stack.
   - Do not require a successful live Google login in CI.

---

## Implementation order

1. Nginx proxy + empty `EXPO_PUBLIC_API_URL` + `resolveApiBaseUrl` same-origin (unblocks phone docker).
2. Makefile `docker-demo` + LAN QR for `:8080`.
3. Makefile `start` + Expo QR + LAN API env.
4. Google fallback + messages + docs/plugin placeholder.
5. `make test-all` + README/checklist.
