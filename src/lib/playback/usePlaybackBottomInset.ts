import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MINI_PLAYER_HEIGHT, usePlayback } from "./PlaybackContext";

/**
 * Android often reports bottom inset = 0 even with gesture navigation.
 * Use a sensible minimum so content is not hidden under the nav bar / mini-player.
 */
export function effectiveBottomInset(rawBottom: number): number {
  if (rawBottom > 0) return rawBottom;
  if (Platform.OS === "android") return 28;
  if (Platform.OS === "web") return 16;
  return 0;
}

/** Total height of the fixed mini-player overlay (bar + home-indicator / nav padding). */
export function miniPlayerBarHeight(rawBottomInset: number): number {
  const safeBottom = effectiveBottomInset(rawBottomInset);
  return MINI_PLAYER_HEIGHT + safeBottom;
}

/** Space to reserve on the root layout so screens sit above the mini-player. */
export function useMiniPlayerOverlayHeight(): number {
  const insets = useSafeAreaInsets();
  const { isBarVisible } = usePlayback();
  if (!isBarVisible) return 0;
  return miniPlayerBarHeight(insets.bottom);
}

/**
 * Bottom padding inside scroll areas.
 * When the mini-player is visible, the root layout already reserves its height —
 * scroll content only needs a small breathing gap.
 */
export function useScrollBottomPadding(extra = 16): number {
  const insets = useSafeAreaInsets();
  const { isBarVisible } = usePlayback();
  const safeBottom = effectiveBottomInset(insets.bottom);
  const androidBonus = Platform.OS === "android" ? 12 : 0;
  const webBonus = Platform.OS === "web" ? 20 : 0;

  if (isBarVisible) {
    return extra + androidBonus;
  }
  return safeBottom + extra + webBonus;
}

/** @deprecated Use useScrollBottomPadding — kept as alias for existing imports. */
export function usePlaybackBottomInset(extra = 16): number {
  return useScrollBottomPadding(extra);
}
