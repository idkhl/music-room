use axum::Router;
use axum::body::Body;
use http_body_util::BodyExt;
use music_room::{AppState, Config, SqlxService, build_router};
use serde_json::{json, Value};
use std::sync::Arc;
use tower::ServiceExt;

pub struct TestApp {
    pub app: Router,
    pub db: Arc<SqlxService>,
    _dir: tempfile::TempDir,
}

pub async fn setup_app() -> TestApp {
    let dir = tempfile::tempdir().expect("tempdir");
    let db_path = dir.path().join("test.db");
    let url = format!("sqlite:{}?mode=rwc", db_path.display());
    let config = Config::for_tests(url.clone());
    let pool = sqlx::SqlitePool::connect(&url).await.expect("connect sqlite");
    let db = SqlxService::new(pool).await;
    let state = AppState::new(db, config);
    let db = state.db.clone();
    let app = build_router(state);
    TestApp {
        app,
        db,
        _dir: dir,
    }
}

pub async fn request(
    app: &Router,
    method: &str,
    path: &str,
    body: Option<Value>,
    token: Option<&str>,
) -> (u16, Value) {
    request_with_headers(app, method, path, body, token, &[]).await
}

pub async fn request_with_headers(
    app: &Router,
    method: &str,
    path: &str,
    body: Option<Value>,
    token: Option<&str>,
    extra_headers: &[(&str, &str)],
) -> (u16, Value) {
    let mut builder = axum::http::Request::builder().method(method).uri(path);
    if let Some(t) = token {
        builder = builder.header("Authorization", format!("Bearer {t}"));
    }
    for (name, value) in extra_headers {
        builder = builder.header(*name, *value);
    }
    if body.is_some() {
        builder = builder.header("content-type", "application/json");
    }
    let req = builder
        .body(match body {
            Some(v) => Body::from(serde_json::to_vec(&v).unwrap()),
            None => Body::empty(),
        })
        .unwrap();

    let response = app.clone().oneshot(req).await.expect("oneshot");
    let status = response.status().as_u16();
    let bytes = response
        .into_body()
        .collect()
        .await
        .expect("body")
        .to_bytes();
    let json = if bytes.is_empty() {
        Value::Null
    } else if let Ok(v) = serde_json::from_slice::<Value>(&bytes) {
        v
    } else {
        Value::String(String::from_utf8_lossy(&bytes).into_owned())
    };
    (status, json)
}

pub fn access_token(json: &Value) -> String {
    json.get("access_token")
        .and_then(|v| v.as_str())
        .expect("access_token")
        .to_string()
}

pub async fn register_verified(t: &TestApp, email: &str, password: &str) -> String {
    request(
        &t.app,
        "POST",
        "/auth/register",
        Some(json!({"client_email": email, "client_password": password})),
        None,
    )
    .await;
    let vtoken = t.db.latest_verification_token_for_email(email).await.unwrap();
    request(
        &t.app,
        "POST",
        "/auth/verify-email",
        Some(json!({"token": vtoken})),
        None,
    )
    .await;
    let (_, body) = request(
        &t.app,
        "POST",
        "/auth/login",
        Some(json!({"client_email": email, "client_password": password})),
        None,
    )
    .await;
    access_token(&body)
}

pub async fn befriend(t: &TestApp, a_jwt: &str, a_email: &str, b_jwt: &str, b_email: &str) {
    request(
        &t.app,
        "POST",
        "/friends/request",
        Some(json!({"email": b_email})),
        Some(a_jwt),
    )
    .await;
    request(
        &t.app,
        "POST",
        "/friends/accept",
        Some(json!({"email": a_email})),
        Some(b_jwt),
    )
    .await;
}
