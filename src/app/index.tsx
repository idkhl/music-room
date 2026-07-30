import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

type SocialProvider = "Google" | "Facebook";

type LocalAccount = {
  displayName: string;
  password: string;
  isEmailVerified: boolean;
};

const emailPasswordAccounts = new Map<string, LocalAccount>();

const normalizeEmail = (value: string): string => value.trim().toLowerCase();

export default function Accueil() {
  const [isLogin, setIsLogin] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState("");
  const [resetPasswordEmail, setResetPasswordEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const router = useRouter();

  const canSubmit = useMemo(() => {
    const hasEmail = normalizeEmail(email).length > 0;
    const hasPassword = password.trim().length > 0;
    const hasDisplayName = isLogin || displayName.trim().length > 0;

    return hasEmail && hasPassword && hasDisplayName;
  }, [displayName, email, isLogin, password]);

  const handleAuthSubmit = (): void => {
    const normalizedEmail = normalizeEmail(email);
    const normalizedDisplayName = displayName.trim();
    const normalizedPassword = password.trim();

    if (!normalizedEmail || !normalizedPassword) {
      setStatusMessage("Please enter an email and password.");
      return;
    }

    if (!isLogin) {
      if (!normalizedDisplayName) {
        setStatusMessage("Please enter a display name.");
        return;
      }

      if (emailPasswordAccounts.has(normalizedEmail)) {
        setStatusMessage(
          "This account already exists. Sign in or use the forgot password flow.",
        );
        return;
      }

      emailPasswordAccounts.set(normalizedEmail, {
        displayName: normalizedDisplayName,
        password: normalizedPassword,
        isEmailVerified: false,
      });

      setPendingVerificationEmail(normalizedEmail);
      setStatusMessage(
        `Account created for ${normalizedDisplayName}. Verify your email before signing in.`,
      );
      setIsLogin(true);
      return;
    }

    const account = emailPasswordAccounts.get(normalizedEmail);

    if (!account) {
      setStatusMessage("No account found for this email.");
      return;
    }

    if (account.password !== normalizedPassword) {
      setStatusMessage(
        "Incorrect password. Use the forgot password link if needed.",
      );
      return;
    }

    if (!account.isEmailVerified) {
      setPendingVerificationEmail(normalizedEmail);
      setStatusMessage(
        "Email verification required. Confirm your email to continue.",
      );
      return;
    }

    setStatusMessage("Sign in successful.");
    router.replace("/dashboard");
  };

  const handleConfirmEmail = (): void => {
    if (!pendingVerificationEmail) {
      setStatusMessage("No email is waiting for verification.");
      return;
    }

    const account = emailPasswordAccounts.get(pendingVerificationEmail);

    if (!account) {
      setStatusMessage("No account found for email verification.");
      return;
    }

    emailPasswordAccounts.set(pendingVerificationEmail, {
      ...account,
      isEmailVerified: true,
    });

    setStatusMessage("Email verified. You can now sign in.");
    setPendingVerificationEmail("");
  };

  const handleForgotPassword = (): void => {
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail) {
      setStatusMessage(
        "Enter your email to receive a password reset invitation.",
      );
      return;
    }

    if (!emailPasswordAccounts.has(normalizedEmail)) {
      setStatusMessage("No email/password account found for this email.");
      return;
    }

    setResetPasswordEmail(normalizedEmail);
    setStatusMessage("Invitation sent. Set a new password below.");
  };

  const handleResetPassword = (): void => {
    if (!resetPasswordEmail) {
      setStatusMessage("No password reset request is in progress.");
      return;
    }

    const safePassword = newPassword.trim();

    if (safePassword.length < 6) {
      setStatusMessage("The new password must contain at least 6 characters.");
      return;
    }

    const account = emailPasswordAccounts.get(resetPasswordEmail);

    if (!account) {
      setStatusMessage("Unable to change the password: account not found.");
      return;
    }

    emailPasswordAccounts.set(resetPasswordEmail, {
      ...account,
      password: safePassword,
    });

    setPassword("");
    setNewPassword("");
    setResetPasswordEmail("");
    setStatusMessage("Password updated. Sign in with the new password.");
  };

  const handleSocialAuth = (provider: SocialProvider): void => {
    console.log(`Authentication via ${provider}`);
    router.replace("/dashboard");
  };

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

          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Private rooms</Text>
            </View>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Fast sign-in</Text>
            </View>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Social links</Text>
            </View>
          </View>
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

          {!isLogin && (
            <TextInput
              style={styles.input}
              placeholder="Display name"
              placeholderTextColor="#8C92A4"
              autoCapitalize="words"
              autoComplete="name"
              value={displayName}
              onChangeText={setDisplayName}
            />
          )}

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
              onPress={handleForgotPassword}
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
            <Text style={styles.submitButtonText}>
              {isLogin ? "Sign in" : "Create account"}
            </Text>
          </TouchableOpacity>

          {!!statusMessage && (
            <View style={styles.statusBanner}>
              <Text style={styles.statusMessage}>{statusMessage}</Text>
            </View>
          )}

          {!!pendingVerificationEmail && (
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={handleConfirmEmail}
            >
              <Text style={styles.secondaryButtonText}>
                I have verified my email
              </Text>
            </TouchableOpacity>
          )}

          {!!resetPasswordEmail && (
            <View style={styles.resetContainer}>
              <Text style={styles.resetTitle}>
                Change password for {resetPasswordEmail}
              </Text>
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
                <Text style={styles.secondaryButtonText}>Update password</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.dividerContainer}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.divider} />
          </View>

          <TouchableOpacity
            style={[styles.socialButton, styles.googleButton]}
            onPress={() => handleSocialAuth("Google")}
          >
            <Text style={styles.socialButtonText}>Continue with Google</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.socialButton, styles.facebookButton]}
            onPress={() => handleSocialAuth("Facebook")}
          >
            <Text style={styles.socialButtonText}>Continue with Facebook</Text>
          </TouchableOpacity>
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
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 18 },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  badgeText: { color: "#E9EDFF", fontSize: 12, fontWeight: "600" },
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
  facebookButton: { backgroundColor: "#1C2C52" },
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
