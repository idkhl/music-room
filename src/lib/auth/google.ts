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
 * browser-based OAuth flow (works on web, and on Expo Go/native as a
 * fallback as long as the redirect URI is allow-listed in Google Cloud).
 */
export function isGoogleSignInAvailable(): boolean {
  return isNativeGoogleSignInAvailable() || hasWebOAuthClientId();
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

  const redirectUri = AuthSession.makeRedirectUri();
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
    throw new Error(
      result.error?.description || "La connexion Google a échoué.",
    );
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

/**
 * Runs the best available Google Sign-In flow and returns the ID token the
 * backend expects (see backend/docs/FRONTEND_AUTH.md, Flow B). Never logs
 * the token.
 */
export async function getGoogleIdToken(): Promise<string> {
  if (isNativeGoogleSignInAvailable()) {
    return getGoogleIdTokenNative();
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
  if (error instanceof Error) return error.message;
  return "Une erreur est survenue avec Google Sign-In.";
}
