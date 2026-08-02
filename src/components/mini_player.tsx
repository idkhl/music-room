import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  MINI_PLAYER_HEIGHT,
  usePlayback,
} from "../lib/playback/PlaybackContext";

export default function MiniPlayer() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    playlistId,
    playlistTitle,
    currentTrackTitle,
    currentTrackArtist,
    isQueuePlaying,
    loadingPreviewId,
    isBarVisible,
    stopPlayback,
  } = usePlayback();

  if (!isBarVisible || !playlistId) return null;

  const subtitle = isQueuePlaying
    ? `Playlist · ${playlistTitle ?? "Lecture en cours"}`
    : (playlistTitle ?? "Playlist");

  return (
    <View
      style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}
    >
      <TouchableOpacity
        style={styles.mainTap}
        onPress={() => router.push(`/playlist/${playlistId}`)}
        activeOpacity={0.85}
      >
        <View style={styles.textBlock}>
          {loadingPreviewId ? (
            <ActivityIndicator size="small" color="#FF7A00" />
          ) : (
            <>
              <Text style={styles.trackTitle} numberOfLines={1}>
                {currentTrackTitle ?? "Chargement…"}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {currentTrackArtist ? `${currentTrackArtist} · ` : ""}
                {subtitle}
              </Text>
            </>
          )}
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.stopButton}
        onPress={() => void stopPlayback()}
        accessibilityLabel="Arrêter la lecture"
      >
        <Text style={styles.stopButtonText}>⏹</Text>
      </TouchableOpacity>
    </View>
  );
}

export { MINI_PLAYER_HEIGHT };

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: MINI_PLAYER_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingTop: 10,
    backgroundColor: "rgba(8, 17, 31, 0.96)",
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.1)",
    gap: 10,
  },
  mainTap: { flex: 1 },
  textBlock: { gap: 2, minHeight: 40, justifyContent: "center" },
  trackTitle: { color: "#F6F8FF", fontSize: 15, fontWeight: "700" },
  subtitle: { color: "#B8C1D9", fontSize: 12 },
  stopButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  stopButtonText: { color: "#F6F8FF", fontSize: 16 },
});
