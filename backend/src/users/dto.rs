use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
#[derive(Debug, Deserialize, ToSchema)] pub struct UpdateProfileBody { pub display_name:Option<String>,pub avatar_url:Option<String>,pub bio_friends:Option<String>,pub phone:Option<String>,pub private_notes:Option<String>,pub music_preferences:Option<String> }
#[derive(Debug, Deserialize, ToSchema)] pub struct FriendRequestBody { pub email:String }
#[derive(Debug, Serialize, ToSchema)] pub struct UserResponse { pub email:String,pub display_name:Option<String>,pub avatar_url:Option<String>,pub bio_friends:Option<String>,pub phone:Option<String>,pub private_notes:Option<String>,pub music_preferences:Option<String> }
#[derive(Debug, Serialize, ToSchema)] pub struct FriendshipResponse { pub email:String,pub status:String,pub direction:String }
