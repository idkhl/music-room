use crate::auth::AppState;
use crate::auth::handlers::{
    forgot_password_handler, google_auth_handler, google_link_handler, login_handler,
    register_handler, resend_verification_handler, reset_password_handler, user_me_handler,
    verify_email_handler,
};
use crate::deezer::handlers::{deezer_search_handler, deezer_track_handler};
use crate::devices::handlers::{
    command_device_handler, delete_device_handler, get_device_state_handler, grant_control_handler,
    list_devices_handler, list_grants_handler, list_shared_devices_handler, register_device_handler,
    revoke_control_handler,
};
use crate::events::handlers::*;
use crate::logs::handlers::list_action_logs_handler;
use crate::middleware;
use crate::openapi::ApiDoc;
use crate::playlists::handlers::*;
use crate::users::handlers::*;
use axum::{
    Router,
    routing::{delete, get, patch, post, put},
};
use tower_http::cors::CorsLayer;
use utoipa::OpenApi;
use utoipa_swagger_ui::SwaggerUi;

pub fn build_router(state: AppState) -> Router {
    Router::new()
        .route("/", get(|| async { "HELLO" }))
        .route("/auth/register", post(register_handler))
        .route("/auth/login", post(login_handler))
        .route("/auth/verify-email", post(verify_email_handler))
        .route("/auth/resend-verification", post(resend_verification_handler))
        .route("/auth/forgot-password", post(forgot_password_handler))
        .route("/auth/reset-password", post(reset_password_handler))
        .route("/auth/google", post(google_auth_handler))
        .route("/auth/google/link", post(google_link_handler))
        .route("/user/me", get(user_me_handler))
        .route("/user/me", patch(patch_me_handler))
        .route("/users/{email}", get(get_user_handler))
        .route("/friends/request", post(friend_request_handler))
        .route("/friends/accept", post(friend_accept_handler))
        .route("/friends", get(list_friends_handler))
        .route("/logs", get(list_action_logs_handler))
        .route("/events", post(create_event_handler).get(list_events_handler))
        .route(
            "/events/{id}",
            get(get_event_handler).delete(delete_event_handler),
        )
        .route("/events/{id}/invite", post(invite_event_handler))
        .route("/events/{id}/tracks", post(suggest_track_handler))
        .route("/events/{id}/playlist", get(get_event_playlist_handler))
        .route(
            "/events/{id}/tracks/{track_id}/vote",
            post(vote_track_handler).delete(unvote_track_handler),
        )
        .route(
            "/playlists",
            post(create_playlist_handler).get(list_playlists_handler),
        )
        .route(
            "/playlists/{id}",
            get(get_playlist_handler).delete(delete_playlist_handler),
        )
        .route("/playlists/{id}/invite", post(invite_playlist_handler))
        .route(
            "/playlists/{id}/tracks",
            post(add_track_handler).get(list_playlist_tracks_handler),
        )
        .route(
            "/playlists/{id}/tracks/{track_id}",
            delete(remove_track_handler),
        )
        .route("/playlists/{id}/tracks/reorder", put(reorder_tracks_handler))
        .route(
            "/devices",
            post(register_device_handler).get(list_devices_handler),
        )
        .route("/devices/shared", get(list_shared_devices_handler))
        .route("/devices/{id}", delete(delete_device_handler))
        .route(
            "/devices/{id}/grants",
            post(grant_control_handler).get(list_grants_handler),
        )
        .route(
            "/devices/{id}/grants/{email}",
            delete(revoke_control_handler),
        )
        .route("/devices/{id}/command", post(command_device_handler))
        .route("/devices/{id}/state", get(get_device_state_handler))
        .route("/deezer/search", get(deezer_search_handler))
        .route("/deezer/track", get(deezer_track_handler))
        .merge(SwaggerUi::new("/docs").url("/api-docs/openapi.json", ApiDoc::openapi()))
        .layer(CorsLayer::permissive())
        .layer(axum::middleware::from_fn_with_state(
            state.clone(),
            middleware::action_log_middleware,
        ))
        .with_state(state)
}
