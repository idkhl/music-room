use axum::{Json, extract::Query};
use serde::Deserialize;
use serde_json::Value;

#[derive(Deserialize)]
pub struct DeezerQuery {
    pub q: String,
}

#[derive(Deserialize)]
pub struct DeezerTrackQuery {
    pub id: String,
}

pub async fn deezer_search_handler(
    Query(params): Query<DeezerQuery>,
) -> Result<Json<Value>, (axum::http::StatusCode, String)> {
    if params.q.trim().is_empty() {
        return Ok(Json(serde_json::json!({ "data": [] })));
    }

    let response = reqwest::Client::new()
        .get("https://api.deezer.com/search")
        .query(&[("q", params.q.trim())])
        .send()
        .await
        .map_err(|e| (axum::http::StatusCode::BAD_GATEWAY, e.to_string()))?;

    if !response.status().is_success() {
        return Err((
            axum::http::StatusCode::BAD_GATEWAY,
            format!("Deezer returned {}", response.status()),
        ));
    }

    let json = response
        .json::<Value>()
        .await
        .map_err(|e| (axum::http::StatusCode::BAD_GATEWAY, e.to_string()))?;

    Ok(Json(json))
}

pub async fn deezer_track_handler(
    Query(params): Query<DeezerTrackQuery>,
) -> Result<Json<Value>, (axum::http::StatusCode, String)> {
    let url = format!("https://api.deezer.com/track/{}", params.id.trim());

    let response = reqwest::get(&url)
        .await
        .map_err(|e| (axum::http::StatusCode::BAD_GATEWAY, e.to_string()))?;

    if !response.status().is_success() {
        return Err((
            axum::http::StatusCode::BAD_GATEWAY,
            format!("Deezer returned {}", response.status()),
        ));
    }

    let json = response
        .json::<Value>()
        .await
        .map_err(|e| (axum::http::StatusCode::BAD_GATEWAY, e.to_string()))?;

    Ok(Json(json))
}
