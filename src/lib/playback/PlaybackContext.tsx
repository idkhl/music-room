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
import * as devicesApi from "../api/devices";
import { useAuth } from "../auth/AuthContext";
import { fetchDeezerPreviewUrl, parseDeezerTrackId } from "../deezer";
import type { PlaylistTrack } from "../types";

const MINI_PLAYER_HEIGHT = 92;
const DEVICE_POLL_INTERVAL_MS = 2500;

interface PlaybackContextValue {
  playlistId: string | null;
  playlistTitle: string | null;
  playingTrackId: string | null;
  loadingPreviewId: string | null;
  isQueuePlaying: boolean;
  isPaused: boolean;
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
  pausePlayback: () => Promise<void>;
  resumePlayback: () => Promise<void>;
  togglePause: () => Promise<void>;
  skipToPrevious: () => Promise<void>;
  skipToNext: () => Promise<void>;
  /** Apply a remote device-control command (play / pause / next). */
  applyControlCommand: (action: string) => Promise<void>;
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
  const playingTrackIdRef = useRef<string | null>(null);
  const isPausedRef = useRef(false);
  const appliedCommandRef = useRef<Record<string, string>>({});
  const seededCommandsRef = useRef(false);
  const remoteCommandNoticeShownRef = useRef(false);

  const notifyRemoteCommandBlocked = useCallback(() => {
    if (remoteCommandNoticeShownRef.current) return;
    remoteCommandNoticeShownRef.current = true;
    Alert.alert(
      "Contrôle à distance",
      "Ouvrez une playlist et appuyez sur « Lire la playlist » avant d'envoyer play/pause/next.",
      [{ text: "OK", onPress: () => { remoteCommandNoticeShownRef.current = false; } }],
    );
  }, []);

  const [playlistId, setPlaylistId] = useState<string | null>(null);
  const [playlistTitle, setPlaylistTitle] = useState<string | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
  const [isQueuePlaying, setIsQueuePlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentTrackTitle, setCurrentTrackTitle] = useState<string | null>(null);
  const [currentTrackArtist, setCurrentTrackArtist] = useState<string | null>(
    null,
  );

  useEffect(() => {
    playingTrackIdRef.current = playingTrackId;
  }, [playingTrackId]);

  useEffect(() => {
    void Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
    });
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      seededCommandsRef.current = false;
      appliedCommandRef.current = {};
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
    isPausedRef.current = false;
    setIsPaused(false);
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

  const pausePlayback = useCallback(async (): Promise<void> => {
    if (!soundRef.current) return;
    await soundRef.current.pauseAsync();
    isPausedRef.current = true;
    setIsPaused(true);
  }, []);

  const resumePlayback = useCallback(async (): Promise<void> => {
    if (!soundRef.current) return;
    await soundRef.current.playAsync();
    isPausedRef.current = false;
    setIsPaused(false);
  }, []);

  const togglePause = useCallback(async (): Promise<void> => {
    if (isPausedRef.current) {
      await resumePlayback();
    } else {
      await pausePlayback();
    }
  }, [pausePlayback, resumePlayback]);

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
        isPausedRef.current = false;
        setIsPaused(false);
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

  const skipToNext = useCallback(async (): Promise<void> => {
    const list = tracksRef.current;
    if (list.length === 0 || !playlistIdRef.current) return;

    const currentId = playingTrackIdRef.current;
    const index = currentId ? list.findIndex((track) => track.id === currentId) : -1;
    const nextIndex = index >= 0 ? index + 1 : 0;

    if (nextIndex >= list.length) {
      await stopPlayback();
      return;
    }

    isQueuePlayingRef.current = true;
    setIsQueuePlaying(true);
    isPausedRef.current = false;
    setIsPaused(false);
    await playTrackAtIndex(nextIndex);
  }, [playTrackAtIndex, stopPlayback]);

