import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import DeezerSearchModal from "../../components/deezer_box";
import Screen from "../../components/screen";
import ScreenBody from "../../components/screen_body";
import ScreenHeader from "../../components/screen_header";
import { ApiError } from "../../lib/api/client";
import * as playlistsApi from "../../lib/api/playlists";
import { useAuth } from "../../lib/auth/AuthContext";
import { deezerTrackExternalUri } from "../../lib/deezer";
import { normalizeEmail } from "../../lib/email";
import { normalizeRouteParam } from "../../lib/navigation";
import { createLatestPollGuard } from "../../lib/poll";
import { usePlayback } from "../../lib/playback/PlaybackContext";
import { useScrollBottomPadding, useFixedBottomInset } from "../../lib/playback/usePlaybackBottomInset";
import { canEditPlaylist } from "../../lib/playlists/permissions";
import type { DeezerTrack, Playlist, PlaylistTrack } from "../../lib/types";

const POLL_INTERVAL_MS = 3000;

export default function PlaylistDetailScreen() {
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const playlistId = normalizeRouteParam(params.id);
  const router = useRouter();
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const {
    syncPlaylistTracks,
    isActivePlaylist,
    playingTrackId: activePlayingTrackId,
    loadingPreviewId: activeLoadingPreviewId,
    isQueuePlaying: activeIsQueuePlaying,
    playPreview,
    togglePause,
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
  const [isInviting, setIsInviting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [loadErrorStatus, setLoadErrorStatus] = useState<number | null>(null);
  const isMutatingRef = useRef(false);
  const pollGuardRef = useRef(createLatestPollGuard());

  const isThisPlaylistActive = !!playlistId && isActivePlaylist(playlistId);
  const playingTrackId = isThisPlaylistActive ? activePlayingTrackId : null;
  const loadingPreviewId = isThisPlaylistActive ? activeLoadingPreviewId : null;
  const isQueuePlaying = isThisPlaylistActive && activeIsQueuePlaying;
  const bottomInset = useScrollBottomPadding(20);
  const fixedBottomInset = useFixedBottomInset(12);

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthLoading, isAuthenticated, router]);

  const canEdit =
    !!playlist && !!user && canEditPlaylist(playlist, user.email);

  const fetchPlaylist = useCallback(async () => {
    if (!playlistId || isMutatingRef.current) return;
    const pollId = pollGuardRef.current.mark();
    try {
      const [meta, trackList] = await Promise.all([
        playlistsApi.getPlaylist(playlistId),
        playlistsApi.listPlaylistTracks(playlistId),
      ]);
      if (!pollGuardRef.current.isLatest(pollId)) return;
      setPlaylist(meta);
      setTracks(trackList);
      setLoadError("");
      setLoadErrorStatus(null);
    } catch (error) {
      if (!pollGuardRef.current.isLatest(pollId)) return;
      setLoadError(
        error instanceof ApiError ? error.message : "Impossible de charger la playlist.",
      );
      setLoadErrorStatus(error instanceof ApiError ? error.status : null);
    } finally {
      if (pollGuardRef.current.isLatest(pollId)) {
        setIsLoading(false);
      }
    }
  }, [playlistId]);

  useEffect(() => {
    if (!isAuthenticated || !playlistId) return;
    fetchPlaylist();
    const interval = setInterval(fetchPlaylist, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isAuthenticated, playlistId, fetchPlaylist]);

  useEffect(() => {
    if (!playlistId || !playlist) return;
    syncPlaylistTracks(playlistId, playlist.title, tracks);
  }, [playlistId, playlist, tracks, syncPlaylistTracks]);

  const handleAddTracks = async (selected: DeezerTrack[]): Promise<void> => {
    if (!playlistId) return;
    setIsSearchOpen(false);
    setActionError("");
    isMutatingRef.current = true;
    let added = 0;
    try {
      for (const track of selected) {
        await playlistsApi.addPlaylistTrack(playlistId, {
          title: track.title,
          artist: track.artist?.name ?? null,
          external_uri: deezerTrackExternalUri(track),
        });
        added += 1;
      }
      await fetchPlaylist();
    } catch (error) {
      if (added > 0) {
        await fetchPlaylist();
        setActionError(
          `${added}/${selected.length} morceau(x) ajouté(s). ` +
            (error instanceof ApiError
              ? error.message
              : "Certaines pistes n'ont pas pu être ajoutées."),
        );
      } else {
        setActionError(
          error instanceof ApiError ? error.message : "Impossible d'ajouter le morceau.",
        );
      }
    } finally {
      isMutatingRef.current = false;
    }
  };

  const handleRemoveTrack = async (trackId: string): Promise<void> => {
    if (!playlistId) return;
    isMutatingRef.current = true;
    try {
      await playlistsApi.removePlaylistTrack(playlistId, trackId);
      await fetchPlaylist();
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.message : "Impossible de retirer le morceau.",
      );
    } finally {
      isMutatingRef.current = false;
    }
  };

  const moveTrack = async (index: number, direction: -1 | 1): Promise<void> => {
    if (!playlistId) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= tracks.length) return;

    const reordered = [...tracks];
    [reordered[index], reordered[targetIndex]] = [
      reordered[targetIndex],
      reordered[index],
    ];
    setTracks(reordered);
    isMutatingRef.current = true;

    try {
      await playlistsApi.reorderPlaylistTracks(
        playlistId,
        reordered.map((t) => t.id),
      );
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.message : "Impossible de réordonner.",
      );
      fetchPlaylist();
    } finally {
      isMutatingRef.current = false;
    }
  };

  const confirmDeletePlaylist = async (): Promise<void> => {
    if (!playlistId) return;
    setShowDeleteConfirm(false);
    isMutatingRef.current = true;
    setIsDeleting(true);
    setActionError("");
    try {
      if (isActivePlaylist(playlistId)) {
        await stopPlayback();
      }
      await playlistsApi.deletePlaylist(playlistId);
      router.replace("/dashboard");
    } catch (error) {
      setActionError(
        error instanceof ApiError
          ? error.message
          : "Impossible de supprimer la playlist.",
      );
      setIsDeleting(false);
      isMutatingRef.current = false;
    }
  };

  const handleInvite = async (): Promise<void> => {
    if (!playlistId) return;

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
      setIsInviting(true);
      await playlistsApi.invitePlaylist(playlistId, email);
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
    } finally {
      setIsInviting(false);
    }
  };

  if (isAuthLoading || isLoading) {
    return (
      <Screen centered>
        <ActivityIndicator size="large" color="#FF7A00" />
      </Screen>
    );
  }

  if (!playlist) {
    const isForbidden = loadErrorStatus === 403;
    const isNotFound = loadErrorStatus === 404;
    return (
      <Screen>
        <ScreenHeader />
        <View style={styles.centerContainer}>
          <Text style={styles.errorTitle}>
            {isForbidden
              ? "Accès refusé à cette playlist"
              : isNotFound
                ? "Playlist introuvable"
                : "Impossible de charger la playlist"}
          </Text>
          <Text style={styles.errorText}>
            {isForbidden
              ? "Cette playlist est privée. Demande une invitation au propriétaire ou vérifie ton compte."
              : loadError || "Une erreur est survenue. Veuillez réessayer."}
          </Text>
        </View>
      </Screen>
    );
  }

  const isOwner = playlist.owner_email === user?.email;
  const listBottomPadding = canEdit ? 8 : bottomInset;

  return (
    <Screen>
      <ScreenHeader compact />
      <ScreenBody keyboard={isOwner}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={2}>
            {playlist.title}
          </Text>
          {isOwner && (
            <TouchableOpacity
              style={styles.deletePlaylistButton}
              onPress={() => setShowDeleteConfirm(true)}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <ActivityIndicator size="small" color="#FF8686" />
              ) : (
                <Text style={styles.deletePlaylistButtonText}>Supprimer</Text>
              )}
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.subtitle}>
          {tracks.length} morceau{tracks.length === 1 ? "" : "x"} •{" "}
          {playlist.visibility === "public" ? "Publique" : "Privée"} •{" "}
          {playlist.license === "everyone"
            ? "Tout le monde peut éditer"
            : "Éditeurs invités uniquement"}
        </Text>

        {isOwner && (
          <View style={styles.inviteRow}>
            <TextInput
              style={styles.inviteInput}
              placeholder="Inviter par e-mail..."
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
            <TouchableOpacity
              style={styles.inviteButton}
              onPress={handleInvite}
              disabled={isInviting}
            >
              {isInviting ? (
                <ActivityIndicator size="small" color="#08111F" />
              ) : (
                <Text style={styles.inviteButtonText}>Inviter</Text>
              )}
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
                void togglePlaylistQueue(playlistId!, playlist.title, tracks)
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
              Enchaîne les extraits Deezer (~30 s par morceau). Pause, précédent
              et suivant se contrôlent depuis la barre en bas.
            </Text>
          </View>
        )}
      </View>

      <FlatList
        style={styles.trackList}
        data={tracks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContainer,
          { paddingBottom: listBottomPadding },
        ]}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            Aucun morceau. Ajoute-en depuis Deezer.
          </Text>
        }
        renderItem={({ item, index }) => {
          const isPlaying = playingTrackId === item.id;
          const isResolvingPreview = loadingPreviewId === item.id;
          return (
            <View style={[styles.trackCard, isPlaying && styles.trackCardActive]}>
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

              {isPlaying ? (
                <TouchableOpacity
                  style={[styles.playButton, styles.playingButton]}
                  onPress={() => void togglePause()}
                >
                  {isResolvingPreview ? (
                    <ActivityIndicator size="small" color="#F6F8FF" />
                  ) : (
                    <Text style={styles.playButtonText}>⏸</Text>
                  )}
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.playButton}
                  onPress={() =>
                    void playPreview(playlistId!, playlist.title, tracks, item)
                  }
                  disabled={isResolvingPreview}
                >
                  {isResolvingPreview ? (
                    <ActivityIndicator size="small" color="#F6F8FF" />
                  ) : (
                    <Text style={styles.playButtonText}>▶</Text>
                  )}
                </TouchableOpacity>
              )}

              {canEdit && (
                <>
                  <TouchableOpacity
                    style={[
                      styles.moveButton,
                      index === 0 && styles.moveButtonDisabled,
                    ]}
                    onPress={() => moveTrack(index, -1)}
                    disabled={index === 0}
                  >
                    <Text
                      style={[
                        styles.moveButtonText,
                        index === 0 && styles.moveButtonTextDisabled,
                      ]}
                    >
                      ▲
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.moveButton,
                      index === tracks.length - 1 && styles.moveButtonDisabled,
                    ]}
                    onPress={() => moveTrack(index, 1)}
                    disabled={index === tracks.length - 1}
                  >
                    <Text
                      style={[
                        styles.moveButtonText,
                        index === tracks.length - 1 && styles.moveButtonTextDisabled,
                      ]}
                    >
                      ▼
                    </Text>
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
          style={[styles.addTrackButton, { marginBottom: fixedBottomInset }]}
          onPress={() => setIsSearchOpen(true)}
        >
          <Text style={styles.addTrackButtonText}>Ajouter depuis Deezer</Text>
        </TouchableOpacity>
      )}
      </ScreenBody>

      <DeezerSearchModal
        visible={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onValidate={handleAddTracks}
      />

      <Modal
        visible={showDeleteConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteConfirm(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Supprimer la playlist</Text>
            <Text style={styles.modalMessage}>
              Supprimer « {playlist.title} » ? Cette action est irréversible.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setShowDeleteConfirm(false)}
              >
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalDeleteButton}
                onPress={() => void confirmDeletePlaylist()}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.modalDeleteText}>Supprimer</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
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
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
    gap: 6,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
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
    flexShrink: 0,
    backgroundColor: "rgba(255, 60, 60, 0.14)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  deletePlaylistButtonText: { color: "#FF8686", fontSize: 13, fontWeight: "700" },
  title: { flex: 1, fontSize: 28, fontWeight: "800", color: "#F6F8FF" },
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
    minWidth: 0,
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
  trackList: { flex: 1 },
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
  trackCardActive: {
    borderColor: "rgba(255, 122, 0, 0.45)",
    backgroundColor: "rgba(255, 122, 0, 0.08)",
  },
  trackInfo: { flex: 1, minWidth: 0 },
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
  moveButtonDisabled: { opacity: 0.35 },
  moveButtonTextDisabled: { color: "#8C92A4" },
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
    marginHorizontal: 20,
    marginTop: 12,
    backgroundColor: "#FF7A00",
    padding: 16,
    borderRadius: 16,
    alignItems: "center",
  },
  addTrackButtonText: { color: "white", fontWeight: "800", fontSize: 16 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#0C1424",
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    gap: 12,
  },
  modalTitle: { color: "#F6F8FF", fontSize: 20, fontWeight: "800" },
  modalMessage: { color: "#B8C1D9", fontSize: 15, lineHeight: 22 },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 8 },
  modalCancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  modalCancelText: { color: "#8CC6FF", fontWeight: "700" },
  modalDeleteButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "#FF8686",
  },
  modalDeleteText: { color: "white", fontWeight: "800" },
});
