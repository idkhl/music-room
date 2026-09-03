import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Screen from "../components/screen";
import ScreenBody from "../components/screen_body";
import ScreenScrollView from "../components/screen_scroll_view";
import { ApiError } from "../lib/api/client";
import * as playlistsApi from "../lib/api/playlists";
import { useAuth } from "../lib/auth/AuthContext";
import { createLatestPollGuard } from "../lib/poll";
import { scaleFontSize, scrollBottomExtra, useCompactLayout } from "../lib/responsive";
import type { Playlist } from "../lib/types";

const POLL_INTERVAL_MS = 4000;

export default function Dashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
  const pollGuardRef = useRef(createLatestPollGuard());
  const compact = useCompactLayout();

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthLoading, isAuthenticated, router]);

  const fetchPlaylists = useCallback(async () => {
    const pollId = pollGuardRef.current.mark();
    try {
      const data = await playlistsApi.listPlaylists();
      if (!pollGuardRef.current.isLatest(pollId)) return;
      setPlaylists(data);
      setLoadError("");
    } catch (error) {
      if (!pollGuardRef.current.isLatest(pollId)) return;
      setLoadError(
        error instanceof ApiError
          ? error.message
          : "Impossible de charger les playlists.",
      );
    } finally {
      if (pollGuardRef.current.isLatest(pollId)) {
        setIsLoadingPlaylists(false);
      }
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
      setCreateError("Veuillez saisir un nom pour la playlist.");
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
        error instanceof ApiError
          ? error.message
          : "Impossible de créer la playlist.",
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
      <Screen centered>
        <ActivityIndicator size="large" color="#FF7A00" />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.topGlow} />
      <View style={styles.bottomGlow} />

      <ScreenBody>
        <ScreenScrollView
          bottomExtra={scrollBottomExtra(compact, 20)}
          contentContainerStyle={styles.scrollContainer}
        >
        <View style={styles.headerCard}>
          <Text style={styles.kicker}>Tableau de bord</Text>
          <Text style={[styles.title, { fontSize: scaleFontSize(32, compact) }]}>
            Votre centre de contrôle musical
          </Text>
          <Text style={styles.subtitle}>
            {user
              ? `Connecté(e) en tant que ${user.email}`
              : "Gérez votre Music Room."}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => setIsCreateModalOpen(true)}
        >
          <Text style={styles.primaryButtonText}>Créer une playlist</Text>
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
              Vos playlists apparaîtront ici.
            </Text>
          ) : (
            playlists.map((playlist) => (
              <TouchableOpacity
                key={playlist.id}
                style={styles.playlistCard}
                onPress={() => router.push(`/playlist/${playlist.id}`)}
              >
                <Text style={styles.playlistTitle}>{playlist.title}</Text>
                <Text style={styles.playlistMeta} numberOfLines={2}>
                  {playlist.visibility === "public" ? "Publique" : "Privée"}
                  {" • "}
                  {playlist.license === "everyone"
                    ? "Tout le monde peut modifier"
                    : "Éditeurs invités uniquement"}
                  {" • "}
                  {playlist.owner_email === user?.email
                    ? "Propriétaire"
                    : `par ${playlist.owner_email}`}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>

        <View style={[styles.sectionCard, styles.actionsSection]}>
          <Text style={styles.sectionTitle}>Actions rapides</Text>
          <TouchableOpacity
            style={styles.linkCard}
            onPress={() => router.push("/profile")}
          >
            <Text style={styles.cardTitle}>Mon profil et mes préférences</Text>
            <Text style={styles.cardDescription}>
              Gérez vos informations privées et publiques ainsi que vos goûts
              musicaux.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.linkCard}
            onPress={() => router.push("/music_control")}
          >
            <Text style={styles.cardTitle}>Délégation du contrôle musical</Text>
            <Text style={styles.cardDescription}>
              Enregistrez des appareils et déléguez le contrôle de lecture à vos
              amis.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.linkCard, styles.linkCardLast]}
            onPress={() => router.push("/friends")}
          >
            <Text style={styles.cardTitle}>Amis</Text>
            <Text style={styles.cardDescription}>
              Envoyez et acceptez des demandes d'amitié, et voyez avec qui vous
              êtes connecté(e).
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleSignOut}
        >
          <Text style={styles.logoutText}>Se déconnecter</Text>
        </TouchableOpacity>
        </ScreenScrollView>
      </ScreenBody>

      <Modal
        visible={isCreateModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsCreateModalOpen(false)}
      >
        <Screen style={styles.modalScreen}>
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[
              styles.modalContainer,
              { paddingBottom: Math.max(insets.bottom, 20) },
            ]}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
          >
            <Text style={styles.modalTitle}>Créer une nouvelle playlist</Text>

            <TextInput
              style={styles.input}
              placeholder="Nom de votre playlist..."
              placeholderTextColor="#8C92A4"
              value={playlistTitle}
              onChangeText={setPlaylistTitle}
            />

            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Visibilité de la playlist</Text>
              <View style={styles.switchRow}>
                <Text style={styles.settingLabel}>
                  Visibilité : {isPublic ? "Publique" : "Privée"}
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
                  Droits d'édition :{" "}
                  {restrictEditing ? "Invités uniquement" : "Tout le monde"}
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
                <Text style={styles.submitButtonText}>Créer la playlist</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setIsCreateModalOpen(false)}
            >
              <Text style={styles.cancelButtonText}>Annuler</Text>
            </TouchableOpacity>
          </ScrollView>
        </Screen>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
    paddingHorizontal: 20,
    paddingTop: 20,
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
  linkCardLast: {
    marginBottom: 4,
  },
  actionsSection: {
    marginBottom: 8,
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
    marginTop: 10,
    marginBottom: 8,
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
