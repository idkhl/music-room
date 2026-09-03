import * as AuthSession from "expo-auth-session";
import Constants from "expo-constants";
import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { ApiError } from "../api/client";

// Lets a browser-based Google sign-in popup/tab notify this app and close
// itself once Google redirects back with the id_token.
WebBrowser.maybeCompleteAuthSession();

const GOOGLE_AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";

let nativeConfigured = false;

/**
 * Native Google Sign-In requires a dev build (`expo run:ios` / `run:android`).
 * Expo Go and web do not ship the RNGoogleSignin native module.
 */
export function isNativeGoogleSignInAvailable(): boolean {
  if (Platform.OS === "web") return false;
  if (Constants.appOwnership === "expo") return false;
  return Platform.OS === "ios" || Platform.OS === "android";
}

function hasWebOAuthClientId(): boolean {
  return !!process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
}

/**
 * True as soon as ONE working path exists: the native dev-build SDK, or the
 * browser-based OAuth flow on web. Expo Go is excluded: its redirect URI is
 * always exp://… which Google Web OAuth clients cannot register.
 */
export function isGoogleSignInAvailable(): boolean {
  if (Constants.appOwnership === "expo") {
    return false;
  }
  return isNativeGoogleSignInAvailable() || hasWebOAuthClientId();
}

/** True when running inside the Expo Go app (not a dev build, not web). */
export function isExpoGo(): boolean {
  return Constants.appOwnership === "expo";
}

/**
 * When Metro runs with --tunnel, hostUri is often `*.exp.direct:…`.
 * That HTTPS URL is what you open in Safari on a phone (not Expo Go).
 */
export function getExpoTunnelWebUrl(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as { linkingUri?: string }).linkingUri;
  if (!hostUri) return null;

  const host = hostUri
    .replace(/^[a-z+]+:\/\//i, "")
    .split("/")[0]
    .split(":")[0];

  if (!host.includes("exp.direct")) return null;
  return `https://${host}`;
}

/** Exact redirect URI Google expects for the current page (web: browser origin). */
export function getGoogleOAuthRedirectUri(): string {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    const origin = window.location.origin;
    // Chrome/Expo sometimes open 127.0.0.1 while Google Console has localhost.
    if (/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) {
      return origin.replace("127.0.0.1", "localhost");
    }
    return origin;
  }
  return AuthSession.makeRedirectUri({ preferLocalhost: true });
}

async function getGoogleIdTokenNative(): Promise<string> {
  const {
    GoogleSignin,
    isErrorWithCode,
    isSuccessResponse,
    statusCodes,
  } = await import("@react-native-google-signin/google-signin");

  if (!nativeConfigured) {
    const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    const iosClientId =
      process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined;

    if (!webClientId) {
      throw new Error(
        "Google Sign-In n'est pas configuré. Renseignez EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID dans .env (voir .env.example).",
      );
    }

    GoogleSignin.configure({ webClientId, iosClientId });
    nativeConfigured = true;
  }

  try {
    if (Platform.OS === "android") {
      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });
    }
    const response = await GoogleSignin.signIn();

    if (!isSuccessResponse(response) || !response.data.idToken) {
      throw new Error("Google Sign-In did not return an ID token.");
    }

    return response.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        throw new Error("Connexion Google annulée.");
      }
      if (error.code === statusCodes.IN_PROGRESS) {
        throw new Error("Une connexion Google est déjà en cours.");
      }
    }
    throw error;
  }
}

/**
 * Browser-based fallback (expo-auth-session + expo-web-browser) for Web and
 * Expo Go, where the native RNGoogleSignin module isn't available. Uses
 * Google's implicit flow to get an `id_token` directly — no client secret,
 * no backend redirect callback (see backend/docs/FRONTEND_AUTH.md, Flow B).
 */
async function getGoogleIdTokenViaBrowser(): Promise<string> {
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  if (!clientId) {
    throw new Error(
      "Google Sign-In n'est pas configuré. Renseignez EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID dans .env (voir .env.example).",
    );
  }

  const redirectUri = getGoogleOAuthRedirectUri();

  if (__DEV__) {
    console.warn(`[Google OAuth] redirect_uri utilisé : ${redirectUri}`);
  }

  // In Expo Go, the redirect URI is `exp://<lan-ip>:8081` — it changes with
  // your network, so it's essentially never registered as an authorized
  // redirect URI in Google Cloud. Without this check, Google shows its own
  // opaque "Error 400: redirect_uri_mismatch" page inside the in-app
  // browser, which looks like a broken/missing app to the user. Fail fast
  // with a clear French message and a working alternative instead.
  if (redirectUri.startsWith("exp://")) {
    const tunnelWeb = getExpoTunnelWebUrl();
    throw new Error(
      "Connexion Google indisponible dans Expo Go (l'adresse de redirection " +
        `${redirectUri} n'est pas autorisée dans Google Cloud). ` +
        (tunnelWeb
          ? `Ouvrez ${tunnelWeb} dans Safari pour utiliser Google, ou connectez-vous par e-mail / mot de passe ici.`
          : "Ouvrez l'URL https://….exp.direct (tunnel Expo) dans Safari, ou connectez-vous par e-mail / mot de passe."),
    );
  }

  const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);

  const request = new AuthSession.AuthRequest({
    clientId,
    redirectUri,
    responseType: AuthSession.ResponseType.IdToken,
    scopes: ["openid", "email", "profile"],
    usePKCE: false,
    extraParams: { nonce, prompt: "select_account" },
  });

  let result: AuthSession.AuthSessionResult;
  try {
    result = await request.promptAsync({
      authorizationEndpoint: GOOGLE_AUTHORIZATION_ENDPOINT,
    });
  } catch {
    throw new Error(
      "Impossible d'ouvrir la fenêtre de connexion Google. Réessayez.",
    );
  }

  if (result.type === "cancel" || result.type === "dismiss") {
    throw new Error("Connexion Google annulée.");
  }
  if (result.type === "error") {
    const raw =
      result.error?.description || result.error?.message || "La connexion Google a échoué.";
    if (/redirect_uri_mismatch/i.test(raw)) {
      throw new Error(formatRedirectUriMismatchMessage(redirectUri));
    }
    throw new Error(raw);
  }
  if (result.type !== "success") {
    throw new Error("La connexion Google a échoué. Réessayez.");
  }

  const idToken =
    result.params?.id_token || result.authentication?.idToken || undefined;
  if (!idToken) {
    throw new Error("Google n'a pas renvoyé de jeton d'identité.");
  }

  return idToken;
}

