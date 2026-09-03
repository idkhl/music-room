use crate::auth::dto::{
    AccessTokenResponseBody, EmailRequestBody, GoogleIdTokenRequestBody,
    LoginAndRegisterRequestBody, MessageResponseBody, ResetPasswordRequestBody, TokenRequestBody,
    UserMeResponseBody,
};
use crate::auth::google::verify_google_id_token;
use crate::auth::jwt::{TokenClaims, issue_jwt, new_opaque_token};
use crate::auth::mailer::Mailer;
use crate::auth::AppState;
use crate::db::normalize_email;
use crate::error::AuthErrorResponse;
use crate::middleware::check_login_rate;
use axum::{Json, extract::State};
use chrono::{Duration, Utc};

fn mailer(state: &AppState) -> Result<Mailer, AuthErrorResponse> {
    Mailer::from_config(&state.config)
}

#[utoipa::path(
    post,
    path = "/auth/register",
    tag = "auth",
    request_body = LoginAndRegisterRequestBody,
    responses(
        (status = 200, description = "Registered; verification email sent (no session yet)", body = MessageResponseBody),
        (status = 400, description = "Missing credentials or user exists", body = crate::error::ErrorBody)
    )
)]
pub async fn register_handler(
    State(state): State<AppState>,
    Json(payload): Json<LoginAndRegisterRequestBody>,
) -> Result<Json<MessageResponseBody>, AuthErrorResponse> {
    if payload.client_email.is_empty() || payload.client_password.is_empty() {
        return Err(AuthErrorResponse::MissingCredentials);
    }
    let email = normalize_email(&payload.client_email)?;
    if state.db.get_user_by_email(&email).await.is_ok() {
        return Err(AuthErrorResponse::UserAlreadyExists);
    }

    state
        .db
        .add_password_user(&email, &payload.client_password)
        .await?;

    let token = new_opaque_token();
    let expires_at = (Utc::now() + Duration::hours(1)).timestamp();
    state
        .db
        .store_verification_token(&email, &token, expires_at)
        .await?;

    mailer(&state)?
        .send_verification(&email, &token, &state.config.app_base_url)
        .await?;

    // No JWT until email is verified and the user signs in via /auth/login.
    Ok(Json(MessageResponseBody::new(
        "Registered. Check your email for a verification token before signing in.",
    )))
}

#[utoipa::path(
    post,
    path = "/auth/login",
    tag = "auth",
    request_body = LoginAndRegisterRequestBody,
    responses(
        (status = 200, description = "Login success", body = AccessTokenResponseBody),
        (status = 401, description = "Wrong credentials", body = crate::error::ErrorBody),
        (status = 403, description = "Email not verified", body = crate::error::ErrorBody)
    )
)]
pub async fn login_handler(
    State(state): State<AppState>,
    Json(payload): Json<LoginAndRegisterRequestBody>,
) -> Result<Json<AccessTokenResponseBody>, AuthErrorResponse> {
    if payload.client_email.is_empty() || payload.client_password.is_empty() {
        return Err(AuthErrorResponse::MissingCredentials);
    }
    let email = normalize_email(&payload.client_email)?;
    check_login_rate(&state, &email)?;

    let user = match state.db.get_user_by_email(&email).await {
        Ok(u) => u,
        Err(AuthErrorResponse::UserNotFoundInUsers(_)) => {
            return Err(AuthErrorResponse::WrongCredentials);
        }
        Err(e) => return Err(e),
    };

    let Some(hash) = user.client_password.as_deref() else {
        return Err(AuthErrorResponse::PasswordNotSet);
    };

    let ok = bcrypt::verify(&payload.client_password, hash).unwrap_or(false);
    if !ok {
        return Err(AuthErrorResponse::WrongCredentials);
    }

    if user.email_verified == 0 {
        return Err(AuthErrorResponse::EmailNotVerified);
    }

    let access_token = issue_jwt(&email, &state.coding_keys)?;
    Ok(Json(AccessTokenResponseBody::bearer(access_token)))
}

