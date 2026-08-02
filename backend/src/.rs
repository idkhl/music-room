use std::{println};
use jsonwebtoken::{DecodingKey, EncodingKey, encode, decode, Header, Validation};
use once_cell::sync::Lazy;
use axum::{Json, Router, extract::State, routing::{get, post}};
use tokio::net::TcpListener;
use serde::{Deserialize, Serialize};
use chrono::Utc;
use axum::response::{ IntoResponse, Response };
use axum::http::StatusCode;
use serde_json::json;
use axum::{ http::{ request::Parts }, extract::FromRequestParts, RequestPartsExt };
use thiserror::Error;
use std::sync::{Arc, Mutex};

static SECRET: Lazy<SECRET> = Lazy::new(|| {
    let secret = "cUefCx8YOHiEDotjfV49c4herADDoSnzgHCBHDS9vDL".as_bytes();
    SECRET::new(secret)
});

struct SECRET {
    encoding: EncodingKey,
    decoding: DecodingKey,
}

impl SECRET {
    fn new(secret: &[u8]) -> Self {
        Self {
            encoding: EncodingKey::from_secret(secret),
            decoding: DecodingKey::from_secret(secret),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct SClaims {
    useremail: String,
    exp: usize,
}

#[axum::async_trait]
impl<S> FromRequestParts<S> for SClaims where S: Send + Sync {
    type Rejection = SAuthError;

    async fn from_request_parts(parts: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        use axum_extra::{TypedHeader, headers::{Authorization, authorization::Bearer}};
        // Extract the token from the authorization header
        let TypedHeader(Authorization(bearer)) = parts
            .extract::<TypedHeader<Authorization<Bearer>>>().await
            .map_err(|_| SAuthError::InvalidToken)?;
        // Decode the user data
        let token_data = decode::<SClaims>(
            bearer.token(),
            &SECRET.decoding,
            &Validation::default()
        ).map_err(|_| SAuthError::InvalidToken)?;

        Ok(token_data.claims)
    }
}

#[derive(Error, Debug)]
pub enum SAuthError {
    #[error("ERROROROROROR")]
    InvalidToken,
    #[error("ERROROROROROR")]
    WrongCredentials,
    #[error("ERROROROROROR")]
    TokenCreation,
    #[error("ERROROROROROR")]
    MissingCredentials,
    #[error("ERORORORORORRO")]
    UserAlreadyExists,
}

impl IntoResponse for SAuthError {
    fn into_response(self) -> Response {
        let (status, error_message) = match self {
            SAuthError::WrongCredentials => (StatusCode::UNAUTHORIZED, "Wrong credentials"),
            SAuthError::MissingCredentials => (StatusCode::BAD_REQUEST, "Missing credentials"),
            SAuthError::TokenCreation => (StatusCode::INTERNAL_SERVER_ERROR, "Token creation error"),
            SAuthError::InvalidToken => (StatusCode::BAD_REQUEST, "Invalid token"),
            SAuthError::UserAlreadyExists => (StatusCode::BAD_REQUEST, "User already exists"),
        };
        let body = Json(json!({
            "error": error_message,
        }));
        (status, body).into_response()
    }
}

#[derive(Debug, Serialize)]
struct SAuthBody {
    access_token: String,
    token_type: String,
}

impl SAuthBody {
    fn new(access_token: String) -> Self {
        Self {
            access_token,
            token_type: "Bearer".to_string(),
        }
    }
}

#[derive(Debug, Deserialize)]
struct SLoginHandler {
    client_email: String,
    client_secret: String,
}

#[derive(Debug, Deserialize, Clone)]
struct SRegisterPayload {
    client_email: String,
    client_secret: String,
    client_name: String,
}

async fn register_handler(
    State(db): State<Arc<Mutex<Vec<SRegisterPayload>>>>,
    Json(payload): Json<SRegisterPayload>
) -> Result<Json<SAuthBody>, SAuthError> {

    if payload.client_email.is_empty() || payload.client_secret.is_empty() || payload.client_name.is_empty() {
        return Err(SAuthError::MissingCredentials);
    }

    //////////
    // 
    // CHECK QUE LE USER EXISTE PAS
    //
    if let Some(_) = db.lock().unwrap().iter().find(|elem| elem.client_email == payload.client_email) {
        return Err(SAuthError::UserAlreadyExists);
    }
    ////////// 

    // create the timestamp for the expiry time - here the expiry time is 1 day
    // in production you may not want to have such a long JWT life
    let exp = (Utc::now().naive_utc() + chrono::naive::Days::new(1)).and_utc().timestamp() as usize;
    let claims = SClaims {
        useremail: payload.client_email.clone(),
        exp,
    };

    // on update la db avec le new user
    db.lock().unwrap().push(payload.clone());
    println!("{db:?}");

    // Create the authorization token
    let token = encode(&Header::default(), &claims, &SECRET.encoding).map_err(
        |_| SAuthError::TokenCreation
    )?;

    // Send the authorized token
    Ok(Json(SAuthBody::new(token)))
}

async fn login_handler(
    State(db): State<Arc<Mutex<Vec<SRegisterPayload>>>>,
    Json(payload): Json<SLoginHandler>
) -> Result<Json<SAuthBody>, SAuthError> {
    if payload.client_email.is_empty() || payload.client_secret.is_empty() {
        return Err(SAuthError::MissingCredentials);
    }

    // Verif en db
    if let Some(user) = db.lock().unwrap().iter().find(|elem| elem.client_email == payload.client_email) {
        if payload.client_secret != user.client_secret {
            return Err(SAuthError::WrongCredentials);
        }
    } else {
        return Err(SAuthError::WrongCredentials);
    }

    // create the timestamp for the expiry time - here the expiry time is 1 day
    // in production you may not want to have such a long JWT life
    let exp = (Utc::now().naive_utc() + chrono::naive::Days::new(1)).and_utc().timestamp() as usize;
    let claims = SClaims {
        useremail: payload.client_email,
        exp,
    };
    // Create the authorization token
    let token = encode(&Header::default(), &claims, &SECRET.encoding).map_err(
        |_| SAuthError::TokenCreation
    )?;

    // Send the authorized token
    Ok(Json(SAuthBody::new(token)))
}

async fn user_me_handler(claims: SClaims) -> Json<SClaims> {
    Json(SClaims {useremail: claims.useremail, exp: claims.exp})
}

#[tokio::main]
async fn main() {
    let db: Arc<Mutex<Vec<SRegisterPayload>>> = Arc::new(Mutex::new(Vec::new()));

    let app = Router::new()
        .route("/login", post(login_handler))
        .route("/register", post(register_handler))
        .route("/user/me", get(user_me_handler))
        .with_state(db);

    let listener = TcpListener::bind("0.0.0.0:3000").await.unwrap();
    
    axum::serve(listener, app).await.unwrap();
}