function formatRedirectUriMismatchMessage(redirectUri: string): string {
  return (
    "redirect_uri_mismatch : Google attend exactement « " +
    redirectUri +
    " » (visible dans la barre d'adresse quand vous cliquez sur Google). " +
    "Ajoutez cette URL dans les Authorized JavaScript origins ET " +
    "Authorized redirect URIs du client OAuth Web application " +
    "(pas le client Android/iOS). Si vous testez sur le Mac avec la touche w, " +
    "c'est souvent http://localhost:8081 — pas l'URL .exp.direct."
  );
}

/** True when a native failure looks like a device/config problem (not a user cancel). */
function isNativeConfigError(error: unknown): boolean {
  if (error instanceof Error) {
    // Explicit user actions must never trigger a silent fallback.
    if (/annul|déjà en cours/i.test(error.message)) return false;
  }
  return true;
}

/**
 * Runs the best available Google Sign-In flow and returns the ID token the
 * backend expects (see backend/docs/FRONTEND_AUTH.md, Flow B). Never logs
 * the token.
 *
 * Native dev builds commonly fail with a device-specific setup problem
 * (missing SHA-1 fingerprint on Android, missing iOS URL scheme, outdated
 * Play Services) rather than a real "no Google account" issue — this is
 * the "Google error, something's missing" symptom reported on phones. When
 * that happens and a browser-based fallback is configured, we retry with
 * it automatically instead of leaving the user stuck.
 */
export async function getGoogleIdToken(): Promise<string> {
  if (isNativeGoogleSignInAvailable()) {
    try {
      return await getGoogleIdTokenNative();
    } catch (error) {
      if (hasWebOAuthClientId() && isNativeConfigError(error)) {
        return getGoogleIdTokenViaBrowser();
      }
      throw error;
    }
  }
  if (hasWebOAuthClientId()) {
    return getGoogleIdTokenViaBrowser();
  }
  throw new Error(
    "Google Sign-In n'est pas disponible. Utilisez un build de développement (expo run:ios / run:android) ou configurez EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID pour le web.",
  );
}

/** French, human-readable message for Google auth/link failures. */
export function describeGoogleAuthError(error: unknown): string {
  if (error instanceof ApiError) {
    const raw = error.message;
    if (/already linked to another user/i.test(raw)) {
      return "Ce compte Google est déjà associé à un autre utilisateur.";
    }
    if (/invalid google token/i.test(raw)) {
      return "Jeton Google invalide ou expiré. Réessayez.";
    }
    if (/no password/i.test(raw)) {
      return "Ce compte utilise uniquement Google. Connectez-vous avec le bouton Google.";
    }
    return raw;
  }
  if (error instanceof Error) {
    const raw = error.message;
    // Common native dev-build misconfigurations. These normally trigger an
    // automatic fallback to the browser flow (see getGoogleIdToken), so
    // this only surfaces if that fallback isn't configured either.
    if (/developer_error|10:|status code: 10/i.test(raw)) {
      return (
        "Configuration Google incomplète sur cet appareil (SHA-1 Android non enregistré " +
        "dans Google Cloud, ou mauvais package name). Renseignez EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID " +
        "pour activer la connexion via navigateur en secours."
      );
    }
    if (/play services|SERVICE_MISSING|SERVICE_VERSION_UPDATE_REQUIRED/i.test(raw)) {
      return "Google Play Services est manquant ou trop ancien sur cet appareil.";
    }
    if (/url scheme|urlscheme/i.test(raw)) {
      return (
        "Il manque le schéma d'URL iOS pour Google Sign-In (EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID) — " +
        "utilisation de la connexion via navigateur à la place."
      );
    }
    if (/redirect_uri_mismatch/i.test(raw)) {
      const hint = /redirect_uri_mismatch : Google attend exactement/i.test(raw)
        ? raw
        : formatRedirectUriMismatchMessage("l'URL affichée dans votre navigateur");
      return hint;
    }
    if (/invalid_client/i.test(raw)) {
      return "Client Google invalide. Vérifiez EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID et GOOGLE_CLIENT_ID (même projet Google Cloud).";
    }
    if (/access_denied/i.test(raw)) {
      return "Accès Google refusé. Vous devez autoriser l'application pour continuer.";
    }
    return raw;
  }
  return "Une erreur est survenue avec Google Sign-In.";
}
