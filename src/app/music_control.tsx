import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";
import {
  ActivityIndicator,
  FlatList,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { ApiError } from "../lib/api/client";
import * as devicesApi from "../lib/api/devices";
import { useAuth } from "../lib/auth/AuthContext";
import type { Device, Grant } from "../lib/types";

const POLL_INTERVAL_MS = 2500;

export default function MusicControl() {
  const router = useRouter();
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();

  const [devices, setDevices] = useState<Device[]>([]);
  const [isLoadingDevices, setIsLoadingDevices] = useState(true);
  const [devicesError, setDevicesError] = useState("");

  const [newDeviceName, setNewDeviceName] = useState("");
  const [newLicenseToken, setNewLicenseToken] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);

  const [grantEmails, setGrantEmails] = useState<Record<string, string>>({});
  const [grantMessages, setGrantMessages] = useState<Record<string, string>>({});
  const [grants, setGrants] = useState<Record<string, Grant[]>>({});

  const [controlDeviceId, setControlDeviceId] = useState("");
  const [controlledDevice, setControlledDevice] = useState<Device | null>(null);
  const [controlError, setControlError] = useState("");

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthLoading, isAuthenticated, router]);

  const fetchDevices = useCallback(async () => {
    try {
      const data = await devicesApi.listDevices();
      setDevices(data);
      setDevicesError("");
      const grantLists = await Promise.all(
        data.map((device) =>
          devicesApi
            .listGrants(device.id)
            .then((list) => [device.id, list] as const)
            .catch(() => [device.id, []] as const),
        ),
      );
      setGrants(Object.fromEntries(grantLists));
    } catch (error) {
      setDevicesError(
        error instanceof ApiError ? error.message : "Could not load devices.",
      );
    } finally {
      setIsLoadingDevices(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchDevices();
    const interval = setInterval(fetchDevices, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isAuthenticated, fetchDevices]);

  useEffect(() => {
    if (!controlDeviceId.trim()) {
      setControlledDevice(null);
      return;
    }
    let cancelled = false;
    const poll = async () => {
      try {
        const state = await devicesApi.getDeviceState(controlDeviceId.trim());
        if (!cancelled) {
          setControlledDevice(state);
          setControlError("");
        }
      } catch (error) {
        if (!cancelled) {
          setControlError(
            error instanceof ApiError ? error.message : "Could not reach device.",
          );
          setControlledDevice(null);
        }
      }
    };
    poll();
    const interval = setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [controlDeviceId]);

  const handleRegisterDevice = async (): Promise<void> => {
    const name = newDeviceName.trim();
    if (!name) return;

    setIsRegistering(true);
    try {
      const device = await devicesApi.registerDevice(
        name,
        Platform.OS,
        newLicenseToken.trim() || undefined,
      );
      setDevices((current) => [device, ...current]);
      setNewDeviceName("");
      setNewLicenseToken("");
    } catch (error) {
      setDevicesError(
        error instanceof ApiError ? error.message : "Could not register device.",
      );
    } finally {
      setIsRegistering(false);
    }
  };

  const handleDeleteDevice = async (id: string): Promise<void> => {
    try {
      await devicesApi.deleteDevice(id);
      setDevices((current) => current.filter((d) => d.id !== id));
    } catch (error) {
      setDevicesError(
        error instanceof ApiError ? error.message : "Could not delete device.",
      );
    }
  };

  const refreshGrants = async (deviceId: string): Promise<void> => {
    try {
      const list = await devicesApi.listGrants(deviceId);
      setGrants((current) => ({ ...current, [deviceId]: list }));
    } catch {
      // keep previous list if refresh fails
    }
  };

  const handleGrant = async (deviceId: string): Promise<void> => {
    const email = (grantEmails[deviceId] || "").trim();
    if (!email) return;
    try {
      await devicesApi.grantControl(deviceId, email);
      setGrantMessages((current) => ({
        ...current,
        [deviceId]: `Granted control to ${email}.`,
      }));
      setGrantEmails((current) => ({ ...current, [deviceId]: "" }));
      await refreshGrants(deviceId);
    } catch (error) {
      setGrantMessages((current) => ({
        ...current,
        [deviceId]:
          error instanceof ApiError ? error.message : "Could not grant control.",
      }));
    }
  };

  const handleRevoke = async (deviceId: string, email: string): Promise<void> => {
    try {
      await devicesApi.revokeControl(deviceId, email);
      setGrantMessages((current) => ({
        ...current,
        [deviceId]: `Revoked control from ${email}.`,
      }));
      await refreshGrants(deviceId);
    } catch (error) {
      setGrantMessages((current) => ({
        ...current,
        [deviceId]:
          error instanceof ApiError ? error.message : "Could not revoke control.",
      }));
    }
  };

  const handleSendCommand = async (action: string): Promise<void> => {
    if (!controlDeviceId.trim()) return;
    try {
      await devicesApi.sendCommand(controlDeviceId.trim(), action);
      const state = await devicesApi.getDeviceState(controlDeviceId.trim());
      setControlledDevice(state);
      setControlError("");
    } catch (error) {
      setControlError(
        error instanceof ApiError ? error.message : "Could not send command.",
      );
    }
  };

  if (isAuthLoading) {
    return (
      <SafeAreaView style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color="#FF7A00" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Music Control Delegation</Text>
        <Text style={styles.subtitle}>
          Register your devices, delegate playback control to friends, and
          send commands to any device you control.
        </Text>

        <Text style={styles.sectionTitle}>My devices</Text>
        <View style={styles.registerRow}>
          <TextInput
            style={styles.input}
            placeholder="Device name (e.g. Living room speaker)"
            placeholderTextColor="#8C92A4"
            value={newDeviceName}
            onChangeText={setNewDeviceName}
          />
          <TouchableOpacity
            style={styles.registerButton}
            onPress={handleRegisterDevice}
            disabled={isRegistering}
          >
            {isRegistering ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.registerButtonText}>Add</Text>
            )}
          </TouchableOpacity>
        </View>
        <TextInput
          style={styles.input}
          placeholder="License token (optional)"
          placeholderTextColor="#8C92A4"
          autoCapitalize="none"
          value={newLicenseToken}
          onChangeText={setNewLicenseToken}
        />

        {isLoadingDevices ? (
          <ActivityIndicator color="#FF7A00" style={{ marginTop: 8 }} />
        ) : devicesError ? (
          <Text style={styles.errorText}>{devicesError}</Text>
        ) : devices.length === 0 ? (
          <Text style={styles.emptyText}>You have no registered devices yet.</Text>
        ) : (
          <FlatList
            data={devices}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
            renderItem={({ item }) => (
              <View style={styles.deviceCard}>
                <View style={styles.deviceHeaderRow}>
                  <View>
                    <Text style={styles.deviceName}>{item.device_name}</Text>
                    <Text style={styles.deviceMeta}>
                      {item.platform ?? "Unknown platform"}
                      {item.last_action
                        ? ` • last: ${item.last_action}${item.last_value ? ` (${item.last_value})` : ""}`
                        : ""}
                    </Text>
                    <Text style={styles.deviceId}>ID: {item.id}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => handleDeleteDevice(item.id)}
                  >
                    <Text style={styles.deleteButtonText}>Remove</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.grantRow}>
                  <TextInput
                    style={styles.grantInput}
                    placeholder="Delegate to friend's email..."
                    placeholderTextColor="#8C92A4"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    value={grantEmails[item.id] || ""}
                    onChangeText={(text) =>
                      setGrantEmails((current) => ({ ...current, [item.id]: text }))
                    }
                  />
                  <TouchableOpacity
                    style={styles.grantButton}
                    onPress={() => handleGrant(item.id)}
                  >
                    <Text style={styles.grantButtonText}>Grant</Text>
                  </TouchableOpacity>
                </View>
                {!!grantMessages[item.id] && (
                  <Text style={styles.helperText}>{grantMessages[item.id]}</Text>
                )}

                {(grants[item.id] || []).length > 0 && (
                  <View style={styles.grantList}>
                    {(grants[item.id] || []).map((grant) => (
                      <View key={grant.email} style={styles.grantListRow}>
                        <Text style={styles.grantListEmail}>{grant.email}</Text>
                        <TouchableOpacity
                          style={styles.revokeButton}
                          onPress={() => handleRevoke(item.id, grant.email)}
                        >
                          <Text style={styles.revokeButtonText}>Revoke</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
          />
        )}

        <Text style={styles.sectionTitle}>Control a device</Text>
        <Text style={styles.helperText}>
          Enter the ID of a device you own or that a friend delegated to you.
        </Text>
        <TextInput
          style={styles.input}
          placeholder="Device ID"
          placeholderTextColor="#8C92A4"
          autoCapitalize="none"
          value={controlDeviceId}
          onChangeText={setControlDeviceId}
        />

        {!!controlError && <Text style={styles.errorText}>{controlError}</Text>}

        {controlledDevice && (
          <View style={styles.controlledCard}>
            <Text style={styles.deviceName}>{controlledDevice.device_name}</Text>
            <Text style={styles.deviceMeta}>
              {controlledDevice.last_action
                ? `Now: ${controlledDevice.last_action}${controlledDevice.last_value ? ` (${controlledDevice.last_value})` : ""}`
                : "No commands sent yet."}
            </Text>

            <View style={styles.commandRow}>
              <TouchableOpacity
                style={styles.commandButton}
                onPress={() => handleSendCommand("play")}
              >
                <Text style={styles.commandButtonText}>Play</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.commandButton}
                onPress={() => handleSendCommand("pause")}
              >
                <Text style={styles.commandButtonText}>Pause</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.commandButton}
                onPress={() => handleSendCommand("next")}
              >
                <Text style={styles.commandButtonText}>Next</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Back to Dashboard</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#08111F" },
  centered: { alignItems: "center", justifyContent: "center" },
  container: { padding: 20, paddingTop: 24, gap: 12 },
  title: { fontSize: 26, fontWeight: "800", color: "#F6F8FF" },
  subtitle: { fontSize: 14, color: "#B8C1D9", lineHeight: 20, marginBottom: 6 },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#F6F8FF",
    marginTop: 16,
  },
  helperText: { fontSize: 13, color: "#8CC6FF" },
  errorText: { fontSize: 13, color: "#FF8686" },
  emptyText: { fontSize: 14, color: "#8C92A4" },
  registerRow: { flexDirection: "row", gap: 8 },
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
  registerButton: {
    backgroundColor: "#FF7A00",
    borderRadius: 14,
    paddingHorizontal: 18,
    justifyContent: "center",
  },
  registerButtonText: { color: "white", fontWeight: "800" },
  deviceCard: {
    backgroundColor: "rgba(12, 20, 36, 0.9)",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    marginTop: 10,
    gap: 8,
  },
  deviceHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  deviceName: { fontSize: 16, fontWeight: "700", color: "#F6F8FF" },
  deviceMeta: { fontSize: 13, color: "#B8C1D9", marginTop: 2 },
  deviceId: { fontSize: 11, color: "#5D6B8A", marginTop: 4 },
  deleteButton: {
    backgroundColor: "rgba(255, 60, 60, 0.16)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  deleteButtonText: { color: "#FF8686", fontSize: 12, fontWeight: "700" },
  grantRow: { flexDirection: "row", gap: 8 },
  grantInput: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: "#F6F8FF",
    fontSize: 13,
  },
  grantButton: {
    backgroundColor: "#202A3D",
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  grantButtonText: { color: "#F6F8FF", fontWeight: "700", fontSize: 13 },
  grantList: { gap: 6, marginTop: 4 },
  grantListRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  grantListEmail: { color: "#B8C1D9", fontSize: 12 },
  revokeButton: {
    backgroundColor: "rgba(255, 60, 60, 0.16)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  revokeButtonText: { color: "#FF8686", fontSize: 11, fontWeight: "700" },
  controlledCard: {
    backgroundColor: "rgba(12, 20, 36, 0.9)",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    gap: 8,
  },
  commandRow: { flexDirection: "row", gap: 10, marginTop: 6 },
  commandButton: {
    flex: 1,
    backgroundColor: "#FF7A00",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  commandButtonText: { color: "white", fontWeight: "800" },
  backButton: {
    marginTop: 20,
    padding: 15,
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  backButtonText: { color: "#8CC6FF", fontWeight: "800" },
});
