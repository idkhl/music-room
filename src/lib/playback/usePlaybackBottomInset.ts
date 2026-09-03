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

/**
 * Space reserved on the native layout stack so screens sit above the mini-player.
 * Web uses position:fixed on the player — scroll padding handles clearance instead.
 */
export function useMiniPlayerOverlayHeight(): number {
  const insets = useSafeAreaInsets();
  const { isBarVisible } = usePlayback();
  if (!isBarVisible || Platform.OS === "web") return 0;
  return miniPlayerBarHeight(insets.bottom);
}

/**
 * Bottom padding inside scroll areas / FlatLists.
 * Web: full mini-player height (fixed overlay floats over the viewport).
 * Native: small gap only — root layout already reserves the player zone.
 */
export function useScrollBottomPadding(extra = 16): number {
  const insets = useSafeAreaInsets();
  const { isBarVisible } = usePlayback();
  const safeBottom = effectiveBottomInset(insets.bottom);
  const androidBonus = Platform.OS === "android" ? 12 : 0;
  const webBonus = Platform.OS === "web" ? 8 : 0;

  if (isBarVisible) {
    if (Platform.OS === "web") {
      return miniPlayerBarHeight(insets.bottom) + extra + webBonus;
    }
    return extra + androidBonus;
  }
  return safeBottom + extra + (Platform.OS === "web" ? 20 : 0);
}

/**
 * Margin for elements pinned to the bottom of a screen outside a ScrollView.
 */
export function useFixedBottomInset(extra = 0): number {
  const insets = useSafeAreaInsets();
  const { isBarVisible } = usePlayback();
  const safeBottom = effectiveBottomInset(insets.bottom);

  if (!isBarVisible) {
    return safeBottom + extra;
  }
  if (Platform.OS === "web") {
    return miniPlayerBarHeight(insets.bottom) + extra;
  }
  return extra;
}

/** @deprecated Use useScrollBottomPadding — kept as alias for existing imports. */
export function usePlaybackBottomInset(extra = 16): number {
  return useScrollBottomPadding(extra);
}
