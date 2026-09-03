import { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";

type ScreenBodyProps = {
  children: ReactNode;
  /** Wrap in KeyboardAvoidingView for forms. */
  keyboard?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Fills remaining space below ScreenHeader inside a Screen. */
export default function ScreenBody({ children, keyboard = false, style }: ScreenBodyProps) {
  if (keyboard) {
    return (
      <KeyboardAvoidingView
        style={[styles.flex, style]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {children}
      </KeyboardAvoidingView>
    );
  }
  return <View style={[styles.flex, style]}>{children}</View>;
}

export const flexFill = StyleSheet.create({ fill: { flex: 1 } }).fill;

const styles = StyleSheet.create({
  flex: { flex: 1, overflow: "hidden" },
});
