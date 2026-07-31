import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Audio } from 'expo-av';

export default function PlaylistDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();

  const [playlist, setPlaylist] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // États pour la lecture audio
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);

  // 1. Récupération des données de la playlist
  useEffect(() => {
    const fetchPlaylistDetails = async () => {
      try {
        const BACKEND_URL =
          process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000";

        const response = await fetch(`${BACKEND_URL}/api/playlists/${id}`, {
  headers: {
    'ngrok-skip-browser-warning': 'true'
  }
});

        if (!response.ok) {
          throw new Error("Playlist introuvable");
        }

        const data = await response.json();
        setPlaylist(data);
      } catch (error) {
        console.error("Erreur lors de la récupération :", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (id) {
      fetchPlaylistDetails();
    }
  }, [id]);

  // 2. Fonction pour lire ou mettre en pause un morceau
  const playTrack = async (trackId: string, previewUrl: string) => {
    // Si on clique sur le son qui joue déjà, on l'arrête
    if (playingTrackId === trackId) {
      if (sound) await sound.stopAsync();
      setPlayingTrackId(null);
      return;
    }

    // Si un autre son jouait, on le décharge de la mémoire
    if (sound) {
      await sound.unloadAsync();
    }

    if (!previewUrl) {
      alert("Aucun extrait disponible pour ce morceau.");
      return;
    }

    try {
      // On charge et on joue le nouveau son
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: previewUrl },
        { shouldPlay: true }
      );
      
      setSound(newSound);
      setPlayingTrackId(trackId);

      // Quand le son est terminé, on remet le bouton à zéro
      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setPlayingTrackId(null);
        }
      });
    } catch (error) {
      console.error("Erreur de lecture audio :", error);
    }
  };

  // 3. Nettoyage : coupe la musique si on quitte la page de la playlist
  useEffect(() => {
    return sound
      ? () => {
          sound.unloadAsync();
        }
      : undefined;
  }, [sound]);


  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#FF7A00" />
      </View>
    );
  }

  if (!playlist) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Impossible de charger la playlist.</Text>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>Retour</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>← Retour</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{playlist.name}</Text>
        <Text style={styles.subtitle}>
          {playlist.tracks?.length || 0} morceaux
        </Text>
      </View>

      <FlatList
        data={playlist.tracks}
        keyExtractor={(item, index) => item.id?.toString() || index.toString()}
        contentContainerStyle={styles.listContainer}
        renderItem={({ item }) => {
          const isPlaying = playingTrackId === item.id;
          
          return (
            <View style={styles.trackCard}>
              {item.album?.cover_small && (
                <Image
                  source={{ uri: item.album.cover_small }}
                  style={styles.coverImage}
                />
              )}
              <View style={styles.trackInfo}>
                <Text style={styles.trackTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.trackArtist} numberOfLines={1}>
                  {item.artist?.name}
                </Text>
              </View>

              {/* Nouveau bouton Play ajouté ici */}
              <TouchableOpacity 
                style={[styles.playButton, isPlaying && styles.playingButton]}
                onPress={() => playTrack(item.id, item.preview)}
              >
                <Text style={styles.playButtonText}>{isPlaying ? '⏸' : '▶️'}</Text>
              </TouchableOpacity>
            </View>
          );
        }}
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
  },
  header: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
  },
  backButton: { marginBottom: 15 },
  backButtonText: { color: "#8CC6FF", fontSize: 16, fontWeight: "700" },
  title: { fontSize: 32, fontWeight: "800", color: "#F6F8FF", marginBottom: 5 },
  subtitle: { fontSize: 15, color: "#B8C1D9" },
  errorText: { color: "#F6F8FF", fontSize: 16, marginBottom: 20 },
  listContainer: { padding: 20 },
  trackCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(12, 20, 36, 0.9)",
    padding: 12,
    borderRadius: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  coverImage: { width: 50, height: 50, borderRadius: 8, marginRight: 15 },
  trackInfo: { flex: 1 },
  trackTitle: { fontSize: 16, fontWeight: "700", color: "#F6F8FF" },
  trackArtist: { fontSize: 14, color: "#B8C1D9", marginTop: 2 },
  
  // Nouveaux styles pour le bouton play
  playButton: { 
    width: 40, 
    height: 40, 
    backgroundColor: 'rgba(255, 255, 255, 0.1)', 
    borderRadius: 20, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  playingButton: { 
    backgroundColor: '#FF7A00' 
  },
  playButtonText: { 
    fontSize: 18, 
    marginLeft: 2 
  },
});