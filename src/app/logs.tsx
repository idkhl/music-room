import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import ScreenHeader from "../components/screen_header";
import { getMyActionLogs } from "../lib/api/logs";
import { ApiError } from "../lib/api/client";
import { useAuth } from "../lib/auth/AuthContext";
import { usePlaybackBottomInset } from "../lib/playback/usePlaybackBottomInset";
import type { ActionLog } from "../lib/types";

function formatDate(timestamp: number | null): string {
  if (!timestamp) return "Date inconnue";
  const date = new Date(timestamp * 1000);
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function methodLabel(method: string): string {
  switch (method) {
    case "GET":
      return "Consultation";
    case "POST":
      return "Création";
    case "PATCH":
    case "PUT":
      return "Modification";
    case "DELETE":
      return "Suppression";
    default:
      return method;
  }
}

export default function ActivityLog() {
  const router = useRouter();
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const bottomInset = usePlaybackBottomInset();

  const [logs, setLogs] = useState<ActionLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthLoading, isAuthenticated, router]);

  const describeError = (error: unknown): string => {
    if (error instanceof ApiError) return error.message;
    return "Impossible de charger le journal d'activité.";
  };

  const fetchLogs = useCallback(async () => {
    try {
      const data = await getMyActionLogs(100);
      setLogs(data);
      setLoadError("");
    } catch (error) {
      setLoadError(describeError(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchLogs();
  }, [isAuthenticated, fetchLogs]);

  if (isAuthLoading) {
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
      <ScreenHeader title="Journal d'activité" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: bottomInset },
        ]}
      >
        <View style={styles.headerCard}>
          <Text style={styles.kicker}>Sécurité</Text>
          <Text style={styles.title}>Votre activité récente</Text>
          <Text style={styles.subtitle}>
            Chaque action effectuée depuis votre compte est enregistrée avec
            l'appareil et l'application utilisés, pour vous permettre de
            détecter une activité inhabituelle.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          {isLoading ? (
            <ActivityIndicator color="#FF7A00" style={{ marginTop: 8 }} />
          ) : loadError ? (
            <Text style={styles.errorText}>{loadError}</Text>
          ) : logs.length === 0 ? (
            <Text style={styles.emptyText}>
              Aucune activité enregistrée pour le moment.
            </Text>
          ) : (
            logs.map((log, index) => (
              <View
                key={`${log.created_at ?? index}-${log.path}-${index}`}
                style={styles.logRow}
              >
                <View style={styles.logRowTop}>
                  <Text style={styles.logMethod}>{methodLabel(log.method)}</Text>
                  <Text style={styles.logDate}>{formatDate(log.created_at)}</Text>
                </View>
                <Text style={styles.logPath} numberOfLines={1}>
                  {log.path}
                </Text>
                <View style={styles.logMetaRow}>
                  <Text style={styles.logMeta}>
                    {log.platform ?? "Plateforme inconnue"}
                  </Text>
                  <Text style={styles.logMetaDot}>·</Text>
                  <Text style={styles.logMeta}>
                    {log.device ?? "Appareil inconnu"}
                  </Text>
                  {!!log.app_version && (
                    <>
                      <Text style={styles.logMetaDot}>·</Text>
                      <Text style={styles.logMeta}>v{log.app_version}</Text>
                    </>
                  )}
                </View>
              </View>
            ))
          )}
        </View>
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
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
    color: "#F6F8FF",
    marginBottom: 10,
  },
  subtitle: { fontSize: 14, lineHeight: 21, color: "#B8C1D9" },
  sectionCard: {
    backgroundColor: "rgba(12, 20, 36, 0.9)",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    gap: 10,
  },
  errorText: { fontSize: 13, color: "#FF8686" },
  emptyText: { fontSize: 14, color: "#8C92A4" },
  logRow: {
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
  },
  logRowTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  logMethod: { color: "#F7A21A", fontSize: 13, fontWeight: "800" },
  logDate: { color: "#8C92A4", fontSize: 12 },
  logPath: { color: "#F6F8FF", fontSize: 14, fontWeight: "600" },
  logMetaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  logMeta: { color: "#8CC6FF", fontSize: 12 },
  logMetaDot: { color: "#8C92A4", fontSize: 12 },
});
