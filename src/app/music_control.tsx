import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Screen from "../components/screen";
import ScreenBody from "../components/screen_body";
import ScreenHeader from "../components/screen_header";
import ScreenScrollView from "../components/screen_scroll_view";
import { ApiError } from "../lib/api/client";
import { copyText } from "../lib/clipboard";
import * as devicesApi from "../lib/api/devices";
import { useAuth } from "../lib/auth/AuthContext";
import { normalizeEmail } from "../lib/email";
import { createLatestPollGuard } from "../lib/poll";
import type { Device, Grant } from "../lib/types";

const POLL_INTERVAL_MS = 2500;

const ACTION_LABELS: Record<string, string> = {
  play: "Lecture",
  pause: "Pause",
  next: "Suivant",
  previous: "Précédent",
  prev: "Précédent",
};

function formatPlatform(platform: string | null): string {
  if (!platform) return "Appareil";
  const map: Record<string, string> = {
    ios: "iOS",
    android: "Android",
    web: "Web",
  };
  return map[platform.toLowerCase()] ?? platform;
}

function formatLastAction(
  action: string | null,
  value: string | null,
): string | null {
  if (!action) return null;
  const label = ACTION_LABELS[action.toLowerCase()] ?? action;
  return value ? `${label} (${value})` : label;
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function describeGrantError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 404) return "Aucun compte trouvé pour cet e-mail.";
    if (error.status === 409) return "Cette personne a déjà accès.";
    if (error.status === 400) return "Adresse e-mail invalide.";
    return error.message;
  }
  return "Impossible d'accorder le contrôle.";
}

type RemoteControlPanelProps = {
  device: Device | null;
  isShared: boolean;
  error: string;
  onCommand: (action: string) => void;
  onClear: () => void;
};

