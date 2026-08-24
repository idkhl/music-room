pub mod auth;
pub mod config;
pub mod db;
pub mod deezer;
pub mod devices;
pub mod error;
pub mod events;
pub mod logs;
pub mod middleware;
pub mod openapi;
pub mod playlists;
pub mod users;

pub mod app;

pub use app::build_router;
pub use auth::AppState;
pub use config::Config;
pub use db::SqlxService;
