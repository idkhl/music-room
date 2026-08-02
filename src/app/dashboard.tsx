import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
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
import { ApiError } from "../lib/api/client";
import * as playlistsApi from "../lib/api/playlists";
import { useAuth } from "../lib/auth/AuthContext";
import type { Playlist } from "../lib/types";

const POLL_INTERVAL_MS = 4000;

export default function Dashboard() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: isAuthLoading, logout } =
    useAuth();

  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [isLoadingPlaylists, setIsLoadingPlaylists] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [playlistTitle, setPlaylistTitle] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [restrictEditing, setRestrictEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthLoading, isAuthenticated, router]);

  const fetchPlaylists = useCallback(async () => {
    try {
      const data = await playlistsApi.listPlaylists();
      setPlaylists(data);
      setLoadError("");
    } catch (error) {
      setLoadError(
        error instanceof ApiError ? error.message : "Could not load playlists.",
      );
    } finally {
      setIsLoadingPlaylists(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchPlaylists();
    const interval = setInterval(fetchPlaylists, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isAuthenticated, fetchPlaylists]);

  const handleCreatePlaylist = async (): Promise<void> => {
    const title = playlistTitle.trim();
    if (!title) {
      setCreateError("Please enter a name for the playlist.");
      return;
    }

    setIsCreating(true);
    setCreateError("");

    try {
      const playlist = await playlistsApi.createPlaylist(
        title,
        isPublic ? "public" : "private",
        restrictEditing ? "invited" : "everyone",
      );
      setPlaylists((current) => [playlist, ...current]);
      setIsCreateModalOpen(false);
      setPlaylistTitle("");
      setIsPublic(true);
      setRestrictEditing(false);
      router.push(`/playlist/${playlist.id}`);
    } catch (error) {
      setCreateError(
        error instanceof ApiError ? error.message : "Could not create playlist.",
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleSignOut = async (): Promise<void> => {
    await logout();
    router.replace("/");
  };

  if (isAuthLoading) {
    return (
      <SafeAreaView style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color="#FF7A00" />
      </SafeAreaView>
    );
  }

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
            {user ? `Signed in as ${user.email}` : "Manage your Music Room."}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => setIsCreateModalOpen(true)}
        >
          <Text style={styles.primaryButtonText}>Create a playlist</Text>
        </TouchableOpacity>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Playlists</Text>
            <Text style={styles.helperText}>{playlists.length}</Text>
          </View>

          {isLoadingPlaylists ? (
            <ActivityIndicator color="#FF7A00" style={{ marginTop: 8 }} />
          ) : loadError ? (
            <Text style={styles.errorText}>{loadError}</Text>
          ) : playlists.length === 0 ? (
            <Text style={styles.emptyStateText}>
              Your playlists will appear here.
            </Text>
          ) : (
            playlists.map((playlist) => (
              <TouchableOpacity
                key={playlist.id}
                style={styles.playlistCard}
                onPress={() => router.push(`/playlist/${playlist.id}`)}
              >
                <Text style={styles.playlistTitle}>{playlist.title}</Text>
                <Text style={styles.playlistMeta}>
                  {playlist.visibility === "public" ? "Public" : "Private"}
                  {" • "}
                  {playlist.license === "everyone"
                    ? "Everyone can edit"
                    : "Invited editors only"}
                  {" • "}
                  {playlist.owner_email === user?.email
                    ? "Owner"
                    : `by ${playlist.owner_email}`}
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
            <Text style={styles.cardTitle}>My Profile & Preferences</Text>
            <Text style={styles.cardDescription}>
              Manage your private and public information and your music tastes.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.linkCard}
            onPress={() => router.push("/music_control")}
          >
            <Text style={styles.cardTitle}>Music Control Delegation</Text>
            <Text style={styles.cardDescription}>
              Register devices and delegate playback control to friends.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.linkCard}
            onPress={() => router.push("/friends")}
          >
            <Text style={styles.cardTitle}>Friends</Text>
            <Text style={styles.cardDescription}>
              Send and accept friend requests, and see who you're connected to.
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={handleSignOut}>
          <Text style={styles.logoutText}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>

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
              value={playlistTitle}
              onChangeText={setPlaylistTitle}
            />

            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Playlist visibility</Text>
              <View style={styles.switchRow}>
                <Text style={styles.settingLabel}>
                  Visibility: {isPublic ? "Public" : "Private"}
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
                  {restrictEditing ? "Invited only" : "Everyone"}
                </Text>
                <Switch
                  value={restrictEditing}
                  onValueChange={setRestrictEditing}
                  trackColor={{ false: "#4A5568", true: "#F7A21A" }}
                  thumbColor={restrictEditing ? "#FFFFFF" : "#D8DEF3"}
                />
              </View>
            </View>

            {!!createError && <Text style={styles.errorText}>{createError}</Text>}

            <TouchableOpacity
              style={styles.submitButton}
              onPress={handleCreatePlaylist}
              disabled={isCreating}
            >
              {isCreating ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.submitButtonText}>Create playlist</Text>
              )}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#08111F" },
  centered: { alignItems: "center", justifyContent: "center" },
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
  errorText: { color: "#FF8686", fontSize: 13, marginTop: 4 },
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
