// Mirrors the DTOs exposed by the Axum backend (see backend/src/**/dto.rs).

export interface AccessTokenResponse {
  access_token: string;
  token_type: string;
}

export interface MessageResponse {
  message: string;
}

export interface UserMe {
  email: string;
  email_verified: boolean;
  has_password: boolean;
  google_linked: boolean;
  display_name: string | null;
  avatar_url: string | null;
  bio_friends: string | null;
  phone: string | null;
  private_notes: string | null;
  music_preferences: string | null;
}

export interface UserProfile {
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  bio_friends: string | null;
  phone: string | null;
  private_notes: string | null;
  music_preferences: string | null;
}

export interface UpdateProfileInput {
  display_name?: string;
  avatar_url?: string;
  bio_friends?: string;
  phone?: string;
  private_notes?: string;
  music_preferences?: string;
}

export interface Friendship {
  email: string;
  status: "pending" | "accepted" | string;
  direction: "incoming" | "outgoing";
}

export type PlaylistVisibility = "public" | "private";
export type PlaylistLicense = "everyone" | "invited";

export interface Playlist {
  id: string;
  owner_email: string;
  title: string;
  visibility: string;
  license: string;
  can_edit: boolean;
}

export interface PlaylistTrack {
  id: string;
  title: string;
  artist: string | null;
  external_uri: string | null;
  position: number;
}

export interface Device {
  id: string;
  owner_email: string;
  device_name: string;
  platform: string | null;
  last_action: string | null;
  last_value: string | null;
  last_updated_at: number | null;
}

export interface Grant {
  email: string;
  can_control: boolean;
}

export interface ActionLog {
  method: string;
  path: string;
  platform: string | null;
  device: string | null;
  app_version: string | null;
  created_at: number | null;
}

export interface DeezerTrack {
  id: number;
  title: string;
  artist: { name: string };
  album: { cover_small: string };
  preview?: string;
}
