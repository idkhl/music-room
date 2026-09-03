use crate::error::AuthErrorResponse;
use chrono::Utc;
use sqlx::SqlitePool;
use uuid::Uuid;

const HASH_COST: u32 = bcrypt::DEFAULT_COST;

pub fn normalize_email(email: &str) -> Result<String, AuthErrorResponse> {
    let normalized = email.trim().to_lowercase();
    if normalized.is_empty() || !normalized.contains('@') {
        return Err(AuthErrorResponse::BadRequest(
            "Invalid email address".into(),
        ));
    }
    Ok(normalized)
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct UsersRow {
    pub client_email: String,
    pub client_password: Option<String>,
    pub email_verified: i64,
    pub google_sub: Option<String>,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub bio_friends: Option<String>,
    pub phone: Option<String>,
    pub private_notes: Option<String>,
    pub music_preferences: Option<String>,
}

#[derive(Debug, Clone, Default)]
pub struct UpdateProfile {
    pub display_name: Option<String>, pub avatar_url: Option<String>, pub bio_friends: Option<String>,
    pub phone: Option<String>, pub private_notes: Option<String>, pub music_preferences: Option<String>,
}
#[derive(Debug, Clone, sqlx::FromRow)] pub struct FriendshipRow { pub other_email: String, pub status: String, pub direction: String }
#[derive(Debug, Clone, sqlx::FromRow)] pub struct EventRow { pub id: String, pub owner_email: String, pub title: String, pub visibility: String, pub license: String, pub starts_at: Option<i64>, pub ends_at: Option<i64>, pub lat: Option<f64>, pub lng: Option<f64>, pub radius_m: Option<f64>, pub created_at: Option<i64> }
#[derive(Debug, Clone, sqlx::FromRow)] pub struct TrackRow { pub id: String, pub title: String, pub artist: Option<String>, pub external_uri: Option<String>, pub position: i64, pub suggested_by: Option<String>, pub vote_count: i64 }
#[derive(Debug, Clone, sqlx::FromRow)] pub struct PlaylistRow { pub id: String, pub owner_email: String, pub title: String, pub visibility: String, pub license: String, pub created_at: Option<i64> }
#[derive(Debug, Clone, sqlx::FromRow)] pub struct PlaylistTrackRow { pub id: String, pub title: String, pub artist: Option<String>, pub external_uri: Option<String>, pub position: i64, pub updated_at: Option<i64> }
#[derive(Debug, Clone, sqlx::FromRow)] pub struct DeviceRow { pub id: String, pub owner_email: String, pub device_name: String, pub platform: Option<String>, pub license_token: Option<String>, pub last_action: Option<String>, pub last_value: Option<String>, pub last_updated_at: Option<i64>, pub created_at: Option<i64> }
#[derive(Debug, Clone, sqlx::FromRow)] pub struct GrantRow { pub grantee_email: String, pub can_control: i64, pub created_at: Option<i64> }
#[derive(Debug, Clone, sqlx::FromRow)] pub struct ActionLogRow { pub user_email: Option<String>, pub method: String, pub path: String, pub platform: Option<String>, pub device: Option<String>, pub app_version: Option<String>, pub created_at: Option<i64> }
#[derive(Debug, sqlx::FromRow)]
pub struct TokenRow {
    #[allow(dead_code)]
    pub token: String,
    pub email: String,
    pub expires_at: i64,
}

pub struct SqlxService {
    sqlite_pool: SqlitePool,
}

impl SqlxService {
    pub async fn new(pool: SqlitePool) -> Self {
        Self::migrate(&pool).await;
        SqlxService { sqlite_pool: pool }
    }

    async fn migrate(pool: &SqlitePool) {
        Self::recover_interrupted_migration(pool).await;

        sqlx::query(
            "CREATE TABLE IF NOT EXISTS users (
                client_email TEXT PRIMARY KEY NOT NULL,
                client_password TEXT,
                email_verified INTEGER NOT NULL DEFAULT 0,
                google_sub TEXT UNIQUE,
                created_at INTEGER,
                updated_at INTEGER,
                display_name TEXT, avatar_url TEXT, bio_friends TEXT, phone TEXT, private_notes TEXT, music_preferences TEXT
            )",
        )
        .execute(pool)
        .await
        .expect("create users table");

        Self::upgrade_users_schema(pool).await;

        sqlx::query(
            "CREATE TABLE IF NOT EXISTS email_verification_tokens (
                token TEXT PRIMARY KEY NOT NULL,
                email TEXT NOT NULL,
                expires_at INTEGER NOT NULL
            )",
        )
        .execute(pool)
        .await
        .expect("create email_verification_tokens");

        sqlx::query(
            "CREATE TABLE IF NOT EXISTS password_reset_tokens (
                token TEXT PRIMARY KEY NOT NULL,
                email TEXT NOT NULL,
                expires_at INTEGER NOT NULL
            )",
        )
        .execute(pool)
        .await
        .expect("create password_reset_tokens");
        for statement in [
            "CREATE TABLE IF NOT EXISTS friendships (requester_email TEXT, addressee_email TEXT, status TEXT NOT NULL, created_at INTEGER, PRIMARY KEY(requester_email, addressee_email))",
            "CREATE TABLE IF NOT EXISTS action_logs (id TEXT PRIMARY KEY, user_email TEXT, method TEXT, path TEXT, platform TEXT, device TEXT, app_version TEXT, created_at INTEGER)",
            "CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, owner_email TEXT NOT NULL, title TEXT NOT NULL, visibility TEXT NOT NULL DEFAULT 'public', license TEXT NOT NULL DEFAULT 'everyone', starts_at INTEGER, ends_at INTEGER, lat REAL, lng REAL, radius_m REAL, created_at INTEGER)",
            "CREATE TABLE IF NOT EXISTS event_invites (event_id TEXT NOT NULL, email TEXT NOT NULL, PRIMARY KEY(event_id, email))",
            "CREATE TABLE IF NOT EXISTS event_tracks (id TEXT PRIMARY KEY, event_id TEXT NOT NULL, suggested_by TEXT NOT NULL, title TEXT NOT NULL, artist TEXT, external_uri TEXT, position INTEGER NOT NULL DEFAULT 0)",
            "CREATE TABLE IF NOT EXISTS event_votes (event_id TEXT NOT NULL, track_id TEXT NOT NULL, voter_email TEXT NOT NULL, PRIMARY KEY(event_id, track_id, voter_email))",
            "CREATE TABLE IF NOT EXISTS playlists (id TEXT PRIMARY KEY, owner_email TEXT NOT NULL, title TEXT NOT NULL, visibility TEXT NOT NULL DEFAULT 'public', license TEXT NOT NULL DEFAULT 'everyone', created_at INTEGER)",
            "CREATE TABLE IF NOT EXISTS playlist_invites (playlist_id TEXT NOT NULL, email TEXT NOT NULL, PRIMARY KEY(playlist_id, email))",
            "CREATE TABLE IF NOT EXISTS playlist_tracks (id TEXT PRIMARY KEY, playlist_id TEXT NOT NULL, title TEXT NOT NULL, artist TEXT, external_uri TEXT, position INTEGER NOT NULL, updated_at INTEGER)",
            "CREATE TABLE IF NOT EXISTS user_devices (id TEXT PRIMARY KEY, owner_email TEXT NOT NULL, device_name TEXT NOT NULL, platform TEXT, license_token TEXT, last_action TEXT, last_value TEXT, last_updated_at INTEGER, created_at INTEGER)",
            "CREATE TABLE IF NOT EXISTS control_grants (device_id TEXT NOT NULL, grantee_email TEXT NOT NULL, can_control INTEGER NOT NULL DEFAULT 1, created_at INTEGER, PRIMARY KEY(device_id, grantee_email))",
        ] { let _ = sqlx::query(statement).execute(pool).await; }
    }

    async fn recover_interrupted_migration(pool: &SqlitePool) {
        let tables: Vec<String> = sqlx::query_scalar(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('users', 'users_new')",
        )
        .fetch_all(pool)
        .await
        .unwrap_or_default();

        let has_users = tables.iter().any(|t| t == "users");
        let has_users_new = tables.iter().any(|t| t == "users_new");

        if has_users_new && !has_users {
            sqlx::query("ALTER TABLE users_new RENAME TO users")
                .execute(pool)
                .await
                .expect("recover users_new");
        } else if has_users_new && has_users {
            sqlx::query("DROP TABLE users_new")
                .execute(pool)
                .await
                .expect("drop leftover users_new");
        }
    }

    async fn upgrade_users_schema(pool: &SqlitePool) {
        let col_names: Vec<String> =
            sqlx::query_scalar("SELECT name FROM pragma_table_info('users')")
                .fetch_all(pool)
                .await
                .unwrap_or_default();

        let has = |n: &str| col_names.iter().any(|c| c == n);

        let password_not_null: i64 = sqlx::query_scalar(
            "SELECT \"notnull\" FROM pragma_table_info('users') WHERE name = 'client_password'",
        )
        .fetch_optional(pool)
        .await
        .ok()
        .flatten()
        .unwrap_or(0);

        for (needed, stmt) in [
            (
                !has("email_verified"),
                "ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0",
            ),
            (!has("google_sub"), "ALTER TABLE users ADD COLUMN google_sub TEXT"),
            (!has("created_at"), "ALTER TABLE users ADD COLUMN created_at INTEGER"),
            (!has("updated_at"), "ALTER TABLE users ADD COLUMN updated_at INTEGER"),
            (!has("display_name"), "ALTER TABLE users ADD COLUMN display_name TEXT"),
            (!has("avatar_url"), "ALTER TABLE users ADD COLUMN avatar_url TEXT"),
            (!has("bio_friends"), "ALTER TABLE users ADD COLUMN bio_friends TEXT"),
            (!has("phone"), "ALTER TABLE users ADD COLUMN phone TEXT"),
            (!has("private_notes"), "ALTER TABLE users ADD COLUMN private_notes TEXT"),
            (!has("music_preferences"), "ALTER TABLE users ADD COLUMN music_preferences TEXT"),
        ] {
            if needed {
                let _ = sqlx::query(stmt).execute(pool).await;
            }
        }

        if password_not_null == 0 {
            return;
        }

        // Rebuild only to relax client_password NOT NULL for Google-only accounts
        let mut tx = pool.begin().await.expect("begin migration tx");

        sqlx::query("DROP TABLE IF EXISTS users_new")
            .execute(&mut *tx)
            .await
            .expect("drop users_new");

        sqlx::query(
            "CREATE TABLE users_new (
                client_email TEXT PRIMARY KEY NOT NULL,
                client_password TEXT,
                email_verified INTEGER NOT NULL DEFAULT 0,
                google_sub TEXT UNIQUE,
                created_at INTEGER,
                updated_at INTEGER,
                display_name TEXT,
                avatar_url TEXT,
                bio_friends TEXT,
                phone TEXT,
                private_notes TEXT,
                music_preferences TEXT
            )",
        )
        .execute(&mut *tx)
        .await
        .expect("create users_new");

        sqlx::query(
            "INSERT INTO users_new (client_email, client_password, email_verified, google_sub, created_at, updated_at, display_name, avatar_url, bio_friends, phone, private_notes, music_preferences)
             SELECT client_email, client_password,
                    COALESCE(email_verified, 0),
                    google_sub,
                    created_at,
                    updated_at, display_name, avatar_url, bio_friends, phone, private_notes, music_preferences
             FROM users",
        )
        .execute(&mut *tx)
        .await
        .expect("copy users into users_new");

        sqlx::query("DROP TABLE users")
            .execute(&mut *tx)
            .await
            .expect("drop legacy users");

        sqlx::query("ALTER TABLE users_new RENAME TO users")
            .execute(&mut *tx)
            .await
            .expect("rename users_new");

        tx.commit().await.expect("commit users migration");
    }

    pub async fn get_user_by_email(&self, email: &str) -> Result<UsersRow, AuthErrorResponse> {
        let email = normalize_email(email)?;
        sqlx::query_as::<_, UsersRow>(
            "SELECT client_email, client_password, email_verified, google_sub, display_name, avatar_url, bio_friends, phone, private_notes, music_preferences
             FROM users WHERE LOWER(client_email) = $1",
        )
        .bind(&email)
        .fetch_optional(&self.sqlite_pool)
        .await?
        .ok_or_else(|| AuthErrorResponse::UserNotFoundInUsers(email))
    }

    pub async fn get_user_by_google_sub(
        &self,
        google_sub: &str,
    ) -> Result<Option<UsersRow>, AuthErrorResponse> {
        let row = sqlx::query_as::<_, UsersRow>(
            "SELECT client_email, client_password, email_verified, google_sub, display_name, avatar_url, bio_friends, phone, private_notes, music_preferences
             FROM users WHERE google_sub = $1",
        )
        .bind(google_sub)
        .fetch_optional(&self.sqlite_pool)
        .await?;
        Ok(row)
    }

    pub async fn add_password_user(
        &self,
        email: &str,
        password: &str,
    ) -> Result<(), AuthErrorResponse> {
        let email = normalize_email(email)?;
        let now = Utc::now().timestamp();
        let hash = bcrypt::hash(password, HASH_COST).map_err(|_| AuthErrorResponse::TokenCreation)?;
        sqlx::query(
            "INSERT INTO users (client_email, client_password, email_verified, google_sub, created_at, updated_at)
             VALUES ($1, $2, 0, NULL, $3, $3)",
        )
        .bind(&email)
        .bind(hash)
        .bind(now)
        .execute(&self.sqlite_pool)
        .await?;
        Ok(())
    }

    pub async fn add_google_user(
        &self,
        email: &str,
        google_sub: &str,
    ) -> Result<(), AuthErrorResponse> {
        let email = normalize_email(email)?;
        let now = Utc::now().timestamp();
        sqlx::query(
            "INSERT INTO users (client_email, client_password, email_verified, google_sub, created_at, updated_at)
             VALUES ($1, NULL, 1, $2, $3, $3)",
        )
        .bind(&email)
        .bind(google_sub)
        .bind(now)
        .execute(&self.sqlite_pool)
        .await?;
        Ok(())
    }

    pub async fn set_google_sub(
        &self,
        email: &str,
        google_sub: &str,
    ) -> Result<(), AuthErrorResponse> {
        let now = Utc::now().timestamp();
        sqlx::query(
            "UPDATE users SET google_sub = $1, updated_at = $2 WHERE client_email = $3",
        )
        .bind(google_sub)
        .bind(now)
        .bind(email)
        .execute(&self.sqlite_pool)
        .await?;
        Ok(())
    }

    pub async fn set_email_verified(&self, email: &str) -> Result<(), AuthErrorResponse> {
        let now = Utc::now().timestamp();
        sqlx::query(
            "UPDATE users SET email_verified = 1, updated_at = $1 WHERE client_email = $2",
        )
        .bind(now)
        .bind(email)
        .execute(&self.sqlite_pool)
        .await?;
        Ok(())
    }

    pub async fn update_password(
        &self,
        email: &str,
        new_password: &str,
    ) -> Result<(), AuthErrorResponse> {
        let now = Utc::now().timestamp();
        let hash =
            bcrypt::hash(new_password, HASH_COST).map_err(|_| AuthErrorResponse::TokenCreation)?;
        sqlx::query(
            "UPDATE users SET client_password = $1, updated_at = $2 WHERE client_email = $3",
        )
        .bind(hash)
        .bind(now)
        .bind(email)
        .execute(&self.sqlite_pool)
        .await?;
        Ok(())
    }

    pub async fn store_verification_token(
        &self,
        email: &str,
        token: &str,
        expires_at: i64,
    ) -> Result<(), AuthErrorResponse> {
        sqlx::query("DELETE FROM email_verification_tokens WHERE email = $1")
            .bind(email)
            .execute(&self.sqlite_pool)
            .await?;
        sqlx::query(
            "INSERT INTO email_verification_tokens (token, email, expires_at) VALUES ($1, $2, $3)",
        )
        .bind(token)
        .bind(email)
        .bind(expires_at)
        .execute(&self.sqlite_pool)
        .await?;
        Ok(())
    }

    pub async fn take_verification_token(
        &self,
        token: &str,
    ) -> Result<TokenRow, AuthErrorResponse> {
        let row = sqlx::query_as::<_, TokenRow>(
            "SELECT token, email, expires_at FROM email_verification_tokens WHERE token = $1",
        )
        .bind(token)
        .fetch_optional(&self.sqlite_pool)
        .await?
        .ok_or(AuthErrorResponse::InvalidOrExpiredToken)?;

        sqlx::query("DELETE FROM email_verification_tokens WHERE token = $1")
            .bind(token)
            .execute(&self.sqlite_pool)
            .await?;

        Ok(row)
    }

    pub async fn store_reset_token(
        &self,
        email: &str,
        token: &str,
        expires_at: i64,
    ) -> Result<(), AuthErrorResponse> {
        sqlx::query("DELETE FROM password_reset_tokens WHERE email = $1")
            .bind(email)
            .execute(&self.sqlite_pool)
            .await?;
        sqlx::query(
            "INSERT INTO password_reset_tokens (token, email, expires_at) VALUES ($1, $2, $3)",
        )
        .bind(token)
        .bind(email)
        .bind(expires_at)
        .execute(&self.sqlite_pool)
        .await?;
        Ok(())
    }

    pub async fn take_reset_token(&self, token: &str) -> Result<TokenRow, AuthErrorResponse> {
        let row = sqlx::query_as::<_, TokenRow>(
            "SELECT token, email, expires_at FROM password_reset_tokens WHERE token = $1",
        )
        .bind(token)
        .fetch_optional(&self.sqlite_pool)
        .await?
        .ok_or(AuthErrorResponse::InvalidOrExpiredToken)?;

        sqlx::query("DELETE FROM password_reset_tokens WHERE token = $1")
            .bind(token)
            .execute(&self.sqlite_pool)
            .await?;

        Ok(row)
    }

    pub async fn latest_verification_token_for_email(
        &self,
        email: &str,
    ) -> Result<String, AuthErrorResponse> {
        sqlx::query_scalar::<_, String>(
            "SELECT token FROM email_verification_tokens WHERE email = $1 ORDER BY expires_at DESC LIMIT 1",
        )
        .bind(email)
        .fetch_optional(&self.sqlite_pool)
        .await?
        .ok_or(AuthErrorResponse::InvalidOrExpiredToken)
    }

    pub async fn latest_reset_token_for_email(
        &self,
        email: &str,
    ) -> Result<String, AuthErrorResponse> {
        sqlx::query_scalar::<_, String>(
            "SELECT token FROM password_reset_tokens WHERE email = $1 ORDER BY expires_at DESC LIMIT 1",
        )
        .bind(email)
        .fetch_optional(&self.sqlite_pool)
        .await?
        .ok_or(AuthErrorResponse::InvalidOrExpiredToken)
    }

    pub fn pool(&self) -> &SqlitePool { &self.sqlite_pool }
    pub async fn update_profile(&self, email: &str, update: UpdateProfile) -> Result<(), AuthErrorResponse> {
        sqlx::query("UPDATE users SET display_name=COALESCE($1,display_name), avatar_url=COALESCE($2,avatar_url), bio_friends=COALESCE($3,bio_friends), phone=COALESCE($4,phone), private_notes=COALESCE($5,private_notes), music_preferences=COALESCE($6,music_preferences), updated_at=$7 WHERE client_email=$8")
            .bind(update.display_name).bind(update.avatar_url).bind(update.bio_friends).bind(update.phone).bind(update.private_notes).bind(update.music_preferences).bind(Utc::now().timestamp()).bind(email).execute(&self.sqlite_pool).await?; Ok(())
    }
    pub async fn create_friend_request(&self, from: &str, to: &str) -> Result<(), AuthErrorResponse> {
        let from = normalize_email(from)?;
        let to = normalize_email(to)?;
        if from == to { return Err(AuthErrorResponse::BadRequest("Cannot friend yourself".into())); }
        self.get_user_by_email(&to).await?;
        sqlx::query("INSERT INTO friendships(requester_email,addressee_email,status,created_at) VALUES($1,$2,'pending',$3)").bind(&from).bind(&to).bind(Utc::now().timestamp()).execute(&self.sqlite_pool).await.map_err(|e| match e { sqlx::Error::Database(d) if d.is_unique_violation() => AuthErrorResponse::Conflict("Friend request already exists".into()), x => x.into() })?; Ok(())
    }
    pub async fn accept_friend_request(&self, accepter: &str, requester: &str) -> Result<(), AuthErrorResponse> {
        let result=sqlx::query("UPDATE friendships SET status='accepted' WHERE requester_email=$1 AND addressee_email=$2 AND status='pending'").bind(requester).bind(accepter).execute(&self.sqlite_pool).await?;
        if result.rows_affected()==0 { return Err(AuthErrorResponse::NotFound("Pending friend request not found".into())); } Ok(())
    }
    pub async fn list_friendships(&self, email: &str) -> Result<Vec<FriendshipRow>, AuthErrorResponse> { Ok(sqlx::query_as("SELECT CASE WHEN requester_email=$1 THEN addressee_email ELSE requester_email END other_email, status, CASE WHEN requester_email=$1 THEN 'outgoing' ELSE 'incoming' END direction FROM friendships WHERE requester_email=$1 OR addressee_email=$1").bind(email).fetch_all(&self.sqlite_pool).await?) }
    pub async fn are_friends(&self,a:&str,b:&str)->Result<bool,AuthErrorResponse>{ Ok(sqlx::query_scalar::<_,i64>("SELECT COUNT(*) FROM friendships WHERE status='accepted' AND ((requester_email=$1 AND addressee_email=$2) OR (requester_email=$2 AND addressee_email=$1))").bind(a).bind(b).fetch_one(&self.sqlite_pool).await?>0) }
    pub async fn insert_action_log(&self,user:Option<&str>,method:&str,path:&str,platform:Option<&str>,device:Option<&str>,version:Option<&str>)->Result<(),AuthErrorResponse>{sqlx::query("INSERT INTO action_logs VALUES($1,$2,$3,$4,$5,$6,$7,$8)").bind(Uuid::new_v4().to_string()).bind(user).bind(method).bind(path).bind(platform).bind(device).bind(version).bind(Utc::now().timestamp()).execute(&self.sqlite_pool).await?;Ok(())}
    pub async fn latest_action_log(&self)->Result<Option<ActionLogRow>,AuthErrorResponse>{Ok(sqlx::query_as("SELECT user_email,method,path,platform,device,app_version,created_at FROM action_logs ORDER BY rowid DESC LIMIT 1").fetch_optional(&self.sqlite_pool).await?)}
    pub async fn list_action_logs(&self,user_email:&str,limit:i64)->Result<Vec<ActionLogRow>,AuthErrorResponse>{Ok(sqlx::query_as("SELECT user_email,method,path,platform,device,app_version,created_at FROM action_logs WHERE user_email=$1 ORDER BY rowid DESC LIMIT $2").bind(user_email).bind(limit).fetch_all(&self.sqlite_pool).await?)}
    pub async fn create_event(&self, owner:&str,title:&str,visibility:&str,license:&str,starts:Option<i64>,ends:Option<i64>,lat:Option<f64>,lng:Option<f64>,radius:Option<f64>)->Result<EventRow,AuthErrorResponse>{let id=Uuid::new_v4().to_string();sqlx::query("INSERT INTO events VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)").bind(&id).bind(owner).bind(title).bind(visibility).bind(license).bind(starts).bind(ends).bind(lat).bind(lng).bind(radius).bind(Utc::now().timestamp()).execute(&self.sqlite_pool).await?;self.get_event(&id).await}
    pub async fn get_event(&self,id:&str)->Result<EventRow,AuthErrorResponse>{sqlx::query_as("SELECT * FROM events WHERE id=$1").bind(id).fetch_optional(&self.sqlite_pool).await?.ok_or_else(||AuthErrorResponse::NotFound("Event not found".into()))}
    pub async fn list_events_visible_to(&self,email:&str)->Result<Vec<EventRow>,AuthErrorResponse>{Ok(sqlx::query_as("SELECT DISTINCT e.* FROM events e LEFT JOIN event_invites i ON i.event_id=e.id WHERE e.visibility='public' OR e.owner_email=$1 OR i.email=$1 ORDER BY e.created_at DESC").bind(email).fetch_all(&self.sqlite_pool).await?)}
    pub async fn invite_to_event(&self,id:&str,owner:&str,email:&str)->Result<(),AuthErrorResponse>{let email=normalize_email(email)?;let e=self.get_event(id).await?;if e.owner_email!=owner{return Err(AuthErrorResponse::Forbidden("Only the owner may invite".into()))}self.get_user_by_email(&email).await?;sqlx::query("INSERT OR IGNORE INTO event_invites VALUES($1,$2)").bind(id).bind(&email).execute(&self.sqlite_pool).await?;Ok(())}
    pub async fn is_event_invited(&self,id:&str,email:&str)->Result<bool,AuthErrorResponse>{Ok(sqlx::query_scalar::<_,i64>("SELECT COUNT(*) FROM event_invites WHERE event_id=$1 AND email=$2").bind(id).bind(email).fetch_one(&self.sqlite_pool).await?>0)}
    pub async fn can_view_event(&self,email:&str,e:&EventRow)->Result<bool,AuthErrorResponse>{Ok(e.visibility=="public"||e.owner_email==email||self.is_event_invited(&e.id,email).await?)}
    pub async fn can_vote_on_event(&self,email:&str,e:&EventRow,lat:Option<f64>,lng:Option<f64>)->Result<bool,AuthErrorResponse>{if !self.can_view_event(email,e).await? {return Ok(false)} if e.license!="geo_time"{return Ok(e.license=="everyone"||e.owner_email==email||self.is_event_invited(&e.id,email).await?)} let now=Utc::now().timestamp(); if e.starts_at.is_some_and(|s|now<s)||e.ends_at.is_some_and(|x|now>x){return Ok(false)} match (e.lat,e.lng,e.radius_m,lat,lng){(Some(a),Some(b),Some(r),Some(c),Some(d))=>Ok(haversine_m(a,b,c,d)<=r),_=>Ok(false)}}
    pub async fn can_suggest_track(&self,email:&str,e:&EventRow)->Result<bool,AuthErrorResponse>{if e.owner_email==email{return Ok(true)} if !self.can_view_event(email,e).await?{return Ok(false)} match e.license.as_str(){"everyone"=>Ok(true),"invitees"=>self.is_event_invited(&e.id,email).await,"geo_time"=>Ok(true),_=>Ok(false)}}
    pub async fn suggest_track(&self,event:&str,email:&str,title:&str,artist:Option<&str>,uri:Option<&str>)->Result<TrackRow,AuthErrorResponse>{let e=self.get_event(event).await?;if !self.can_suggest_track(email,&e).await?{return Err(AuthErrorResponse::Forbidden("Cannot suggest tracks for this event".into()))}let id=Uuid::new_v4().to_string();let pos: i64=sqlx::query_scalar("SELECT COALESCE(MAX(position),-1)+1 FROM event_tracks WHERE event_id=$1").bind(event).fetch_one(&self.sqlite_pool).await?;sqlx::query("INSERT INTO event_tracks VALUES($1,$2,$3,$4,$5,$6,$7)").bind(&id).bind(event).bind(email).bind(title).bind(artist).bind(uri).bind(pos).execute(&self.sqlite_pool).await?;self.event_track(event,&id).await}
    async fn event_track(&self,event_id:&str,id:&str)->Result<TrackRow,AuthErrorResponse>{sqlx::query_as("SELECT t.id,t.title,t.artist,t.external_uri,t.position,t.suggested_by,COUNT(v.voter_email) vote_count FROM event_tracks t LEFT JOIN event_votes v ON v.track_id=t.id AND v.event_id=t.event_id WHERE t.id=$1 AND t.event_id=$2 GROUP BY t.id").bind(id).bind(event_id).fetch_optional(&self.sqlite_pool).await?.ok_or_else(||AuthErrorResponse::NotFound("Track not found".into()))}
    pub async fn list_event_playlist_with_votes(&self,id:&str)->Result<Vec<TrackRow>,AuthErrorResponse>{Ok(sqlx::query_as("SELECT t.id,t.title,t.artist,t.external_uri,t.position,t.suggested_by,COUNT(v.voter_email) vote_count FROM event_tracks t LEFT JOIN event_votes v ON v.track_id=t.id AND v.event_id=t.event_id WHERE t.event_id=$1 GROUP BY t.id ORDER BY vote_count DESC,t.position ASC").bind(id).fetch_all(&self.sqlite_pool).await?)}
    pub async fn vote_track(&self,event:&str,track:&str,email:&str)->Result<(),AuthErrorResponse>{let exists:i64=sqlx::query_scalar("SELECT COUNT(*) FROM event_tracks WHERE id=$1 AND event_id=$2").bind(track).bind(event).fetch_one(&self.sqlite_pool).await?;if exists==0{return Err(AuthErrorResponse::NotFound("Track not found in this event".into()))}sqlx::query("INSERT OR IGNORE INTO event_votes VALUES($1,$2,$3)").bind(event).bind(track).bind(email).execute(&self.sqlite_pool).await?;Ok(())}
    pub async fn unvote_track(&self,event:&str,track:&str,email:&str)->Result<(),AuthErrorResponse>{sqlx::query("DELETE FROM event_votes WHERE event_id=$1 AND track_id=$2 AND voter_email=$3").bind(event).bind(track).bind(email).execute(&self.sqlite_pool).await?;Ok(())}
    pub async fn delete_event(&self,id:&str,owner:&str)->Result<(),AuthErrorResponse>{let r=sqlx::query("DELETE FROM events WHERE id=$1 AND owner_email=$2").bind(id).bind(owner).execute(&self.sqlite_pool).await?;if r.rows_affected()==0{return Err(AuthErrorResponse::Forbidden("Only the owner may delete".into()))}sqlx::query("DELETE FROM event_tracks WHERE event_id=$1").bind(id).execute(&self.sqlite_pool).await?;Ok(())}
    pub async fn create_playlist(&self,owner:&str,title:&str,visibility:&str,license:&str)->Result<PlaylistRow,AuthErrorResponse>{let id=Uuid::new_v4().to_string();sqlx::query("INSERT INTO playlists VALUES($1,$2,$3,$4,$5,$6)").bind(&id).bind(owner).bind(title).bind(visibility).bind(license).bind(Utc::now().timestamp()).execute(&self.sqlite_pool).await?;self.get_playlist(&id).await}
    pub async fn get_playlist(&self,id:&str)->Result<PlaylistRow,AuthErrorResponse>{sqlx::query_as("SELECT * FROM playlists WHERE id=$1").bind(id).fetch_optional(&self.sqlite_pool).await?.ok_or_else(||AuthErrorResponse::NotFound("Playlist not found".into()))}
    pub async fn list_playlists_visible(&self,email:&str)->Result<Vec<PlaylistRow>,AuthErrorResponse>{Ok(sqlx::query_as("SELECT DISTINCT p.* FROM playlists p LEFT JOIN playlist_invites i ON i.playlist_id=p.id WHERE p.visibility='public' OR p.owner_email=$1 OR i.email=$1 ORDER BY p.created_at DESC").bind(email).fetch_all(&self.sqlite_pool).await?)}
    pub async fn invite_to_playlist(&self,id:&str,owner:&str,email:&str)->Result<(),AuthErrorResponse>{let email=email.trim().to_lowercase();if email.is_empty(){return Err(AuthErrorResponse::BadRequest("Email is required".into()))}if email==owner{return Err(AuthErrorResponse::BadRequest("Cannot invite yourself".into()))}if self.get_playlist(id).await?.owner_email!=owner{return Err(AuthErrorResponse::Forbidden("Only owner may invite".into()))}self.get_user_by_email(&email).await?;if self.is_playlist_invited(id,&email).await?{return Err(AuthErrorResponse::Conflict("User is already invited to this playlist".into()))}sqlx::query("INSERT INTO playlist_invites VALUES($1,$2)").bind(id).bind(&email).execute(&self.sqlite_pool).await?;Ok(())}
    pub async fn can_view_playlist(&self,email:&str,p:&PlaylistRow)->Result<bool,AuthErrorResponse>{Ok(p.visibility=="public"||p.owner_email==email||sqlx::query_scalar::<_,i64>("SELECT COUNT(*) FROM playlist_invites WHERE playlist_id=$1 AND email=$2").bind(&p.id).bind(email).fetch_one(&self.sqlite_pool).await?>0)}
    pub async fn is_playlist_invited(&self,id:&str,email:&str)->Result<bool,AuthErrorResponse>{Ok(sqlx::query_scalar::<_,i64>("SELECT COUNT(*) FROM playlist_invites WHERE playlist_id=$1 AND email=$2").bind(id).bind(email).fetch_one(&self.sqlite_pool).await?>0)}
    pub async fn can_edit_playlist(&self,email:&str,p:&PlaylistRow)->Result<bool,AuthErrorResponse>{if p.owner_email==email{return Ok(true)}if p.license!="everyone"{return self.is_playlist_invited(&p.id,email).await}self.can_view_playlist(email,p).await}
    pub async fn add_track(&self,id:&str,title:&str,artist:Option<&str>,uri:Option<&str>)->Result<PlaylistTrackRow,AuthErrorResponse>{let tid=Uuid::new_v4().to_string();let pos:i64=sqlx::query_scalar("SELECT COALESCE(MAX(position),-1)+1 FROM playlist_tracks WHERE playlist_id=$1").bind(id).fetch_one(&self.sqlite_pool).await?;sqlx::query("INSERT INTO playlist_tracks VALUES($1,$2,$3,$4,$5,$6,$7)").bind(&tid).bind(id).bind(title).bind(artist).bind(uri).bind(pos).bind(Utc::now().timestamp()).execute(&self.sqlite_pool).await?;Ok(sqlx::query_as("SELECT id,title,artist,external_uri,position,updated_at FROM playlist_tracks WHERE id=$1").bind(tid).fetch_one(&self.sqlite_pool).await?)}
    pub async fn list_playlist_tracks(&self,id:&str)->Result<Vec<PlaylistTrackRow>,AuthErrorResponse>{Ok(sqlx::query_as("SELECT id,title,artist,external_uri,position,updated_at FROM playlist_tracks WHERE playlist_id=$1 ORDER BY position").bind(id).fetch_all(&self.sqlite_pool).await?)}
    pub async fn remove_track(&self,id:&str,track:&str)->Result<(),AuthErrorResponse>{sqlx::query("DELETE FROM playlist_tracks WHERE playlist_id=$1 AND id=$2").bind(id).bind(track).execute(&self.sqlite_pool).await?;Ok(())}
    pub async fn reorder_tracks(&self,id:&str,ids:Vec<String>)->Result<(),AuthErrorResponse>{if ids.is_empty(){return Ok(());}let existing:Vec<String>=sqlx::query_scalar("SELECT id FROM playlist_tracks WHERE playlist_id=$1 ORDER BY position").bind(id).fetch_all(&self.sqlite_pool).await?;if existing.len()!=ids.len()||ids.iter().any(|track|!existing.contains(track)){return Err(AuthErrorResponse::BadRequest("Track list must include every track exactly once".into()));}let mut tx=self.sqlite_pool.begin().await?;for(i,track)in ids.iter().enumerate(){sqlx::query("UPDATE playlist_tracks SET position=$1,updated_at=$2 WHERE playlist_id=$3 AND id=$4").bind(i as i64).bind(Utc::now().timestamp()).bind(id).bind(track).execute(&mut *tx).await?;}tx.commit().await?;Ok(())}
    pub async fn delete_playlist(&self,id:&str,owner:&str)->Result<(),AuthErrorResponse>{let r=sqlx::query("DELETE FROM playlists WHERE id=$1 AND owner_email=$2").bind(id).bind(owner).execute(&self.sqlite_pool).await?;if r.rows_affected()==0{return Err(AuthErrorResponse::Forbidden("Only owner may delete".into()))}sqlx::query("DELETE FROM playlist_tracks WHERE playlist_id=$1").bind(id).execute(&self.sqlite_pool).await?;Ok(())}
    pub async fn register_device(&self,owner:&str,name:&str,platform:Option<&str>,token:Option<&str>)->Result<DeviceRow,AuthErrorResponse>{let id=Uuid::new_v4().to_string();let now=Utc::now().timestamp();sqlx::query("INSERT INTO user_devices(id,owner_email,device_name,platform,license_token,created_at) VALUES($1,$2,$3,$4,$5,$6)").bind(&id).bind(owner).bind(name).bind(platform).bind(token).bind(now).execute(&self.sqlite_pool).await?;self.get_device(&id).await}
    pub async fn list_devices_for_owner(&self,owner:&str)->Result<Vec<DeviceRow>,AuthErrorResponse>{Ok(sqlx::query_as("SELECT * FROM user_devices WHERE owner_email=$1 ORDER BY created_at DESC").bind(owner).fetch_all(&self.sqlite_pool).await?)}
    pub async fn list_devices_shared_with(&self, email: &str) -> Result<Vec<DeviceRow>, AuthErrorResponse> {
        Ok(sqlx::query_as(
            "SELECT d.* FROM user_devices d
             INNER JOIN control_grants g ON g.device_id = d.id
             WHERE g.grantee_email = $1 AND g.can_control = 1
             ORDER BY d.created_at DESC",
        )
        .bind(email)
        .fetch_all(&self.sqlite_pool)
        .await?)
    }
    pub async fn get_device(&self,id:&str)->Result<DeviceRow,AuthErrorResponse>{sqlx::query_as("SELECT * FROM user_devices WHERE id=$1").bind(id).fetch_optional(&self.sqlite_pool).await?.ok_or_else(||AuthErrorResponse::NotFound("Device not found".into()))}
    pub async fn delete_device(&self,id:&str,owner:&str)->Result<(),AuthErrorResponse>{let r=sqlx::query("DELETE FROM user_devices WHERE id=$1 AND owner_email=$2").bind(id).bind(owner).execute(&self.sqlite_pool).await?;if r.rows_affected()==0{return Err(AuthErrorResponse::Forbidden("Only owner may delete".into()))}Ok(())}
    pub async fn grant_control(&self, id: &str, owner: &str, email: &str) -> Result<(), AuthErrorResponse> {
        let email = email.trim().to_lowercase();
        if email.is_empty() {
            return Err(AuthErrorResponse::BadRequest("Email is required".into()));
        }
        if email == owner {
            return Err(AuthErrorResponse::BadRequest("Cannot grant control to yourself".into()));
        }
        if self.get_device(id).await?.owner_email != owner {
            return Err(AuthErrorResponse::Forbidden("Only owner may grant".into()));
        }
        self.get_user_by_email(&email).await?;
        sqlx::query(
            "INSERT INTO control_grants VALUES($1,$2,1,$3)
             ON CONFLICT(device_id,grantee_email) DO UPDATE SET can_control=1",
        )
        .bind(id)
        .bind(&email)
        .bind(Utc::now().timestamp())
        .execute(&self.sqlite_pool)
        .await?;
        Ok(())
    }
    pub async fn revoke_control(&self, id: &str, owner: &str, email: &str) -> Result<(), AuthErrorResponse> {
        let email = email.trim().to_lowercase();
        if self.get_device(id).await?.owner_email != owner {
            return Err(AuthErrorResponse::Forbidden("Only owner may revoke".into()));
        }
        sqlx::query("DELETE FROM control_grants WHERE device_id=$1 AND grantee_email=$2")
            .bind(id)
            .bind(&email)
            .execute(&self.sqlite_pool)
            .await?;
        Ok(())
    }
    pub async fn list_grants(&self,id:&str)->Result<Vec<GrantRow>,AuthErrorResponse>{Ok(sqlx::query_as("SELECT grantee_email,can_control,created_at FROM control_grants WHERE device_id=$1").bind(id).fetch_all(&self.sqlite_pool).await?)}
    pub async fn can_control_device(&self,id:&str,email:&str)->Result<bool,AuthErrorResponse>{let d=self.get_device(id).await?;if d.owner_email==email{return Ok(true)}Ok(sqlx::query_scalar::<_,i64>("SELECT COUNT(*) FROM control_grants WHERE device_id=$1 AND grantee_email=$2 AND can_control=1").bind(id).bind(email).fetch_one(&self.sqlite_pool).await?>0)}
    pub async fn set_device_command(&self,id:&str,action:&str,value:Option<&str>)->Result<(),AuthErrorResponse>{sqlx::query("UPDATE user_devices SET last_action=$1,last_value=$2,last_updated_at=$3 WHERE id=$4").bind(action).bind(value).bind(Utc::now().timestamp()).bind(id).execute(&self.sqlite_pool).await?;Ok(())}
    pub async fn get_device_state(&self,id:&str)->Result<DeviceRow,AuthErrorResponse>{self.get_device(id).await}
}

fn haversine_m(a:f64,b:f64,c:f64,d:f64)->f64 { let r=6_371_000.0; let x=(c-a).to_radians(); let y=(d-b).to_radians(); let h=(x/2.0).sin().powi(2)+a.to_radians().cos()*c.to_radians().cos()*(y/2.0).sin().powi(2); 2.0*r*h.sqrt().asin() }
