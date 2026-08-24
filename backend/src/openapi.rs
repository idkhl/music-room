use crate::auth::dto::{
    AccessTokenResponseBody, EmailRequestBody, GoogleIdTokenRequestBody,
    LoginAndRegisterRequestBody, MessageResponseBody, ResetPasswordRequestBody, TokenRequestBody,
    UserMeResponseBody,
};
#[allow(unused_imports)]
use crate::auth::handlers::{
    __path_forgot_password_handler, __path_google_auth_handler, __path_google_link_handler,
    __path_login_handler, __path_register_handler, __path_resend_verification_handler,
    __path_reset_password_handler, __path_user_me_handler, __path_verify_email_handler,
    forgot_password_handler, google_auth_handler, google_link_handler, login_handler,
    register_handler, resend_verification_handler, reset_password_handler, user_me_handler,
    verify_email_handler,
};
use crate::error::ErrorBody;
use crate::logs::{dto::*,handlers::*};
use crate::users::{dto::*,handlers::*};
use crate::events::{dto::*,handlers::*};
use crate::playlists::{dto::*,handlers::*};
use crate::devices::{dto::*,handlers::*};
use utoipa::openapi::security::{Http, HttpAuthScheme, SecurityScheme};
use utoipa::{Modify, OpenApi};

#[derive(OpenApi)]
#[openapi(
    paths(
        register_handler,
        login_handler,
        verify_email_handler,
        resend_verification_handler,
        forgot_password_handler,
        reset_password_handler,
        google_auth_handler,
        google_link_handler,
        user_me_handler,
        patch_me_handler, get_user_handler, friend_request_handler, friend_accept_handler, list_friends_handler,
        create_event_handler, list_events_handler, get_event_handler, invite_event_handler, suggest_track_handler, get_event_playlist_handler, vote_track_handler, unvote_track_handler, delete_event_handler,
        create_playlist_handler, list_playlists_handler, get_playlist_handler, invite_playlist_handler, add_track_handler, list_playlist_tracks_handler, remove_track_handler, reorder_tracks_handler, delete_playlist_handler,
        register_device_handler, list_devices_handler, list_shared_devices_handler, delete_device_handler, grant_control_handler, revoke_control_handler, list_grants_handler, command_device_handler, get_device_state_handler,
        list_action_logs_handler,
    ),
    components(schemas(
        LoginAndRegisterRequestBody,
        AccessTokenResponseBody,
        TokenRequestBody,
        EmailRequestBody,
        ResetPasswordRequestBody,
        GoogleIdTokenRequestBody,
        MessageResponseBody,
        UserMeResponseBody,
        ErrorBody,
        UpdateProfileBody, FriendRequestBody, UserResponse, FriendshipResponse,
        CreateEventBody, InviteBody, TrackBody, LocationBody, EventResponse, TrackResponse,
        CreatePlaylistBody, PlaylistInviteBody, PlaylistTrackBody, ReorderBody, PlaylistResponse, PlaylistTrackResponse,
        RegisterDeviceBody, GrantBody, CommandBody, DeviceResponse, GrantResponse,
        ActionLogResponse,
    )),
    modifiers(&SecurityAddon),
    tags(
        (name = "auth", description = "Authentication and account recovery"),
        (name = "user", description = "Authenticated user profile"),
        (name = "security", description = "Action logs and security-related endpoints")
    )
)]
pub struct ApiDoc;

struct SecurityAddon;

impl Modify for SecurityAddon {
    fn modify(&self, openapi: &mut utoipa::openapi::OpenApi) {
        let components = openapi.components.get_or_insert_with(Default::default);
        components.add_security_scheme(
            "bearer_auth",
            SecurityScheme::Http(Http::new(HttpAuthScheme::Bearer)),
        );
    }
}
