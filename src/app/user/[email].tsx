import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Screen from "../../components/screen";
import ScreenHeader from "../../components/screen_header";
import { ApiError } from "../../lib/api/client";
import * as userApi from "../../lib/api/user";
import { useAuth } from "../../lib/auth/AuthContext";
import { normalizeRouteParam } from "../../lib/navigation";
import { usePlaybackBottomInset } from "../../lib/playback/usePlaybackBottomInset";
import type { Friendship, UserProfile } from "../../lib/types";

type Relationship = "self" | "friends" | "incoming" | "outgoing" | "none";

function parseGenres(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((g) => typeof g === "string") : [];
  } catch {
    return [];
  }
}

export default function UserProfileScreen() {
  const params = useLocalSearchParams<{ email: string | string[] }>();
  const targetEmail = normalizeRouteParam(params.email) ?? "";
  const router = useRouter();
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [relationship, setRelationship] = useState<Relationship>("none");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loadErrorStatus, setLoadErrorStatus] = useState<number | null>(null);
  const [isSendingRequest, setIsSendingRequest] = useState(false);
  const [isAccepting, setIsAccepting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const bottomInset = usePlaybackBottomInset();

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthLoading, isAuthenticated, router]);

  const describeError = (error: unknown): string => {
    if (error instanceof ApiError) return error.message;
    return "Impossible de charger ce profil.";
  };

  const deriveRelationship = useCallback(
    (friendships: Friendship[]): Relationship => {
      if (!user || user.email === targetEmail) return "self";
      const match = friendships.find((f) => f.email === targetEmail);
      if (!match) return "none";
      if (match.status === "accepted") return "friends";
      if (match.status === "pending" && match.direction === "incoming")
        return "incoming";
      if (match.status === "pending" && match.direction === "outgoing")
        return "outgoing";
      return "none";
    },
    [user, targetEmail],
  );

  const fetchAll = useCallback(async () => {
    if (!targetEmail) return;
    try {
      const [profileData, friendships] = await Promise.all([
        userApi.getUser(targetEmail),
        userApi.listFriends(),
      ]);
      setProfile(profileData);
      setRelationship(deriveRelationship(friendships));
      setLoadError("");
      setLoadErrorStatus(null);
    } catch (error) {
      setLoadError(describeError(error));
      setLoadErrorStatus(error instanceof ApiError ? error.status : null);
    } finally {
      setIsLoading(false);
    }
  }, [targetEmail, deriveRelationship]);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchAll();
  }, [isAuthenticated, fetchAll]);

  const handleAddFriend = async (): Promise<void> => {
    setIsSendingRequest(true);
    setStatusMessage("");
    try {
      await userApi.sendFriendRequest(targetEmail);
      setRelationship("outgoing");
      setStatusMessage("Demande d'amitié envoyée.");
    } catch (error) {
      setStatusMessage(describeError(error));
    } finally {
      setIsSendingRequest(false);
    }
  };

  const handleAcceptFriend = async (): Promise<void> => {
    setIsAccepting(true);
    setStatusMessage("");
    try {
      await userApi.acceptFriendRequest(targetEmail);
      setRelationship("friends");
      setStatusMessage("Demande d'amitié acceptée.");
    } catch (error) {
      setStatusMessage(describeError(error));
    } finally {
      setIsAccepting(false);
    }
  };

  if (isAuthLoading || isLoading) {
    return (
      <Screen centered>
        <ActivityIndicator size="large" color="#FF7A00" />
      </Screen>
    );
  }

  if (loadError || !profile) {
    return (
      <Screen>
        <ScreenHeader title="Profil" />
        <View style={styles.centered}>
          <Text style={styles.errorText}>
            {loadErrorStatus === 404
              ? "Cet utilisateur n'existe pas."
              : loadError || "Profil introuvable."}
          </Text>
        </View>
      </Screen>
    );
  }

  const isSelf = relationship === "self";
  const isFriend = relationship === "friends" || isSelf;
  const displayName = profile.display_name || profile.email;
  const genres = parseGenres(profile.music_preferences);

  return (
    <Screen>
      <View style={styles.topGlow} />
      <View style={styles.bottomGlow} />
      <ScreenHeader title="Profil" />

      <ScrollView
        contentContainerStyle={[styles.scrollContainer, { paddingBottom: bottomInset }]}
      >
        <View style={styles.headerCard}>
          {profile.avatar_url ? (
            <Image source={{ uri: profile.avatar_url }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {displayName.slice(0, 2).toUpperCase()}
              </Text>
            </View>
          )}
          <Text style={styles.title}>{displayName}</Text>
          <Text style={styles.subtitle}>{profile.email}</Text>

          {isSelf && <Text style={styles.selfBadge}>C'est votre profil</Text>}

          {!isSelf && relationship === "friends" && (
            <Text style={styles.friendBadge}>Vous êtes amis</Text>
          )}

          {!isSelf && relationship === "none" && (
            <TouchableOpacity
              style={styles.addFriendButton}
              onPress={handleAddFriend}
              disabled={isSendingRequest}
            >
              {isSendingRequest ? (
                <ActivityIndicator color="#08111F" />
              ) : (
                <Text style={styles.addFriendButtonText}>Ajouter en ami</Text>
              )}
            </TouchableOpacity>
          )}

          {!isSelf && relationship === "outgoing" && (
            <Text style={styles.pendingBadge}>Demande d'amitié envoyée</Text>
          )}

          {!isSelf && relationship === "incoming" && (
            <TouchableOpacity
              style={styles.addFriendButton}
              onPress={handleAcceptFriend}
              disabled={isAccepting}
            >
              {isAccepting ? (
                <ActivityIndicator color="#08111F" />
              ) : (
                <Text style={styles.addFriendButtonText}>
                  Accepter sa demande d'amitié
                </Text>
              )}
            </TouchableOpacity>
          )}

          {!!statusMessage && (
            <Text style={styles.statusMessage}>{statusMessage}</Text>
          )}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Bio</Text>
          {profile.bio_friends ? (
            <Text style={styles.bodyText}>{profile.bio_friends}</Text>
          ) : isSelf ? (
            <Text style={styles.emptyText}>
              Vous n'avez pas encore ajouté de bio pour vos amis. Modifiez-la
              depuis votre profil.
            </Text>
          ) : isFriend ? (
            <Text style={styles.emptyText}>
              Cette personne n'a pas encore ajouté de bio.
            </Text>
          ) : (
            <Text style={styles.emptyText}>
              Informations réservées aux amis.
            </Text>
          )}
        </View>

        {isSelf && (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionLabel}>
              Informations privées (visibles uniquement par vous)
            </Text>
            <Text style={styles.bodyText}>
              Téléphone : {profile.phone || "Non renseigné"}
            </Text>
            <Text style={styles.bodyText}>
              Notes privées : {profile.private_notes || "Non renseignées"}
            </Text>
            <Text style={styles.bodyText}>
              Préférences musicales :{" "}
              {genres.length > 0 ? genres.join(", ") : "Non renseignées"}
            </Text>
            <TouchableOpacity
              style={styles.editLink}
              onPress={() => router.push("/profile")}
            >
              <Text style={styles.editLinkText}>Modifier mon profil →</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#08111F" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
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
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
    gap: 14,
  },
  headerCard: {
    backgroundColor: "rgba(12, 20, 36, 0.96)",
    borderRadius: 28,
    padding: 22,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#F7A21A",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  avatarText: { color: "#08111F", fontSize: 26, fontWeight: "800" },
  avatarImage: {
    width: 72,
    height: 72,
    borderRadius: 36,
    marginBottom: 14,
    backgroundColor: "#202A3D",
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#F6F8FF",
    textAlign: "center",
  },
  subtitle: { fontSize: 14, color: "#B8C1D9", marginTop: 4 },
  selfBadge: {
    marginTop: 12,
    color: "#8CC6FF",
    fontSize: 13,
    fontWeight: "700",
  },
  friendBadge: {
    marginTop: 12,
    color: "#11C4B6",
    fontSize: 13,
    fontWeight: "800",
  },
  pendingBadge: {
    marginTop: 12,
    color: "#8C92A4",
    fontSize: 13,
    fontWeight: "700",
  },
  addFriendButton: {
    marginTop: 14,
    backgroundColor: "#F7A21A",
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 12,
    alignItems: "center",
  },
  addFriendButtonText: { color: "#08111F", fontWeight: "800" },
  statusMessage: {
    marginTop: 10,
    color: "#8CC6FF",
    fontSize: 13,
    textAlign: "center",
  },
  sectionCard: {
    backgroundColor: "rgba(12, 20, 36, 0.9)",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    gap: 8,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#D8DEF3",
  },
  bodyText: { fontSize: 14, color: "#F6F8FF", lineHeight: 20 },
  emptyText: { fontSize: 14, color: "#8C92A4", lineHeight: 20 },
  errorText: { fontSize: 15, color: "#FF8686", textAlign: "center" },
  editLink: { marginTop: 6 },
  editLinkText: { color: "#8CC6FF", fontWeight: "700", fontSize: 13 },
});
