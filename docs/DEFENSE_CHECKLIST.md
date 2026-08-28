# Music Room v6 — Defense day checklist

> **About the evaluation sheet:** Music Room **v6 subject PDF** (Chapter VII) only says work is evaluated from your Git repo during peer-evaluation. The **detailed Yes/No evaluation grid** is **not** in that PDF — it lives on your campus **intra** when you register the evaluation (often named like `en.music_room_evaluation.pdf` or shown in the evaluation slot UI). Download it from **projects → Music Room → evaluation** before defense day. Public mirrors: [rphlr.github.io/42-Evals](https://rphlr.github.io/42-Evals/) (may lag v6).

This document maps **subject mandatory V.1–V.8** to what evaluators typically click through, aligned with [`SUBJECT_TEST_MATRIX.md`](SUBJECT_TEST_MATRIX.md).

---

## Night before / morning of

### Repo & environment

- [ ] `git push` — defense evaluates **only what's in the repo**
- [ ] No secrets in git (`.env`, JWT, SMTP, Google keys) — only `.env.example`
- [ ] README explains how to run backend + frontend in < 5 min
- [ ] `make test-all` passes on a clean clone
- [ ] Backend `.env` filled (`JWT_SECRET`, `GOOGLE_CLIENT_ID`, SMTP if demoing email)
- [ ] Frontend `.env`: `EXPO_PUBLIC_API_URL` (LAN IP if physical device)
- [ ] Two test accounts ready (e.g. `alice@test.com`, `bob@test.com`), both **verified**
- [ ] Optional third account for “stranger” / 403 demos

### Hardware

- [ ] Laptop charged; phone/simulator charged
- [ ] Same Wi‑Fi for laptop + phone if using Expo Go on device
- [ ] One terminal: `make start` → wait for the HTTP QR (`http://<lan-ip>:8080`).
      Scan with the **phone Camera**. First export can take ~1 min; the phone
      load after that should be fast (production JS, not Metro).
      **No cargo / low disk:** use `make start-tunnel` instead (backend
      Docker only + `expo start -c --tunnel` on the host).
- [ ] Backup: `make docker-demo` — same URL pattern `:8080`, scan with Camera.
      Leave containers up (`make docker-down` to stop).
- [ ] Before the defense: on the phone, turn OFF iCloud Private Relay for
      that Wi‑Fi network (Settings > Wi‑Fi > (i) > Private Relay), and turn
      off any VPN / ad‑blocker (AdGuard, NextDNS, MDM). Both silently route
      traffic away from the local network, which looks like an infinite
      "loading" page even though the app and server are fine — see
      `scripts/network-tips.sh` / README troubleshooting section.
- [ ] Fallback if the venue Wi‑Fi isolates clients: enable Personal Hotspot
      on the phone and connect the laptop to it instead.

### Documents to have open

- [ ] Swagger: `http://localhost:3000/docs`
- [ ] [`backend/docs/SECURITY.md`](../backend/docs/SECURITY.md)
- [ ] [`backend/docs/RAMPUP.md`](../backend/docs/RAMPUP.md)
- [ ] Campus **evaluation sheet PDF** (intra)
- [ ] This checklist

---

## 10-minute demo script (evaluatee)

Run as **User A** unless noted. Narrate architecture in one sentence first:

> *Mobile app is a remote control; Axum/SQLite backend is the source of truth; REST + JWT; polling every 2–5s; Deezer search client-side; we implemented Playlist Editor + Music Control (2 of 3 services).*

| Step | What to show | Subject |
|------|----------------|---------|
| 1 | Register → verify email → login | V.1 |
| 2 | Profile: display name, avatar, bio (friends), phone, notes (private), genres → save → reload | V.1 |
| 3 | Friends: send request to User B → User B accepts → tap User B → view their profile (friends-tier bio visible) | V.1 |
| 4 | Dashboard → create **private** playlist, license **invited only** | V.2.3 |
| 5 | Invite User B by email (must exist) → User B opens playlist | V.2.3 |
| 6 | User B adds track via Deezer search (`eminem`) → reorder | V.2.3 |
| 7 | User A sees update within ~3s (polling) | V.2.3 |
| 8 | **Lire la playlist** → leave screen → mini-player keeps playing | UX |
| 9 | Music Control: register device → grant User B → User B sends play/pause/next → **owner hears/ sees update anywhere in app** (global polling) | V.2.2 |
| 10 | Revoke grant → User B command fails | V.2.2 |
| 11 | Swagger: show auth, playlists, devices routes | V.4 |
| 12 | (If asked) Private playlist as stranger → 403 | V.6 |
| 13 | (If asked) Profil → Journal d'activité: show recent requests with platform/device/version | V.6 |
| 14 | (If asked) Profil or login screen → change "Adresse du serveur" → next request hits new URL | V.5 |
| 15 | (If asked) Web (`npx expo start --web`) → "Continuer avec Google" works via browser popup | V.1/V.5 |

**Skip unless asked:** Track Vote mobile (not implemented). Mention backend API + tests exist.

---

## Evaluator-style checklist (mandatory)

Use as self-check. Mark ✅ / ⚠️ / ❌.

### V.1 User

| # | Criterion | You |
|---|-----------|-----|
| 1 | Register email/password | |
| 2 | Email verification before full use | |
| 3 | Forgot / reset password | |
| 4 | Social login (Facebook **or** Google) | Google only — justify |
| 5 | Link social to existing account | |
| 6 | Profile: public fields | |
| 7 | Profile: friends-only fields | |
| 8 | Profile: private fields | |
| 9 | Music preferences | |
| 10 | Friends system | |
| 11 | View another user's profile (mobile) | ✅ `/user/[email]`, from Amis |

### V.2 Services (≥ 2 on mobile)

| # | Service | Mobile | Backend |
|---|---------|--------|---------|
| 1 | **Playlist Editor** — CRUD, visibility, license, collab | ✅ | ✅ |
| 2 | **Music Control** — devices, grants, commands | ✅ | ✅ |
| 3 | Track Vote | ❌ UI | ✅ API |

Playlist Editor sub-points:

| # | Criterion | You |
|---|-----------|-----|
| 1 | Public / private visibility | |
| 2 | Everyone vs invited edit license | |
| 3 | Real-time multi-user (polling OK) | |
| 4 | Concurrency (reorder/add) | last-write-wins |
| 5 | Invite by email (user must exist) | |

Control Delegation sub-points:

| # | Criterion | You |
|---|-----------|-----|
| 1 | Register / list devices | |
| 2 | Per-device license token stored | ⚠️ optional field |
| 3 | Grant control to friend | |
| 4 | Revoke control | |
| 5 | Commands + polled state | |

### V.3–V.5 Architecture

| # | Criterion | You |
|---|-----------|-----|
| 1 | Backend = source of truth | |
| 2 | REST + JSON | |
| 3 | Swagger / OpenAPI docs | |
| 4 | Mobile = remote control only | |
| 5 | Configurable API URL | ✅ runtime override, login + Profil |
| 6 | Social auth in mobile app | ✅ Web/Expo Go (AuthSession) + native dev build |

### V.6 Security

| # | Criterion | You |
|---|-----------|-----|
| 1 | JWT auth | |
| 2 | Can't read others' private data | |
| 3 | Bruteforce protection (rate limit) | |
| 4 | Action logs (platform, device, version) | ✅ `GET /logs` + Profil > Journal d'activité |
| 5 | Written hazard analysis | SECURITY.md |

### V.7 Ramp-up

| # | Criterion | You |
|---|-----------|-----|
| 1 | Bench script | `backend/scripts/bench.sh` |
| 2 | Report with hardware + numbers | RAMPUP.md |
| 3 | Estimated concurrent users | partial (public route measured) |

### V.8 Quality / CI

| # | Criterion | You |
|---|-----------|-----|
| 1 | Backend integration tests | `make test-backend` |
| 2 | Makefile / install story | `make install`, `make test-all` |
| 3 | CI on push | `.github/workflows/ci.yml` |
| 4 | `.env` not committed | |

---

## Answers for expected questions

**Why only 2 of 3 services?**  
Subject requires at least 2 on mobile. We fully delivered Playlist Editor + Music Control; Track Vote is backend-complete and tested (`backend/tests/events_*`, `journeys.rs`) but no mobile UI — time/scope tradeoff.

**Why Google only, no Facebook?**  
Subject: Facebook **or** Google. One OAuth provider is enough; Google better documented for Expo.

**Why polling, not WebSocket?**  
Simpler ops, matches backend docs; 2–5s latency acceptable for playlist/device sync.

**Why no full Deezer playback?**  
Subject: SDK must not do your work. We store `external_uri` (Deezer track page), fetch fresh `preview` URL (~30s) at play time.

**Why Rust backend?**  
Type safety, single binary, performance — justify vs Node/Go in README.

**Private playlist / 403?**  
Server checks visibility + license on every request, not just UI.

**Ramp-up numbers honest?**  
Public route measured; auth routes documented as reproducible with `TOKEN=... ./scripts/bench.sh`.

---

## When evaluating others (peer evaluator)

- [ ] Clone their repo; read README first
- [ ] `make install && make test-all` (or their documented equivalent)
- [ ] Run backend + app; don't assume Expo Go works for Google
- [ ] Test **two accounts** for collab + grants
- [ ] Check Swagger matches what app calls
- [ ] Check private resource access with wrong user
- [ ] Be constructive; focus on **functional** requirements (42 peer-eval culture)
- [ ] Fill official intra sheet; note blockers vs nice-to-haves

---

## Known weak spots — don't get surprised

| Topic | Status | One-line defense |
|-------|--------|------------------|
| Track Vote UI | Not on mobile | 2/3 rule + backend tested |
| Facebook login | Not implemented | Google OR Facebook |
| Google on a phone via LAN IP | Not possible via web flow | Google bans raw IP hosts as redirect URIs (only `localhost` is exempt) — use `make start-tunnel` (Expo `--tunnel`), native dev build, or email/password on LAN |
| Full album playback | No | Deezer preview only, by design |
| Ramp-up auth routes | Not all measured | Script + methodology in RAMPUP.md |
| `license_token` on commands | Stored, not enforced | Documented limitation |

---

## Last 5 minutes before slot

- [ ] Backend running, one successful login tested
- [ ] Close unrelated apps / notifications
- [ ] Evaluation sheet PDF open
- [ ] Breathe — you can explain tradeoffs honestly
