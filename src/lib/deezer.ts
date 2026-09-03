import { Platform } from "react-native";
import { ApiError, apiFetch } from "./api/client";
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

  if (useBackendProxy()) {
    try {
      const json = await apiFetch<{ data?: DeezerTrack[] }>(
        `/deezer/search?q=${encodeURIComponent(trimmed)}`,
        { auth: false },
      );
      return Array.isArray(json?.data) ? json.data : [];
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new Error(
        error instanceof Error ? error.message : "Impossible de contacter Deezer.",
      );
    }
  }

  const response = await fetch(
    `${DEEZER_SEARCH_URL}?q=${encodeURIComponent(trimmed)}`,
  );

  if (!response.ok) {
    throw new Error(`Deezer search failed with status ${response.status}`);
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
  if (useBackendProxy()) {
    try {
      const json = await apiFetch<{ preview?: string }>(
        `/deezer/track?id=${encodeURIComponent(trackId)}`,
        { auth: false },
      );
      return typeof json?.preview === "string" && json.preview
        ? json.preview
        : null;
    } catch {
      return null;
    }
  }

  const response = await fetch(`https://api.deezer.com/track/${trackId}`);
  if (!response.ok) return null;
  const json = await response.json();
  return typeof json?.preview === "string" && json.preview ? json.preview : null;
}
