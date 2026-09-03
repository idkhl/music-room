import { forwardRef } from "react";
import { Platform, ScrollView, ScrollViewProps, StyleSheet } from "react-native";
import { useScrollBottomPadding } from "../lib/playback/usePlaybackBottomInset";

type ScreenScrollViewProps = ScrollViewProps & {
  /** Extra space below the last item. */
  bottomExtra?: number;
  bottomPadding?: number;
};

const ScreenScrollView = forwardRef<ScrollView, ScreenScrollViewProps>(
  function ScreenScrollView(
    { contentContainerStyle, bottomExtra = 16, bottomPadding, style, ...props },
    ref,
  ) {
    const paddingBottom = bottomPadding ?? useScrollBottomPadding(bottomExtra);

    return (
      <ScrollView
        ref={ref}
        style={[styles.flex, Platform.OS === "web" && styles.webScroll, style]}
        contentContainerStyle={[styles.content, contentContainerStyle, { paddingBottom }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        nestedScrollEnabled
        overScrollMode="always"
        {...props}
      />
    );
  },
);

export default ScreenScrollView;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  webScroll: Platform.select({
    web: { height: "100%", overflow: "scroll" } as object,
    default: {},
  }),
  content: {
    paddingTop: 0,
  },
});
