import { Audio } from "expo-av";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Alert, Linking } from "react-native";
import { useAuth } from "../auth/AuthContext";
import { fetchDeezerPreviewUrl, parseDeezerTrackId } from "../deezer";
import type { PlaylistTrack } from "../types";

const MINI_PLAYER_HEIGHT = 72;

interface PlaybackContextValue {
  playlistId: string | null;
  playlistTitle: string | null;
  playingTrackId: string | null;
  loadingPreviewId: string | null;
  isQueuePlaying: boolean;
  currentTrackTitle: string | null;
  currentTrackArtist: string | null;
  isBarVisible: boolean;
  isActivePlaylist: (playlistId: string) => boolean;
  syncPlaylistTracks: (
    playlistId: string,
    playlistTitle: string,
    tracks: PlaylistTrack[],
  ) => void;
  playPreview: (
    playlistId: string,
    playlistTitle: string,
    tracks: PlaylistTrack[],
    track: PlaylistTrack,
  ) => Promise<void>;
  togglePlaylistQueue: (
    playlistId: string,
    playlistTitle: string,
    tracks: PlaylistTrack[],
  ) => Promise<void>;
  stopPlayback: () => Promise<void>;
}

const PlaybackContext = createContext<PlaybackContextValue | undefined>(
  undefined,
);

async function resolvePreviewUrl(
  externalUri: string | null,
): Promise<string | null> {
  if (!externalUri) return null;

  const deezerId = parseDeezerTrackId(externalUri);
  if (!deezerId) return externalUri;

  try {
    return await fetchDeezerPreviewUrl(deezerId);
  } catch {
    return null;
  }
}

