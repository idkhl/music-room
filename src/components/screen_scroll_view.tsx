import { forwardRef } from "react";
import { ScrollView, ScrollViewProps, StyleSheet } from "react-native";
import { usePlaybackBottomInset } from "../lib/playback/usePlaybackBottomInset";

type ScreenScrollViewProps = ScrollViewProps & {
  /** Extra space above the mini-player / nav bar. */
  bottomExtra?: number;
  /** Set explicitly to skip auto bottom padding (e.g. nested scroll). */
  bottomPadding?: number;
};

const ScreenScrollView = forwardRef<ScrollView, ScreenScrollViewProps>(
  function ScreenScrollView(
    { contentContainerStyle, bottomExtra = 12, bottomPadding, style, ...props },
    ref,
  ) {
    const bottomInset = usePlaybackBottomInset(bottomExtra);
    const paddingBottom = bottomPadding ?? bottomInset;

    return (
      <ScrollView
        ref={ref}
        style={[styles.flex, style]}
        contentContainerStyle={[styles.content, contentContainerStyle, { paddingBottom }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        {...props}
      />
    );
  },
);

export default ScreenScrollView;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1 },
});
