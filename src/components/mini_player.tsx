import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  MINI_PLAYER_HEIGHT,
  usePlayback,
} from "../lib/playback/PlaybackContext";

export default function MiniPlayer() {
  const router = useRouter();
  const {
    playlistId,
    playlistTitle,
    currentTrackTitle,
    currentTrackArtist,
    isQueuePlaying,
    isPaused,
    loadingPreviewId,
    isBarVisible,
    togglePause,
    skipToPrevious,
    skipToNext,
    stopPlayback,
  } = usePlayback();

  if (!isBarVisible || !playlistId) return null;

  const subtitle = isQueuePlaying
    ? `Playlist · ${playlistTitle ?? "Lecture en cours"}`
    : (playlistTitle ?? "Playlist");

  const isPlayingNow = !isPaused && !loadingPreviewId;

  return (
    <View
      style={styles.shell}
      pointerEvents="box-none"
      collapsable={false}
    >
      <SafeAreaView edges={["bottom"]} style={styles.wrapper}>
        <View style={styles.accentBar} />

        <View style={styles.container}>
          <TouchableOpacity
            style={styles.mainTap}
            onPress={() => router.push(`/playlist/${playlistId}`)}
            activeOpacity={0.85}
          >
            <View style={[styles.artwork, isPlayingNow && styles.artworkActive]}>
              {loadingPreviewId ? (
                <ActivityIndicator size="small" color="#FF7A00" />
              ) : (
                <Text style={styles.artworkIcon}>{isPaused ? "⏸" : "♫"}</Text>
              )}
            </View>

            <View style={styles.textBlock}>
              <View style={styles.titleRow}>
                <Text style={styles.nowPlayingBadge}>En lecture</Text>
              </View>
              <Text style={styles.trackTitle} numberOfLines={1}>
                {currentTrackTitle ?? "Chargement…"}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {currentTrackArtist ? `${currentTrackArtist} · ` : ""}
                {subtitle}
                {isPaused ? " · En pause" : ""}
              </Text>
            </View>
          </TouchableOpacity>

          <View style={styles.controls}>
            <TouchableOpacity
              style={styles.controlButton}
              onPress={() => void skipToPrevious()}
              disabled={!!loadingPreviewId}
              accessibilityLabel="Morceau précédent"
            >
              <Text style={styles.controlButtonText}>⏮</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.controlButton, styles.playButton]}
              onPress={() => void togglePause()}
              disabled={!!loadingPreviewId}
              accessibilityLabel={isPaused ? "Reprendre" : "Pause"}
            >
              <Text style={styles.playButtonText}>{isPaused ? "▶" : "⏸"}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.controlButton}
              onPress={() => void skipToNext()}
              disabled={!!loadingPreviewId}
              accessibilityLabel="Morceau suivant"
            >
              <Text style={styles.controlButtonText}>⏭</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.stopButton}
              onPress={() => void stopPlayback()}
              accessibilityLabel="Arrêter la lecture"
            >
              <Text style={styles.stopButtonText}>⏹</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

export { MINI_PLAYER_HEIGHT };

const styles = StyleSheet.create({
  shell: {
    ...Platform.select({
      web: {
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
      } as object,
      default: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
      },
    }),
    width: "100%",
    maxWidth: "100%",
    overflow: "hidden",
    zIndex: 1000,
    elevation: 24,
  },
  wrapper: {
    overflow: "hidden",
    backgroundColor: "#101B30",
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 122, 0, 0.45)",
    ...Platform.select({
      ios: {
        shadowColor: "#FF7A00",
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.35,
        shadowRadius: 12,
      },
      android: {
        elevation: 16,
      },
      default: {},
    }),
  },
  accentBar: {
    height: 3,
    backgroundColor: "#FF7A00",
  },
  container: {
    minHeight: MINI_PLAYER_HEIGHT - 3,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 8,
  },
  mainTap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 0,
  },
  artwork: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: "rgba(255, 122, 0, 0.15)",
    borderWidth: 1,
    borderColor: "rgba(255, 122, 0, 0.25)",
    justifyContent: "center",
    alignItems: "center",
  },
  artworkActive: {
    backgroundColor: "rgba(255, 122, 0, 0.28)",
    borderColor: "rgba(255, 122, 0, 0.55)",
  },
  artworkIcon: { color: "#FF7A00", fontSize: 20, fontWeight: "800" },
  textBlock: { flex: 1, gap: 2, minWidth: 0 },
  titleRow: { flexDirection: "row", alignItems: "center" },
  nowPlayingBadge: {
    color: "#FF7A00",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  trackTitle: { color: "#F6F8FF", fontSize: Platform.OS === "android" ? 14 : 16, fontWeight: "800" },
  subtitle: { color: "#B8C1D9", fontSize: Platform.OS === "android" ? 11 : 12 },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    gap: Platform.OS === "android" ? 4 : 6,
    flexShrink: 0,
  },
  controlButton: {
    width: Platform.OS === "android" ? 32 : 38,
    height: Platform.OS === "android" ? 32 : 38,
    borderRadius: Platform.OS === "android" ? 16 : 19,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    justifyContent: "center",
    alignItems: "center",
  },
  controlButtonText: { color: "#F6F8FF", fontSize: 15 },
  playButton: {
    width: Platform.OS === "android" ? 36 : 44,
    height: Platform.OS === "android" ? 36 : 44,
    borderRadius: Platform.OS === "android" ? 18 : 22,
    backgroundColor: "#FF7A00",
  },
  playButtonText: { color: "#08111F", fontSize: 18, fontWeight: "900" },
  stopButton: {
    width: Platform.OS === "android" ? 32 : 38,
    height: Platform.OS === "android" ? 32 : 38,
    borderRadius: Platform.OS === "android" ? 16 : 19,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    justifyContent: "center",
    alignItems: "center",
  },
  stopButtonText: { color: "#B8C1D9", fontSize: 15 },
});
