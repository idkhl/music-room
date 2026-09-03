mod common;

use common::{access_token, register_verified, request, setup_app};
use music_room::openapi::ApiDoc;
use serde_json::json;
use utoipa::OpenApi;

#[tokio::test]
async fn root_hello() {
    let t = setup_app().await;
    let (status, body) = request(&t.app, "GET", "/", None, None).await;
    assert_eq!(status, 200);
    assert_eq!(body.as_str().unwrap(), "HELLO");
}

#[tokio::test]
async fn openapi_has_paths() {
    let doc = ApiDoc::openapi();
    assert!(!doc.paths.paths.is_empty());
}

#[tokio::test]
async fn auth_register_verify_login_and_unverified_rejected() {
    let t = setup_app().await;
    let email = "alice@example.com";

    let (status, body) = request(
        &t.app,
        "POST",
        "/auth/register",
        Some(json!({"client_email": email, "client_password": "secret123"})),
        None,
    )
    .await;
    assert_eq!(status, 200, "{body}");
    assert!(
        body.get("access_token").is_none(),
        "register must not issue a session JWT: {body}"
    );
    assert!(body["message"].as_str().unwrap_or("").contains("Registered"));

    let (status, body) = request(
        &t.app,
        "POST",
        "/auth/login",
        Some(json!({"client_email": email, "client_password": "secret123"})),
        None,
    )
    .await;
    assert_eq!(status, 403, "{body}");

    let vtoken = t
        .db
        .latest_verification_token_for_email(email)
        .await
        .expect("verification token");
    let (status, body) = request(
        &t.app,
        "POST",
        "/auth/verify-email",
        Some(json!({"token": vtoken})),
        None,
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(
        &t.app,
        "POST",
        "/auth/login",
        Some(json!({"client_email": email, "client_password": "secret123"})),
        None,
    )
    .await;
    assert_eq!(status, 200, "{body}");
    let jwt = access_token(&body);

    let (status, body) = request(&t.app, "GET", "/user/me", None, Some(&jwt)).await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body["email"], email);
    assert_eq!(body["email_verified"], true);
}

