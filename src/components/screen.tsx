import { ReactNode } from "react";
import { StyleProp, StyleSheet, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type ScreenProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  centered?: boolean;
};

/**
 * Root screen wrapper with top/side safe areas (iOS notch, Android status bar).
 * Bottom inset is handled per ScrollView via usePlaybackBottomInset().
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
  screen: { flex: 1, backgroundColor: "#08111F" },
  centered: { alignItems: "center", justifyContent: "center" },
});
