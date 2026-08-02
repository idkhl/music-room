import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import DeezerSearchModal from "../../components/deezer_box";
import { MINI_PLAYER_HEIGHT } from "../../components/mini_player";
import { ApiError } from "../../lib/api/client";
import * as playlistsApi from "../../lib/api/playlists";
import { useAuth } from "../../lib/auth/AuthContext";
import { deezerTrackExternalUri } from "../../lib/deezer";
import { usePlayback } from "../../lib/playback/PlaybackContext";
import { canEditPlaylist } from "../../lib/playlists/permissions";
import type { DeezerTrack, Playlist, PlaylistTrack } from "../../lib/types";

const POLL_INTERVAL_MS = 3000;

const normalizeEmail = (value: string): string => value.trim().toLowerCase();

export default function PlaylistDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const {
    syncPlaylistTracks,
    isActivePlaylist,
    playingTrackId: activePlayingTrackId,
    loadingPreviewId: activeLoadingPreviewId,
    isQueuePlaying: activeIsQueuePlaying,
    isBarVisible,
    playPreview,
    togglePlaylistQueue,
    stopPlayback,
  } = usePlayback();

  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [tracks, setTracks] = useState<PlaylistTrack[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteMessage, setInviteMessage] = useState("");
  const [inviteIsError, setInviteIsError] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [loadErrorStatus, setLoadErrorStatus] = useState<number | null>(null);

  const isThisPlaylistActive = !!id && isActivePlaylist(id);
  const playingTrackId = isThisPlaylistActive ? activePlayingTrackId : null;
  const loadingPreviewId = isThisPlaylistActive ? activeLoadingPreviewId : null;
  const isQueuePlaying = isThisPlaylistActive && activeIsQueuePlaying;
  const bottomInset = isBarVisible ? MINI_PLAYER_HEIGHT + 12 : 0;

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthLoading, isAuthenticated, router]);

  const canEdit =
    !!playlist && !!user && canEditPlaylist(playlist, user.email);

  const fetchPlaylist = useCallback(async () => {
    if (!id) return;
    try {
      const [meta, trackList] = await Promise.all([
        playlistsApi.getPlaylist(id),
        playlistsApi.listPlaylistTracks(id),
      ]);
      setPlaylist(meta);
      setTracks(trackList);
      setLoadError("");
      setLoadErrorStatus(null);
    } catch (error) {
      setLoadError(
        error instanceof ApiError ? error.message : "Could not load playlist.",
      );
      setLoadErrorStatus(error instanceof ApiError ? error.status : null);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!isAuthenticated || !id) return;
    fetchPlaylist();
    const interval = setInterval(fetchPlaylist, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isAuthenticated, id, fetchPlaylist]);

  useEffect(() => {
    if (!id || !playlist) return;
    syncPlaylistTracks(id, playlist.title, tracks);
  }, [id, playlist, tracks, syncPlaylistTracks]);

  const handleAddTracks = async (selected: DeezerTrack[]): Promise<void> => {
    if (!id) return;
    setIsSearchOpen(false);
    setActionError("");
    try {
      for (const track of selected) {
        await playlistsApi.addPlaylistTrack(id, {
          title: track.title,
          artist: track.artist?.name ?? null,
          external_uri: deezerTrackExternalUri(track),
        });
      }
      await fetchPlaylist();
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.message : "Could not add track.",
      );
    }
  };

  const handleRemoveTrack = async (trackId: string): Promise<void> => {
    if (!id) return;
    try {
      await playlistsApi.removePlaylistTrack(id, trackId);
      await fetchPlaylist();
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.message : "Could not remove track.",
      );
    }
  };

  const moveTrack = async (index: number, direction: -1 | 1): Promise<void> => {
    if (!id) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= tracks.length) return;

    const reordered = [...tracks];
    [reordered[index], reordered[targetIndex]] = [
      reordered[targetIndex],
      reordered[index],
    ];
    setTracks(reordered);

    try {
      await playlistsApi.reorderPlaylistTracks(
        id,
        reordered.map((t) => t.id),
      );
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.message : "Could not reorder tracks.",
      );
      fetchPlaylist();
    }
  };

  const handleDeletePlaylist = (): void => {
    if (!id) return;
    Alert.alert(
      "Delete playlist",
      `Delete "${playlist?.title}"? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setIsDeleting(true);
            try {
              if (isActivePlaylist(id)) {
                await stopPlayback();
              }
              await playlistsApi.deletePlaylist(id);
              router.replace("/dashboard");
            } catch (error) {
              setActionError(
                error instanceof ApiError
                  ? error.message
                  : "Could not delete playlist.",
              );
              setIsDeleting(false);
            }
          },
        },
      ],
    );
  };

  const handleInvite = async (): Promise<void> => {
    if (!id) return;

    const email = normalizeEmail(inviteEmail);
    if (!email) {
      setInviteIsError(true);
      setInviteMessage("Entre une adresse e-mail.");
      return;
    }
    if (!email.includes("@")) {
      setInviteIsError(true);
      setInviteMessage("Adresse e-mail invalide.");
      return;
    }

    try {
      await playlistsApi.invitePlaylist(id, email);
      setInviteIsError(false);
      setInviteMessage(`${email} a été invité(e) sur cette playlist.`);
      setInviteEmail("");
    } catch (error) {
      setInviteIsError(true);
      if (error instanceof ApiError) {
        if (error.status === 404) {
          setInviteMessage("Aucun compte trouvé pour cet e-mail.");
        } else if (error.status === 409) {
          setInviteMessage("Cette personne est déjà invitée.");
        } else if (error.status === 400) {
          setInviteMessage(
            error.message === "Cannot invite yourself"
              ? "Tu ne peux pas t'inviter toi-même."
              : error.message,
          );
        } else {
          setInviteMessage(error.message);
        }
      } else {
        setInviteMessage("Impossible d'envoyer l'invitation.");
      }
    }
  };

  if (isAuthLoading || isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#FF7A00" />
      </View>
    );
  }

  if (!playlist) {
    const isForbidden = loadErrorStatus === 403;
    const isNotFound = loadErrorStatus === 404;
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorTitle}>
          {isForbidden
            ? "You don't have access to this playlist"
            : isNotFound
              ? "Playlist not found"
              : "Could not load this playlist"}
        </Text>
        <Text style={styles.errorText}>
          {isForbidden
            ? "This playlist is private. Ask the owner to invite you, or make sure you're signed in with the right account."
            : loadError || "Something went wrong. Please try again."}
        </Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isOwner = playlist.owner_email === user?.email;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backLink}>
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
          {isOwner && (
            <TouchableOpacity
              onPress={handleDeletePlaylist}
              style={styles.deletePlaylistButton}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <ActivityIndicator size="small" color="#FF8686" />
              ) : (
                <Text style={styles.deletePlaylistButtonText}>Delete playlist</Text>
              )}
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.title}>{playlist.title}</Text>
        <Text style={styles.subtitle}>
          {tracks.length} track{tracks.length === 1 ? "" : "s"} •{" "}
          {playlist.visibility === "public" ? "Public" : "Private"} •{" "}
          {playlist.license === "everyone" ? "Everyone can edit" : "Invited editors only"}
        </Text>

        {isOwner && (
          <View style={styles.inviteRow}>
            <TextInput
              style={styles.inviteInput}
              placeholder="Invite by email..."
              placeholderTextColor="#8C92A4"
              autoCapitalize="none"
              keyboardType="email-address"
              value={inviteEmail}
              onChangeText={(value) => {
                setInviteEmail(value);
                if (inviteMessage) {
                  setInviteMessage("");
                  setInviteIsError(false);
                }
              }}
            />
            <TouchableOpacity style={styles.inviteButton} onPress={handleInvite}>
              <Text style={styles.inviteButtonText}>Invite</Text>
            </TouchableOpacity>
          </View>
        )}
        {!!inviteMessage && (
          <Text style={inviteIsError ? styles.errorTextInline : styles.helperText}>
            {inviteMessage}
          </Text>
        )}
        {!!actionError && <Text style={styles.errorTextInline}>{actionError}</Text>}

        {tracks.length > 0 && (
          <View style={styles.playAllRow}>
            <TouchableOpacity
              style={[
                styles.playAllButton,
                isQueuePlaying && styles.playAllButtonActive,
              ]}
              onPress={() =>
                void togglePlaylistQueue(id, playlist.title, tracks)
              }
              disabled={!!loadingPreviewId && isQueuePlaying}
            >
              {!!loadingPreviewId && isQueuePlaying ? (
                <ActivityIndicator size="small" color="#08111F" />
              ) : (
                <Text style={styles.playAllButtonText}>
                  {isQueuePlaying ? "Arrêter la lecture" : "Lire la playlist"}
                </Text>
              )}
            </TouchableOpacity>
            <Text style={styles.playAllHint}>
              Enchaîne les extraits Deezer (~30 s par morceau).
            </Text>
          </View>
        )}
      </View>

      <FlatList
        data={tracks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContainer,
          { paddingBottom: 20 + bottomInset },
        ]}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No tracks yet. Add some from Deezer.</Text>
        }
        renderItem={({ item, index }) => {
          const isPlaying = playingTrackId === item.id;
          const isResolvingPreview = loadingPreviewId === item.id;
          return (
            <View style={styles.trackCard}>
              <View style={styles.trackInfo}>
                <Text style={styles.trackTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                {!!item.artist && (
                  <Text style={styles.trackArtist} numberOfLines={1}>
                    {item.artist}
                  </Text>
                )}
              </View>

              <TouchableOpacity
                style={[styles.playButton, isPlaying && styles.playingButton]}
                onPress={() =>
                  void playPreview(id, playlist.title, tracks, item)
                }
                disabled={isResolvingPreview}
              >
                {isResolvingPreview ? (
                  <ActivityIndicator size="small" color="#F6F8FF" />
                ) : (
                  <Text style={styles.playButtonText}>{isPlaying ? "⏸" : "▶"}</Text>
                )}
              </TouchableOpacity>

              {canEdit && (
                <>
                  <TouchableOpacity
                    style={styles.moveButton}
                    onPress={() => moveTrack(index, -1)}
                    disabled={index === 0}
                  >
                    <Text style={styles.moveButtonText}>▲</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.moveButton}
                    onPress={() => moveTrack(index, 1)}
                    disabled={index === tracks.length - 1}
                  >
                    <Text style={styles.moveButtonText}>▼</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.removeButton}
                    onPress={() => handleRemoveTrack(item.id)}
                  >
                    <Text style={styles.removeButtonText}>✕</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          );
        }}
      />

      {canEdit && (
        <TouchableOpacity
          style={[styles.addTrackButton, { marginBottom: 20 + bottomInset }]}
          onPress={() => setIsSearchOpen(true)}
        >
          <Text style={styles.addTrackButtonText}>Add tracks from Deezer</Text>
        </TouchableOpacity>
      )}

      <DeezerSearchModal
        visible={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onValidate={handleAddTracks}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#08111F" },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#08111F",
    padding: 20,
    gap: 16,
  },
  header: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
    gap: 6,
  },
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  backLink: { marginBottom: 6 },
  backButton: {
    marginTop: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
  },
  backButtonText: { color: "#8CC6FF", fontSize: 16, fontWeight: "700" },
  deletePlaylistButton: {
    backgroundColor: "rgba(255, 60, 60, 0.14)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  deletePlaylistButtonText: { color: "#FF8686", fontSize: 13, fontWeight: "700" },
  title: { fontSize: 30, fontWeight: "800", color: "#F6F8FF" },
  subtitle: { fontSize: 14, color: "#B8C1D9" },
  helperText: { fontSize: 13, color: "#8CC6FF", marginTop: 4 },
  errorTitle: {
    color: "#F6F8FF",
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  errorText: { color: "#B8C1D9", fontSize: 15, textAlign: "center", lineHeight: 21 },
  errorTextInline: { color: "#FF8686", fontSize: 13, marginTop: 4 },
  inviteRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  inviteInput: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: "#F6F8FF",
  },
  inviteButton: {
    backgroundColor: "#F7A21A",
    borderRadius: 14,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  inviteButtonText: { color: "#08111F", fontWeight: "800" },
  playAllRow: { marginTop: 10, gap: 6 },
  playAllButton: {
    backgroundColor: "#11C4B6",
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
    minHeight: 44,
    justifyContent: "center",
  },
  playAllButtonActive: { backgroundColor: "#FF8686" },
  playAllButtonText: { color: "#08111F", fontWeight: "800", fontSize: 15 },
  playAllHint: { fontSize: 12, color: "#8C92A4", lineHeight: 16 },
  listContainer: { padding: 20, gap: 4 },
  emptyText: { color: "#8C92A4", fontSize: 14, textAlign: "center", marginTop: 20 },
  trackCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(12, 20, 36, 0.9)",
    padding: 12,
    borderRadius: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    gap: 8,
  },
  trackInfo: { flex: 1 },
  trackTitle: { fontSize: 16, fontWeight: "700", color: "#F6F8FF" },
  trackArtist: { fontSize: 14, color: "#B8C1D9", marginTop: 2 },
  playButton: {
    width: 38,
    height: 38,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
  },
  playingButton: { backgroundColor: "#FF7A00" },
  playButtonText: { fontSize: 15, color: "#F6F8FF" },
  moveButton: {
    width: 32,
    height: 32,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  moveButtonText: { color: "#F6F8FF", fontSize: 12 },
  removeButton: {
    width: 32,
    height: 32,
    backgroundColor: "rgba(255, 60, 60, 0.18)",
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  removeButtonText: { color: "#FF8686", fontSize: 14, fontWeight: "700" },
  addTrackButton: {
    margin: 20,
    backgroundColor: "#FF7A00",
    padding: 16,
    borderRadius: 16,
    alignItems: "center",
  },
  addTrackButtonText: { color: "white", fontWeight: "800", fontSize: 16 },
});
