import { useWindowDimensions } from "react-native";

/** Short phone screens (SE, small Android, mobile browser chrome). */
export function useCompactLayout(): boolean {
  const { height, width } = useWindowDimensions();
  return height < 740 || width < 360;
}

export function scaleFontSize(base: number, compact: boolean, factor = 0.88): number {
  return compact ? Math.round(base * factor) : base;
}
