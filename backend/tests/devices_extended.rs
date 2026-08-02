mod common;

use common::{register_verified, request, setup_app};
use serde_json::json;

#[tokio::test]
async fn devices_delete_owner_only_and_list() {
    let t = setup_app().await;
    let owner = register_verified(&t, "devdelowner@example.com", "secret123").await;
    let stranger = register_verified(&t, "devdelstranger@example.com", "secret123").await;

    let (_, body) = request(
        &t.app,
        "POST",
        "/devices",
        Some(json!({"device_name": "Speaker", "platform": "iOS"})),
        Some(&owner),
    )
    .await;
    let device_id = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(&t.app, "GET", "/devices", None, Some(&owner)).await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body.as_array().unwrap().len(), 1);

    let (status, body) = request(
        &t.app,
        "DELETE",
        &format!("/devices/{device_id}"),
        None,
        Some(&stranger),
    )
    .await;
    assert_eq!(status, 403, "{body}");

    let (status, body) = request(
        &t.app,
        "DELETE",
        &format!("/devices/{device_id}"),
        None,
        Some(&owner),
    )
    .await;
    assert_eq!(status, 200, "{body}");

    let (status, body) = request(&t.app, "GET", "/devices", None, Some(&owner)).await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body.as_array().unwrap().len(), 0);
}

#[tokio::test]
async fn devices_non_owner_cannot_command_without_grant() {
    let t = setup_app().await;
    let owner = register_verified(&t, "devcmdowner@example.com", "secret123").await;
    let stranger = register_verified(&t, "devcmdstranger@example.com", "secret123").await;

    let (_, body) = request(
        &t.app,
        "POST",
        "/devices",
        Some(json!({"device_name": "TV", "platform": "Android"})),
        Some(&owner),
    )
    .await;
    let device_id = body["id"].as_str().unwrap().to_string();

    let (status, body) = request(
        &t.app,
        "POST",
        &format!("/devices/{device_id}/command"),
        Some(json!({"action": "play", "value": null})),
        Some(&stranger),
    )
    .await;
    assert_eq!(status, 403, "{body}");
}
