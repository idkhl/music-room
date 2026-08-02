import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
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
import * as authApi from "../lib/api/auth";
import { ApiError } from "../lib/api/client";
import { useAuth } from "../lib/auth/AuthContext";
import { getGoogleIdToken, isGoogleSignInAvailable } from "../lib/auth/google";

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
    return "Something went wrong. Please try again.";
  };

  const handleAuthSubmit = async (): Promise<void> => {
    const normalizedEmail = normalizeEmail(email);
    const normalizedPassword = password.trim();

    if (!normalizedEmail || !normalizedPassword) {
      setStatusMessage("Please enter an email and password.");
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
          "Account created. Check your inbox for a verification email, then enter the token below.",
        );
        setIsLogin(true);
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        setPendingVerificationEmail(normalizedEmail);
        setStatusMessage(
          "Email verification required. Enter your verification token below.",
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
      setStatusMessage("Enter the verification token from your email.");
      return;
    }

    try {
      await authApi.verifyEmail(verificationToken.trim());
      setStatusMessage("Email verified. You can now sign in.");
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
      setStatusMessage("Verification email resent.");
    } catch (error) {
      setStatusMessage(describeError(error));
    }
  };

  const handleForgotPassword = async (): Promise<void> => {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      setStatusMessage("Enter your email to receive a reset token.");
      return;
    }

    try {
      await authApi.forgotPassword(normalizedEmail);
      setResetEmailSent(true);
      setStatusMessage("If that account exists, a reset email was sent.");
    } catch (error) {
      setStatusMessage(describeError(error));
    }
  };

  const handleResetPassword = async (): Promise<void> => {
    const safePassword = newPassword.trim();
    if (!resetToken.trim() || safePassword.length < 6) {
      setStatusMessage(
        "Enter the reset token and a new password (6+ characters).",
      );
      return;
    }

    try {
      await authApi.resetPassword(resetToken.trim(), safePassword);
      setStatusMessage("Password updated. Sign in with the new password.");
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
      setStatusMessage(describeError(error));
    } finally {
      setIsGoogleBusy(false);
    }
  };

  if (isLoading) {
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

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.heroCard}>
          <Text style={styles.kicker}>Music Room</Text>
          <Text style={styles.title}>Your backstage for shared listening.</Text>
          <Text style={styles.heroText}>
            Sign in to manage playlists, control sessions, and keep your music
            identity in one place.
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
              <Text style={styles.buttonText}>Sign in</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.button,
                !isLogin ? styles.buttonActive : styles.buttonInactive,
              ]}
              onPress={() => setIsLogin(false)}
            >
              <Text style={styles.buttonText}>Sign up</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>
            {isLogin ? "Sign in to your account" : "Create a new account"}
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Enter your email"
            placeholderTextColor="#8C92A4"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />

          <TextInput
            style={styles.input}
            placeholder="Password"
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
              <Text style={styles.forgotPasswordText}>Forgot password?</Text>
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
                {isLogin ? "Sign in" : "Create account"}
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
                Verify {pendingVerificationEmail}
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Verification token"
                placeholderTextColor="#8C92A4"
                autoCapitalize="none"
                value={verificationToken}
                onChangeText={setVerificationToken}
              />
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={handleConfirmEmail}
              >
                <Text style={styles.secondaryButtonText}>Confirm email</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.linkButton}
                onPress={handleResendVerification}
              >
                <Text style={styles.linkButtonText}>Resend verification email</Text>
              </TouchableOpacity>
            </View>
          )}

          {showForgotPassword && (
            <View style={styles.resetContainer}>
              <Text style={styles.resetTitle}>Reset your password</Text>
              {!resetEmailSent ? (
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={handleForgotPassword}
                >
                  <Text style={styles.secondaryButtonText}>
                    Send reset email
                  </Text>
                </TouchableOpacity>
              ) : (
                <>
                  <TextInput
                    style={styles.input}
                    placeholder="Reset token"
                    placeholderTextColor="#8C92A4"
                    autoCapitalize="none"
                    value={resetToken}
                    onChangeText={setResetToken}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="New password"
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
                      Update password
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}

          {isGoogleSignInAvailable() && (
            <>
              <View style={styles.dividerContainer}>
                <View style={styles.divider} />
                <Text style={styles.dividerText}>OR</Text>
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
                  <Text style={styles.socialButtonText}>Continue with Google</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={styles.featureGrid}>
          <View style={styles.featureCard}>
            <Text style={styles.featureTitle}>Playlists</Text>
            <Text style={styles.featureText}>
              Build and share sessions that feel like a live set.
            </Text>
          </View>
          <View style={styles.featureCard}>
            <Text style={styles.featureTitle}>Control</Text>
            <Text style={styles.featureText}>
              Delegate devices and guest access without losing the vibe.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#08111F",
  },
  centered: { alignItems: "center", justifyContent: "center" },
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
