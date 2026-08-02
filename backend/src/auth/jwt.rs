use crate::auth::AppState;
use crate::error::AuthErrorResponse;
use axum::{
    extract::{FromRequestParts, FromRef},
    http::request::Parts,
};
use jsonwebtoken::{Header, Validation, decode, encode};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct TokenClaims {
    pub email: String,
    pub exp: usize,
}

impl<S> FromRequestParts<S> for TokenClaims
where
    S: Send + Sync,
    AppState: FromRef<S>,
{
    type Rejection = AuthErrorResponse;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        let app = AppState::from_ref(state);
        let req_access_token = parts
            .headers
            .get("Authorization")
            .and_then(|s| s.to_str().ok())
            .and_then(|s| s.strip_prefix("Bearer "))
            .ok_or(AuthErrorResponse::InvalidToken)?;

        let token_extracted_data = decode::<TokenClaims>(
            req_access_token,
            &app.coding_keys.decoding,
            &Validation::default(),
        )
        .map_err(|_| AuthErrorResponse::InvalidToken)?;

        Ok(token_extracted_data.claims)
    }
}

pub fn issue_jwt(email: &str, keys: &crate::config::CodingKeys) -> Result<String, AuthErrorResponse> {
    let claims = TokenClaims {
        email: email.to_string(),
        exp: (chrono::Utc::now().naive_utc() + chrono::naive::Days::new(1))
            .and_utc()
            .timestamp() as usize,
    };
    encode(&Header::default(), &claims, &keys.encoding)
        .map_err(|_| AuthErrorResponse::TokenCreation)
}

pub fn new_opaque_token() -> String {
    uuid::Uuid::new_v4().to_string()
}
