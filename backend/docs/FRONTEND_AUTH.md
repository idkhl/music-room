# Frontend Auth Guide (Music Room API)

For the mobile / frontend agent integrating with this Axum backend.

**Base URL:** configure in the app (default local `http://localhost:3000` or your machine LAN IP).  
**Swagger:** `GET {BASE}/docs`  
**OpenAPI JSON:** `GET {BASE}/api-docs/openapi.json`  
**Social login:** Google only (no Facebook).

---

## Token model

After a successful auth call, the API returns:

```json
{
  "access_token": "<jwt>",
  "token_type": "Bearer"
}
```

- Store `access_token` securely on device.
- Send it on protected routes:

```http
Authorization: Bearer <access_token>
```

JWT claims used by the backend: `email`, `exp` (1 day).

---

## Recommended device headers (send on every request)

Required for backend action logs (subject V.6):

| Header | Example |
|--------|---------|
| `X-Platform` | `iOS`, `Android` |
| `X-Device` | `iPhone 15`, `Pixel 8` |
| `X-App-Version` | `1.0.0` |

---

## Error shape

All auth/API errors:

```json
{ "error": "<message>" }
```

Useful statuses:

| Code | Meaning |
|------|---------|
| 400 | Missing credentials / invalid or expired token / validation |
| 401 | Wrong credentials / invalid Google token |
| 403 | Email not verified |
| 404 | User / resource not found |
| 409 | Google account already linked to another user |
| 429 | Too many login attempts (rate limit) |

---

## Flow A — Email / password

### 1. Register

```http
POST /auth/register
Content-Type: application/json

{
  "client_email": "user@example.com",
  "client_password": "secret123"
}
```

**200** → `{ "message": "Registered. Check your email..." }`  
Also sends a verification email (SMTP). **No JWT is issued** — the user must verify, then call `/auth/login`.

> Do **not** create a client session on register. Refreshing the app before verify+login must keep the user signed out.

### 2. Verify email

Token comes from the email (or deep link query).

```http
POST /auth/verify-email
Content-Type: application/json

{ "token": "<verification-token>" }
```

**200** → `{ "message": "Email verified" }`

Resend:

```http
POST /auth/resend-verification
Content-Type: application/json

{ "client_email": "user@example.com" }
```

Always returns a generic success message (no user enumeration).

### 3. Login

```http
POST /auth/login
Content-Type: application/json

{
  "client_email": "user@example.com",
  "client_password": "secret123"
}
```

**200** → `{ "access_token", "token_type" }`  
**403** if email not verified  
**400** if account is Google-only (no password)

### 4. Current user

```http
GET /user/me
Authorization: Bearer <access_token>
```

Returns profile (email, verification flags, public/friends/private fields when available).

---

## Flow B — Google Sign-In (mobile)

### What the frontend must do

1. Configure Google Sign-In SDK with the **same** OAuth **Client ID** as backend `GOOGLE_CLIENT_ID`.
2. Run Google Sign-In and read the **ID token** (`idToken`), not the Google access token.
3. Call the backend:

```http
POST /auth/google
Content-Type: application/json

{ "id_token": "<google-id-token>" }
```

**200** → `{ "access_token", "token_type" }` (your app JWT)

Backend will:

- verify the token with Google (`aud` must match `GOOGLE_CLIENT_ID`);
- find or create the user (`email_verified = true`, no password required);
- soft-link `google_sub` if the email already exists.

### Link Google to an existing email account

User is already logged in with your JWT, then completes Google Sign-In:

```http
POST /auth/google/link
Authorization: Bearer <access_token>
Content-Type: application/json

{ "id_token": "<google-id-token>" }
```

**200** → `{ "message": "Google account linked" }`  
**409** if that Google account is already linked to someone else.

---

## Flow C — Forgot / reset password

```http
POST /auth/forgot-password
Content-Type: application/json

{ "client_email": "user@example.com" }
```

Generic **200** message. If the account has a password, an email with a reset token is sent.

```http
POST /auth/reset-password
Content-Type: application/json

{
  "token": "<reset-token>",
  "new_password": "newSecret123"
}
```

Then login with the new password.

---

## Do NOT

- Send the Google **client secret** to the app or to this API.
- Implement Google redirect callbacks against this API (`/auth/google/callback` does not exist).
- Send Google access tokens instead of **ID tokens**.
- Assume unverified email/password users can call `POST /auth/login`.

---

## Flow D — Your own action logs (subject V.6)

```http
GET /logs?limit=100
Authorization: Bearer <access_token>
```

**200** → array of `{ method, path, platform, device, app_version, created_at }`,
filtered to the caller's own `user_email` (never another user's rows).
`limit` is optional (default 50, clamped 1–200).

---

## Quick integration checklist

1. Configurable `API_BASE_URL` in the app.
2. Persist `access_token` after login/google only (not after register).
3. Attach `Authorization: Bearer …` + device headers on API calls.
4. Google Sign-In → `id_token` → `POST /auth/google`.
5. Optional: link via `POST /auth/google/link`.
6. Handle `403 Email not verified` with verify / resend UI.
7. Polling for music services: re-`GET` event/playlist/device state every 2–5s (no WebSocket).
