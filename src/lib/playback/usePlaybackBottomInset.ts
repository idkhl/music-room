import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MINI_PLAYER_HEIGHT, usePlayback } from "./PlaybackContext";

/** Total height of the fixed mini-player bar (content + home-indicator padding). */
export function miniPlayerBarHeight(safeBottomInset: number): number {
  return MINI_PLAYER_HEIGHT + Math.max(safeBottomInset, 10);
}

/** Bottom padding so scroll content clears the mini-player and system nav bar. */
export function usePlaybackBottomInset(extra = 12): number {
  const insets = useSafeAreaInsets();
  const { isBarVisible } = usePlayback();
  const safeBottom = Math.max(insets.bottom, 10);
  if (isBarVisible) {
    return miniPlayerBarHeight(insets.bottom) + extra;
  }
  return safeBottom + extra;
}
