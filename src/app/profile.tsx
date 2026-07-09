import { useRouter } from "expo-router";
import { useState } from "react";
import {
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
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>👤 My Profile</Text>

      <View style={styles.section}>
        <Text style={styles.label}>
          Public information (visible to everyone)
        </Text>
        <TextInput
          style={styles.input}
          value={publicInfo}
          onChangeText={setPublicInfo}
          placeholder="Display name, public bio..."
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Friends-only information</Text>
        <TextInput
          style={styles.input}
          value={friendsInfo}
          onChangeText={setFriendsInfo}
          placeholder="Information shared only with friends..."
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>
          Private information (strictly personal)
        </Text>
        <TextInput
          style={styles.input}
          value={privateInfo}
          onChangeText={setPrivateInfo}
          secureTextEntry={false}
          keyboardType="email-address"
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Music preferences</Text>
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

      <Text style={styles.sectionTitle}>Connected Accounts</Text>

      <TouchableOpacity
        style={[
          styles.socialLinkButton,
          isGoogleLinked ? styles.linked : styles.unlinked,
        ]}
        onPress={() => setIsGoogleLinked(!isGoogleLinked)}
      >
        <Text style={styles.socialLinkText}>
          {isGoogleLinked ? "🔴 Unlink Google" : "🔵 Link my Google account"}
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
            ? "🔴 Unlink Facebook"
            : "🔵 Link my Facebook account"}
        </Text>
      </TouchableOpacity>

      {/* Actions */}
      <TouchableOpacity style={styles.saveButton} onPress={handleSaveProfile}>
        <Text style={styles.buttonText}>Save changes</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backButtonText}>Back</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, backgroundColor: "#F8F9FA" },
  title: { fontSize: 26, fontWeight: "bold", marginBottom: 25, marginTop: 20 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 20,
    marginBottom: 10,
    color: "#495057",
  },
  section: { marginBottom: 15, width: "100%" },
  label: { fontSize: 14, fontWeight: "600", color: "#6C757D", marginBottom: 5 },
  helperText: { fontSize: 13, color: "#6C757D", marginBottom: 10 },
  input: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#CED4DA",
    borderRadius: 5,
    padding: 10,
    fontSize: 16,
  },
  socialLinkButton: {
    padding: 12,
    borderRadius: 5,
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
    backgroundColor: "#007AFF",
    borderColor: "#007AFF",
  },
  genreChipUnselected: {
    backgroundColor: "#FFF",
    borderColor: "#CED4DA",
  },
  genreChipText: {
    fontSize: 14,
    fontWeight: "600",
  },
  genreChipTextSelected: { color: "#FFF" },
  genreChipTextUnselected: { color: "#495057" },
  linked: { backgroundColor: "#FFF", borderColor: "#DC3545" },
  unlinked: { backgroundColor: "#FFF", borderColor: "#007AFF" },
  socialLinkText: { fontWeight: "bold" },
  saveButton: {
    backgroundColor: "#28A745",
    padding: 15,
    borderRadius: 5,
    alignItems: "center",
    marginTop: 25,
  },
  buttonText: { color: "white", fontWeight: "bold", fontSize: 16 },
  backButton: { marginTop: 15, padding: 15, alignItems: "center" },
  backButtonText: { color: "#007AFF", fontWeight: "bold" },
});
