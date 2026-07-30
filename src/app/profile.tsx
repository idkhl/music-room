import { useRouter } from "expo-router";
import { useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const musicGenres = [
  "Pop",
  "Rock",
  "Hip-Hop / Rap",
  "R&B / Soul",
  "Electronic / Dance",
  "Jazz",
  "Classical",
  "Country",
  "Blues",
  "Folk",
  "Metal",
  "Reggae",
  "Latin",
];

export default function Profile() {
  const router = useRouter();

  const [publicInfo, setPublicInfo] = useState("John Doe");
  const [friendsInfo, setFriendsInfo] = useState(
    "Available for weekend parties!",
  );
  const [privateInfo, setPrivateInfo] = useState("john.doe@email.com");
  const [musicPrefs, setMusicPrefs] = useState<string[]>(["Rock", "Jazz"]);

  const [isGoogleLinked, setIsGoogleLinked] = useState(false);
  const [isFacebookLinked, setIsFacebookLinked] = useState(false);

  const handleSaveProfile = (): void => {
    // TODO: Send the updated data to the backend REST API.
    console.log("Profile saved", {
      publicInfo,
      friendsInfo,
      privateInfo,
      musicPrefs,
    });
    router.back();
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topGlow} />
      <View style={styles.bottomGlow} />

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>JD</Text>
          </View>
          <Text style={styles.kicker}>Profile</Text>
          <Text style={styles.title}>Tune your identity and sharing.</Text>
          <Text style={styles.subtitle}>
            Control what people see, what friends get, and how your taste is
            represented.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>
            Public information (visible to everyone)
          </Text>
          <TextInput
            style={styles.input}
            value={publicInfo}
            onChangeText={setPublicInfo}
            placeholder="Display name, public bio..."
            placeholderTextColor="#8C92A4"
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Friends-only information</Text>
          <TextInput
            style={styles.input}
            value={friendsInfo}
            onChangeText={setFriendsInfo}
            placeholder="Information shared only with friends..."
            placeholderTextColor="#8C92A4"
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>
            Private information (strictly personal)
          </Text>
          <TextInput
            style={styles.input}
            value={privateInfo}
            onChangeText={setPrivateInfo}
            secureTextEntry={false}
            keyboardType="email-address"
            placeholderTextColor="#8C92A4"
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Music preferences</Text>
          <Text style={styles.helperText}>
            Select one or more genres from the list below.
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

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Connected accounts</Text>

          <TouchableOpacity
            style={[
              styles.socialLinkButton,
              isGoogleLinked ? styles.linked : styles.unlinked,
            ]}
            onPress={() => setIsGoogleLinked(!isGoogleLinked)}
          >
            <Text style={styles.socialLinkText}>
              {isGoogleLinked ? "Unlink Google" : "Link my Google account"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.socialLinkButton,
              isFacebookLinked ? styles.linked : styles.unlinked,
            ]}
            onPress={() => setIsFacebookLinked(!isFacebookLinked)}
          >
            <Text style={styles.socialLinkText}>
              {isFacebookLinked
                ? "Unlink Facebook"
                : "Link my Facebook account"}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.saveButton} onPress={handleSaveProfile}>
          <Text style={styles.buttonText}>Save changes</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#08111F" },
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
  label: { fontSize: 14, fontWeight: "600", color: "#6C757D", marginBottom: 5 },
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
  socialLinkButton: {
    padding: 14,
    borderRadius: 16,
    alignItems: "center",
    marginBottom: 10,
    borderWidth: 1,
  },
  section: { marginBottom: 15, width: "100%" },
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
  saveButton: {
    backgroundColor: "#FF7A00",
    padding: 15,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 25,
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