#[tokio::test]
async fn auth_forgot_reset_password() {
    let t = setup_app().await;
    let email = "bob@example.com";

    request(
        &t.app,
        "POST",
        "/auth/register",
        Some(json!({"client_email": email, "client_password": "oldpass123"})),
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

    let (status, body) = request(
        &t.app,
        "POST",
        "/auth/forgot-password",
        Some(json!({"client_email": email})),
        None,
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let rtoken = t.db.latest_reset_token_for_email(email).await.unwrap();
    let (status, body) = request(
        &t.app,
        "POST",
        "/auth/reset-password",
        Some(json!({"token": rtoken, "new_password": "newpass123"})),
        None,
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(
        &t.app,
        "POST",
        "/auth/login",
        Some(json!({"client_email": email, "client_password": "newpass123"})),
        None,
    )
    .await;
    assert_eq!(status, 200, "{body}");
}

#[tokio::test]
async fn auth_google_login_link_and_invalid() {
    let t = setup_app().await;

    let (status, body) = request(
        &t.app,
        "POST",
        "/auth/google",
        Some(json!({"id_token": "fake"})),
        None,
    )
    .await;
    assert_eq!(status, 401, "{body}");

    let (status, body) = request(
        &t.app,
        "POST",
        "/auth/google",
        Some(json!({"id_token": "test:gsub1:guser@example.com"})),
        None,
    )
    .await;
    assert_eq!(status, 200, "{body}");
    let jwt = access_token(&body);

    let (status, body) = request(
        &t.app,
        "POST",
        "/auth/google/link",
        Some(json!({"id_token": "test:gsub1:guser@example.com"})),
        Some(&jwt),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    // email account then link different google
    request(
        &t.app,
        "POST",
        "/auth/register",
        Some(json!({"client_email": "carol@example.com", "client_password": "secret123"})),
        None,
    )
    .await;
    let vtoken = t
        .db
        .latest_verification_token_for_email("carol@example.com")
        .await
        .unwrap();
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
        Some(json!({"client_email": "carol@example.com", "client_password": "secret123"})),
        None,
    )
    .await;
    let carol_jwt = access_token(&body);
    let (status, body) = request(
        &t.app,
        "POST",
        "/auth/google/link",
        Some(json!({"id_token": "test:gsub2:carol@example.com"})),
        Some(&carol_jwt),
    )
    .await;
    assert_eq!(status, 200, "{body}");
}

#[tokio::test]
async fn auth_google_rejects_existing_password_account() {
    let t = setup_app().await;
    register_verified(&t, "carol@example.com", "secret123").await;

    let (status, body) = request(
        &t.app,
        "POST",
        "/auth/google",
        Some(json!({"id_token": "test:gsub9:carol@example.com"})),
        None,
    )
    .await;
    assert_eq!(status, 400, "{body}");
    assert!(
        body["error"]
            .as_str()
            .unwrap_or("")
            .to_lowercase()
            .contains("password"),
        "{body}"
    );
}

#[tokio::test]
async fn invalid_bearer_rejected() {
    let t = setup_app().await;
    let (status, body) = request(&t.app, "GET", "/user/me", None, Some("not-a-jwt")).await;
    assert_eq!(status, 400, "{body}");
}

#[tokio::test]
async fn users_profile_and_friends() {
    let t = setup_app().await;
    let a = register_verified(&t, "a@example.com", "secret123").await;
    let b = register_verified(&t, "b@example.com", "secret123").await;

    let (status, body) = request(
        &t.app,
        "PATCH",
        "/user/me",
        Some(json!({
            "display_name": "Alice",
            "bio_friends": "secret bio",
            "phone": "0600000000",
            "music_preferences": "[\"rock\"]"
        })),
        Some(&a),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(&t.app, "GET", "/users/a@example.com", None, Some(&b)).await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body["display_name"], "Alice");
    assert!(body.get("bio_friends").map(|v| v.is_null()).unwrap_or(true) || body["bio_friends"] == json!(null));
    assert!(body.get("phone").map(|v| v.is_null()).unwrap_or(true) || body["phone"] == json!(null));

    let (status, body) = request(
        &t.app,
        "POST",
        "/friends/request",
        Some(json!({"email": "b@example.com"})),
        Some(&a),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(
        &t.app,
        "POST",
        "/friends/accept",
        Some(json!({"email": "a@example.com"})),
        Some(&b),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(&t.app, "GET", "/friends", None, Some(&a)).await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(&t.app, "GET", "/users/a@example.com", None, Some(&b)).await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body["bio_friends"], "secret bio");
}

#[tokio::test]
async fn events_vote_flow_and_private_forbidden() {
    let t = setup_app().await;
    let owner = register_verified(&t, "owner@example.com", "secret123").await;
    let voter = register_verified(&t, "voter@example.com", "secret123").await;
    let stranger = register_verified(&t, "stranger@example.com", "secret123").await;

    let (status, body) = request(
        &t.app,
        "POST",
        "/events",
        Some(json!({
            "title": "Party",
            "visibility": "public",
            "license": "everyone"
        })),
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    let event_id = body["id"].as_str().expect("id").to_string();

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/events/{event_id}/tracks"),
        Some(json!({"title": "Song A", "artist": "Art", "external_uri": null})),
        Some(&voter),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    let track_id = body["id"].as_str().expect("track id").to_string();

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/events/{event_id}/tracks/{track_id}/vote"),
        Some(json!({})),
        Some(&voter),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(
        &t.app,
        "GET",
        &format!("/events/{event_id}/playlist"),
        None,
        Some(&voter),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    assert!(body.as_array().map(|a| !a.is_empty()).unwrap_or(false) || body.get("tracks").is_some());

    let (status, body) = request(
        &t.app,
        "POST",
        "/events",
        Some(json!({
            "title": "Private",
            "visibility": "private",
            "license": "invitees"
        })),
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    let private_id = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(
        &t.app,
        "GET",
        &format!("/events/{private_id}"),
        None,
        Some(&stranger),
    )
    .await;
    assert!(
        status == 403 || status == 404,
        "expected forbidden/not found got {status} {body}"
    );
}

#[tokio::test]
async fn playlists_edit_and_reorder() {
    let t = setup_app().await;
    let jwt = register_verified(&t, "pl@example.com", "secret123").await;

    let (status, body) = request(
        &t.app,
        "POST",
        "/playlists",
        Some(json!({
            "title": "Radio",
            "visibility": "public",
            "license": "everyone"
        })),
        Some(&jwt),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    let pid = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/playlists/{pid}/tracks"),
        Some(json!({"title": "T1", "artist": "A", "external_uri": null})),
        Some(&jwt),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    let t1 = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/playlists/{pid}/tracks"),
        Some(json!({"title": "T2", "artist": "B", "external_uri": null})),
        Some(&jwt),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    let t2 = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(
        &t.app,
        "PUT",
        &format!("/playlists/{pid}/tracks/reorder"),
        Some(json!({"track_ids": [t2, t1]})),
        Some(&jwt),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(&t.app, "GET", &format!("/playlists/{pid}"), None, Some(&jwt))
        .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(
        &t.app,
        "GET",
        &format!("/playlists/{pid}/tracks"),
        None,
        Some(&jwt),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    let tracks = body.as_array().expect("tracks array");
    assert_eq!(tracks.len(), 2);
    assert_eq!(tracks[0]["id"], json!(t2));
    assert_eq!(tracks[1]["id"], json!(t1));
}

#[tokio::test]
async fn playlists_license_controls_collaborative_edit() {
    let t = setup_app().await;
    let owner = register_verified(&t, "plowner@example.com", "secret123").await;
    let stranger = register_verified(&t, "plstranger@example.com", "secret123").await;
    let invitee = register_verified(&t, "plinvitee@example.com", "secret123").await;

    // Default license "everyone": any user who can view the (public) playlist can edit it.
    let (status, body) = request(
        &t.app,
        "POST",
        "/playlists",
        Some(json!({"title": "Open Radio", "visibility": "public", "license": "everyone"})),
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    let open_id = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/playlists/{open_id}/tracks"),
        Some(json!({"title": "Collab track", "artist": null, "external_uri": null})),
        Some(&stranger),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    // Restricted license: only owner and invited users can edit, even though the
    // playlist is publicly visible.
    let (status, body) = request(
        &t.app,
        "POST",
        "/playlists",
        Some(json!({"title": "Curated Radio", "visibility": "public", "license": "invited"})),
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    let curated_id = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/playlists/{curated_id}/tracks"),
        Some(json!({"title": "Nope", "artist": null, "external_uri": null})),
        Some(&stranger),
    )
    .await;
    assert_eq!(status, 403, "{body}");

    request(
        &t.app,
        "POST",
        &format!("/playlists/{curated_id}/invite"),
        Some(json!({"email": "plinvitee@example.com"})),
        Some(&owner),
    )
    .await;

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/playlists/{curated_id}/tracks"),
        Some(json!({"title": "Invited track", "artist": null, "external_uri": null})),
        Some(&invitee),
    )
    .await;
    assert_eq!(status, 200, "{body}");
}

#[tokio::test]
async fn devices_control_delegation() {
    let t = setup_app().await;
    let owner = register_verified(&t, "devowner@example.com", "secret123").await;
    let friend = register_verified(&t, "devfriend@example.com", "secret123").await;

    request(
        &t.app,
        "POST",
        "/friends/request",
        Some(json!({"email": "devfriend@example.com"})),
        Some(&owner),
    )
    .await;
    request(
        &t.app,
        "POST",
        "/friends/accept",
        Some(json!({"email": "devowner@example.com"})),
        Some(&friend),
    )
    .await;

    let (status, body) = request(
        &t.app,
        "POST",
        "/devices",
        Some(json!({"device_name": "Speaker", "platform": "iOS"})),
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    let device_id = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/devices/{device_id}/grants"),
        Some(json!({"email": "devfriend@example.com"})),
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(
        &t.app,
        "GET",
        &format!("/devices/{device_id}/grants"),
        None,
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body.as_array().unwrap().len(), 1);
    assert_eq!(body[0]["email"], "devfriend@example.com");
    assert_eq!(body[0]["can_control"], true);

    let (status, body) = request(
        &t.app,
        "GET",
        &format!("/devices/{device_id}/grants"),
        None,
        Some(&friend),
    )
    .await;
    assert_eq!(status, 403, "non-owner should not list grants: {body}");

    let (status, body) = request(
        &t.app,
        "GET",
        "/devices/shared",
        None,
        Some(&friend),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body.as_array().unwrap().len(), 1);
    assert_eq!(body[0]["id"], device_id);

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/devices/{device_id}/command"),
        Some(json!({"action": "play", "value": null})),
        Some(&friend),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(
        &t.app,
        "GET",
        &format!("/devices/{device_id}/state"),
        None,
        Some(&friend),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(
        &t.app,
        "DELETE",
        &format!("/devices/{device_id}/grants/devfriend@example.com"),
        None,
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/devices/{device_id}/command"),
        Some(json!({"action": "pause", "value": null})),
        Some(&friend),
    )
    .await;
    assert!(
        status == 403 || status == 401,
        "expected forbidden after revoke got {status} {body}"
    );
}