#[utoipa::path(
    post,
    path = "/auth/verify-email",
    tag = "auth",
    request_body = TokenRequestBody,
    responses(
        (status = 200, description = "Email verified", body = MessageResponseBody),
        (status = 400, description = "Invalid or expired token", body = crate::error::ErrorBody)
    )
)]
pub async fn verify_email_handler(
    State(state): State<AppState>,
    Json(payload): Json<TokenRequestBody>,
) -> Result<Json<MessageResponseBody>, AuthErrorResponse> {
    if payload.token.is_empty() {
        return Err(AuthErrorResponse::MissingCredentials);
    }

    let row = state.db.take_verification_token(&payload.token).await?;
    if row.expires_at < Utc::now().timestamp() {
        return Err(AuthErrorResponse::InvalidOrExpiredToken);
    }

    state.db.set_email_verified(&row.email).await?;
    Ok(Json(MessageResponseBody::new("Email verified")))
}

#[utoipa::path(
    post,
    path = "/auth/resend-verification",
    tag = "auth",
    request_body = EmailRequestBody,
    responses(
        (status = 200, description = "If the account exists and is unverified, an email was sent", body = MessageResponseBody)
    )
)]
pub async fn resend_verification_handler(
    State(state): State<AppState>,
    Json(payload): Json<EmailRequestBody>,
) -> Result<Json<MessageResponseBody>, AuthErrorResponse> {
    let msg = MessageResponseBody::new(
        "If an unverified account exists for that email, a verification message was sent",
    );

    if payload.client_email.is_empty() {
        return Ok(Json(msg));
    }

    if let Ok(user) = state.db.get_user_by_email(&payload.client_email).await {
        if user.email_verified == 0 && user.client_password.is_some() {
            let token = new_opaque_token();
            let expires_at = (Utc::now() + Duration::hours(1)).timestamp();
            state
                .db
                .store_verification_token(&payload.client_email, &token, expires_at)
                .await?;
            mailer(&state)?
                .send_verification(&payload.client_email, &token, &state.config.app_base_url)
                .await?;
        }
    }

    Ok(Json(msg))
}

#[utoipa::path(
    post,
    path = "/auth/forgot-password",
    tag = "auth",
    request_body = EmailRequestBody,
    responses(
        (status = 200, description = "Generic success (avoids user enumeration)", body = MessageResponseBody)
    )
)]
pub async fn forgot_password_handler(
    State(state): State<AppState>,
    Json(payload): Json<EmailRequestBody>,
) -> Result<Json<MessageResponseBody>, AuthErrorResponse> {
    let msg = MessageResponseBody::new(
        "If an account with a password exists for that email, a reset message was sent",
    );

    if payload.client_email.is_empty() {
        return Ok(Json(msg));
    }

    if let Ok(user) = state.db.get_user_by_email(&payload.client_email).await {
        if user.client_password.is_some() {
            let token = new_opaque_token();
            let expires_at = (Utc::now() + Duration::minutes(30)).timestamp();
            state
                .db
                .store_reset_token(&payload.client_email, &token, expires_at)
                .await?;
            mailer(&state)?
                .send_password_reset(&payload.client_email, &token, &state.config.app_base_url)
                .await?;
        }
    }

    Ok(Json(msg))
}

#[utoipa::path(
    post,
    path = "/auth/reset-password",
    tag = "auth",
    request_body = ResetPasswordRequestBody,
    responses(
        (status = 200, description = "Password updated", body = MessageResponseBody),
        (status = 400, description = "Invalid token or password", body = crate::error::ErrorBody)
    )
)]
pub async fn reset_password_handler(
    State(state): State<AppState>,
    Json(payload): Json<ResetPasswordRequestBody>,
) -> Result<Json<MessageResponseBody>, AuthErrorResponse> {
    if payload.token.is_empty() || payload.new_password.is_empty() {
        return Err(AuthErrorResponse::MissingCredentials);
    }

    let row = state.db.take_reset_token(&payload.token).await?;
    if row.expires_at < Utc::now().timestamp() {
        return Err(AuthErrorResponse::InvalidOrExpiredToken);
    }

    state
        .db
        .update_password(&row.email, &payload.new_password)
        .await?;
    Ok(Json(MessageResponseBody::new("Password updated")))
}

