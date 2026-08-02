import Constants from "expo-constants";
import { Platform } from "react-native";

let configured = false;

/**
 * Native Google Sign-In requires a dev build (`expo run:ios` / `run:android`).
 * Expo Go and web do not ship the RNGoogleSignin native module.
 */
export function isGoogleSignInAvailable(): boolean {
  if (Platform.OS === "web") return false;
  if (Constants.appOwnership === "expo") return false;
  return Platform.OS === "ios" || Platform.OS === "android";
}

/**
 * Runs the native Google Sign-In flow and returns the ID token the backend
 * expects (see backend/docs/FRONTEND_AUTH.md, Flow B).
 */
export async function getGoogleIdToken(): Promise<string> {
  if (!isGoogleSignInAvailable()) {
    throw new Error(
      "Google Sign-In requires a development build (expo run:ios / run:android). Use email/password in Expo Go.",
    );
  }

  const {
    GoogleSignin,
    isErrorWithCode,
    isSuccessResponse,
    statusCodes,
  } = await import("@react-native-google-signin/google-signin");

  if (!configured) {
    const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    const iosClientId =
      process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined;

    if (!webClientId) {
      throw new Error(
        "Google Sign-In is not configured. Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in your .env (see .env.example).",
      );
    }

    GoogleSignin.configure({ webClientId, iosClientId });
    configured = true;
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
        throw new Error("Google Sign-In was cancelled.");
      }
      if (error.code === statusCodes.IN_PROGRESS) {
        throw new Error("Google Sign-In is already in progress.");
      }
    }
    throw error;
  }
}
