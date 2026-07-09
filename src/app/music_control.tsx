import { useRouter } from "expo-router";
import { useState } from "react";
import {
    FlatList,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

interface Device {
  id: string;
  name: string;
  hasLicense: boolean;
}

interface Friend {
  id: string;
  name: string;
  hasControl: boolean;
}

export default function MusicControl() {
  const router = useRouter();

  // Device-specific licenses attached to the user's account.
  const [devices, setDevices] = useState<Device[]>([
    { id: "dev-1", name: "Jean's iPhone 15", hasLicense: true },
    { id: "dev-2", name: "Living Room iPad", hasLicense: false },
  ]);

  // Friends who can be granted or revoked control.
  const [friends, setFriends] = useState<Friend[]>([
    { id: "f-1", name: "Alice Martin", hasControl: false },
    { id: "f-2", name: "Thomas Bernard", hasControl: true },
  ]);

  const toggleDeviceLicense = (id: string) => {
    setDevices(
      devices.map((d) =>
        d.id === id ? { ...d, hasLicense: !d.hasLicense } : d,
      ),
    );
  };

  const toggleFriendControl = (id: string) => {
    setFriends(
      friends.map((f) =>
        f.id === id ? { ...f, hasControl: !f.hasControl } : f,
      ),
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>🎛️ Delegation & Control</Text>

      {/* Section 1: device licenses */}
      <Text style={styles.sectionTitle}>My Devices & Licenses</Text>
      <FlatList
        data={devices}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.itemCard}>
            <Text style={styles.itemName}>{item.name}</Text>
            <TouchableOpacity
              style={[
                styles.statusButton,
                item.hasLicense ? styles.activeBg : styles.inactiveBg,
              ]}
              onPress={() => toggleDeviceLicense(item.id)}
            >
              <Text style={styles.statusText}>
                {item.hasLicense ? "License Active" : "No License"}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      />

      {/* Section 2: delegate control to friends */}
      <Text style={styles.sectionTitle}>Delegate control to my friends</Text>
      <FlatList
        data={friends}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.itemCard}>
            <Text style={styles.itemName}>{item.name}</Text>
            <TouchableOpacity
              style={[
                styles.actionButton,
                item.hasControl ? styles.dangerBg : styles.primaryBg,
              ]}
              onPress={() => toggleFriendControl(item.id)}
            >
              <Text style={styles.buttonText}>
                {item.hasControl ? "Revoke" : "Grant control"}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      />

      <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backButtonText}>Back to Dashboard</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#F8F9FA" },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 20, marginTop: 20 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
    marginTop: 20,
    marginBottom: 10,
    color: "#495057",
  },
  itemCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFF",
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  itemName: { fontSize: 15, fontWeight: "500" },
  statusButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 5 },
  actionButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 5 },
  activeBg: { backgroundColor: "#28A745" },
  inactiveBg: { backgroundColor: "#DC3545" },
  primaryBg: { backgroundColor: "#007AFF" },
  dangerBg: { backgroundColor: "#6C757D" },
  statusText: { color: "white", fontWeight: "bold", fontSize: 12 },
  buttonText: { color: "white", fontWeight: "bold", fontSize: 12 },
  backButton: {
    marginVertical: 20,
    padding: 15,
    alignItems: "center",
    backgroundColor: "#E9ECEF",
    borderRadius: 5,
  },
  backButtonText: { color: "#007AFF", fontWeight: "bold" },
});
