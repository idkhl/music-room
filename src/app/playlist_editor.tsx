import { useRouter } from "expo-router";
import { useState } from "react";
import {
    FlatList,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

interface Track {
  id: string;
  title: string;
  artist: string;
}

export default function PlaylistEditor() {
  const router = useRouter();

  // Playlist visibility and editing permissions.
  const [isPublic, setIsPublic] = useState(true); // Public by default
  const [restrictEditing, setRestrictEditing] = useState(false); // Restrict editing to guests or not

  // Mock collaborative queue.
  const [tracks, setTracks] = useState<Track[]>([
    { id: "1", title: "Starlight", artist: "Muse" },
    { id: "2", title: "One More Time", artist: "Daft Punk" },
    { id: "3", title: "Blinding Lights", artist: "The Weeknd" },
  ]);

  const moveTrackUp = (index: number): void => {
    if (index === 0) return;
    const updatedTracks = [...tracks];
    const temp = updatedTracks[index];
    updatedTracks[index] = updatedTracks[index - 1];
    updatedTracks[index - 1] = temp;

    // Technical note: concurrency will need to be handled here via WebSockets.
    // Send the new order to the source-of-truth server.
    setTracks(updatedTracks);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>🎵 Collaborative Playlist</Text>

      {/* Visibility settings (public / private) */}
      <View style={styles.settingRow}>
        <Text style={styles.settingLabel}>
          Visibility: {isPublic ? "🌐 Public" : "🔒 Private"}
        </Text>
        <TouchableOpacity
          style={styles.toggleButton}
          onPress={() => setIsPublic(!isPublic)}
        >
          <Text style={styles.toggleButtonText}>Change</Text>
        </TouchableOpacity>
      </View>

      {/* Editing permission settings */}
      <View style={styles.settingRow}>
        <Text style={styles.settingLabel}>
          Editing rights: {restrictEditing ? "👥 Guests only" : "🌍 Everyone"}
        </Text>
        <TouchableOpacity
          style={styles.toggleButton}
          onPress={() => setRestrictEditing(!restrictEditing)}
        >
          <Text style={styles.toggleButtonText}>Edit</Text>
        </TouchableOpacity>
      </View>

      {/* Music queue */}
      <Text style={styles.sectionTitle}>Real-time queue</Text>
      <FlatList
        data={tracks}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <View style={styles.trackCard}>
            <View>
              <Text style={styles.trackTitle}>{item.title}</Text>
              <Text style={styles.trackArtist}>{item.artist}</Text>
            </View>
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.moveButton}
                onPress={() => moveTrackUp(index)}
              >
                <Text style={styles.moveButtonText}>▲ Move up</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />

      <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backButtonText}>Back to Dashboard</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#F8F9FA" },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 20, marginTop: 20 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 20,
    marginBottom: 10,
  },
  settingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFF",
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  settingLabel: { fontSize: 14, fontWeight: "600" },
  toggleButton: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  toggleButtonText: { color: "white", fontSize: 12, fontWeight: "bold" },
  trackCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFF",
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: "#28A745",
  },
  trackTitle: { fontSize: 16, fontWeight: "bold" },
  trackArtist: { fontSize: 14, color: "#6C757D" },
  actionRow: { flexDirection: "row", gap: 5 },
  moveButton: { backgroundColor: "#6C757D", padding: 8, borderRadius: 4 },
  moveButtonText: { color: "white", fontSize: 12 },
  backButton: {
    marginVertical: 20,
    padding: 15,
    alignItems: "center",
    backgroundColor: "#E9ECEF",
    borderRadius: 5,
  },
  backButtonText: { color: "#007AFF", fontWeight: "bold" },
});
