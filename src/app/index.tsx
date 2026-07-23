import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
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
    <View style={styles.container}>
      <Text style={styles.title}>Music Room</Text>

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
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />

      {!isLogin && (
        <TextInput
          style={styles.input}
          placeholder="Display name"
          autoCapitalize="words"
          value={displayName}
          onChangeText={setDisplayName}
        />
      )}

      <TextInput
        style={styles.input}
        placeholder="Password"
        secureTextEntry={true}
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
      >
        <Text style={styles.buttonText}>
          {isLogin ? "Sign in" : "Create account"}
        </Text>
      </TouchableOpacity>

      {!!statusMessage && (
        <Text style={styles.statusMessage}>{statusMessage}</Text>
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
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 20 },
  subtitle: { fontSize: 16, marginBottom: 15, color: "gray" },
  row: { flexDirection: "row", gap: 10, marginBottom: 20 },
  button: { padding: 10, borderRadius: 5, flex: 1, alignItems: "center" },
  buttonActive: { backgroundColor: "#007AFF" },
  buttonInactive: { backgroundColor: "#A0A0A0" },
  buttonText: { color: "white", fontWeight: "bold" },
  input: {
    width: "100%",
    height: 40,
    borderColor: "gray",
    borderWidth: 1,
    borderRadius: 5,
    marginBottom: 15,
    paddingHorizontal: 10,
  },
  submitButton: {
    backgroundColor: "#28A745",
    padding: 15,
    borderRadius: 5,
    width: "100%",
    alignItems: "center",
    marginTop: 10,
  },
  submitButtonDisabled: { opacity: 0.85 },
  forgotPasswordContainer: {
    width: "100%",
    alignItems: "flex-end",
    marginBottom: 15,
  },
  forgotPasswordText: { color: "#007AFF", fontSize: 14 },
  statusMessage: {
    width: "100%",
    marginTop: 12,
    marginBottom: 6,
    color: "#495057",
    fontSize: 14,
  },
  secondaryButton: {
    backgroundColor: "#0D6EFD",
    padding: 12,
    borderRadius: 5,
    width: "100%",
    alignItems: "center",
    marginTop: 8,
  },
  secondaryButtonText: { color: "white", fontWeight: "bold" },
  resetContainer: { width: "100%", marginTop: 10 },
  resetTitle: { color: "#212529", marginBottom: 10, fontSize: 14 },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 20,
    width: "100%",
  },
  divider: { flex: 1, height: 1, backgroundColor: "#E0E0E0" },
  dividerText: { marginHorizontal: 10, color: "gray", fontWeight: "bold" },
  socialButton: {
    padding: 15,
    borderRadius: 5,
    width: "100%",
    alignItems: "center",
    marginBottom: 10,
  },
  googleButton: { backgroundColor: "#DB4437" },
  facebookButton: { backgroundColor: "#4267B2" },
  socialButtonText: { color: "white", fontWeight: "bold" },
});