#[utoipa::path(
    post,
    path = "/auth/google",
    tag = "auth",
    request_body = GoogleIdTokenRequestBody,
    responses(
        (status = 200, description = "Google login/register success", body = AccessTokenResponseBody),
        (status = 401, description = "Invalid Google token", body = crate::error::ErrorBody)
    )
)]
pub async fn google_auth_handler(
    State(state): State<AppState>,
    Json(payload): Json<GoogleIdTokenRequestBody>,
) -> Result<Json<AccessTokenResponseBody>, AuthErrorResponse> {
    if payload.id_token.is_empty() {
        return Err(AuthErrorResponse::MissingCredentials);
    }

    let info = verify_google_id_token(
        &state.http,
        &payload.id_token,
        &state.config.google_client_id,
        &state.config.google_verify_mode,
    )
    .await?;
    let email = normalize_email(
        &info
            .email
            .ok_or(AuthErrorResponse::GoogleTokenInvalid)?,
    )?;

    if let Some(existing) = state.db.get_user_by_google_sub(&info.sub).await? {
        let access_token = issue_jwt(&existing.client_email, &state.coding_keys)?;
        return Ok(Json(AccessTokenResponseBody::bearer(access_token)));
    }

    match state.db.get_user_by_email(&email).await {
        Ok(user) => {
            if user.google_sub.is_none() {
                if user.client_password.is_some() {
                    return Err(AuthErrorResponse::BadRequest(
                        "An account with this email already exists. Sign in with your password, then link Google from your profile.".into(),
                    ));
                }
                state.db.set_google_sub(&email, &info.sub).await?;
            } else if user.google_sub.as_deref() != Some(&info.sub) {
                return Err(AuthErrorResponse::GoogleAccountConflict);
            }
            let access_token = issue_jwt(&email, &state.coding_keys)?;
            Ok(Json(AccessTokenResponseBody::bearer(access_token)))
        }
        Err(AuthErrorResponse::UserNotFoundInUsers(_)) => {
            state.db.add_google_user(&email, &info.sub).await?;
            let access_token = issue_jwt(&email, &state.coding_keys)?;
            Ok(Json(AccessTokenResponseBody::bearer(access_token)))
        }
        Err(e) => Err(e),
    }
}

#[utoipa::path(
    post,
    path = "/auth/google/link",
    tag = "auth",
    security(("bearer_auth" = [])),
    request_body = GoogleIdTokenRequestBody,
    responses(
        (status = 200, description = "Google account linked", body = MessageResponseBody),
        (status = 401, description = "Invalid token", body = crate::error::ErrorBody),
        (status = 409, description = "Google account conflict", body = crate::error::ErrorBody)
    )
)]
pub async fn google_link_handler(
    State(state): State<AppState>,
    claims: TokenClaims,
    Json(payload): Json<GoogleIdTokenRequestBody>,
) -> Result<Json<MessageResponseBody>, AuthErrorResponse> {
    if payload.id_token.is_empty() {
        return Err(AuthErrorResponse::MissingCredentials);
    }

    let info = verify_google_id_token(
        &state.http,
        &payload.id_token,
        &state.config.google_client_id,
        &state.config.google_verify_mode,
    )
    .await?;

    if let Some(other) = state.db.get_user_by_google_sub(&info.sub).await? {
        if other.client_email != claims.email {
            return Err(AuthErrorResponse::GoogleAccountConflict);
        }
        return Ok(Json(MessageResponseBody::new("Google account already linked")));
    }

    let user = state.db.get_user_by_email(&claims.email).await?;
    if let Some(existing_sub) = user.google_sub.as_deref() {
        if existing_sub != info.sub {
            return Err(AuthErrorResponse::GoogleAccountConflict);
        }
        return Ok(Json(MessageResponseBody::new("Google account already linked")));
    }

    state.db.set_google_sub(&claims.email, &info.sub).await?;
    Ok(Json(MessageResponseBody::new("Google account linked")))
}

#[utoipa::path(
    get,
    path = "/user/me",
    tag = "user",
    security(("bearer_auth" = [])),
    responses(
        (status = 200, description = "Current user", body = UserMeResponseBody),
        (status = 400, description = "Invalid token", body = crate::error::ErrorBody)
    )
)]
pub async fn user_me_handler(
    State(state): State<AppState>,
    claims: TokenClaims,
) -> Result<Json<UserMeResponseBody>, AuthErrorResponse> {
    let user = state.db.get_user_by_email(&claims.email).await?;
    Ok(Json(UserMeResponseBody {
        email: user.client_email,
        email_verified: user.email_verified != 0,
        has_password: user.client_password.is_some(),
        google_linked: user.google_sub.is_some(),
        display_name: user.display_name,
        avatar_url: user.avatar_url,
        bio_friends: user.bio_friends,
        phone: user.phone,
        private_notes: user.private_notes,
        music_preferences: user.music_preferences,
    }))
}