  const skipToPrevious = useCallback(async (): Promise<void> => {
    const list = tracksRef.current;
    if (list.length === 0 || !playlistIdRef.current) return;

    const currentId = playingTrackIdRef.current;
    const index = currentId ? list.findIndex((track) => track.id === currentId) : -1;

    if (index <= 0) {
      if (list.length === 0) return;
      isQueuePlayingRef.current = true;
      setIsQueuePlaying(true);
      isPausedRef.current = false;
      setIsPaused(false);
      await playTrackAtIndex(0);
      return;
    }

    isQueuePlayingRef.current = true;
    setIsQueuePlaying(true);
    isPausedRef.current = false;
    setIsPaused(false);
    await playTrackAtIndex(index - 1);
  }, [playTrackAtIndex]);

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
        if (isPausedRef.current) {
          await resumePlayback();
        } else if (soundRef.current) {
          await pausePlayback();
        } else {
          await stopPlayback();
        }
        return;
      }

      await stopPlayback();
      beginSession(nextPlaylistId, nextPlaylistTitle, tracks);
      isPausedRef.current = false;
      setIsPaused(false);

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
        isPausedRef.current = false;
        setIsPaused(false);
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
    [beginSession, pausePlayback, playingTrackId, resumePlayback, stopPlayback],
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

  const applyControlCommand = useCallback(
    async (action: string): Promise<void> => {
      const normalized = action.trim().toLowerCase();
      if (normalized === "pause") {
        await pausePlayback();
        return;
      }

      if (normalized === "play") {
        if (soundRef.current && isPausedRef.current) {
          await resumePlayback();
          return;
        }
        if (soundRef.current) {
          await soundRef.current.playAsync();
          return;
        }
        if (tracksRef.current.length === 0 || !playlistIdRef.current) {
          notifyRemoteCommandBlocked();
          return;
        }
        isQueuePlayingRef.current = true;
        setIsQueuePlaying(true);
        const currentId = playingTrackIdRef.current;
        const index = currentId
          ? tracksRef.current.findIndex((track) => track.id === currentId)
          : 0;
        await playTrackAtIndex(index >= 0 ? index : 0);
        return;
      }

      if (normalized === "next") {
        if (tracksRef.current.length === 0 || !playlistIdRef.current) {
          notifyRemoteCommandBlocked();
          return;
        }
        await skipToNext();
        return;
      }

      if (normalized === "previous" || normalized === "prev") {
        if (tracksRef.current.length === 0 || !playlistIdRef.current) {
          notifyRemoteCommandBlocked();
          return;
        }
        await skipToPrevious();
      }
    },
    [
      notifyRemoteCommandBlocked,
      pausePlayback,
      playTrackAtIndex,
      resumePlayback,
      skipToNext,
      skipToPrevious,
    ],
  );

  // Apply delegated device commands globally (owner need not stay on Music Control).
  useEffect(() => {
    if (!isAuthenticated) return;

    let cancelled = false;

    const pollOwnedDevices = async (): Promise<void> => {
      try {
        const owned = await devicesApi.listDevices();
        if (cancelled) return;

        if (!seededCommandsRef.current) {
          for (const device of owned) {
            if (!device.last_action || device.last_updated_at == null) continue;
            appliedCommandRef.current[device.id] =
              `${device.last_action}:${device.last_updated_at}`;
          }
          seededCommandsRef.current = true;
          return;
        }

        for (const device of owned) {
          if (!device.last_action || device.last_updated_at == null) continue;
          const key = `${device.last_action}:${device.last_updated_at}`;
          if (appliedCommandRef.current[device.id] === key) continue;
          appliedCommandRef.current[device.id] = key;
          await applyControlCommand(device.last_action);
        }
      } catch {
        // Background poll — ignore transient network errors.
      }
    };

    void pollOwnedDevices();
    const interval = setInterval(() => void pollOwnedDevices(), DEVICE_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [isAuthenticated, applyControlCommand]);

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
      isPaused,
      currentTrackTitle,
      currentTrackArtist,
      isBarVisible,
      isActivePlaylist,
      syncPlaylistTracks,
      playPreview,
      togglePlaylistQueue,
      stopPlayback,
      pausePlayback,
      resumePlayback,
      togglePause,
      skipToPrevious,
      skipToNext,
      applyControlCommand,
    }),
    [
      playlistId,
      playlistTitle,
      playingTrackId,
      loadingPreviewId,
      isQueuePlaying,
      isPaused,
      currentTrackTitle,
      currentTrackArtist,
      isBarVisible,
      isActivePlaylist,
      syncPlaylistTracks,
      playPreview,
      togglePlaylistQueue,
      stopPlayback,
      pausePlayback,
      resumePlayback,
      togglePause,
      skipToPrevious,
      skipToNext,
      applyControlCommand,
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
