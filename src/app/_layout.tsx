import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as WebBrowser from "expo-web-browser";
import { View } from "react-native";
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
          <View style={{ flex: 1 }}>
            <Stack screenOptions={{ headerShown: false }} />
            <MiniPlayer />
          </View>
        </PlaybackProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
