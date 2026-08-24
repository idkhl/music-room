use serde::Serialize;
use utoipa::ToSchema;

#[derive(Debug, Serialize, ToSchema)]
pub struct ActionLogResponse {
    pub method: String,
    pub path: String,
    pub platform: Option<String>,
    pub device: Option<String>,
    pub app_version: Option<String>,
    pub created_at: Option<i64>,
}
