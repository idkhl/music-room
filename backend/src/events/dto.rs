use serde::{Deserialize,Serialize}; use utoipa::ToSchema;
#[derive(Deserialize,ToSchema)] pub struct CreateEventBody{pub title:String,pub visibility:Option<String>,pub license:Option<String>,pub starts_at:Option<i64>,pub ends_at:Option<i64>,pub lat:Option<f64>,pub lng:Option<f64>,pub radius_m:Option<f64>}
#[derive(Deserialize,ToSchema)] pub struct InviteBody{pub email:String}
#[derive(Deserialize,ToSchema)] pub struct TrackBody{pub title:String,pub artist:Option<String>,pub external_uri:Option<String>}
#[derive(Deserialize,ToSchema)] pub struct LocationBody{pub lat:Option<f64>,pub lng:Option<f64>}
#[derive(Serialize,ToSchema)] pub struct EventResponse{pub id:String,pub owner_email:String,pub title:String,pub visibility:String,pub license:String,pub starts_at:Option<i64>,pub ends_at:Option<i64>,pub lat:Option<f64>,pub lng:Option<f64>,pub radius_m:Option<f64>}
#[derive(Serialize,ToSchema)] pub struct TrackResponse{pub id:String,pub title:String,pub artist:Option<String>,pub external_uri:Option<String>,pub position:i64,pub suggested_by:Option<String>,pub vote_count:i64}
