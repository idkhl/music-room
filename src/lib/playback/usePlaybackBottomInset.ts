import { MINI_PLAYER_HEIGHT, usePlayback } from "./PlaybackContext";

/** Bottom padding so scroll content clears the global mini-player. */
export function usePlaybackBottomInset(extra = 12): number {
  const { isBarVisible } = usePlayback();
  return isBarVisible ? MINI_PLAYER_HEIGHT + extra : extra;
}
