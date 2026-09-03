import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  InvalidApiBaseUrlError,
  getActiveApiBaseUrl,
  getApiBaseUrlOverride,
  setApiBaseUrlOverride,
} from "../lib/api/client";
import { useAuth } from "../lib/auth/AuthContext";

/** Empty active URL means "same origin" (Docker web build, proxied by nginx). */
function displayUrl(url: string): string {
  return url || "même origine (proxifiée)";
}

/**
 * Runtime, persisted "server address" setting (subject V.5: mobile app must
 * be able to point at a configurable backend without a rebuild).
 */
export default function ServerSettings() {
  const { logout } = useAuth();
  const [activeUrl, setActiveUrl] = useState("");
  const [hasOverride, setHasOverride] = useState(false);
  const [draft, setDraft] = useState("");
  const [isExpanded, setIsExpanded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [active, override] = await Promise.all([
        getActiveApiBaseUrl(),
        getApiBaseUrlOverride(),
      ]);
      if (cancelled) return;
      setActiveUrl(active);
      setHasOverride(!!override);
      setDraft(override ?? active);
      setIsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async (): Promise<void> => {
    setMessage("");
    setIsError(false);
    if (!draft.trim()) {
      setIsError(true);
      setMessage("Saisissez l'adresse de votre serveur.");
      return;
    }
    setIsSaving(true);
    try {
      const previous = activeUrl;
      const applied = await setApiBaseUrlOverride(draft);
      setActiveUrl(applied);
      setHasOverride(true);
      setDraft(applied);
      if (applied !== previous) {
        await logout();
        setMessage(
          `Adresse enregistrée : ${displayUrl(applied)}. Reconnectez-vous sur ce serveur.`,
        );
      } else {
        setMessage(`Adresse enregistrée : ${displayUrl(applied)}`);
      }
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof InvalidApiBaseUrlError
          ? error.message
          : "Impossible d'enregistrer cette adresse.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async (): Promise<void> => {
    setIsSaving(true);
    setIsError(false);
    try {
      const fallback = await setApiBaseUrlOverride(null);
      setActiveUrl(fallback);
      setHasOverride(false);
      setDraft(fallback);
      setMessage("Adresse par défaut restaurée.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return null;

  return (
    <View style={styles.card}>
      <TouchableOpacity
        style={styles.headerRow}
        onPress={() => setIsExpanded((v) => !v)}
        accessibilityRole="button"
      >
        <View style={styles.headerTextBlock}>
          <Text style={styles.label}>Adresse du serveur</Text>
          <Text style={styles.activeUrl} numberOfLines={1}>
            {displayUrl(activeUrl)} · {hasOverride ? "personnalisée" : "par défaut"}
          </Text>
        </View>
        <Text style={styles.chevron}>{isExpanded ? "▲" : "▼"}</Text>
      </TouchableOpacity>

      {isExpanded && (
        <View style={styles.body}>
          <Text style={styles.hint}>
            Pointez l'application vers un autre ordinateur ou une autre
            adresse réseau, sans réinstaller l'app.
          </Text>
          <TextInput
            style={styles.input}
            placeholder="http://192.168.1.42:3000"
            placeholderTextColor="#8C92A4"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            value={draft}
            onChangeText={setDraft}
          />
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.saveButton, isSaving && styles.buttonDisabled]}
              onPress={() => void handleSave()}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator color="#08111F" />
              ) : (
                <Text style={styles.saveButtonText}>Enregistrer</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.resetButton, isSaving && styles.buttonDisabled]}
              onPress={() => void handleReset()}
              disabled={isSaving}
            >
              <Text style={styles.resetButtonText}>Réinitialiser</Text>
            </TouchableOpacity>
          </View>
          {!!message && (
            <Text style={isError ? styles.errorText : styles.successText}>
              {message}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "rgba(12, 20, 36, 0.9)",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    overflow: "hidden",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
  },
  headerTextBlock: { flex: 1, gap: 3, minWidth: 0 },
  label: { color: "#F6F8FF", fontSize: 14, fontWeight: "700" },
  activeUrl: { color: "#8CC6FF", fontSize: 12 },
  chevron: { color: "#8C92A4", fontSize: 14 },
  body: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.06)",
    paddingTop: 12,
  },
  hint: { color: "#B8C1D9", fontSize: 12, lineHeight: 17 },
  input: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#F6F8FF",
  },
  actionsRow: { flexDirection: "row", gap: 8 },
  saveButton: {
    flex: 1,
    backgroundColor: "#F7A21A",
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
  },
  saveButtonText: { color: "#08111F", fontWeight: "800" },
  resetButton: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
  },
  resetButtonText: { color: "#8CC6FF", fontWeight: "800" },
  buttonDisabled: { opacity: 0.6 },
  successText: { color: "#11C4B6", fontSize: 12 },
  errorText: { color: "#FF8686", fontSize: 12 },
});
