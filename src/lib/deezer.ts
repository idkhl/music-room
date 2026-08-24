import { Platform } from "react-native";
import { getActiveApiBaseUrl } from "./api/client";
import type { DeezerTrack } from "./types";

const DEEZER_SEARCH_URL = "https://api.deezer.com/search";

/** On web, browsers block direct Deezer calls (no CORS). Use our backend proxy. */
function useBackendProxy(): boolean {
  return Platform.OS === "web";
}

export async function searchDeezerTracks(
  query: string,
): Promise<DeezerTrack[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const url = useBackendProxy()
    ? `${await getActiveApiBaseUrl()}/deezer/search?q=${encodeURIComponent(trimmed)}`
    : `${DEEZER_SEARCH_URL}?q=${encodeURIComponent(trimmed)}`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      useBackendProxy()
        ? `Search failed (${response.status}). Is the backend running?`
        : `Deezer search failed with status ${response.status}`,
    );
  }

  const json = await response.json();
  return Array.isArray(json?.data) ? (json.data as DeezerTrack[]) : [];
}

export function deezerTrackExternalUri(track: DeezerTrack): string {
  return `https://www.deezer.com/track/${track.id}`;
}

const DEEZER_TRACK_URI_RE = /deezer\.com\/track\/(\d+)/i;

export function parseDeezerTrackId(externalUri: string): string | null {
  const match = externalUri.match(DEEZER_TRACK_URI_RE);
  return match ? match[1] : null;
}

export async function fetchDeezerPreviewUrl(
  trackId: string,
): Promise<string | null> {
  const url = useBackendProxy()
    ? `${await getActiveApiBaseUrl()}/deezer/track?id=${encodeURIComponent(trackId)}`
    : `https://api.deezer.com/track/${trackId}`;

  const response = await fetch(url);
  if (!response.ok) return null;
  const json = await response.json();
  return typeof json?.preview === "string" && json.preview ? json.preview : null;
}
