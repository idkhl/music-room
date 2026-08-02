use axum::{Json, http::StatusCode, response::IntoResponse};
use serde::Serialize;
use serde_json::json;
use utoipa::ToSchema;

#[derive(Debug)]
pub enum AuthErrorResponse {
    InvalidToken,
    WrongCredentials,
    TokenCreation,
    MissingCredentials,
    UserAlreadyExists,
    DatabaseInternalError(sqlx::Error),
    UserNotFoundInUsers(#[allow(dead_code)] String),
    EmailNotVerified,
    GoogleTokenInvalid,
    GoogleAccountConflict,
    MailDeliveryFailed,
    InvalidOrExpiredToken,
    PasswordNotSet,
    Forbidden(String),
    NotFound(String),
    Conflict(String),
    BadRequest(String),
    RateLimited,
}

impl From<sqlx::Error> for AuthErrorResponse {
    fn from(value: sqlx::Error) -> Self {
        AuthErrorResponse::DatabaseInternalError(value)
    }
}

#[derive(Serialize, ToSchema)]
pub struct ErrorBody {
    pub error: String,
}

impl IntoResponse for AuthErrorResponse {
    fn into_response(self) -> axum::response::Response {
        let (status_code, error_message) = match &self {
            Self::InvalidToken => (StatusCode::BAD_REQUEST, "Invalid token".to_string()),
            Self::WrongCredentials => (StatusCode::UNAUTHORIZED, "Wrong Credentials".to_string()),
            Self::TokenCreation => {
                (StatusCode::INTERNAL_SERVER_ERROR, "Internal server error".to_string())
            }
            Self::MissingCredentials => (StatusCode::BAD_REQUEST, "Missing credentials".to_string()),
            Self::UserAlreadyExists => (StatusCode::BAD_REQUEST, "User already exists".to_string()),
            Self::DatabaseInternalError(e) => {
                tracing::error!(?e, "database error");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "Internal database error".to_string(),
                )
            }
            Self::UserNotFoundInUsers(_) => {
                (StatusCode::NOT_FOUND, "User not found in database".to_string())
            }
            Self::EmailNotVerified => (StatusCode::FORBIDDEN, "Email not verified".to_string()),
            Self::GoogleTokenInvalid => {
                (StatusCode::UNAUTHORIZED, "Invalid Google token".to_string())
            }
            Self::GoogleAccountConflict => (
                StatusCode::CONFLICT,
                "Google account already linked to another user".to_string(),
            ),
            Self::MailDeliveryFailed => {
                (StatusCode::INTERNAL_SERVER_ERROR, "Failed to send email".to_string())
            }
            Self::InvalidOrExpiredToken => {
                (StatusCode::BAD_REQUEST, "Invalid or expired token".to_string())
            }
            Self::PasswordNotSet => (
                StatusCode::BAD_REQUEST,
                "Account has no password (use Google Sign-In)".to_string(),
            ),
            Self::Forbidden(m) => (StatusCode::FORBIDDEN, m.clone()),
            Self::NotFound(m) => (StatusCode::NOT_FOUND, m.clone()),
            Self::Conflict(m) => (StatusCode::CONFLICT, m.clone()),
            Self::BadRequest(m) => (StatusCode::BAD_REQUEST, m.clone()),
            Self::RateLimited => (StatusCode::TOO_MANY_REQUESTS, "Too many attempts".to_string()),
        };

        let body = Json(json!({ "error": error_message }));
        (status_code, body).into_response()
    }
}
