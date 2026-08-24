mod common;

use common::{register_verified, request, request_with_headers, setup_app};
use serde_json::json;

#[tokio::test]
async fn login_rate_limited_after_10_attempts() {
    let t = setup_app().await;
    let email = "ratelimit@example.com";
    register_verified(&t, email, "secret123").await;

    for _ in 0..9 {
        let (status, _) = request(
            &t.app,
            "POST",
            "/auth/login",
            Some(json!({"client_email": email, "client_password": "wrong"})),
            None,
        )
        .await;
        assert_ne!(status, 429, "should not rate-limit before 10 attempts");
    }

    let (status, body) = request(
        &t.app,
        "POST",
        "/auth/login",
        Some(json!({"client_email": email, "client_password": "wrong"})),
        None,
    )
    .await;
    assert_eq!(status, 429, "{body}");
}

#[tokio::test]
async fn action_log_records_platform_device_version() {
    let t = setup_app().await;
    let jwt = register_verified(&t, "logger@example.com", "secret123").await;

    let (status, _) = request_with_headers(
        &t.app,
        "GET",
        "/user/me",
        None,
        Some(&jwt),
        &[
            ("X-Platform", "iOS"),
            ("X-Device", "TestPhone"),
            ("X-App-Version", "1.2.3"),
        ],
    )
    .await;
    assert_eq!(status, 200);

    let log = t.db.latest_action_log().await.unwrap().expect("action log row");
    assert_eq!(log.user_email.as_deref(), Some("logger@example.com"));
    assert_eq!(log.method, "GET");
    assert_eq!(log.path, "/user/me");
    assert_eq!(log.platform.as_deref(), Some("iOS"));
    assert_eq!(log.device.as_deref(), Some("TestPhone"));
    assert_eq!(log.app_version.as_deref(), Some("1.2.3"));
}

#[tokio::test]
async fn action_log_null_email_when_unauthenticated() {
    let t = setup_app().await;

    let (status, _) = request_with_headers(
        &t.app,
        "GET",
        "/",
        None,
        None,
        &[("X-Platform", "Web"), ("X-Device", "Browser"), ("X-App-Version", "1.0.0")],
    )
    .await;
    assert_eq!(status, 200);

    let log = t.db.latest_action_log().await.unwrap().expect("action log row");
    assert!(log.user_email.is_none());
    assert_eq!(log.path, "/");
    assert_eq!(log.platform.as_deref(), Some("Web"));
}

#[tokio::test]
async fn logs_endpoint_returns_only_own_entries_with_headers() {
    let t = setup_app().await;
    let alice = register_verified(&t, "logsalice@example.com", "secret123").await;
    let bob = register_verified(&t, "logsbob@example.com", "secret123").await;

    request_with_headers(
        &t.app,
        "GET",
        "/user/me",
        None,
        Some(&alice),
        &[
            ("X-Platform", "iOS"),
            ("X-Device", "AlicePhone"),
            ("X-App-Version", "9.9.9"),
        ],
    )
    .await;

    let (status, body) = request(&t.app, "GET", "/logs", None, Some(&alice)).await;
    assert_eq!(status, 200, "{body}");
    let entries = body.as_array().expect("array");
    assert!(!entries.is_empty());
    let last = &entries[0];
    assert_eq!(last["platform"], "iOS");
    assert_eq!(last["device"], "AlicePhone");
    assert_eq!(last["app_version"], "9.9.9");

    // Bob must not see Alice's entries, and calling /logs itself creates
    // exactly one entry for Bob (his own request).
    let (status, body) = request(&t.app, "GET", "/logs", None, Some(&bob)).await;
    assert_eq!(status, 200, "{body}");
    let entries = body.as_array().expect("array");
    assert!(
        !entries.iter().any(|e| e["device"] == "AlicePhone"),
        "bob must not see alice's log entries"
    );
}

#[tokio::test]
async fn profile_private_fields_hidden_from_non_self() {
    let t = setup_app().await;
    let owner = register_verified(&t, "privowner@example.com", "secret123").await;
    let stranger = register_verified(&t, "privstranger@example.com", "secret123").await;

    request(
        &t.app,
        "PATCH",
        "/user/me",
        Some(json!({
            "display_name": "Owner",
            "phone": "0600000001",
            "private_notes": "secret note",
            "music_preferences": "[\"jazz\"]"
        })),
        Some(&owner),
    )
    .await;

    let (status, body) = request(
        &t.app,
        "GET",
        "/users/privowner@example.com",
        None,
        Some(&stranger),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body["display_name"], "Owner");
    assert!(body["phone"].is_null());
    assert!(body["private_notes"].is_null());
    assert!(body["music_preferences"].is_null());

    let (status, body) = request(
        &t.app,
        "GET",
        "/users/privowner@example.com",
        None,
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body["phone"], "0600000001");
    assert_eq!(body["private_notes"], "secret note");
}

#[tokio::test]
async fn auth_resend_verification() {
    let t = setup_app().await;
    let email = "resend@example.com";

    request(
        &t.app,
        "POST",
        "/auth/register",
        Some(json!({"client_email": email, "client_password": "secret123"})),
        None,
    )
    .await;

    let (status, body) = request(
        &t.app,
        "POST",
        "/auth/resend-verification",
        Some(json!({"client_email": email})),
        None,
    )
    .await;
    assert_eq!(status, 200, "{body}");
}
