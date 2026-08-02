import type { Playlist } from "../types";

/** Prefer server-computed `can_edit`; fall back for older responses. */
export function canEditPlaylist(
  playlist: Pick<Playlist, "owner_email" | "license" | "can_edit">,
  userEmail?: string,
): boolean {
  if (typeof playlist.can_edit === "boolean") {
    return playlist.can_edit;
  }
  if (!userEmail) return false;
  if (playlist.owner_email === userEmail) return true;
  return playlist.license === "everyone";
}
