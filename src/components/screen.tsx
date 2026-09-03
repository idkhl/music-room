import { ReactNode } from "react";
import { Platform, StyleProp, StyleSheet, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type ScreenProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  centered?: boolean;
};

/**
 * Root screen wrapper with top/side safe areas (iOS notch, Android status bar).
 * Bottom inset is handled globally in _layout (mini-player reserve) and per ScrollView via useScrollBottomPadding().
 */
export default function Screen({ children, style, centered }: ScreenProps) {
  return (
    <SafeAreaView
      style={[styles.screen, centered && styles.centered, style]}
      edges={["top", "left", "right"]}
    >
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#08111F",
    overflow: "hidden",
    ...Platform.select({
      web: { height: "100%", minHeight: "100dvh", width: "100%" } as object,
      default: {},
    }),
  },
  centered: { alignItems: "center", justifyContent: "center" },
});
