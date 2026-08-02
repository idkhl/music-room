pub mod dto;
pub mod google;
pub mod handlers;
pub mod jwt;
pub mod mailer;

use crate::config::{CodingKeys, Config};
use crate::db::SqlxService;
use std::{collections::HashMap,sync::{Arc,Mutex},time::Instant};

#[derive(Clone)]
pub struct AppState {
    pub db: Arc<SqlxService>,
    pub config: Config,
    pub coding_keys: CodingKeys,
    pub http: reqwest::Client,
    pub rate_limiter: Arc<Mutex<HashMap<String, (u32, Instant)>>>,
}

impl AppState {
    pub fn new(db: SqlxService, config: Config) -> Self {
        let coding_keys = CodingKeys::from_secret(&config.jwt_secret);
        Self {
            db: Arc::new(db),
            config,
            coding_keys,
            http: reqwest::Client::new(),
            rate_limiter: Arc::new(Mutex::new(HashMap::new())),
        }
    }
}
