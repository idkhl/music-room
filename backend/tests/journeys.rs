mod common;

use common::{befriend, register_verified, request, request_with_headers, setup_app};
use serde_json::json;

/// V.1 + V.2.3: register → verify → profile → collaborative playlist with invite.
#[tokio::test]
async fn journey_playlist_collaboration() {
    let t = setup_app().await;
    let owner = register_verified(&t, "journey-owner@example.com", "secret123").await;
    let invitee = register_verified(&t, "journey-invitee@example.com", "secret123").await;

    request(
        &t.app,
        "PATCH",
        "/user/me",
        Some(json!({
            "display_name": "Journey Owner",
            "bio_friends": "friends bio",
            "phone": "0612345678",
            "private_notes": "only me",
            "music_preferences": "[\"rock\"]"
        })),
        Some(&owner),
    )
    .await;

    let (_, body) = request(
        &t.app,
        "POST",
        "/playlists",
        Some(json!({
            "title": "Journey Playlist",
            "visibility": "private",
            "license": "invited"
        })),
        Some(&owner),
    )
    .await;
    let pid = body["id"].as_str().unwrap().to_string();

    let (status, _) = request(
        &t.app,
        "GET",
        &format!("/playlists/{pid}"),
        None,
        Some(&invitee),
    )
    .await;
    assert_eq!(status, 403);

    request(
        &t.app,
        "POST",
        &format!("/playlists/{pid}/invite"),
        Some(json!({"email": "journey-invitee@example.com"})),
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

    let (status, _) = request(
        &t.app,
        "POST",
        &format!("/playlists/{pid}/tracks"),
        Some(json!({"title": "Collab Track", "artist": "Band", "external_uri": null})),
        Some(&invitee),
    )
    .await;
    assert_eq!(status, 200);

    let (status, body) = request(
        &t.app,
        "GET",
        &format!("/playlists/{pid}/tracks"),
        None,
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body.as_array().unwrap().len(), 1);
}

/// V.2.2: device registration → grant → command → revoke.
#[tokio::test]
async fn journey_device_delegation() {
    let t = setup_app().await;
    let owner = register_verified(&t, "journey-devowner@example.com", "secret123").await;
    let friend = register_verified(&t, "journey-devfriend@example.com", "secret123").await;
    befriend(
        &t,
        &owner,
        "journey-devowner@example.com",
        &friend,
        "journey-devfriend@example.com",
    )
    .await;

    let (_, body) = request(
        &t.app,
        "POST",
        "/devices",
        Some(json!({
            "device_name": "Living room",
            "platform": "iOS",
            "license_token": "room-token"
        })),
        Some(&owner),
    )
    .await;
    let device_id = body["id"].as_str().unwrap().to_string();

    request(
        &t.app,
        "POST",
        &format!("/devices/{device_id}/grants"),
        Some(json!({"email": "journey-devfriend@example.com"})),
        Some(&owner),
    )
    .await;

    let (status, _) = request_with_headers(
        &t.app,
        "POST",
        &format!("/devices/{device_id}/command"),
        Some(json!({"action": "play", "value": "track-1"})),
        Some(&friend),
        &[
            ("X-Platform", "Android"),
            ("X-Device", "Pixel"),
            ("X-App-Version", "1.0.0"),
        ],
    )
    .await;
    assert_eq!(status, 200);

    let (status, body) = request(
        &t.app,
        "GET",
        &format!("/devices/{device_id}/state"),
        None,
        Some(&friend),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body["last_action"], "play");

    request(
        &t.app,
        "DELETE",
        &format!("/devices/{device_id}/grants/journey-devfriend@example.com"),
        None,
        Some(&owner),
    )
    .await;

    let (status, _) = request(
        &t.app,
        "POST",
        &format!("/devices/{device_id}/command"),
        Some(json!({"action": "pause", "value": null})),
        Some(&friend),
    )
    .await;
    assert_eq!(status, 403);
}

/// V.2.1 backend-only: vote service journey (no mobile UI required).
#[tokio::test]
async fn journey_track_vote_backend() {
    let t = setup_app().await;
    let owner = register_verified(&t, "journey-voteowner@example.com", "secret123").await;
    let voter = register_verified(&t, "journey-voter@example.com", "secret123").await;

    let (_, body) = request(
        &t.app,
        "POST",
        "/events",
        Some(json!({"title": "Vote Party", "visibility": "public", "license": "everyone"})),
        Some(&owner),
    )
    .await;
    let event_id = body["id"].as_str().unwrap().to_string();

    let (_, body) = request(
        &t.app,
        "POST",
        &format!("/events/{event_id}/tracks"),
        Some(json!({"title": "Candidate", "artist": null, "external_uri": null})),
        Some(&owner),
    )
    .await;
    let track_id = body["id"].as_str().unwrap().to_string();

    let (status, _) = request(
        &t.app,
        "POST",
        &format!("/events/{event_id}/tracks/{track_id}/vote"),
        Some(json!({})),
        Some(&voter),
    )
    .await;
    assert_eq!(status, 200);

    let (status, body) = request(
        &t.app,
        "GET",
        &format!("/events/{event_id}/playlist"),
        None,
        Some(&voter),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body.as_array().unwrap()[0]["vote_count"], 1);
}
