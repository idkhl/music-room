import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import DeezerSearchModal from "../components/deezer_box";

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

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [playlistName, setPlaylistName] = useState("");
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);

  const [isCollaborative, setIsCollaborative] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const [restrictEditing, setRestrictEditing] = useState(false);

  useEffect(() => {
    const fetchPlaylists = async () => {
      try {
        const BACKEND_URL =
          process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000";
        const response = await fetch(`${BACKEND_URL}/api/playlists`, {
          headers: {
            'ngrok-skip-browser-warning': 'true'
          }
        });

        if (response.ok) {
          const data = await response.json();
          setPlaylists(data);
        }
      } catch (error) {
        console.error("Erreur de chargement des playlists :", error);
      }
    };

    fetchPlaylists();
  }, []);

  const [devices, setDevices] = useState<Device[]>([
    { id: "dev-1", name: "Jean's iPhone 15", hasLicense: true },
    { id: "dev-2", name: "Living Room iPad", hasLicense: false },
  ]);
  const [friends, setFriends] = useState<Friend[]>([
    { id: "f-1", name: "Alice Martin", hasControl: false },
    { id: "f-2", name: "Thomas Bernard", hasControl: true },
  ]);

  // États pour Deezer
  const [isDeezerModalOpen, setIsDeezerModalOpen] = useState(false);
  const [playlistTracks, setPlaylistTracks] = useState<any[]>([]);

  // ÉTAPE 1 : Valider le nom et passer à la sélection musicale
  const handleProceedToDeezer = () => {
    const trimmedPlaylistName = playlistName.trim();
    if (!trimmedPlaylistName) {
      alert("Veuillez entrer un nom pour la playlist");
      return;
    }
    setIsCreateModalOpen(false);
    setIsDeezerModalOpen(true);
  };

  // ÉTAPE 2 : Récupérer les sons de Deezer, créer la playlist et tout réinitialiser
  const finalizePlaylist = async (selectedTracks: any[]) => {
    const trimmedPlaylistName = playlistName.trim();
    setPlaylistTracks(selectedTracks);

    const playlistData = {
      playlistName: trimmedPlaylistName,
      isCollaborative,
      isPublic,
      restrictEditing,
      devicesWithLicense: devices.filter((device) => device.hasLicense),
      friendsWithControl: friends.filter((friend) => friend.hasControl),
      tracks: selectedTracks,
    };

    console.log("Envoi de la playlist au backend...", playlistData);

    try {
      const BACKEND_URL =
        process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000";

      const response = await fetch(`${BACKEND_URL}/api/playlists`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true'
        },
        body: JSON.stringify(playlistData),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`${response.status} : ${errorText}`);
      }

      const result = await response.json();
      console.log("✅ Réponse du serveur :", result);

      // On utilise le VRAI ID généré par PostgreSQL
      setPlaylists((currentPlaylists) => [
        {
          id: result.id,
          name: trimmedPlaylistName,
          isCollaborative,
          isPublic,
          restrictEditing,
        },
        ...currentPlaylists,
      ]);

      // Fermeture de la modale et réinitialisation
      setIsDeezerModalOpen(false);
      setPlaylistName("");
      setIsCollaborative(false);
      setIsPublic(true);
      setRestrictEditing(false);
    } catch (error: any) {
      console.error("Erreur lors de la création de la playlist :", error);
      // L'alerte affichera exactement pourquoi le backend refuse la création
      alert(`Échec de la création : ${error.message}`);
    }
  };

  const toggleDeviceLicense = (id: string) => {
    setDevices((currentDevices) =>
      currentDevices.map((device) =>
        device.id === id
          ? { ...device, hasLicense: !device.hasLicense }
          : device,
      ),
    );
  };

  const toggleFriendControl = (id: string) => {
    setFriends((currentFriends) =>
      currentFriends.map((friend) =>
        friend.id === id
          ? { ...friend, hasControl: !friend.hasControl }
          : friend,
      ),
    );
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topGlow} />
      <View style={styles.bottomGlow} />

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerCard}>
          <Text style={styles.kicker}>Dashboard</Text>
          <Text style={styles.title}>Your music control center</Text>
          <Text style={styles.subtitle}>
            Create playlists, manage collaborators, and keep your listening vibe
            dialed in.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => setIsCreateModalOpen(true)}
        >
          <Text style={styles.primaryButtonText}>✨ Create a playlist</Text>
        </TouchableOpacity>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Created playlists</Text>
            <Text style={styles.helperText}>{playlists.length}</Text>
          </View>

          {playlists.length === 0 ? (
            <Text style={styles.emptyStateText}>
              Your created playlists will appear here.
            </Text>
          ) : (
            playlists.map((playlist) => (
              <TouchableOpacity
                key={playlist.id}
                style={styles.playlistCard}
                onPress={() => router.push(`/playlist/${playlist.id}`)}
              >
                <Text style={styles.playlistTitle}>{playlist.name}</Text>
                <Text style={styles.playlistMeta}>
                  {playlist.isCollaborative ? "Collaborative" : "Solo"}
                  {" • "}
                  {playlist.isPublic ? "Public" : "Private"}
                  {" • "}
                  {playlist.restrictEditing ? "Guests only" : "Open editing"}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Quick actions</Text>
          <TouchableOpacity
            style={styles.linkCard}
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

      {/* MODALE DE CONFIGURATION */}
      <Modal
        visible={isCreateModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsCreateModalOpen(false)}
      >
        <SafeAreaView style={styles.modalScreen}>
          <ScrollView
            contentContainerStyle={styles.modalContainer}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.modalTitle}>Create a new playlist</Text>

            <TextInput
              style={styles.input}
              placeholder="Your playlist name..."
              placeholderTextColor="#8C92A4"
              value={playlistName}
              onChangeText={setPlaylistName}
            />

            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Collaboration</Text>
              <View style={styles.switchRow}>
                <Text style={styles.settingLabel}>
                  🤝 Enable collaborative mode
                </Text>
                <Switch
                  value={isCollaborative}
                  onValueChange={setIsCollaborative}
                  trackColor={{ false: "#4A5568", true: "#F7A21A" }}
                  thumbColor={isCollaborative ? "#FFFFFF" : "#D8DEF3"}
                />
              </View>
            </View>

            {isCollaborative && (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionLabel}>Playlist visibility</Text>

                <View style={styles.switchRow}>
                  <Text style={styles.settingLabel}>
                    Visibility: {isPublic ? "🌐 Public" : "🔒 Private"}
                  </Text>
                  <Switch
                    value={isPublic}
                    onValueChange={setIsPublic}
                    trackColor={{ false: "#4A5568", true: "#F7A21A" }}
                    thumbColor={isPublic ? "#FFFFFF" : "#D8DEF3"}
                  />
                </View>

                <View style={styles.switchRow}>
                  <Text style={styles.settingLabel}>
                    Editing rights:{" "}
                    {restrictEditing ? "👥 Guests" : "🌍 Everyone"}
                  </Text>
                  <Switch
                    value={restrictEditing}
                    onValueChange={setRestrictEditing}
                    trackColor={{ false: "#4A5568", true: "#F7A21A" }}
                    thumbColor={restrictEditing ? "#FFFFFF" : "#D8DEF3"}
                  />
                </View>
              </View>
            )}

            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>
                Control & license settings
              </Text>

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

              <Text style={styles.listHeader}>
                Delegate control to friends:
              </Text>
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

            <TouchableOpacity
              style={styles.submitButton}
              onPress={handleProceedToDeezer}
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
        </SafeAreaView>
      </Modal>

      {/* MODALE DE RECHERCHE DEEZER */}
      <DeezerSearchModal
        visible={isDeezerModalOpen}
        onClose={() => setIsDeezerModalOpen(false)}
        onValidate={finalizePlaylist}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#08111F" },
  topGlow: {
    position: "absolute",
    top: -100,
    right: -100,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: "rgba(123, 97, 255, 0.2)",
  },
  bottomGlow: {
    position: "absolute",
    bottom: -120,
    left: -100,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "rgba(17, 196, 182, 0.16)",
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 36,
    gap: 14,
  },
  headerCard: {
    backgroundColor: "rgba(12, 20, 36, 0.96)",
    borderRadius: 28,
    padding: 22,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  kicker: {
    color: "#8CC6FF",
    textTransform: "uppercase",
    letterSpacing: 1.4,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 10,
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "800",
    color: "#F6F8FF",
    marginBottom: 10,
  },
  subtitle: { fontSize: 15, lineHeight: 22, color: "#B8C1D9" },
  primaryButton: {
    backgroundColor: "#FF7A00",
    padding: 16,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 4,
  },
  primaryButtonText: { color: "white", fontSize: 16, fontWeight: "800" },
  sectionCard: {
    backgroundColor: "rgba(12, 20, 36, 0.9)",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#F6F8FF",
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#D8DEF3",
    marginBottom: 10,
  },
  helperText: { fontSize: 13, color: "#8CC6FF" },
  emptyStateText: {
    color: "#8C92A4",
    fontSize: 14,
    marginBottom: 4,
  },
  playlistCard: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    marginTop: 8,
  },
  playlistTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#F6F8FF",
    marginBottom: 4,
  },
  playlistMeta: {
    fontSize: 13,
    color: "#B8C1D9",
  },
  linkCard: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    marginTop: 6,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#F6F8FF",
    marginBottom: 5,
  },
  cardDescription: { fontSize: 13, color: "#B8C1D9" },
  logoutButton: {
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    padding: 15,
    borderRadius: 16,
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  logoutText: { color: "#8CC6FF", fontWeight: "800" },
  modalScreen: {
    flex: 1,
    backgroundColor: "#08111F",
  },
  modalContainer: {
    padding: 20,
    backgroundColor: "#08111F",
    flexGrow: 1,
    gap: 14,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "800",
    marginBottom: 6,
    color: "#F6F8FF",
    textAlign: "center",
  },
  input: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 16,
    padding: 14,
    fontSize: 16,
    color: "#F6F8FF",
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 6,
  },
  settingLabel: { fontSize: 14, fontWeight: "700", color: "#F6F8FF" },
  listHeader: {
    fontSize: 13,
    fontWeight: "700",
    color: "#8CC6FF",
    marginTop: 12,
    marginBottom: 6,
  },
  listItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
  },
  itemText: { fontSize: 14, color: "#F6F8FF" },
  badge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  badgeActive: { backgroundColor: "#28A745" },
  badgeInactive: { backgroundColor: "#DC3545" },
  badgeText: { color: "white", fontSize: 11, fontWeight: "700" },
  actionBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  btnPrimary: { backgroundColor: "#FF7A00" },
  btnDanger: { backgroundColor: "#6C757D" },
  submitButton: {
    backgroundColor: "#FF7A00",
    padding: 15,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 8,
  },
  submitButtonText: { color: "white", fontSize: 16, fontWeight: "800" },
  cancelButton: { padding: 15, alignItems: "center", marginTop: 4 },
  cancelButtonText: { color: "#8CC6FF", fontWeight: "700" },
});