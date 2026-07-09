import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

// Types for the data structures used in the dashboard.
interface Device {
  id: string;
  name: string;
  hasLicense: boolean;
}
interface Friend {
  id: string;
  name: string;
  hasControl: boolean;
}

interface PlaylistItem {
  id: string;
  name: string;
  isCollaborative: boolean;
  isPublic: boolean;
  restrictEditing: boolean;
}

export default function Dashboard() {
  const router = useRouter();

  // --- Dashboard and modal state ---
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [playlistName, setPlaylistName] = useState("");
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);

  // --- Collaborative playlist state (Playlist Editor requirement) ---
  const [isCollaborative, setIsCollaborative] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const [restrictEditing, setRestrictEditing] = useState(false);

  // --- Control and delegation state (Music Control requirement) ---
  const [devices, setDevices] = useState<Device[]>([
    { id: "dev-1", name: "Jean's iPhone 15", hasLicense: true },
    { id: "dev-2", name: "Living Room iPad", hasLicense: false },
  ]);
  const [friends, setFriends] = useState<Friend[]>([
    { id: "f-1", name: "Alice Martin", hasControl: false },
    { id: "f-2", name: "Thomas Bernard", hasControl: true },
  ]);

  // --- Settings management functions ---
  const toggleDeviceLicense = (id: string) => {
    setDevices(
      devices.map((d) =>
        d.id === id ? { ...d, hasLicense: !d.hasLicense } : d,
      ),
    );
  };

  const toggleFriendControl = (id: string) => {
    setFriends(
      friends.map((f) =>
        f.id === id ? { ...f, hasControl: !f.hasControl } : f,
      ),
    );
  };

  const handleCreatePlaylist = () => {
    const trimmedPlaylistName = playlistName.trim();

    if (!trimmedPlaylistName) {
      return;
    }

    // TODO: Send this full configuration to the backend REST API.
    console.log("Creating playlist with full configuration:", {
      playlistName: trimmedPlaylistName,
      isCollaborative,
      isPublic,
      restrictEditing,
      devicesWithLicense: devices.filter((d) => d.hasLicense),
      friendsWithControl: friends.filter((f) => f.hasControl),
    });

    setPlaylists((currentPlaylists) => [
      {
        id: `${Date.now()}`,
        name: trimmedPlaylistName,
        isCollaborative,
        isPublic,
        restrictEditing,
      },
      ...currentPlaylists,
    ]);

    // Reset and close the modal.
    setIsCreateModalOpen(false);
    setPlaylistName("");
    setIsCollaborative(false);
    setIsPublic(true);
    setRestrictEditing(false);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View style={styles.header}>
          <Text style={styles.title}>Dashboard</Text>
          <Text style={styles.subtitle}>Welcome to your Music Room</Text>
        </View>

        {/* Primary action: create a playlist */}
        <TouchableOpacity
          style={styles.createButton}
          onPress={() => setIsCreateModalOpen(true)}
        >
          <Text style={styles.createButtonText}>✨ Create a playlist</Text>
        </TouchableOpacity>

        <View style={styles.playlistsSection}>
          <Text style={styles.sectionTitle}>Created playlists</Text>
          {playlists.length === 0 ? (
            <Text style={styles.emptyStateText}>
              Your created playlists will appear here.
            </Text>
          ) : (
            playlists.map((playlist) => (
              <View key={playlist.id} style={styles.playlistCard}>
                <Text style={styles.playlistTitle}>{playlist.name}</Text>
                <Text style={styles.playlistMeta}>
                  {playlist.isCollaborative ? "Collaborative" : "Solo"}
                  {" • "}
                  {playlist.isPublic ? "Public" : "Private"}
                  {" • "}
                  {playlist.restrictEditing ? "Guests only" : "Open editing"}
                </Text>
              </View>
            ))
          )}
        </View>

        {/* Remaining dashboard actions: profile and sign out */}
        <View style={styles.secondaryMenu}>
          <TouchableOpacity
            style={styles.card}
            onPress={() => router.push("/profile")}
          >
            <Text style={styles.cardTitle}>👤 My Profile & Preferences</Text>
            <Text style={styles.cardDescription}>
              Manage your private and public information and your music tastes.
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={() => router.replace("/")}
        >
          <Text style={styles.logoutText}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* =======================================================
          Playlist configuration modal (all in one)
          ======================================================= */}
      <Modal
        visible={isCreateModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsCreateModalOpen(false)}
      >
        <ScrollView contentContainerStyle={styles.modalContainer}>
          <Text style={styles.modalTitle}>New Playlist</Text>

          {/* Playlist name */}
          <TextInput
            style={styles.input}
            placeholder="Your playlist name..."
            value={playlistName}
            onChangeText={setPlaylistName}
          />

          {/* Enable collaborative mode */}
          <View style={styles.switchRow}>
            <Text style={styles.settingLabel}>
              🤝 Enable collaborative mode
            </Text>
            <Switch
              value={isCollaborative}
              onValueChange={setIsCollaborative}
            />
          </View>

          {/* Collaborative settings shown only when enabled */}
          {isCollaborative && (
            <View style={styles.sectionBox}>
              <Text style={styles.sectionSubtitle}>
                Collaborative Playlist Options
              </Text>

              <View style={styles.switchRow}>
                <Text style={styles.subSettingLabel}>
                  Visibility: {isPublic ? "🌐 Public" : "🔒 Private"}
                </Text>
                <Switch value={isPublic} onValueChange={setIsPublic} />
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.subSettingLabel}>
                  Editing rights:{" "}
                  {restrictEditing ? "👥 Guests" : "🌍 Everyone"}
                </Text>
                <Switch
                  value={restrictEditing}
                  onValueChange={setRestrictEditing}
                />
              </View>
            </View>
          )}

          {/* Control and delegation settings */}
          <View style={styles.sectionBox}>
            <Text style={styles.sectionSubtitle}>
              Control & License Settings
            </Text>

            {/* Device license management */}
            <Text style={styles.listHeader}>Device licenses:</Text>
            {devices.map((device) => (
              <View key={device.id} style={styles.listItem}>
                <Text style={styles.itemText}>{device.name}</Text>
                <TouchableOpacity
                  style={[
                    styles.badge,
                    device.hasLicense
                      ? styles.badgeActive
                      : styles.badgeInactive,
                  ]}
                  onPress={() => toggleDeviceLicense(device.id)}
                >
                  <Text style={styles.badgeText}>
                    {device.hasLicense ? "Enabled" : "Disabled"}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}

            {/* Delegate to friends */}
            <Text style={styles.listHeader}>Delegate control to friends:</Text>
            {friends.map((friend) => (
              <View key={friend.id} style={styles.listItem}>
                <Text style={styles.itemText}>{friend.name}</Text>
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    friend.hasControl ? styles.btnDanger : styles.btnPrimary,
                  ]}
                  onPress={() => toggleFriendControl(friend.id)}
                >
                  <Text style={styles.badgeText}>
                    {friend.hasControl ? "Revoke" : "Delegate"}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>

          {/* Form action buttons */}
          <TouchableOpacity
            style={styles.submitButton}
            onPress={handleCreatePlaylist}
          >
            <Text style={styles.submitButtonText}>
              Confirm and start the radio
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => setIsCreateModalOpen(false)}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  scrollContainer: {
    flexGrow: 1,
    padding: 20,
    justifyContent: "space-between",
  },
  header: { marginTop: 40, marginBottom: 20 },
  title: { fontSize: 28, fontWeight: "bold", color: "#212529" },
  subtitle: { fontSize: 16, color: "#6C757D", marginTop: 5 },

  createButton: {
    backgroundColor: "#007AFF",
    padding: 20,
    borderRadius: 12,
    alignItems: "center",
    marginVertical: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 5,
    elevation: 4,
  },
  createButtonText: { color: "white", fontSize: 18, fontWeight: "bold" },

  playlistsSection: {
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#212529",
    marginBottom: 10,
  },
  emptyStateText: {
    color: "#6C757D",
    fontSize: 14,
    marginBottom: 8,
  },
  playlistCard: {
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E9ECEF",
    marginBottom: 10,
  },
  playlistTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#212529",
    marginBottom: 4,
  },
  playlistMeta: {
    fontSize: 13,
    color: "#6C757D",
  },

  secondaryMenu: { flex: 1, marginTop: 10 },
  card: {
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E9ECEF",
    borderLeftWidth: 5,
    borderLeftColor: "#6C757D",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#212529",
    marginBottom: 5,
  },
  cardDescription: { fontSize: 13, color: "#495057" },

  logoutButton: {
    borderColor: "#DC3545",
    borderWidth: 1,
    padding: 15,
    borderRadius: 5,
    alignItems: "center",
    marginTop: 30,
  },
  logoutText: { color: "#DC3545", fontWeight: "bold" },

  modalContainer: { padding: 20, backgroundColor: "#FFF", flexGrow: 1 },
  modalTitle: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 20,
    color: "#212529",
    textAlign: "center",
  },
  input: {
    borderWidth: 1,
    borderColor: "#CED4DA",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 20,
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 10,
  },
  settingLabel: { fontSize: 16, fontWeight: "bold", color: "#212529" },
  subSettingLabel: { fontSize: 14, color: "#495057" },

  sectionBox: {
    backgroundColor: "#F8F9FA",
    padding: 15,
    borderRadius: 8,
    marginVertical: 10,
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  sectionSubtitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#007AFF",
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#E9ECEF",
    paddingBottom: 5,
  },

  listHeader: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#6C757D",
    marginTop: 15,
    marginBottom: 5,
  },
  listItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E9ECEF",
  },
  itemText: { fontSize: 14, color: "#212529" },

  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 4 },
  badgeActive: { backgroundColor: "#28A745" },
  badgeInactive: { backgroundColor: "#DC3545" },
  badgeText: { color: "white", fontSize: 11, fontWeight: "bold" },

  actionBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 4 },
  btnPrimary: { backgroundColor: "#007AFF" },
  btnDanger: { backgroundColor: "#6C757D" },

  submitButton: {
    backgroundColor: "#28A745",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 30,
  },
  submitButtonText: { color: "white", fontSize: 16, fontWeight: "bold" },
  cancelButton: { padding: 15, alignItems: "center", marginTop: 10 },
  cancelButtonText: { color: "#6C757D", fontWeight: "600" },
});
