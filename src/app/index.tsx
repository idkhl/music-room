import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import ServerSettings from "../components/server_settings";
import * as authApi from "../lib/api/auth";
import { ApiError } from "../lib/api/client";
import { useAuth } from "../lib/auth/AuthContext";
import {
  describeGoogleAuthError,
  getExpoTunnelWebUrl,
  getGoogleIdToken,
  getGoogleOAuthRedirectUri,
  isExpoGo,
  isGoogleSignInAvailable,
} from "../lib/auth/google";

const normalizeEmail = (value: string): string => value.trim().toLowerCase();

export default function Accueil() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleBusy, setIsGoogleBusy] = useState(false);

  const [pendingVerificationEmail, setPendingVerificationEmail] = useState("");
  const [verificationToken, setVerificationToken] = useState("");

  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  const router = useRouter();
  const { login, register, loginWithGoogle, isAuthenticated, isLoading } =
    useAuth();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isLoading, isAuthenticated, router]);

  const canSubmit = useMemo(() => {
    const hasEmail = normalizeEmail(email).length > 0;
    const hasPassword = password.trim().length > 0;
    return hasEmail && hasPassword && !isSubmitting;
  }, [email, password, isSubmitting]);

  const describeError = (error: unknown): string => {
    if (error instanceof ApiError) return error.message;
    if (error instanceof Error) return error.message;
    return "Une erreur est survenue. Veuillez réessayer.";
  };

  const handleAuthSubmit = async (): Promise<void> => {
    const normalizedEmail = normalizeEmail(email);
    const normalizedPassword = password.trim();

    if (!normalizedEmail || !normalizedPassword) {
      setStatusMessage("Veuillez saisir une adresse e-mail et un mot de passe.");
      return;
    }

    setIsSubmitting(true);
    setStatusMessage("");

    try {
      if (isLogin) {
        await login(normalizedEmail, normalizedPassword);
        router.replace("/dashboard");
      } else {
        await register(normalizedEmail, normalizedPassword);
        setPendingVerificationEmail(normalizedEmail);
        setStatusMessage(
          "Compte créé. Consultez votre boîte de réception pour l'e-mail de vérification, puis saisissez le jeton ci-dessous.",
        );
        setIsLogin(true);
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        setPendingVerificationEmail(normalizedEmail);
        setStatusMessage(
          "Vérification de l'e-mail requise. Saisissez votre jeton de vérification ci-dessous.",
        );
      } else {
        setStatusMessage(describeError(error));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmEmail = async (): Promise<void> => {
    if (!verificationToken.trim()) {
      setStatusMessage("Saisissez le jeton de vérification reçu par e-mail.");
      return;
    }

    try {
      await authApi.verifyEmail(verificationToken.trim());
      setStatusMessage("E-mail vérifié. Vous pouvez maintenant vous connecter.");
      setPendingVerificationEmail("");
      setVerificationToken("");
    } catch (error) {
      setStatusMessage(describeError(error));
    }
  };

  const handleResendVerification = async (): Promise<void> => {
    if (!pendingVerificationEmail) return;
    try {
      await authApi.resendVerification(pendingVerificationEmail);
      setStatusMessage("E-mail de vérification renvoyé.");
    } catch (error) {
      setStatusMessage(describeError(error));
    }
  };

  const handleForgotPassword = async (): Promise<void> => {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      setStatusMessage("Saisissez votre adresse e-mail pour recevoir un jeton de réinitialisation.");
      return;
    }

    try {
      await authApi.forgotPassword(normalizedEmail);
      setResetEmailSent(true);
      setStatusMessage("Si ce compte existe, un e-mail de réinitialisation a été envoyé.");
    } catch (error) {
      setStatusMessage(describeError(error));
    }
  };

  const handleResetPassword = async (): Promise<void> => {
    const safePassword = newPassword.trim();
    if (!resetToken.trim() || safePassword.length < 6) {
      setStatusMessage(
        "Saisissez le jeton de réinitialisation et un nouveau mot de passe (6 caractères minimum).",
      );
      return;
    }

    try {
      await authApi.resetPassword(resetToken.trim(), safePassword);
      setStatusMessage("Mot de passe mis à jour. Connectez-vous avec le nouveau mot de passe.");
      setShowForgotPassword(false);
      setResetEmailSent(false);
      setResetToken("");
      setNewPassword("");
      setPassword("");
    } catch (error) {
      setStatusMessage(describeError(error));
    }
  };

  const handleGoogleAuth = async (): Promise<void> => {
    setIsGoogleBusy(true);
    setStatusMessage("");
    try {
      const idToken = await getGoogleIdToken();
      await loginWithGoogle(idToken);
      router.replace("/dashboard");
    } catch (error) {
      setStatusMessage(describeGoogleAuthError(error));
    } finally {
      setIsGoogleBusy(false);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color="#FF7A00" />
        <Text style={styles.loadingLabel}>Chargement de Music Room…</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topGlow} />
      <View style={styles.bottomGlow} />

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.heroCard}>
          <Text style={styles.kicker}>Music Room</Text>
          <Text style={styles.title}>Vos coulisses pour l'écoute partagée.</Text>
          <Text style={styles.heroText}>
            Connectez-vous pour gérer vos playlists, contrôler les sessions et
            centraliser votre identité musicale.
          </Text>
        </View>

        <View style={styles.authCard}>
          <View style={styles.row}>
            <TouchableOpacity
              style={[
                styles.button,
                isLogin ? styles.buttonActive : styles.buttonInactive,
              ]}
              onPress={() => setIsLogin(true)}
            >
              <Text style={styles.buttonText}>Se connecter</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.button,
                !isLogin ? styles.buttonActive : styles.buttonInactive,
              ]}
              onPress={() => setIsLogin(false)}
            >
              <Text style={styles.buttonText}>S'inscrire</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>
            {isLogin ? "Connectez-vous à votre compte" : "Créer un nouveau compte"}
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Saisissez votre adresse e-mail"
            placeholderTextColor="#8C92A4"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />

          <TextInput
            style={styles.input}
            placeholder="Mot de passe"
            placeholderTextColor="#8C92A4"
            secureTextEntry={true}
            autoComplete="password"
            value={password}
            onChangeText={setPassword}
          />

          {isLogin && (
            <TouchableOpacity
              style={styles.forgotPasswordContainer}
              onPress={() => setShowForgotPassword((v) => !v)}
            >
              <Text style={styles.forgotPasswordText}>Mot de passe oublié ?</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[
              styles.submitButton,
              !canSubmit ? styles.submitButtonDisabled : null,
            ]}
            onPress={handleAuthSubmit}
            disabled={!canSubmit}
          >
            {isSubmitting ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.submitButtonText}>
                {isLogin ? "Se connecter" : "Créer un compte"}
              </Text>
            )}
          </TouchableOpacity>

          {!!statusMessage && (
            <View style={styles.statusBanner}>
              <Text style={styles.statusMessage}>{statusMessage}</Text>
            </View>
          )}

          {!!pendingVerificationEmail && (
            <View style={styles.resetContainer}>
              <Text style={styles.resetTitle}>
                Vérifier {pendingVerificationEmail}
              </Text>
              <Text style={styles.resetHint}>
                Saisissez le code reçu dans l'e-mail de confirmation.
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Code reçu par e-mail"
                placeholderTextColor="#8C92A4"
                autoCapitalize="none"
                value={verificationToken}
                onChangeText={setVerificationToken}
              />
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={handleConfirmEmail}
              >
                <Text style={styles.secondaryButtonText}>Confirmer l'e-mail</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.linkButton}
                onPress={handleResendVerification}
              >
                <Text style={styles.linkButtonText}>Renvoyer l'e-mail de vérification</Text>
              </TouchableOpacity>
            </View>
          )}

          {showForgotPassword && (
            <View style={styles.resetContainer}>
              <Text style={styles.resetTitle}>Réinitialiser votre mot de passe</Text>
              {!resetEmailSent ? (
                <>
                  <Text style={styles.resetHint}>
                    Nous vous enverrons un code par e-mail pour choisir un
                    nouveau mot de passe.
                  </Text>
                  <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={handleForgotPassword}
                  >
                    <Text style={styles.secondaryButtonText}>
                      Envoyer l'e-mail de réinitialisation
                    </Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={styles.resetHint}>
                    Saisissez le code reçu dans l'e-mail de réinitialisation.
                  </Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Code reçu par e-mail"
                    placeholderTextColor="#8C92A4"
                    autoCapitalize="none"
                    value={resetToken}
                    onChangeText={setResetToken}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Nouveau mot de passe"
                    placeholderTextColor="#8C92A4"
                    secureTextEntry={true}
                    value={newPassword}
                    onChangeText={setNewPassword}
                  />
                  <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={handleResetPassword}
                  >
                    <Text style={styles.secondaryButtonText}>
                      Mettre à jour le mot de passe
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}

          {isExpoGo() && (
            <View style={styles.expoGoBanner}>
              <Text style={styles.expoGoBannerTitle}>Démo sur téléphone</Text>
              <Text style={styles.expoGoBannerText}>
                Expo Go ne supporte pas Google Sign-In (adresse exp://). Utilisez
                e-mail / mot de passe ici avec l’URL ngrok dans « Adresse du serveur
                », ou ouvrez l’app dans Safari
                {getExpoTunnelWebUrl() ? ` : ${getExpoTunnelWebUrl()}` : " (URL https://….exp.direct affichée dans le terminal Expo)"}.
              </Text>
            </View>
          )}

          {isGoogleSignInAvailable() && (
            <>
              <View style={styles.dividerContainer}>
                <View style={styles.divider} />
                <Text style={styles.dividerText}>OU</Text>
                <View style={styles.divider} />
              </View>

              <TouchableOpacity
                style={[styles.socialButton, styles.googleButton]}
                onPress={handleGoogleAuth}
                disabled={isGoogleBusy}
              >
                {isGoogleBusy ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.socialButtonText}>Continuer avec Google</Text>
                )}
              </TouchableOpacity>
              {Platform.OS === "web" && (
                <Text style={styles.oauthHint}>
                  Google Cloud Console (origines + redirect) :{" "}
                  {getGoogleOAuthRedirectUri()}
                  {"\n"}
                  Client OAuth Web (doit correspondre au .env) :{" "}
                  {process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.slice(0, 12) ??
                    "?"}
                  …
                  {process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.slice(-30) ??
                    ""}
                </Text>
              )}
            </>
          )}
        </View>

        <View style={styles.featureGrid}>
          <View style={styles.featureCard}>
            <Text style={styles.featureTitle}>Playlists</Text>
            <Text style={styles.featureText}>
              Créez et partagez des sessions comme un live.
            </Text>
          </View>
          <View style={styles.featureCard}>
            <Text style={styles.featureTitle}>Contrôle</Text>
            <Text style={styles.featureText}>
              Déléguez les appareils et l'accès invité sans perdre l'ambiance.
            </Text>
          </View>
        </View>

        <ServerSettings />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#08111F",
  },
  centered: { alignItems: "center", justifyContent: "center", gap: 16 },
  loadingLabel: { color: "#D6DCF1", fontSize: 15 },
  topGlow: {
    position: "absolute",
    top: -110,
    right: -90,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: "rgba(123, 97, 255, 0.22)",
  },
  bottomGlow: {
    position: "absolute",
    bottom: -120,
    left: -80,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "rgba(17, 196, 182, 0.16)",
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
    gap: 16,
  },
  heroCard: {
    backgroundColor: "rgba(12, 20, 36, 0.92)",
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
    fontSize: 34,
    lineHeight: 39,
    fontWeight: "800",
    color: "#F6F8FF",
    marginBottom: 12,
  },
  heroText: {
    color: "#B8C1D9",
    fontSize: 15,
    lineHeight: 22,
  },
  authCard: {
    backgroundColor: "rgba(12, 20, 36, 0.96)",
    borderRadius: 28,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 15,
    color: "#D6DCF1",
    fontWeight: "600",
  },
  row: { flexDirection: "row", gap: 10, marginBottom: 18 },
  button: {
    paddingVertical: 12,
    borderRadius: 16,
    flex: 1,
    alignItems: "center",
  },
  buttonActive: { backgroundColor: "#F7A21A" },
  buttonInactive: { backgroundColor: "rgba(255, 255, 255, 0.08)" },
  buttonText: { color: "white", fontWeight: "800" },
  input: {
    width: "100%",
    minHeight: 54,
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderRadius: 16,
    marginBottom: 14,
    paddingHorizontal: 16,
    color: "#F6F8FF",
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  submitButton: {
    backgroundColor: "#FF7A00",
    paddingVertical: 15,
    borderRadius: 16,
    width: "100%",
    alignItems: "center",
    marginTop: 10,
  },
  submitButtonDisabled: { opacity: 0.45 },
  submitButtonText: { color: "white", fontWeight: "800", fontSize: 16 },
  forgotPasswordContainer: {
    width: "100%",
    alignItems: "flex-end",
    marginBottom: 15,
  },
  forgotPasswordText: { color: "#8CC6FF", fontSize: 14, fontWeight: "600" },
  statusBanner: {
    borderRadius: 16,
    backgroundColor: "rgba(17, 196, 182, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(17, 196, 182, 0.22)",
    padding: 12,
    marginTop: 2,
  },
  statusMessage: {
    width: "100%",
    color: "#D9FFF8",
    fontSize: 14,
    lineHeight: 20,
  },
  secondaryButton: {
    backgroundColor: "#13263F",
    paddingVertical: 13,
    borderRadius: 16,
    width: "100%",
    alignItems: "center",
    marginTop: 8,
  },
  secondaryButtonText: { color: "#F6F8FF", fontWeight: "800" },
  linkButton: { alignItems: "center", marginTop: 10 },
  linkButtonText: { color: "#8CC6FF", fontWeight: "700", fontSize: 13 },
  resetContainer: {
    width: "100%",
    marginTop: 10,
    padding: 14,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.03)",
  },
  resetTitle: {
    color: "#F6F8FF",
    marginBottom: 10,
    fontSize: 14,
    fontWeight: "600",
  },
  resetHint: {
    color: "#B8C1D9",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 10,
  },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 20,
    width: "100%",
  },
  divider: { flex: 1, height: 1, backgroundColor: "rgba(255, 255, 255, 0.12)" },
  dividerText: { marginHorizontal: 10, color: "#91A0C3", fontWeight: "800" },
  socialButton: {
    paddingVertical: 15,
    borderRadius: 16,
    width: "100%",
    alignItems: "center",
    marginBottom: 10,
  },
  googleButton: { backgroundColor: "#202A3D" },
  expoGoBanner: {
    marginTop: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: "rgba(17, 196, 182, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(17, 196, 182, 0.35)",
    gap: 6,
  },
  expoGoBannerTitle: {
    color: "#11C4B6",
    fontSize: 13,
    fontWeight: "800",
  },
  expoGoBannerText: {
    color: "#B8C1D9",
    fontSize: 12,
    lineHeight: 17,
  },
  oauthHint: {
    color: "#8CC6FF",
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 8,
    paddingHorizontal: 8,
  },
  socialButtonText: { color: "white", fontWeight: "800" },
  featureGrid: {
    flexDirection: "row",
    gap: 12,
  },
  featureCard: {
    flex: 1,
    backgroundColor: "rgba(12, 20, 36, 0.72)",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  featureTitle: {
    color: "#F6F8FF",
    fontWeight: "800",
    fontSize: 15,
    marginBottom: 8,
  },
  featureText: { color: "#B8C1D9", fontSize: 13, lineHeight: 19 },
});