function RemoteControlPanel({
  device,
  isShared,
  error,
  onCommand,
  onClear,
}: RemoteControlPanelProps) {
  if (!device) return null;

  const status = formatLastAction(device.last_action, device.last_value);

  return (
    <View style={styles.controlPanel}>
      <View style={styles.controlPanelHeader}>
        <View style={styles.controlPanelTitleBlock}>
          <Text style={styles.controlPanelKicker}>Contrôle à distance</Text>
          <Text style={styles.deviceName}>{device.device_name}</Text>
          {isShared && (
            <Text style={styles.deviceMeta}>Propriétaire : {device.owner_email}</Text>
          )}
        </View>
        <TouchableOpacity style={styles.changeDeviceButton} onPress={onClear}>
          <Text style={styles.changeDeviceButtonText}>Fermer</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.statusChipRow}>
        <View style={[styles.statusChip, status ? styles.statusChipActive : null]}>
          <Text style={styles.statusChipText}>
            {status ?? "En attente de commande"}
          </Text>
        </View>
      </View>

      {isShared && (
        <Text style={styles.controlHint}>
          L'appareil du propriétaire doit rester ouvert sur Music Room pour que
          vos commandes soient prises en compte.
        </Text>
      )}

      {!!error && <Text style={styles.errorText}>{error}</Text>}

      <View style={styles.commandRow}>
        <TouchableOpacity
          style={styles.commandButtonSecondary}
          onPress={() => onCommand("previous")}
        >
          <Text style={styles.commandButtonSecondaryText}>⏮</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.commandButton}
          onPress={() => onCommand("play")}
        >
          <Text style={styles.commandButtonText}>Lecture</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.commandButton}
          onPress={() => onCommand("pause")}
        >
          <Text style={styles.commandButtonText}>Pause</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.commandButton}
          onPress={() => onCommand("next")}
        >
          <Text style={styles.commandButtonText}>Suivant</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function MusicControl() {
  const router = useRouter();
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();

  const [devices, setDevices] = useState<Device[]>([]);
  const [sharedDevices, setSharedDevices] = useState<Device[]>([]);
  const [isLoadingDevices, setIsLoadingDevices] = useState(true);
  const [devicesError, setDevicesError] = useState("");

  const [newDeviceName, setNewDeviceName] = useState("");
  const [newLicenseToken, setNewLicenseToken] = useState("");
  const [showAdvancedRegister, setShowAdvancedRegister] = useState(false);
  const [registerError, setRegisterError] = useState("");
  const [registerSuccess, setRegisterSuccess] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);

  const [grantEmails, setGrantEmails] = useState<Record<string, string>>({});
  const [grantMessages, setGrantMessages] = useState<Record<string, string>>({});
  const [grantIsError, setGrantIsError] = useState<Record<string, boolean>>({});
  const [grants, setGrants] = useState<Record<string, Grant[]>>({});
  const [copiedDeviceId, setCopiedDeviceId] = useState<string | null>(null);

  const [controlDeviceId, setControlDeviceId] = useState("");
  const [controlledDevice, setControlledDevice] = useState<Device | null>(null);
  const [controlError, setControlError] = useState("");
  const [showManualId, setShowManualId] = useState(false);
  const [manualDeviceId, setManualDeviceId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Device | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const pollGuardRef = useRef(createLatestPollGuard());
  const scrollRef = useRef<ScrollView>(null);
  const controlPanelYRef = useRef(0);

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthLoading, isAuthenticated, router]);

  useEffect(() => {
    if (!controlDeviceId.trim()) return;
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({
        y: Math.max(0, controlPanelYRef.current - 12),
        animated: true,
      });
    }, 80);
    return () => clearTimeout(timer);
  }, [controlDeviceId]);

  const fetchDevices = useCallback(async () => {
    const pollId = pollGuardRef.current.mark();
    try {
      const [owned, shared] = await Promise.all([
        devicesApi.listDevices(),
        devicesApi.listSharedDevices(),
      ]);
      if (!pollGuardRef.current.isLatest(pollId)) return;
      setDevices(owned);
      setSharedDevices(shared);
      setDevicesError("");
      const grantLists = await Promise.all(
        owned.map((device) =>
          devicesApi
            .listGrants(device.id)
            .then((list) => [device.id, list] as const)
            .catch(() => [device.id, []] as const),
        ),
      );
      if (!pollGuardRef.current.isLatest(pollId)) return;
      setGrants(Object.fromEntries(grantLists));
    } catch (error) {
      if (!pollGuardRef.current.isLatest(pollId)) return;
      setDevicesError(
        error instanceof ApiError
          ? error.message
          : "Impossible de charger les appareils.",
      );
    } finally {
      if (pollGuardRef.current.isLatest(pollId)) {
        setIsLoadingDevices(false);
      }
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
            error instanceof ApiError
              ? error.message
              : "Impossible de joindre l'appareil.",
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

  const selectedDevice =
    sharedDevices.find((d) => d.id === controlDeviceId.trim()) ??
    devices.find((d) => d.id === controlDeviceId.trim()) ??
    controlledDevice;
  const isSharedSelection = sharedDevices.some(
    (d) => d.id === controlDeviceId.trim(),
  );

  const handleCopyId = async (deviceId: string): Promise<void> => {
    const ok = await copyText(deviceId);
    if (ok) {
      setCopiedDeviceId(deviceId);
      setTimeout(() => {
        setCopiedDeviceId((current) => (current === deviceId ? null : current));
      }, 2000);
    }
  };

  const handleRegisterDevice = async (): Promise<void> => {
    const name = newDeviceName.trim();
    setRegisterError("");
    setRegisterSuccess("");
    if (!name) {
      setRegisterError("Donnez un nom à votre appareil.");
      return;
    }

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
      setShowAdvancedRegister(false);
      setRegisterSuccess(
        `« ${device.device_name} » ajouté. Copiez son identifiant pour le partager.`,
      );
      await handleCopyId(device.id);
    } catch (error) {
      setRegisterError(
        error instanceof ApiError
          ? error.message
          : "Impossible d'enregistrer l'appareil.",
      );
    } finally {
      setIsRegistering(false);
    }
  };

  const confirmDeleteDevice = async (): Promise<void> => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await devicesApi.deleteDevice(deleteTarget.id);
      setDevices((current) => current.filter((d) => d.id !== deleteTarget.id));
      if (controlDeviceId === deleteTarget.id) {
        setControlDeviceId("");
        setManualDeviceId("");
      }
      setDeleteTarget(null);
    } catch (error) {
      setDevicesError(
        error instanceof ApiError
          ? error.message
          : "Impossible de supprimer l'appareil.",
      );
    } finally {
      setIsDeleting(false);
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
    const email = normalizeEmail(grantEmails[deviceId] || "");
    if (!email) {
      setGrantIsError((current) => ({ ...current, [deviceId]: true }));
      setGrantMessages((current) => ({
        ...current,
        [deviceId]: "Entrez l'e-mail d'un ami.",
      }));
      return;
    }
    if (!isValidEmail(email)) {
      setGrantIsError((current) => ({ ...current, [deviceId]: true }));
      setGrantMessages((current) => ({
        ...current,
        [deviceId]: "Adresse e-mail invalide.",
      }));
      return;
    }

    try {
      await devicesApi.grantControl(deviceId, email);
      setGrantIsError((current) => ({ ...current, [deviceId]: false }));
      setGrantMessages((current) => ({
        ...current,
        [deviceId]: `Contrôle accordé à ${email}.`,
      }));
      setGrantEmails((current) => ({ ...current, [deviceId]: "" }));
      await refreshGrants(deviceId);
    } catch (error) {
      setGrantIsError((current) => ({ ...current, [deviceId]: true }));
      setGrantMessages((current) => ({
        ...current,
        [deviceId]: describeGrantError(error),
      }));
    }
  };

  const handleRevoke = async (deviceId: string, email: string): Promise<void> => {
    try {
      await devicesApi.revokeControl(deviceId, email);
      setGrantIsError((current) => ({ ...current, [deviceId]: false }));
      setGrantMessages((current) => ({
        ...current,
        [deviceId]: `Accès révoqué pour ${email}.`,
      }));
      await refreshGrants(deviceId);
    } catch (error) {
      setGrantIsError((current) => ({ ...current, [deviceId]: true }));
      setGrantMessages((current) => ({
        ...current,
        [deviceId]:
          error instanceof ApiError
            ? error.message
            : "Impossible de révoquer l'accès.",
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
        error instanceof ApiError
          ? error.message
          : "Impossible d'envoyer la commande.",
      );
    }
  };

  const selectDeviceForControl = (deviceId: string): void => {
    setControlDeviceId(deviceId);
    setManualDeviceId(deviceId);
    setControlError("");
  };

  const clearControlSelection = (): void => {
    setControlDeviceId("");
    setManualDeviceId("");
    setControlError("");
  };

  const applyManualId = (): void => {
    const id = manualDeviceId.trim();
    if (!id) {
      setControlError("Collez un identifiant d'appareil.");
      return;
    }
    setControlDeviceId(id);
    setControlError("");
  };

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
      <ScreenHeader title="Contrôle musical" compact />

      <ScreenBody keyboard>
        <ScreenScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContainer}
        >
        <View style={styles.headerCard}>
          <Text style={styles.kicker}>Délégation</Text>
          <Text style={styles.title}>Contrôlez la musique à distance</Text>
          <Text style={styles.subtitle}>
            Enregistrez vos appareils, partagez l'accès à vos amis et pilotez
            la lecture depuis n'importe où.
          </Text>
          <View style={styles.stepsRow}>
            <View style={styles.stepItem}>
              <Text style={styles.stepNumber}>1</Text>
              <Text style={styles.stepText}>Ajoutez votre appareil</Text>
            </View>
            <View style={styles.stepItem}>
              <Text style={styles.stepNumber}>2</Text>
              <Text style={styles.stepText}>Partagez l'identifiant ou déléguez par e-mail</Text>
            </View>
            <View style={styles.stepItem}>
              <Text style={styles.stepNumber}>3</Text>
              <Text style={styles.stepText}>Contrôlez depuis « Partagés avec moi »</Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Mes appareils</Text>
          <Text style={styles.sectionDescription}>
            L'appareil sur lequel vous écoutez. Copiez son identifiant ou
            accordez l'accès directement par e-mail.
          </Text>

          <View style={styles.registerRow}>
            <TextInput
              style={styles.input}
              placeholder="Nom (ex. iPhone, enceinte salon)"
              placeholderTextColor="#8C92A4"
              value={newDeviceName}
              onChangeText={setNewDeviceName}
            />
            <TouchableOpacity
              style={[
                styles.primaryButton,
                !newDeviceName.trim() && styles.primaryButtonDisabled,
              ]}
              onPress={() => void handleRegisterDevice()}
              disabled={isRegistering || !newDeviceName.trim()}
            >
              {isRegistering ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.primaryButtonText}>Ajouter</Text>
              )}
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.linkRow}
            onPress={() => setShowAdvancedRegister((v) => !v)}
          >
            <Text style={styles.linkText}>
              {showAdvancedRegister ? "Masquer les options" : "Options avancées"}
            </Text>
          </TouchableOpacity>

          {showAdvancedRegister && (
            <>
              <TextInput
                style={styles.input}
                placeholder="Code d'activation (optionnel)"
                placeholderTextColor="#8C92A4"
                autoCapitalize="none"
                value={newLicenseToken}
                onChangeText={setNewLicenseToken}
              />
              <Text style={styles.fieldHint}>
                Uniquement si vous avez reçu un code spécifique.
              </Text>
            </>
          )}

          {!!registerError && <Text style={styles.errorText}>{registerError}</Text>}
          {!!registerSuccess && (
            <Text style={styles.successText}>{registerSuccess}</Text>
          )}

          {isLoadingDevices ? (
            <ActivityIndicator color="#FF7A00" style={{ marginTop: 8 }} />
          ) : devicesError ? (
            <Text style={styles.errorText}>{devicesError}</Text>
          ) : devices.length === 0 ? (
            <Text style={styles.emptyText}>
              Aucun appareil enregistré. Ajoutez celui sur lequel vous écoutez.
            </Text>
          ) : (
            devices.map((item) => {
              const status = formatLastAction(item.last_action, item.last_value);
              const isSelected = controlDeviceId === item.id;
              return (
                <View
                  key={item.id}
                  style={[styles.deviceCard, isSelected && styles.selectedDeviceCard]}
                >
                  <View style={styles.deviceHeaderRow}>
                    <View style={styles.deviceTitleBlock}>
                      <Text style={styles.deviceName}>{item.device_name}</Text>
                      <View style={styles.badgeRow}>
                        <View style={styles.platformBadge}>
                          <Text style={styles.platformBadgeText}>
                            {formatPlatform(item.platform)}
                          </Text>
                        </View>
                        {!!status && (
                          <View style={styles.statusBadge}>
                            <Text style={styles.statusBadgeText}>{status}</Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <TouchableOpacity
                      style={styles.deleteButton}
                      onPress={() => setDeleteTarget(item)}
                    >
                      <Text style={styles.deleteButtonText}>Supprimer</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.idBlock}>
                    <Text style={styles.idLabel}>Identifiant</Text>
                    <View style={styles.idRow}>
                      <Text style={styles.idValue} selectable numberOfLines={1}>
                        {item.id}
                      </Text>
                      <TouchableOpacity
                        style={styles.copyButton}
                        onPress={() => void handleCopyId(item.id)}
                      >
                        <Text style={styles.copyButtonText}>
                          {copiedDeviceId === item.id ? "Copié ✓" : "Copier"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.idHint}>
                      Communiquez cet identifiant à un ami, ou utilisez le
                      champ ci-dessous.
                    </Text>
                  </View>

                  <View style={styles.grantRow}>
                    <TextInput
                      style={styles.grantInput}
                      placeholder="E-mail de l'ami"
                      placeholderTextColor="#8C92A4"
                      autoCapitalize="none"
                      keyboardType="email-address"
                      value={grantEmails[item.id] || ""}
                      onChangeText={(text) => {
                        setGrantEmails((current) => ({ ...current, [item.id]: text }));
                        if (grantMessages[item.id]) {
                          setGrantMessages((current) => ({ ...current, [item.id]: "" }));
                          setGrantIsError((current) => ({ ...current, [item.id]: false }));
                        }
                      }}
                    />
                    <TouchableOpacity
                      style={styles.grantButton}
                      onPress={() => void handleGrant(item.id)}
                    >
                      <Text style={styles.grantButtonText}>Accorder</Text>
                    </TouchableOpacity>
                  </View>

                  {!!grantMessages[item.id] && (
                    <Text
                      style={
                        grantIsError[item.id] ? styles.errorText : styles.helperText
                      }
                    >
                      {grantMessages[item.id]}
                    </Text>
                  )}

                  {(grants[item.id] || []).length > 0 && (
                    <View style={styles.grantList}>
                      <Text style={styles.grantListTitle}>Accès accordé à</Text>
                      {(grants[item.id] || []).map((grant) => (
                        <View key={grant.email} style={styles.grantListRow}>
                          <Text style={styles.grantListEmail}>{grant.email}</Text>
                          <TouchableOpacity
                            style={styles.revokeButton}
                            onPress={() => void handleRevoke(item.id, grant.email)}
                          >
                            <Text style={styles.revokeButtonText}>Révoquer</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  )}

                  <TouchableOpacity
                    style={[
                      styles.secondaryOutlineButton,
                      isSelected && styles.secondaryOutlineButtonActive,
                    ]}
                    onPress={() =>
                      isSelected
                        ? clearControlSelection()
                        : selectDeviceForControl(item.id)
                    }
                  >
                    <Text
                      style={[
                        styles.secondaryOutlineButtonText,
                        isSelected && styles.secondaryOutlineButtonTextActive,
                      ]}
                    >
                      {isSelected ? "Arrêter le test" : "Tester le contrôle"}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Partagés avec moi</Text>
          <Text style={styles.sectionDescription}>
            Appareils confiés par vos amis. Touchez-en un pour afficher le
            panneau de contrôle juste en dessous.
          </Text>

          {sharedDevices.length === 0 ? (
            <Text style={styles.emptyText}>
              Aucun appareil partagé. Demandez à un ami de vous accorder l'accès
              depuis son onglet « Mes appareils ».
            </Text>
          ) : (
            sharedDevices.map((item) => {
              const isSelected = controlDeviceId === item.id;
              const status = formatLastAction(item.last_action, item.last_value);
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.sharedDeviceCard,
                    isSelected && styles.selectedDeviceCard,
                  ]}
                  onPress={() => selectDeviceForControl(item.id)}
                  activeOpacity={0.85}
                >
                  <View style={styles.sharedDeviceMain}>
                    <Text style={styles.deviceName}>{item.device_name}</Text>
                    <Text style={styles.deviceMeta}>
                      Propriétaire : {item.owner_email}
                    </Text>
                    {!!status && (
                      <Text style={styles.deviceMeta}>Dernière commande : {status}</Text>
                    )}
                  </View>
                  <View style={styles.selectBadge}>
                    <Text style={styles.selectBadgeText}>
                      {isSelected ? "Sélectionné" : "Contrôler"}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}

          <TouchableOpacity
            style={styles.linkRow}
            onPress={() => setShowManualId((v) => !v)}
          >
            <Text style={styles.linkText}>
              {showManualId
                ? "Masquer la connexion manuelle"
                : "Connexion manuelle par identifiant"}
            </Text>
          </TouchableOpacity>

          {showManualId && (
            <View style={styles.manualIdBlock}>
              <Text style={styles.fieldHint}>
                Si un ami vous a envoyé un identifiant par message.
              </Text>
              <View style={styles.registerRow}>
                <TextInput
                  style={styles.input}
                  placeholder="Coller l'identifiant ici"
                  placeholderTextColor="#8C92A4"
                  autoCapitalize="none"
                  value={manualDeviceId}
                  onChangeText={setManualDeviceId}
                />
                <TouchableOpacity style={styles.primaryButton} onPress={applyManualId}>
                  <Text style={styles.primaryButtonText}>Connecter</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {!!controlDeviceId.trim() && selectedDevice && (
          <View
            onLayout={(event) => {
              controlPanelYRef.current = event.nativeEvent.layout.y;
            }}
          >
            <RemoteControlPanel
              device={controlledDevice ?? selectedDevice}
              isShared={isSharedSelection}
              error={controlError}
              onCommand={(action) => void handleSendCommand(action)}
              onClear={clearControlSelection}
            />
          </View>
        )}
        </ScreenScrollView>
      </ScreenBody>

      <Modal
        visible={!!deleteTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Supprimer l'appareil</Text>
            <Text style={styles.modalMessage}>
              Supprimer « {deleteTarget?.device_name} » ? Les accès délégués
              seront révoqués.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setDeleteTarget(null)}
              >
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalDeleteButton}
                onPress={() => void confirmDeleteDevice()}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.modalDeleteText}>Supprimer</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    paddingTop: 12,
    gap: 14,
  },
  headerCard: {
    backgroundColor: "rgba(12, 20, 36, 0.96)",
    borderRadius: 28,
    padding: 22,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    gap: 8,
  },
  kicker: {
    color: "#8CC6FF",
    textTransform: "uppercase",
    letterSpacing: 1.4,
    fontSize: 12,
    fontWeight: "700",
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
    color: "#F6F8FF",
  },
  subtitle: { fontSize: 15, lineHeight: 22, color: "#B8C1D9" },
  stepsRow: { gap: 8, marginTop: 6 },
  stepItem: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(255, 122, 0, 0.2)",
    color: "#FF7A00",
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
    lineHeight: 24,
    overflow: "hidden",
  },
  stepText: { flex: 1, color: "#B8C1D9", fontSize: 13, lineHeight: 18 },
  sectionCard: {
    backgroundColor: "rgba(12, 20, 36, 0.9)",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    gap: 10,
  },
  sectionLabel: { fontSize: 16, fontWeight: "800", color: "#F6F8FF" },
  sectionDescription: { fontSize: 13, color: "#B8C1D9", lineHeight: 19 },
  fieldHint: { fontSize: 12, color: "#8C92A4", lineHeight: 17 },
  helperText: { fontSize: 13, color: "#8CC6FF" },
  successText: { fontSize: 13, color: "#11C4B6" },
  errorText: { fontSize: 13, color: "#FF8686" },
  emptyText: { fontSize: 14, color: "#8C92A4", lineHeight: 20 },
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
  primaryButton: {
    backgroundColor: "#FF7A00",
    borderRadius: 14,
    paddingHorizontal: 18,
    justifyContent: "center",
    minWidth: 88,
    alignItems: "center",
  },
  primaryButtonDisabled: { opacity: 0.45 },
  primaryButtonText: { color: "white", fontWeight: "800" },
  linkRow: { alignSelf: "flex-start" },
  linkText: { color: "#8CC6FF", fontSize: 13, fontWeight: "700" },
  deviceCard: {
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    gap: 10,
  },
  sharedDeviceCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    gap: 12,
  },
  sharedDeviceMain: { flex: 1, gap: 2 },
  selectedDeviceCard: { borderColor: "#FF7A00" },
  deviceHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  deviceTitleBlock: { flex: 1, gap: 6 },
  deviceName: { fontSize: 16, fontWeight: "700", color: "#F6F8FF" },
  deviceMeta: { fontSize: 13, color: "#B8C1D9" },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  platformBadge: {
    backgroundColor: "rgba(140, 198, 255, 0.12)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  platformBadgeText: { color: "#8CC6FF", fontSize: 11, fontWeight: "700" },
  statusBadge: {
    backgroundColor: "rgba(17, 196, 182, 0.12)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusBadgeText: { color: "#11C4B6", fontSize: 11, fontWeight: "700" },
  deleteButton: {
    backgroundColor: "rgba(255, 60, 60, 0.16)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  deleteButtonText: { color: "#FF8686", fontSize: 12, fontWeight: "700" },
  idBlock: {
    backgroundColor: "rgba(8, 17, 31, 0.6)",
    borderRadius: 12,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.06)",
  },
  idLabel: {
    color: "#8C92A4",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  idRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  idValue: {
    flex: 1,
    color: "#F6F8FF",
    fontSize: 12,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
  idHint: { fontSize: 12, color: "#8C92A4", lineHeight: 17 },
  copyButton: {
    backgroundColor: "rgba(255, 122, 0, 0.18)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  copyButtonText: { color: "#FF7A00", fontSize: 12, fontWeight: "800" },
  grantRow: { flexDirection: "row", gap: 8 },
  grantInput: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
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
  grantList: { gap: 6 },
  grantListTitle: { fontSize: 12, color: "#8C92A4", fontWeight: "700" },
  grantListRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  grantListEmail: { color: "#B8C1D9", fontSize: 12, flex: 1 },
  revokeButton: {
    backgroundColor: "rgba(255, 60, 60, 0.16)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  revokeButtonText: { color: "#FF8686", fontSize: 11, fontWeight: "700" },
  secondaryOutlineButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    paddingVertical: 10,
    alignItems: "center",
  },
  secondaryOutlineButtonActive: {
    borderColor: "rgba(255, 122, 0, 0.5)",
    backgroundColor: "rgba(255, 122, 0, 0.08)",
  },
  secondaryOutlineButtonText: { color: "#B8C1D9", fontWeight: "700", fontSize: 13 },
  secondaryOutlineButtonTextActive: { color: "#FF7A00" },
  selectBadge: {
    backgroundColor: "rgba(255, 122, 0, 0.15)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  selectBadgeText: { color: "#FF7A00", fontSize: 12, fontWeight: "800" },
  manualIdBlock: { gap: 8 },
  controlPanel: {
    backgroundColor: "rgba(255, 122, 0, 0.08)",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 122, 0, 0.35)",
    gap: 12,
  },
  controlPanelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  controlPanelTitleBlock: { flex: 1, gap: 2 },
  controlPanelKicker: {
    color: "#FF7A00",
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  changeDeviceButton: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  changeDeviceButtonText: { color: "#8CC6FF", fontSize: 12, fontWeight: "700" },
  controlHint: { fontSize: 12, color: "#B8C1D9", lineHeight: 17 },
  statusChipRow: { flexDirection: "row" },
  statusChip: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  statusChipActive: { backgroundColor: "rgba(17, 196, 182, 0.15)" },
  statusChipText: { color: "#B8C1D9", fontSize: 12, fontWeight: "600" },
  commandRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
  },
  commandButton: {
    flex: 1,
    backgroundColor: "#FF7A00",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  commandButtonText: { color: "white", fontWeight: "800", fontSize: 13 },
  commandButtonSecondary: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    justifyContent: "center",
    alignItems: "center",
  },
  commandButtonSecondaryText: { color: "#F6F8FF", fontSize: 16 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#0C1424",
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    gap: 12,
  },
  modalTitle: { color: "#F6F8FF", fontSize: 20, fontWeight: "800" },
  modalMessage: { color: "#B8C1D9", fontSize: 15, lineHeight: 22 },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 8 },
  modalCancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  modalCancelText: { color: "#8CC6FF", fontWeight: "700" },
  modalDeleteButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "#FF8686",
  },
  modalDeleteText: { color: "white", fontWeight: "800" },
});
