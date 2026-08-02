mod common;

use common::{register_verified, request, setup_app};
use serde_json::json;

#[tokio::test]
async fn playlists_private_forbidden_to_stranger() {
    let t = setup_app().await;
    let owner = register_verified(&t, "plprivowner@example.com", "secret123").await;
    let stranger = register_verified(&t, "plprivstranger@example.com", "secret123").await;

    let (_, body) = request(
        &t.app,
        "POST",
        "/playlists",
        Some(json!({"title": "Secret", "visibility": "private", "license": "everyone"})),
        Some(&owner),
    )
    .await;
    let pid = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(
        &t.app,
        "GET",
        &format!("/playlists/{pid}"),
        None,
        Some(&stranger),
    )
    .await;
    assert_eq!(status, 403, "{body}");
}

#[tokio::test]
async fn playlists_delete_and_remove_track() {
    let t = setup_app().await;
    let owner = register_verified(&t, "pldel@example.com", "secret123").await;
    let stranger = register_verified(&t, "pldelstranger@example.com", "secret123").await;

    let (_, body) = request(
        &t.app,
        "POST",
        "/playlists",
        Some(json!({"title": "Disposable", "visibility": "public", "license": "everyone"})),
        Some(&owner),
    )
    .await;
    let pid = body["id"].as_str().unwrap().to_string();

    let (_, body) = request(
        &t.app,
        "POST",
        &format!("/playlists/{pid}/tracks"),
        Some(json!({"title": "T1", "artist": null, "external_uri": null})),
        Some(&owner),
    )
    .await;
    let track_id = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(
        &t.app,
        "DELETE",
        &format!("/playlists/{pid}/tracks/{track_id}"),
        None,
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(
        &t.app,
        "DELETE",
        &format!("/playlists/{pid}"),
        None,
        Some(&stranger),
    )
    .await;
    assert_eq!(status, 403, "{body}");

    let (status, body) = request(
        &t.app,
        "DELETE",
        &format!("/playlists/{pid}"),
        None,
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");
}

#[tokio::test]
async fn playlists_can_edit_flag_for_invited_user() {
    let t = setup_app().await;
    let owner = register_verified(&t, "pleditowner@example.com", "secret123").await;
    let invitee = register_verified(&t, "pleditinvitee@example.com", "secret123").await;
    let stranger = register_verified(&t, "pleditstranger@example.com", "secret123").await;

    let (_, body) = request(
        &t.app,
        "POST",
        "/playlists",
        Some(json!({"title": "Curated", "visibility": "public", "license": "invited"})),
        Some(&owner),
    )
    .await;
    let pid = body["id"].as_str().unwrap().to_string();
    assert_eq!(body["can_edit"], true);

    request(
        &t.app,
        "POST",
        &format!("/playlists/{pid}/invite"),
        Some(json!({"email": "pleditinvitee@example.com"})),
        Some(&owner),
    )
    .await;

    let (status, body) = request(
        &t.app,
        "GET",
        &format!("/playlists/{pid}"),
        None,
        Some(&invitee),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body["can_edit"], true);

    let (status, body) = request(
        &t.app,
        "GET",
        &format!("/playlists/{pid}"),
        None,
        Some(&stranger),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body["can_edit"], false);
}

#[tokio::test]
async fn playlists_invite_rejects_unknown_user() {
    let t = setup_app().await;
    let owner = register_verified(&t, "plinvowner@example.com", "secret123").await;

    let (_, body) = request(
        &t.app,
        "POST",
        "/playlists",
        Some(json!({"title": "Invite test", "visibility": "private", "license": "invited"})),
        Some(&owner),
    )
    .await;
    let pid = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/playlists/{pid}/invite"),
        Some(json!({"email": "nobody@example.com"})),
        Some(&owner),
    )
    .await;
    assert_eq!(status, 404, "{body}");
    assert_eq!(body["error"], "User not found in database");
}

#[tokio::test]
async fn playlists_invite_rejects_self_and_duplicate() {
    let t = setup_app().await;
    let owner = register_verified(&t, "plinvself@example.com", "secret123").await;
    let invitee = register_verified(&t, "plinvfriend@example.com", "secret123").await;

    let (_, body) = request(
        &t.app,
        "POST",
        "/playlists",
        Some(json!({"title": "Invite rules", "visibility": "private", "license": "invited"})),
        Some(&owner),
    )
    .await;
    let pid = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/playlists/{pid}/invite"),
        Some(json!({"email": "plinvself@example.com"})),
        Some(&owner),
    )
    .await;
    assert_eq!(status, 400, "{body}");
    assert_eq!(body["error"], "Cannot invite yourself");

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/playlists/{pid}/invite"),
        Some(json!({"email": "plinvfriend@example.com"})),
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/playlists/{pid}/invite"),
        Some(json!({"email": "plinvfriend@example.com"})),
        Some(&owner),
    )
    .await;
    assert_eq!(status, 409, "{body}");
    assert_eq!(body["error"], "User is already invited to this playlist");

    let (status, _) = request(
        &t.app,
        "GET",
        &format!("/playlists/{pid}"),
        None,
        Some(&invitee),
    )
    .await;
    assert_eq!(status, 200);
}