export function PlaybackProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();

  const soundRef = useRef<Audio.Sound | null>(null);
  const isQueuePlayingRef = useRef(false);
  const tracksRef = useRef<PlaylistTrack[]>([]);
  const playlistIdRef = useRef<string | null>(null);

  const [playlistId, setPlaylistId] = useState<string | null>(null);
  const [playlistTitle, setPlaylistTitle] = useState<string | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
  const [isQueuePlaying, setIsQueuePlaying] = useState(false);
  const [currentTrackTitle, setCurrentTrackTitle] = useState<string | null>(null);
  const [currentTrackArtist, setCurrentTrackArtist] = useState<string | null>(
    null,
  );

  useEffect(() => {
    void Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
    });
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      void stopPlaybackInternal(
        soundRef,
        isQueuePlayingRef,
        setIsQueuePlaying,
        setPlayingTrackId,
        setLoadingPreviewId,
        setCurrentTrackTitle,
        setCurrentTrackArtist,
        setPlaylistId,
        setPlaylistTitle,
        playlistIdRef,
      );
    }
  }, [isAuthenticated]);

  const stopPlayback = useCallback(async (): Promise<void> => {
    await stopPlaybackInternal(
      soundRef,
      isQueuePlayingRef,
      setIsQueuePlaying,
      setPlayingTrackId,
      setLoadingPreviewId,
      setCurrentTrackTitle,
      setCurrentTrackArtist,
      setPlaylistId,
      setPlaylistTitle,
      playlistIdRef,
    );
  }, []);

  const playTrackAtIndex = useCallback(
    async (index: number): Promise<void> => {
      if (!isQueuePlayingRef.current) return;

      const list = tracksRef.current;
      if (index >= list.length) {
        await stopPlayback();
        return;
      }

      const track = list[index];
      if (!track.external_uri) {
        await playTrackAtIndex(index + 1);
        return;
      }

      setLoadingPreviewId(track.id);
      setCurrentTrackTitle(track.title);
      setCurrentTrackArtist(track.artist);
      const previewUrl = await resolvePreviewUrl(track.external_uri);
      setLoadingPreviewId(null);

      if (!isQueuePlayingRef.current) return;

      if (!previewUrl) {
        await playTrackAtIndex(index + 1);
        return;
      }

      try {
        if (soundRef.current) {
          await soundRef.current.unloadAsync();
          soundRef.current = null;
        }

        const { sound } = await Audio.Sound.createAsync(
          { uri: previewUrl },
          { shouldPlay: true },
        );
        soundRef.current = sound;
        setPlayingTrackId(track.id);
        sound.setOnPlaybackStatusUpdate((status) => {
          if (
            status.isLoaded &&
            status.didJustFinish &&
            isQueuePlayingRef.current
          ) {
            void playTrackAtIndex(index + 1);
          }
        });
      } catch {
        if (isQueuePlayingRef.current) {
          await playTrackAtIndex(index + 1);
        } else {
          setPlayingTrackId(null);
          setCurrentTrackTitle(null);
          setCurrentTrackArtist(null);
        }
      }
    },
    [stopPlayback],
  );

  const beginSession = useCallback(
    (nextPlaylistId: string, nextPlaylistTitle: string, tracks: PlaylistTrack[]) => {
      playlistIdRef.current = nextPlaylistId;
      setPlaylistId(nextPlaylistId);
      setPlaylistTitle(nextPlaylistTitle);
      tracksRef.current = tracks;
    },
    [],
  );

  const syncPlaylistTracks = useCallback(
    (nextPlaylistId: string, nextPlaylistTitle: string, tracks: PlaylistTrack[]) => {
      if (playlistIdRef.current !== nextPlaylistId) return;

      tracksRef.current = tracks;
      setPlaylistTitle(nextPlaylistTitle);

      if (!playingTrackId) return;

      const stillThere = tracks.some((track) => track.id === playingTrackId);
      if (stillThere) return;

      if (isQueuePlayingRef.current) {
        void playTrackAtIndex(0);
      } else {
        void stopPlayback();
      }
    },
    [playTrackAtIndex, playingTrackId, stopPlayback],
  );

  const playPreview = useCallback(
    async (
      nextPlaylistId: string,
      nextPlaylistTitle: string,
      tracks: PlaylistTrack[],
      track: PlaylistTrack,
    ): Promise<void> => {
      if (!track.external_uri) return;

      if (
        playingTrackId === track.id &&
        playlistIdRef.current === nextPlaylistId
      ) {
        await stopPlayback();
        return;
      }

      await stopPlayback();
      beginSession(nextPlaylistId, nextPlaylistTitle, tracks);

      setLoadingPreviewId(track.id);
      setCurrentTrackTitle(track.title);
      setCurrentTrackArtist(track.artist);
      const previewUrl = await resolvePreviewUrl(track.external_uri);
      setLoadingPreviewId(null);

      if (!previewUrl) {
        Alert.alert(
          "Aucun extrait disponible",
          "Deezer ne propose pas d'extrait de 30 s pour ce morceau. L'ouvrir dans Deezer ?",
          [
            { text: "Annuler", style: "cancel" },
            {
              text: "Ouvrir Deezer",
              onPress: () => Linking.openURL(track.external_uri!),
            },
          ],
        );
        await stopPlayback();
        return;
      }

      try {
        const { sound } = await Audio.Sound.createAsync(
          { uri: previewUrl },
          { shouldPlay: true },
        );
        soundRef.current = sound;
        setPlayingTrackId(track.id);
        sound.setOnPlaybackStatusUpdate((status) => {
          if (status.isLoaded && status.didJustFinish) {
            void stopPlaybackInternal(
              soundRef,
              isQueuePlayingRef,
              setIsQueuePlaying,
              setPlayingTrackId,
              setLoadingPreviewId,
              setCurrentTrackTitle,
              setCurrentTrackArtist,
              setPlaylistId,
              setPlaylistTitle,
              playlistIdRef,
            );
          }
        });
      } catch {
        await stopPlayback();
      }
    },
    [beginSession, playingTrackId, stopPlayback],
  );

  const togglePlaylistQueue = useCallback(
    async (
      nextPlaylistId: string,
      nextPlaylistTitle: string,
      tracks: PlaylistTrack[],
    ): Promise<void> => {
      if (
        isQueuePlayingRef.current &&
        playlistIdRef.current === nextPlaylistId
      ) {
        await stopPlayback();
        return;
      }

      if (tracks.length === 0) return;

      await stopPlayback();
      beginSession(nextPlaylistId, nextPlaylistTitle, tracks);
      isQueuePlayingRef.current = true;
      setIsQueuePlaying(true);
      await playTrackAtIndex(0);
    },
    [beginSession, playTrackAtIndex, stopPlayback],
  );

  const isActivePlaylist = useCallback(
    (nextPlaylistId: string) => playlistIdRef.current === nextPlaylistId,
    [],
  );

  const isBarVisible =
    !!playlistId &&
    (!!playingTrackId || !!loadingPreviewId || isQueuePlaying);

  const value = useMemo(
    () => ({
      playlistId,
      playlistTitle,
      playingTrackId,
      loadingPreviewId,
      isQueuePlaying,
      currentTrackTitle,
      currentTrackArtist,
      isBarVisible,
      isActivePlaylist,
      syncPlaylistTracks,
      playPreview,
      togglePlaylistQueue,
      stopPlayback,
    }),
    [
      playlistId,
      playlistTitle,
      playingTrackId,
      loadingPreviewId,
      isQueuePlaying,
      currentTrackTitle,
      currentTrackArtist,
      isBarVisible,
      isActivePlaylist,
      syncPlaylistTracks,
      playPreview,
      togglePlaylistQueue,
      stopPlayback,
    ],
  );

  return (
    <PlaybackContext.Provider value={value}>
      {children}
    </PlaybackContext.Provider>
  );
}

export function usePlayback(): PlaybackContextValue {
  const ctx = useContext(PlaybackContext);
  if (!ctx) {
    throw new Error("usePlayback must be used within a PlaybackProvider");
  }
  return ctx;
}

export { MINI_PLAYER_HEIGHT };

async function stopPlaybackInternal(
  soundRef: React.MutableRefObject<Audio.Sound | null>,
  isQueuePlayingRef: React.MutableRefObject<boolean>,
  setIsQueuePlaying: (value: boolean) => void,
  setPlayingTrackId: (value: string | null) => void,
  setLoadingPreviewId: (value: string | null) => void,
  setCurrentTrackTitle: (value: string | null) => void,
  setCurrentTrackArtist: (value: string | null) => void,
  setPlaylistId: (value: string | null) => void,
  setPlaylistTitle: (value: string | null) => void,
  playlistIdRef: React.MutableRefObject<string | null>,
): Promise<void> {
  isQueuePlayingRef.current = false;
  setIsQueuePlaying(false);
  if (soundRef.current) {
    await soundRef.current.unloadAsync();
    soundRef.current = null;
  }
  setPlayingTrackId(null);
  setLoadingPreviewId(null);
  setCurrentTrackTitle(null);
  setCurrentTrackArtist(null);
  setPlaylistId(null);
  setPlaylistTitle(null);
  playlistIdRef.current = null;
}
