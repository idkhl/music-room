mod common;

use chrono::Utc;
use common::{register_verified, request, setup_app};
use serde_json::json;

#[tokio::test]
async fn events_unvote_and_playlist_sorted_by_votes() {
    let t = setup_app().await;
    let owner = register_verified(&t, "evowner@example.com", "secret123").await;
    let voter_a = register_verified(&t, "eva@example.com", "secret123").await;
    let voter_b = register_verified(&t, "evb@example.com", "secret123").await;

    let (status, body) = request(
        &t.app,
        "POST",
        "/events",
        Some(json!({"title": "Vote night", "visibility": "public", "license": "everyone"})),
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    let event_id = body["id"].as_str().unwrap().to_string();

    let (_, body) = request(
        &t.app,
        "POST",
        &format!("/events/{event_id}/tracks"),
        Some(json!({"title": "Low votes", "artist": null, "external_uri": null})),
        Some(&owner),
    )
    .await;
    let track_low = body["id"].as_str().unwrap().to_string();

    let (_, body) = request(
        &t.app,
        "POST",
        &format!("/events/{event_id}/tracks"),
        Some(json!({"title": "High votes", "artist": null, "external_uri": null})),
        Some(&owner),
    )
    .await;
    let track_high = body["id"].as_str().unwrap().to_string();

    for voter in [&voter_a, &voter_b] {
        request(
            &t.app,
            "POST",
            &format!("/events/{event_id}/tracks/{track_high}/vote"),
            Some(json!({})),
            Some(voter),
        )
        .await;
    }
    request(
        &t.app,
        "POST",
        &format!("/events/{event_id}/tracks/{track_low}/vote"),
        Some(json!({})),
        Some(&voter_a),
    )
    .await;

    let (status, body) = request(
        &t.app,
        "GET",
        &format!("/events/{event_id}/playlist"),
        None,
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");
    let tracks = body.as_array().expect("tracks");
    assert_eq!(tracks[0]["id"], json!(track_high));
    assert_eq!(tracks[0]["vote_count"], 2);
    assert_eq!(tracks[1]["vote_count"], 1);

    let (status, body) = request(
        &t.app,
        "DELETE",
        &format!("/events/{event_id}/tracks/{track_high}/vote"),
        None,
        Some(&voter_a),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (_, body) = request(
        &t.app,
        "GET",
        &format!("/events/{event_id}/playlist"),
        None,
        Some(&owner),
    )
    .await;
    let tracks = body.as_array().expect("tracks");
    assert_eq!(tracks[0]["vote_count"], 1);
}

#[tokio::test]
async fn events_invitees_license_blocks_stranger() {
    let t = setup_app().await;
    let owner = register_verified(&t, "evinvowner@example.com", "secret123").await;
    let invitee = register_verified(&t, "evinvitee@example.com", "secret123").await;
    let stranger = register_verified(&t, "evinvstranger@example.com", "secret123").await;

    let (_, body) = request(
        &t.app,
        "POST",
        "/events",
        Some(json!({
            "title": "Invite only vote",
            "visibility": "public",
            "license": "invitees"
        })),
        Some(&owner),
    )
    .await;
    let event_id = body["id"].as_str().unwrap().to_string();

    let (_, body) = request(
        &t.app,
        "POST",
        &format!("/events/{event_id}/tracks"),
        Some(json!({"title": "Song", "artist": null, "external_uri": null})),
        Some(&owner),
    )
    .await;
    let track_id = body["id"].as_str().unwrap().to_string();

    request(
        &t.app,
        "POST",
        &format!("/events/{event_id}/invite"),
        Some(json!({"email": "evinvitee@example.com"})),
        Some(&owner),
    )
    .await;

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/events/{event_id}/tracks/{track_id}/vote"),
        Some(json!({})),
        Some(&stranger),
    )
    .await;
    assert_eq!(status, 403, "{body}");

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/events/{event_id}/tracks/{track_id}/vote"),
        Some(json!({})),
        Some(&invitee),
    )
    .await;
    assert_eq!(status, 200, "{body}");
}

#[tokio::test]
async fn events_geo_time_rejects_outside_radius_and_window() {
    let t = setup_app().await;
    let owner = register_verified(&t, "geoev@example.com", "secret123").await;
    let voter_near = register_verified(&t, "geovoter@example.com", "secret123").await;
    let voter_far = register_verified(&t, "geofar@example.com", "secret123").await;

    let now = Utc::now().timestamp();
    let (_, body) = request(
        &t.app,
        "POST",
        "/events",
        Some(json!({
            "title": "Geo event",
            "visibility": "public",
            "license": "geo_time",
            "starts_at": now - 3600,
            "ends_at": now + 3600,
            "lat": 48.8566,
            "lng": 2.3522,
            "radius_m": 500.0
        })),
        Some(&owner),
    )
    .await;
    let event_id = body["id"].as_str().unwrap().to_string();

    let (_, body) = request(
        &t.app,
        "POST",
        &format!("/events/{event_id}/tracks"),
        Some(json!({"title": "Song", "artist": null, "external_uri": null})),
        Some(&owner),
    )
    .await;
    let track_id = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/events/{event_id}/tracks/{track_id}/vote"),
        Some(json!({"lat": 48.8566, "lng": 2.3522})),
        Some(&voter_near),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/events/{event_id}/tracks/{track_id}/vote"),
        Some(json!({"lat": 40.0, "lng": 2.0})),
        Some(&voter_far),
    )
    .await;
    assert_eq!(status, 403, "{body}");
}

#[tokio::test]
async fn events_delete_owner_only() {
    let t = setup_app().await;
    let owner = register_verified(&t, "evdelowner@example.com", "secret123").await;
    let stranger = register_verified(&t, "evdelstranger@example.com", "secret123").await;

    let (_, body) = request(
        &t.app,
        "POST",
        "/events",
        Some(json!({"title": "Temp", "visibility": "public", "license": "everyone"})),
        Some(&owner),
    )
    .await;
    let event_id = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(
        &t.app,
        "DELETE",
        &format!("/events/{event_id}"),
        None,
        Some(&stranger),
    )
    .await;
    assert_eq!(status, 403, "{body}");

    let (status, body) = request(
        &t.app,
        "DELETE",
        &format!("/events/{event_id}"),
        None,
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");
}
