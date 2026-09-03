import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as WebBrowser from "expo-web-browser";
import { Platform, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import MiniPlayer from "../components/mini_player";
import { AuthProvider } from "../lib/auth/AuthContext";
import { PlaybackProvider } from "../lib/playback/PlaybackContext";
import { useMiniPlayerOverlayHeight } from "../lib/playback/usePlaybackBottomInset";

WebBrowser.maybeCompleteAuthSession();

function AppShell() {
  const miniPlayerHeight = useMiniPlayerOverlayHeight();

  return (
    <View style={styles.appFrame}>
      <View style={[styles.stackHost, { paddingBottom: miniPlayerHeight }]}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: styles.stackContent,
          }}
        />
      </View>
      {/* Sibling outside stackHost overflow — stays glued to the phone bottom. */}
      <MiniPlayer />
    </View>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" translucent={Platform.OS === "android"} />
      <AuthProvider>
        <PlaybackProvider>
          <View style={styles.root}>
            <AppShell />
          </View>
        </PlaybackProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#08111F",
    ...Platform.select({
      web: { minHeight: "100dvh" as unknown as number, width: "100%" } as object,
      default: {},
    }),
  },
  appFrame: {
    flex: 1,
    position: "relative",
  },
  stackHost: {
    flex: 1,
    overflow: "hidden",
  },
  stackContent: {
    flex: 1,
    backgroundColor: "#08111F",
    ...Platform.select({
      web: { height: "100%", minHeight: "100dvh" } as object,
      default: {},
    }),
  },
});
