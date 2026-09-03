import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MINI_PLAYER_HEIGHT, usePlayback } from "./PlaybackContext";

/** Total height of the fixed mini-player bar (content + system nav inset). */
export function miniPlayerBarHeight(safeBottomInset: number): number {
  return MINI_PLAYER_HEIGHT + safeBottomInset;
}

/** Bottom padding so scroll content clears the mini-player and system nav bar. */
export function usePlaybackBottomInset(extra = 12): number {
  const insets = useSafeAreaInsets();
  const { isBarVisible } = usePlayback();
  const safeBottom = Math.max(insets.bottom, Platform.OS === "web" ? 16 : 10);
  const webChrome = Platform.OS === "web" ? 20 : 0;

  if (isBarVisible) {
    return miniPlayerBarHeight(insets.bottom) + extra + webChrome;
  }
  return safeBottom + extra + webChrome;
}
