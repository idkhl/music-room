use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

#[derive(Debug, Deserialize, ToSchema)]
pub struct LoginAndRegisterRequestBody {
    pub client_email: String,
    pub client_password: String,
}

#[derive(Debug, Serialize, ToSchema)]
pub struct AccessTokenResponseBody {
    pub access_token: String,
    pub token_type: String,
}

impl AccessTokenResponseBody {
    pub fn bearer(access_token: String) -> Self {
        Self {
            access_token,
            token_type: "Bearer".to_string(),
        }
    }
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct TokenRequestBody {
    pub token: String,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct EmailRequestBody {
    pub client_email: String,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct ResetPasswordRequestBody {
    pub token: String,
    pub new_password: String,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct GoogleIdTokenRequestBody {
    pub id_token: String,
}

#[derive(Debug, Serialize, ToSchema)]
pub struct MessageResponseBody {
    pub message: String,
}

impl MessageResponseBody {
    pub fn new(message: impl Into<String>) -> Self {
        Self {
            message: message.into(),
        }
    }
}

#[derive(Debug, Serialize, ToSchema)]
pub struct UserMeResponseBody {
    pub email: String,
    pub email_verified: bool,
    pub has_password: bool,
    pub google_linked: bool,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub bio_friends: Option<String>,
    pub phone: Option<String>,
    pub private_notes: Option<String>,
    pub music_preferences: Option<String>,
}
