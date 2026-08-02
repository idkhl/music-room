use anyhow::{Context, Result, bail};
use jsonwebtoken::{DecodingKey, EncodingKey};

#[derive(Clone)]
pub struct Config {
    pub jwt_secret: String,
    pub database_url: String,
    pub google_client_id: String,
    pub smtp_host: String,
    pub smtp_port: u16,
    pub smtp_user: String,
    pub smtp_password: String,
    pub smtp_from: String,
    pub app_base_url: String,
    pub bind_addr: String,
    /// When false, use plain SMTP (e.g. Mailpit in Docker on port 1025).
    pub smtp_tls: bool,
    /// `smtp` (default) or `memory` (no network, for tests)
    pub mail_backend: String,
    /// `live` (default) or `test` (`id_token` = `test:<sub>:<email>`)
    pub google_verify_mode: String,
}

impl Config {
    pub fn from_env() -> Result<Self> {
        dotenv::dotenv().ok();

        let jwt_secret = std::env::var("JWT_SECRET").context("JWT_SECRET is required")?;
        if jwt_secret.len() < 16 {
            bail!("JWT_SECRET must be at least 16 characters");
        }

        let mail_backend = std::env::var("MAIL_BACKEND").unwrap_or_else(|_| "smtp".to_string());
        let google_verify_mode =
            std::env::var("GOOGLE_VERIFY_MODE").unwrap_or_else(|_| "live".to_string());

        let smtp_required = mail_backend != "memory";

        let smtp_host = if smtp_required {
            std::env::var("SMTP_HOST").context("SMTP_HOST is required")?
        } else {
            std::env::var("SMTP_HOST").unwrap_or_else(|_| "localhost".to_string())
        };
        let smtp_user = if smtp_required {
            std::env::var("SMTP_USER").context("SMTP_USER is required")?
        } else {
            std::env::var("SMTP_USER").unwrap_or_else(|_| "test@example.com".to_string())
        };
        let smtp_password = if smtp_required {
            std::env::var("SMTP_PASSWORD").context("SMTP_PASSWORD is required")?
        } else {
            std::env::var("SMTP_PASSWORD").unwrap_or_else(|_| "unused".to_string())
        };
        let smtp_from = if smtp_required {
            std::env::var("SMTP_FROM").context("SMTP_FROM is required")?
        } else {
            std::env::var("SMTP_FROM")
                .unwrap_or_else(|_| "Music Room <test@example.com>".to_string())
        };

        Ok(Self {
            jwt_secret,
            database_url: std::env::var("DATABASE_URL")
                .unwrap_or_else(|_| "sqlite:my.db?mode=rwc".to_string()),
            google_client_id: std::env::var("GOOGLE_CLIENT_ID")
                .unwrap_or_else(|_| "test-client.apps.googleusercontent.com".to_string()),
            smtp_host,
            smtp_port: std::env::var("SMTP_PORT")
                .unwrap_or_else(|_| "587".to_string())
                .parse()
                .context("SMTP_PORT must be a number")?,
            smtp_user,
            smtp_password,
            smtp_from,
            app_base_url: std::env::var("APP_BASE_URL")
                .unwrap_or_else(|_| "http://localhost:3000".to_string()),
            bind_addr: std::env::var("BIND_ADDR").unwrap_or_else(|_| "0.0.0.0:3000".to_string()),
            smtp_tls: std::env::var("SMTP_TLS")
                .map(|v| v != "false" && v != "0")
                .unwrap_or(true),
            mail_backend,
            google_verify_mode,
        })
    }

    pub fn for_tests(database_url: String) -> Self {
        Self {
            jwt_secret: "test-jwt-secret-key-32chars!!".to_string(),
            database_url,
            google_client_id: "test-client.apps.googleusercontent.com".to_string(),
            smtp_host: "localhost".to_string(),
            smtp_port: 1025,
            smtp_user: "test@example.com".to_string(),
            smtp_password: "unused".to_string(),
            smtp_from: "Music Room <test@example.com>".to_string(),
            app_base_url: "http://localhost:3000".to_string(),
            bind_addr: "127.0.0.1:0".to_string(),
            smtp_tls: true,
            mail_backend: "memory".to_string(),
            google_verify_mode: "test".to_string(),
        }
    }
}

#[derive(Clone)]
pub struct CodingKeys {
    pub encoding: EncodingKey,
    pub decoding: DecodingKey,
}

impl CodingKeys {
    pub fn from_secret(secret: &str) -> Self {
        let bytes = secret.as_bytes();
        Self {
            encoding: EncodingKey::from_secret(bytes),
            decoding: DecodingKey::from_secret(bytes),
        }
    }
}
