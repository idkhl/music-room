import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Screen from "./screen";
import ScreenBody from "./screen_body";
import { searchDeezerTracks } from "../lib/deezer";
import type { DeezerTrack } from "../lib/types";

interface DeezerSearchModalProps {
  visible: boolean;
  onClose: () => void;
  onValidate: (selectedTracks: DeezerTrack[]) => void;
}

export default function DeezerSearchModal({
  visible,
  onClose,
  onValidate,
}: DeezerSearchModalProps) {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<DeezerTrack[]>([]);
  const [selectedTracks, setSelectedTracks] = useState<DeezerTrack[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!visible) {
      setSearchQuery("");
      setResults([]);
      setSelectedTracks([]);
      setHasSearched(false);
      setErrorMessage("");
      setIsLoading(false);
    }
  }, [visible]);

  const searchDeezer = async (): Promise<void> => {
    const query = searchQuery.trim();
    if (!query) return;

    setIsLoading(true);
    setErrorMessage("");
    setHasSearched(true);
    try {
      const tracks = await searchDeezerTracks(query);
      setResults(tracks);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Impossible de contacter Deezer.";
      setErrorMessage(message);
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleTrack = (track: DeezerTrack): void => {
    setSelectedTracks((current) =>
      current.some((t) => t.id === track.id)
        ? current.filter((t) => t.id !== track.id)
        : [...current, track],
    );
  };

  const handleValidate = (): void => {
    if (selectedTracks.length === 0) {
      setErrorMessage("Sélectionne au moins un morceau avec le bouton +.");
      return;
    }
    onValidate(selectedTracks);
  };

  let emptyMessage = "Tape un artiste ou un titre, puis appuie sur Chercher.";
  if (hasSearched && !isLoading && results.length === 0 && !errorMessage) {
    emptyMessage = `Aucun résultat pour « ${searchQuery.trim()} ».`;
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <Screen style={styles.screen}>
        <ScreenBody keyboard>
          <View style={styles.header}>
            <Text style={styles.title}>Rechercher sur Deezer</Text>
            <Text style={styles.subtitle}>
              {selectedTracks.length} morceau(x) sélectionné(s)
            </Text>
          </View>

          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              placeholder="Ex. eminem, daft punk..."
              placeholderTextColor="#8C92A4"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={searchDeezer}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            <TouchableOpacity
              style={styles.searchButton}
              onPress={searchDeezer}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#08111F" />
              ) : (
                <Text style={styles.searchButtonText}>Chercher</Text>
              )}
            </TouchableOpacity>
          </View>

          {!!errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}

          <FlatList
            style={styles.list}
            data={results}
            keyExtractor={(item) => item.id.toString()}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets
            ListEmptyComponent={
              !isLoading ? (
                <Text style={styles.emptyText}>{emptyMessage}</Text>
              ) : null
            }
            renderItem={({ item }) => {
              const isSelected = selectedTracks.some((t) => t.id === item.id);
              return (
                <View style={[styles.trackCard, isSelected && styles.trackCardSelected]}>
                  <Image source={{ uri: item.album.cover_small }} style={styles.coverImage} />
                  <View style={styles.trackInfo}>
                    <Text style={styles.trackTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.trackArtist} numberOfLines={1}>
                      {item.artist.name}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.addButton, isSelected && styles.removeButton]}
                    onPress={() => toggleTrack(item)}
                  >
                    <Text style={styles.addButtonText}>{isSelected ? "−" : "+"}</Text>
                  </TouchableOpacity>
                </View>
              );
            }}
          />

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.validateButton} onPress={handleValidate}>
              <Text style={styles.validateButtonText}>Ajouter à la playlist</Text>
            </TouchableOpacity>
          </View>
        </ScreenBody>
      </Screen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#08111F" },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8, gap: 4 },
  title: { fontSize: 22, fontWeight: "800", color: "#F6F8FF" },
  subtitle: { fontSize: 14, color: "#B8C1D9" },
  searchRow: { flexDirection: "row", gap: 8, paddingHorizontal: 20, marginBottom: 8 },
  searchInput: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#F6F8FF",
    fontSize: 16,
  },
  searchButton: {
    backgroundColor: "#FF7A00",
    borderRadius: 14,
    paddingHorizontal: 16,
    justifyContent: "center",
    minWidth: 96,
    alignItems: "center",
  },
  searchButtonText: { color: "white", fontWeight: "800" },
  errorText: {
    color: "#FF8686",
    fontSize: 13,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingBottom: 12, flexGrow: 1 },
  emptyText: {
    color: "#8C92A4",
    fontSize: 14,
    textAlign: "center",
    marginTop: 32,
    lineHeight: 20,
    paddingHorizontal: 12,
  },
  trackCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(12, 20, 36, 0.9)",
    padding: 12,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    gap: 10,
  },
  trackCardSelected: { borderColor: "#FF7A00" },
  coverImage: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: "#202A3D",
  },
  trackInfo: { flex: 1, minWidth: 0 },
  trackTitle: { fontSize: 15, fontWeight: "700", color: "#F6F8FF" },
  trackArtist: { fontSize: 13, color: "#B8C1D9", marginTop: 2 },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  removeButton: { backgroundColor: "#FF7A00" },
  addButtonText: { fontSize: 20, fontWeight: "800", color: "#F6F8FF" },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.08)",
  },
  cancelButton: {
    flex: 1,
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  cancelButtonText: { color: "#8CC6FF", fontWeight: "700" },
  validateButton: {
    flex: 2,
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
    backgroundColor: "#FF7A00",
  },
  validateButtonText: { color: "white", fontWeight: "800" },
});
