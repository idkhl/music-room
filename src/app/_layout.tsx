import { Stack } from "expo-router";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import MiniPlayer from "../components/mini_player";
import { AuthProvider } from "../lib/auth/AuthContext";
import { PlaybackProvider } from "../lib/playback/PlaybackContext";

export default function Layout() {
  return (
    <SafeAreaProvider>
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
