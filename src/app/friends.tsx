import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Screen from "../components/screen";
import ScreenHeader from "../components/screen_header";
import { ApiError } from "../lib/api/client";
import * as userApi from "../lib/api/user";
import { useAuth } from "../lib/auth/AuthContext";
import { normalizeEmail } from "../lib/email";
import { createLatestPollGuard } from "../lib/poll";
import { usePlaybackBottomInset } from "../lib/playback/usePlaybackBottomInset";
import type { Friendship } from "../lib/types";

const POLL_INTERVAL_MS = 4000;

export default function Friends() {
  const router = useRouter();
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const bottomInset = usePlaybackBottomInset();

  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [requestEmail, setRequestEmail] = useState("");
  const [isSendingRequest, setIsSendingRequest] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [busyEmail, setBusyEmail] = useState<string | null>(null);
  const pollGuardRef = useRef(createLatestPollGuard());

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthLoading, isAuthenticated, router]);

  const describeError = (error: unknown): string => {
    if (error instanceof ApiError) return error.message;
    return "Une erreur est survenue. Veuillez réessayer.";
  };

  const fetchFriends = useCallback(async () => {
    const pollId = pollGuardRef.current.mark();
    try {
      const data = await userApi.listFriends();
      if (!pollGuardRef.current.isLatest(pollId)) return;
      setFriendships(data);
      setLoadError("");
    } catch (error) {
      if (!pollGuardRef.current.isLatest(pollId)) return;
      setLoadError(describeError(error));
    } finally {
      if (pollGuardRef.current.isLatest(pollId)) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchFriends();
    const interval = setInterval(fetchFriends, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isAuthenticated, fetchFriends]);

  const handleSendRequest = async (): Promise<void> => {
    const email = normalizeEmail(requestEmail);
    if (!email) {
      setStatusMessage("Veuillez saisir une adresse e-mail.");
      return;
    }

    setIsSendingRequest(true);
    setStatusMessage("");
    try {
      await userApi.sendFriendRequest(email);
      setStatusMessage(`Demande d'amitié envoyée à ${email}.`);
      setRequestEmail("");
      await fetchFriends();
    } catch (error) {
      setStatusMessage(describeError(error));
    } finally {
      setIsSendingRequest(false);
    }
  };

  const handleAccept = async (email: string): Promise<void> => {
    setBusyEmail(email);
    setStatusMessage("");
    try {
      await userApi.acceptFriendRequest(email);
      await fetchFriends();
    } catch (error) {
      setStatusMessage(describeError(error));
    } finally {
      setBusyEmail(null);
    }
  };

  const incoming = friendships.filter(
    (f) => f.status === "pending" && f.direction === "incoming",
  );
  const outgoing = friendships.filter(
    (f) => f.status === "pending" && f.direction === "outgoing",
  );
  const accepted = friendships.filter((f) => f.status === "accepted");

  if (isAuthLoading) {
    return (
      <Screen centered>
        <ActivityIndicator size="large" color="#FF7A00" />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.topGlow} />
      <View style={styles.bottomGlow} />
      <ScreenHeader title="Amis" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: bottomInset },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerCard}>
          <Text style={styles.kicker}>Amis</Text>
          <Text style={styles.title}>Vos connexions</Text>
          <Text style={styles.subtitle}>
            Les amis peuvent voir vos informations de profil réservées aux amis,
            et recevoir la délégation du contrôle de playlists ou d'appareils.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Ajouter un ami</Text>
          <View style={styles.requestRow}>
            <TextInput
              style={styles.input}
              placeholder="E-mail de l'ami"
              placeholderTextColor="#8C92A4"
              autoCapitalize="none"
              keyboardType="email-address"
              value={requestEmail}
              onChangeText={setRequestEmail}
            />
            <TouchableOpacity
              style={styles.requestButton}
              onPress={handleSendRequest}
              disabled={isSendingRequest}
            >
              {isSendingRequest ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.requestButtonText}>Envoyer</Text>
              )}
            </TouchableOpacity>
          </View>
          {!!statusMessage && (
            <Text style={styles.helperText}>{statusMessage}</Text>
          )}
        </View>

        {isLoading ? (
          <ActivityIndicator color="#FF7A00" style={{ marginTop: 8 }} />
        ) : loadError ? (
          <Text style={styles.errorText}>{loadError}</Text>
        ) : (
          <>
            {incoming.length > 0 && (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionLabel}>
                  Demandes en attente
                </Text>
                {incoming.map((f) => (
                  <View key={f.email} style={styles.friendRow}>
                    <TouchableOpacity
                      style={styles.friendEmailTouchable}
                      onPress={() =>
                        router.push(`/user/${encodeURIComponent(f.email)}`)
                      }
                    >
                      <Text style={styles.friendEmail} numberOfLines={1}>
                        {f.email}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.acceptButton}
                      onPress={() => handleAccept(f.email)}
                      disabled={busyEmail === f.email}
                    >
                      {busyEmail === f.email ? (
                        <ActivityIndicator color="white" size="small" />
                      ) : (
                        <Text style={styles.acceptButtonText}>Accepter</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            {outgoing.length > 0 && (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionLabel}>Demandes envoyées</Text>
                {outgoing.map((f) => (
                  <TouchableOpacity
                    key={f.email}
                    style={styles.friendRow}
                    onPress={() =>
                      router.push(`/user/${encodeURIComponent(f.email)}`)
                    }
                  >
                    <Text style={styles.friendEmail} numberOfLines={1}>
                      {f.email}
                    </Text>
                    <Text style={styles.pendingText}>En attente</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>
                Vos amis ({accepted.length})
              </Text>
              {accepted.length === 0 ? (
                <Text style={styles.emptyText}>
                  Pas encore d'amis — envoyez une demande ci-dessus.
                </Text>
              ) : (
                accepted.map((f) => (
                  <TouchableOpacity
                    key={f.email}
                    style={styles.friendRow}
                    onPress={() =>
                      router.push(`/user/${encodeURIComponent(f.email)}`)
                    }
                  >
                    <Text style={styles.friendEmail} numberOfLines={1}>
                      {f.email}
                    </Text>
                    <Text style={styles.viewProfileText}>Voir le profil →</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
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
  scrollContainer: {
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
  requestRow: { flexDirection: "row", gap: 8 },
  input: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#F6F8FF",
  },
  requestButton: {
    backgroundColor: "#FF7A00",
    borderRadius: 14,
    paddingHorizontal: 18,
    justifyContent: "center",
  },
  requestButtonText: { color: "white", fontWeight: "800" },
  helperText: { fontSize: 13, color: "#8CC6FF" },
  errorText: { fontSize: 13, color: "#FF8686" },
  emptyText: { fontSize: 14, color: "#8C92A4" },
  friendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  friendEmail: {
    color: "#F6F8FF",
    fontSize: 14,
    fontWeight: "600",
    flexShrink: 1,
  },
  friendEmailTouchable: { flex: 1, minWidth: 0, marginRight: 8 },
  viewProfileText: { color: "#8CC6FF", fontSize: 12, fontWeight: "700" },
  pendingText: { color: "#8C92A4", fontSize: 12, fontWeight: "700" },
  acceptButton: {
    backgroundColor: "#11C4B6",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
  },
  acceptButtonText: { color: "#08111F", fontSize: 12, fontWeight: "800" },
  backButton: {
    marginTop: 6,
    padding: 15,
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  backButtonText: { color: "#8CC6FF", fontWeight: "800" },
});
