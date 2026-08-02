import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { ApiError } from "../lib/api/client";
import * as userApi from "../lib/api/user";
import { useAuth } from "../lib/auth/AuthContext";
import type { Friendship } from "../lib/types";

const POLL_INTERVAL_MS = 4000;

export default function Friends() {
  const router = useRouter();
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();

  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [requestEmail, setRequestEmail] = useState("");
  const [isSendingRequest, setIsSendingRequest] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [busyEmail, setBusyEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthLoading, isAuthenticated, router]);

  const describeError = (error: unknown): string => {
    if (error instanceof ApiError) return error.message;
    return "Something went wrong. Please try again.";
  };

  const fetchFriends = useCallback(async () => {
    try {
      const data = await userApi.listFriends();
      setFriendships(data);
      setLoadError("");
    } catch (error) {
      setLoadError(describeError(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchFriends();
    const interval = setInterval(fetchFriends, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isAuthenticated, fetchFriends]);

  const handleSendRequest = async (): Promise<void> => {
    const email = requestEmail.trim();
    if (!email) return;

    setIsSendingRequest(true);
    setStatusMessage("");
    try {
      await userApi.sendFriendRequest(email);
      setStatusMessage(`Friend request sent to ${email}.`);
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
      <SafeAreaView style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color="#FF7A00" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Friends</Text>
        <Text style={styles.subtitle}>
          Friends can see your friends-only profile info, and can be
          delegated playlist or device control.
        </Text>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Add a friend</Text>
          <View style={styles.requestRow}>
            <TextInput
              style={styles.input}
              placeholder="Friend's email"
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
                <Text style={styles.requestButtonText}>Send</Text>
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
                  Requests waiting for you
                </Text>
                {incoming.map((f) => (
                  <View key={f.email} style={styles.friendRow}>
                    <Text style={styles.friendEmail}>{f.email}</Text>
                    <TouchableOpacity
                      style={styles.acceptButton}
                      onPress={() => handleAccept(f.email)}
                      disabled={busyEmail === f.email}
                    >
                      {busyEmail === f.email ? (
                        <ActivityIndicator color="white" size="small" />
                      ) : (
                        <Text style={styles.acceptButtonText}>Accept</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            {outgoing.length > 0 && (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionLabel}>Sent requests</Text>
                {outgoing.map((f) => (
                  <View key={f.email} style={styles.friendRow}>
                    <Text style={styles.friendEmail}>{f.email}</Text>
                    <Text style={styles.pendingText}>Pending</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>
                Your friends ({accepted.length})
              </Text>
              {accepted.length === 0 ? (
                <Text style={styles.emptyText}>
                  No friends yet — send a request above.
                </Text>
              ) : (
                accepted.map((f) => (
                  <View key={f.email} style={styles.friendRow}>
                    <Text style={styles.friendEmail}>{f.email}</Text>
                  </View>
                ))
              )}
            </View>
          </>
        )}

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backButtonText}>Back to Dashboard</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#08111F" },
  centered: { alignItems: "center", justifyContent: "center" },
  container: { padding: 20, paddingTop: 24, gap: 14 },
  title: { fontSize: 26, fontWeight: "800", color: "#F6F8FF" },
  subtitle: { fontSize: 14, color: "#B8C1D9", lineHeight: 20 },
  sectionCard: {
    backgroundColor: "rgba(12, 20, 36, 0.9)",
    borderRadius: 20,
    padding: 16,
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
  friendEmail: { color: "#F6F8FF", fontSize: 14, fontWeight: "600" },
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
