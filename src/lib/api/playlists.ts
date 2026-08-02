import { apiFetch } from "./client";
import type { MessageResponse, Playlist, PlaylistTrack } from "../types";

export function listPlaylists(): Promise<Playlist[]> {
  return apiFetch<Playlist[]>("/playlists");
}

export function createPlaylist(
  title: string,
  visibility: "public" | "private",
  license: "everyone" | "invited",
): Promise<Playlist> {
  return apiFetch<Playlist>("/playlists", {
    method: "POST",
    body: { title, visibility, license },
  });
}

export function getPlaylist(id: string): Promise<Playlist> {
  return apiFetch<Playlist>(`/playlists/${id}`);
}

export function deletePlaylist(id: string): Promise<MessageResponse> {
  return apiFetch<MessageResponse>(`/playlists/${id}`, { method: "DELETE" });
}

export function invitePlaylist(
  id: string,
  email: string,
): Promise<MessageResponse> {
  return apiFetch<MessageResponse>(`/playlists/${id}/invite`, {
    method: "POST",
    body: { email },
  });
}

export function listPlaylistTracks(id: string): Promise<PlaylistTrack[]> {
  return apiFetch<PlaylistTrack[]>(`/playlists/${id}/tracks`);
}

export function addPlaylistTrack(
  id: string,
  track: { title: string; artist?: string | null; external_uri?: string | null },
): Promise<PlaylistTrack> {
  return apiFetch<PlaylistTrack>(`/playlists/${id}/tracks`, {
    method: "POST",
    body: {
      title: track.title,
      artist: track.artist ?? null,
      external_uri: track.external_uri ?? null,
    },
  });
}

export function removePlaylistTrack(
  id: string,
  trackId: string,
): Promise<MessageResponse> {
  return apiFetch<MessageResponse>(`/playlists/${id}/tracks/${trackId}`, {
    method: "DELETE",
  });
}

export function reorderPlaylistTracks(
  id: string,
  trackIds: string[],
): Promise<MessageResponse> {
  return apiFetch<MessageResponse>(`/playlists/${id}/tracks/reorder`, {
    method: "PUT",
    body: { track_ids: trackIds },
  });
}
