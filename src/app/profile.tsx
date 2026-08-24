import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import ScreenHeader from "../components/screen_header";
import ServerSettings from "../components/server_settings";
import * as authApi from "../lib/api/auth";
import { ApiError } from "../lib/api/client";
import * as userApi from "../lib/api/user";
import { useAuth } from "../lib/auth/AuthContext";
import {
  describeGoogleAuthError,
  getGoogleIdToken,
  isGoogleSignInAvailable,
} from "../lib/auth/google";
import { usePlaybackBottomInset } from "../lib/playback/usePlaybackBottomInset";

const musicGenres = [
  "Pop",
  "Rock",
  "Hip-Hop / Rap",
  "R&B / Soul",
  "Électronique / Dance",
  "Jazz",
  "Classique",
  "Country",
  "Blues",
  "Folk",
  "Metal",
  "Reggae",
  "Latine",
];

function parseGenres(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((g) => typeof g === "string") : [];
  } catch {
    return [];
  }
}

export default function Profile() {
  const router = useRouter();
  const playbackBottomInset = usePlaybackBottomInset(36);
  const { user, isAuthenticated, isLoading: isAuthLoading, refreshUser } =
    useAuth();

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isGoogleBusy, setIsGoogleBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bioFriends, setBioFriends] = useState("");
  const [phone, setPhone] = useState("");
  const [privateNotes, setPrivateNotes] = useState("");
  const [musicPrefs, setMusicPrefs] = useState<string[]>([]);

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthLoading, isAuthenticated, router]);

  useEffect(() => {
    if (user) {
      setDisplayName(user.display_name ?? "");
      setAvatarUrl(user.avatar_url ?? "");
      setBioFriends(user.bio_friends ?? "");
      setPhone(user.phone ?? "");
      setPrivateNotes(user.private_notes ?? "");
      setMusicPrefs(parseGenres(user.music_preferences));
      setIsLoading(false);
    }
  }, [user]);

  const describeError = (error: unknown): string => {
    if (error instanceof ApiError) return error.message;
    if (error instanceof Error) return error.message;
    return "Une erreur s'est produite. Veuillez réessayer.";
  };

  const handleSaveProfile = async (): Promise<void> => {
    setIsSaving(true);
    setStatusMessage("");
    try {
      await userApi.updateMe({
        display_name: displayName,
        avatar_url: avatarUrl,
        bio_friends: bioFriends,
        phone,
        private_notes: privateNotes,
        music_preferences: JSON.stringify(musicPrefs),
      });
      await refreshUser();
      setStatusMessage("Profil enregistré.");
    } catch (error) {
      setStatusMessage(describeError(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleLinkGoogle = async (): Promise<void> => {
    setIsGoogleBusy(true);
    setStatusMessage("");
    try {
      const idToken = await getGoogleIdToken();
      await authApi.googleLink(idToken);
      await refreshUser();
      setStatusMessage("Compte Google associé.");
    } catch (error) {
      setStatusMessage(describeGoogleAuthError(error));
    } finally {
      setIsGoogleBusy(false);
    }
  };

  if (isAuthLoading || isLoading || !user) {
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
      <ScreenHeader title="Profil" />

      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingBottom: playbackBottomInset },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerCard}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(displayName || user.email).slice(0, 2).toUpperCase()}
              </Text>
            </View>
          )}
          <Text style={styles.kicker}>Profil</Text>
          <Text style={styles.title}>
            Personnalisez votre identité et votre partage.
          </Text>
          <Text style={styles.subtitle}>{user.email}</Text>
          {!user.email_verified && (
            <Text style={styles.warningText}>
              Votre e-mail n'est pas encore vérifié.
            </Text>
          )}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>
            Informations publiques (visibles par tous)
          </Text>
          <TextInput
            style={styles.input}
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Nom affiché"
            placeholderTextColor="#8C92A4"
          />
          <TextInput
            style={[styles.input, styles.inputSpacing]}
            value={avatarUrl}
            onChangeText={setAvatarUrl}
            placeholder="URL de l'image d'avatar"
            placeholderTextColor="#8C92A4"
            autoCapitalize="none"
            keyboardType="url"
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>
            Informations réservées aux amis
          </Text>
          <TextInput
            style={styles.input}
            value={bioFriends}
            onChangeText={setBioFriends}
            placeholder="Informations partagées uniquement avec vos amis..."
            placeholderTextColor="#8C92A4"
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>
            Informations privées (strictement personnelles)
          </Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="Numéro de téléphone"
            keyboardType="phone-pad"
            placeholderTextColor="#8C92A4"
          />
          <TextInput
            style={[styles.input, styles.inputSpacing]}
            value={privateNotes}
            onChangeText={setPrivateNotes}
            placeholder="Notes privées (visibles uniquement par vous)"
            placeholderTextColor="#8C92A4"
            multiline
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Préférences musicales</Text>
          <Text style={styles.helperText}>
            Sélectionnez un ou plusieurs genres dans la liste ci-dessous.
          </Text>
          <View style={styles.genreGrid}>
            {musicGenres.map((genre) => {
              const isSelected = musicPrefs.includes(genre);

              return (
                <TouchableOpacity
                  key={genre}
                  style={[
                    styles.genreChip,
                    isSelected
                      ? styles.genreChipSelected
                      : styles.genreChipUnselected,
                  ]}
                  onPress={() => {
                    setMusicPrefs((current) =>
                      current.includes(genre)
                        ? current.filter((item) => item !== genre)
                        : [...current, genre],
                    );
                  }}
                >
                  <Text
                    style={[
                      styles.genreChipText,
                      isSelected
                        ? styles.genreChipTextSelected
                        : styles.genreChipTextUnselected,
                    ]}
                  >
                    {genre}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {isGoogleSignInAvailable() && (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Comptes connectés</Text>

            <TouchableOpacity
              style={[
                styles.socialLinkButton,
                user.google_linked ? styles.linked : styles.unlinked,
              ]}
              onPress={user.google_linked ? undefined : handleLinkGoogle}
              disabled={user.google_linked || isGoogleBusy}
            >
              {isGoogleBusy ? (
                <ActivityIndicator color="#F6F8FF" />
              ) : (
                <Text style={styles.socialLinkText}>
                  {user.google_linked
                    ? "Compte Google associé"
                    : "Associer mon compte Google"}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {!!statusMessage && (
          <View style={styles.statusBanner}>
            <Text style={styles.statusMessage}>{statusMessage}</Text>
          </View>
        )}

        <TouchableOpacity
          style={styles.saveButton}
          onPress={handleSaveProfile}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.buttonText}>Enregistrer les modifications</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push("/friends")}
        >
          <Text style={styles.backButtonText}>Gérer les amis</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push("/logs")}
        >
          <Text style={styles.backButtonText}>Journal d'activité</Text>
        </TouchableOpacity>

        <ServerSettings />
      </ScrollView>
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
  container: {
    flexGrow: 1,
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
  avatar: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: "#F7A21A",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  avatarText: { color: "#08111F", fontSize: 24, fontWeight: "800" },
  avatarImage: {
    width: 66,
    height: 66,
    borderRadius: 33,
    marginBottom: 16,
    backgroundColor: "#202A3D",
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
  warningText: {
    marginTop: 8,
    color: "#FFC978",
    fontSize: 13,
    fontWeight: "700",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 12,
    color: "#F6F8FF",
  },
  sectionCard: {
    backgroundColor: "rgba(12, 20, 36, 0.9)",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#D8DEF3",
    marginBottom: 10,
  },
  helperText: { fontSize: 13, color: "#8C92A4", marginBottom: 12 },
  input: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 16,
    padding: 14,
    fontSize: 16,
    color: "#F6F8FF",
  },
  inputSpacing: { marginTop: 10 },
  socialLinkButton: {
    padding: 14,
    borderRadius: 16,
    alignItems: "center",
    marginBottom: 10,
    borderWidth: 1,
  },
  genreGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  genreChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  genreChipSelected: {
    backgroundColor: "#F7A21A",
    borderColor: "#F7A21A",
  },
  genreChipUnselected: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  genreChipText: {
    fontSize: 14,
    fontWeight: "700",
  },
  genreChipTextSelected: { color: "#08111F" },
  genreChipTextUnselected: { color: "#D8DEF3" },
  linked: {
    backgroundColor: "rgba(247, 162, 26, 0.14)",
    borderColor: "#F7A21A",
  },
  unlinked: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  socialLinkText: { fontWeight: "800", color: "#F6F8FF" },
  statusBanner: {
    borderRadius: 16,
    backgroundColor: "rgba(17, 196, 182, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(17, 196, 182, 0.22)",
    padding: 12,
  },
  statusMessage: { color: "#D9FFF8", fontSize: 14, lineHeight: 20 },
  saveButton: {
    backgroundColor: "#FF7A00",
    padding: 15,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 10,
  },
  buttonText: { color: "white", fontWeight: "800", fontSize: 16 },
  backButton: {
    marginTop: 10,
    padding: 15,
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  backButtonText: { color: "#8CC6FF", fontWeight: "800" },
});
