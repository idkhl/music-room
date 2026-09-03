import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as WebBrowser from "expo-web-browser";
import { Platform, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import MiniPlayer from "../components/mini_player";
import { AuthProvider } from "../lib/auth/AuthContext";
import { PlaybackProvider } from "../lib/playback/PlaybackContext";

// Lets the Google Sign-In browser popup/tab close itself and hand the
// id_token back to the app once Google redirects here (web + Expo Go).
WebBrowser.maybeCompleteAuthSession();

export default function Layout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AuthProvider>
        <PlaybackProvider>
          <View style={styles.root}>
            <View style={styles.stackHost}>
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: styles.stackContent,
                }}
              />
            </View>
            <MiniPlayer />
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
    overflow: "hidden",
    ...Platform.select({
      web: { minHeight: "100vh" as unknown as number },
      default: {},
    }),
  },
  stackHost: {
    flex: 1,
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
