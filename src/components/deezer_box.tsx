import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, FlatList, Modal, Image, ActivityIndicator, Alert } from 'react-native';

// Typage des données renvoyées par l'API Deezer
interface DeezerTrack {
  id: number;
  title: string;
  artist: { name: string };
  album: { cover_small: string };
}

interface DeezerSearchModalProps {
  visible: boolean;
  onClose: () => void;
  onValidate: (selectedTracks: DeezerTrack[]) => void;
}

export default function DeezerSearchModal({ visible, onClose, onValidate }: DeezerSearchModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<DeezerTrack[]>([]);
  const [selectedTracks, setSelectedTracks] = useState<DeezerTrack[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Fonction pour interroger l'API publique de Deezer
  const searchDeezer = async () => {
    if (!searchQuery.trim()) return;
    
    setIsLoading(true);
    try {
      // ⚠️ Si tu es sur un vrai téléphone, remplace localhost par l'IP de ton ordi (ex: 192.168.1.x)
      const BACKEND_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';
      
      const response = await fetch(`${BACKEND_URL}/api/search-music?q=${encodeURIComponent(searchQuery)}`, {
  headers: {
    'ngrok-skip-browser-warning': 'true'
  }
});
      
      if (!response.ok) {
        throw new Error(`Erreur serveur: ${response.status}`);
      }

      const json = await response.json();
      
      // Ajout d'un log pour vérifier la structure de la réponse de ton backend
      console.log("Réponse backend:", json);
      
      if (json.data) {
        setResults(json.data);
      } else {
        // Si ton backend ne renvoie pas { data: [...] }, on prévient
        Alert.alert("Erreur", "Le format des données renvoyées par le serveur est incorrect.");
      }
    } catch (error) {
      console.error('Erreur lors de la recherche Deezer:', error);
      // Fait apparaître une popup sur le téléphone pour que tu saches pourquoi ça bloque
      Alert.alert("Erreur de connexion", error.message || "Impossible de joindre le serveur.");
    } finally {
      setIsLoading(false);
    }
  };

  // Ajouter ou retirer un son de la sélection
  const toggleTrack = (track: DeezerTrack) => {
    const isAlreadySelected = selectedTracks.some(t => t.id === track.id);
    if (isAlreadySelected) {
      setSelectedTracks(selectedTracks.filter(t => t.id !== track.id));
    } else {
      setSelectedTracks([...selectedTracks, track]);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        
        {/* En-tête */}
        <View style={styles.header}>
          <Text style={styles.title}>Rechercher des sons</Text>
          <Text style={styles.subtitle}>{selectedTracks.length} morceau(x) sélectionné(s)</Text>
        </View>

        {/* Barre de recherche */}
        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            placeholder="Titre, artiste, album..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={searchDeezer}
          />
          <TouchableOpacity style={styles.searchButton} onPress={searchDeezer}>
            <Text style={styles.searchButtonText}>Chercher</Text>
          </TouchableOpacity>
        </View>

        {/* Indicateur de chargement */}
        {isLoading && <ActivityIndicator size="large" color="#000" style={styles.loader} />}

        {/* Liste des résultats */}
        <FlatList
          data={results}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContainer}
          renderItem={({ item }) => {
            const isSelected = selectedTracks.some(t => t.id === item.id);
            return (
              <View style={[styles.trackCard, isSelected && styles.trackCardSelected]}>
                <Image source={{ uri: item.album.cover_small }} style={styles.coverImage} />
                <View style={styles.trackInfo}>
                  <Text style={styles.trackTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.trackArtist} numberOfLines={1}>{item.artist.name}</Text>
                </View>
                <TouchableOpacity 
                  style={[styles.addButton, isSelected && styles.removeButton]} 
                  onPress={() => toggleTrack(item)}
                >
                  <Text style={styles.addButtonText}>{isSelected ? '−' : '+'}</Text>
                </TouchableOpacity>
              </View>
            );
          }}
        />

        {/* Boutons d'action en bas */}
        <View style={styles.footer}>
          <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
            <Text style={styles.cancelButtonText}>Annuler</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.validateButton} 
            onPress={() => onValidate(selectedTracks)}
          >
            <Text style={styles.validateButtonText}>Valider la sélection</Text>
          </TouchableOpacity>
        </View>

      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF0F5', padding: 20 }, // Fond pastel rose/violet
  header: { marginBottom: 20, marginTop: 10 },
  title: { fontSize: 28, fontWeight: '900', color: '#000', textTransform: 'uppercase' },
  subtitle: { fontSize: 16, fontWeight: 'bold', color: '#666' },
  
  // Style néo-brutaliste pour la recherche
  searchRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  searchInput: { flex: 1, backgroundColor: '#FFF', borderWidth: 3, borderColor: '#000', padding: 15, fontSize: 16, fontWeight: 'bold', shadowColor: '#000', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0 },
  searchButton: { backgroundColor: '#98FB98', borderWidth: 3, borderColor: '#000', padding: 15, justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0 },
  searchButtonText: { fontWeight: '900', fontSize: 16, textTransform: 'uppercase' },
  
  loader: { marginVertical: 20 },
  listContainer: { paddingBottom: 100 },
  
  // Carte de musique néo-brutaliste
  trackCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderWidth: 3, borderColor: '#000', padding: 10, marginBottom: 15, shadowColor: '#000', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0 },
  trackCardSelected: { backgroundColor: '#E0FFFF' }, // Bleu pastel si sélectionné
  coverImage: { width: 50, height: 50, borderWidth: 2, borderColor: '#000', marginRight: 15 },
  trackInfo: { flex: 1 },
  trackTitle: { fontSize: 16, fontWeight: '900' },
  trackArtist: { fontSize: 14, fontWeight: 'bold', color: '#555' },
  
  // Bouton + et -
  addButton: { width: 40, height: 40, backgroundColor: '#FFB6C1', borderWidth: 3, borderColor: '#000', justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 2, height: 2 }, shadowOpacity: 1, shadowRadius: 0 },
  removeButton: { backgroundColor: '#FF6347' },
  addButtonText: { fontSize: 24, fontWeight: '900', color: '#000', lineHeight: 28 },
  
  footer: { flexDirection: 'row', gap: 15, paddingTop: 10, borderTopWidth: 3, borderTopColor: '#000', backgroundColor: '#FFF0F5', paddingBottom: 20 },
  cancelButton: { flex: 1, backgroundColor: '#FFF', borderWidth: 3, borderColor: '#000', padding: 15, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0 },
  cancelButtonText: { fontWeight: '900', fontSize: 16 },
  validateButton: { flex: 2, backgroundColor: '#87CEFA', borderWidth: 3, borderColor: '#000', padding: 15, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0 },
  validateButtonText: { fontWeight: '900', fontSize: 16, textTransform: 'uppercase' }
});