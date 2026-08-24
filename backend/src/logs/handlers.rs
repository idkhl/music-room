use axum::{Json, extract::{Query, State}};
use serde::Deserialize;

use crate::{
    auth::{AppState, jwt::TokenClaims},
    error::AuthErrorResponse,
};

use super::dto::ActionLogResponse;

#[derive(Debug, Deserialize)]
pub struct ListLogsQuery {
    pub limit: Option<i64>,
}

/// Returns the calling user's own action log entries only (never other users').
#[utoipa::path(
    get,
    path = "/logs",
    tag = "security",
    params(("limit" = Option<i64>, Query, description = "Max entries to return (1-200, default 50)")),
    security(("bearer_auth" = [])),
    responses((status = 200, description = "Action logs for the authenticated user", body = [ActionLogResponse]))
)]
pub async fn list_action_logs_handler(
    State(s): State<AppState>,
    c: TokenClaims,
    Query(q): Query<ListLogsQuery>,
) -> Result<Json<Vec<ActionLogResponse>>, AuthErrorResponse> {
    let limit = q.limit.unwrap_or(50).clamp(1, 200);
    let rows = s.db.list_action_logs(&c.email, limit).await?;
    Ok(Json(
        rows.into_iter()
            .map(|r| ActionLogResponse {
                method: r.method,
                path: r.path,
                platform: r.platform,
                device: r.device,
                app_version: r.app_version,
                created_at: r.created_at,
            })
            .collect(),
    ))
}
