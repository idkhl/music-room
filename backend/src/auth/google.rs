use crate::error::AuthErrorResponse;
use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct GoogleTokenInfo {
    pub aud: String,
    pub sub: String,
    pub email: Option<String>,
    pub email_verified: Option<String>,
}

/// `mode == "test"`: accept `id_token` shaped as `test:<google_sub>:<email>`.
pub async fn verify_google_id_token(
    http: &reqwest::Client,
    id_token: &str,
    expected_client_id: &str,
    mode: &str,
) -> Result<GoogleTokenInfo, AuthErrorResponse> {
    if mode == "test" {
        return verify_test_token(id_token, expected_client_id);
    }

    let info = http
        .get("https://oauth2.googleapis.com/tokeninfo")
        .query(&[("id_token", id_token)])
        .send()
        .await
        .map_err(|e| {
            tracing::error!(?e, "google tokeninfo request failed");
            AuthErrorResponse::GoogleTokenInvalid
        })?
        .error_for_status()
        .map_err(|_| AuthErrorResponse::GoogleTokenInvalid)?
        .json::<GoogleTokenInfo>()
        .await
        .map_err(|_| AuthErrorResponse::GoogleTokenInvalid)?;

    if info.aud != expected_client_id {
        return Err(AuthErrorResponse::GoogleTokenInvalid);
    }

    let email = info.email.as_deref().unwrap_or("");
    if email.is_empty() {
        return Err(AuthErrorResponse::GoogleTokenInvalid);
    }

    let verified = info
        .email_verified
        .as_deref()
        .map(|v| v == "true" || v == "1")
        .unwrap_or(false);
    if !verified {
        return Err(AuthErrorResponse::GoogleTokenInvalid);
    }

    Ok(info)
}

fn verify_test_token(
    id_token: &str,
    expected_client_id: &str,
) -> Result<GoogleTokenInfo, AuthErrorResponse> {
    let rest = id_token
        .strip_prefix("test:")
        .ok_or(AuthErrorResponse::GoogleTokenInvalid)?;
    let (sub, email) = rest
        .split_once(':')
        .ok_or(AuthErrorResponse::GoogleTokenInvalid)?;
    if sub.is_empty() || email.is_empty() || !email.contains('@') {
        return Err(AuthErrorResponse::GoogleTokenInvalid);
    }
    Ok(GoogleTokenInfo {
        aud: expected_client_id.to_string(),
        sub: sub.to_string(),
        email: Some(email.to_string()),
        email_verified: Some("true".to_string()),
    })
}
