import { Platform, useWindowDimensions } from "react-native";

/** Compact phones — especially Android with large system bars or font scaling. */
export function useCompactLayout(): boolean {
  const { height, width, fontScale } = useWindowDimensions();
  const shortSide = Math.min(height, width);
  if (Platform.OS === "android") {
    return height < 820 || shortSide < 380 || fontScale > 1.08;
  }
  return height < 740 || shortSide < 360;
}

export function scaleFontSize(base: number, compact: boolean, factor = 0.88): number {
  return compact ? Math.round(base * factor) : base;
}

export function scrollBottomExtra(compact: boolean, base = 16): number {
  return compact ? base + 12 : base;
}
