use music_room::{AppState, Config, SqlxService, build_router};

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "info".into()),
        )
        .init();

    let config = Config::from_env().expect("failed to load config from environment");
    let bind_addr = config.bind_addr.clone();

    let pool = sqlx::SqlitePool::connect(&config.database_url)
        .await
        .expect("failed to connect to sqlite");
    let db = SqlxService::new(pool).await;
    let state = AppState::new(db, config);

    let app_router = build_router(state);

    let listener = tokio::net::TcpListener::bind(&bind_addr)
        .await
        .unwrap_or_else(|e| panic!("failed to bind {bind_addr}: {e}"));

    tracing::info!("listening on http://{bind_addr}");
    tracing::info!("swagger ui at http://{bind_addr}/docs");

    axum::serve(listener, app_router)
        .await
        .expect("server error");
}
