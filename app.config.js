/**
 * Dynamic config (vs. plain app.json) so we can derive the iOS Google
 * Sign-In URL scheme from EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID at build time.
 *
 * Without this, native Google Sign-In on an iOS dev build silently fails
 * right after the user picks an account: iOS has no URL scheme registered
 * to hand the OAuth redirect back to this app. That's the "Google error,
 * something's missing" symptom on a phone. See README "Google Sign-In".
 */
function iosUrlSchemeFromClientId(clientId) {
  const trimmed = (clientId || "").trim();
  if (!trimmed) return null;
  const suffix = ".apps.googleusercontent.com";
  if (!trimmed.endsWith(suffix)) return null;
  const prefix = trimmed.slice(0, -suffix.length);
  if (!prefix) return null;
  return `com.googleusercontent.apps.${prefix}`;
}

const iosUrlScheme = iosUrlSchemeFromClientId(
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
);

// Falls back to the bare Firebase-style plugin config when no iOS client ID
// is configured (native iOS sign-in then relies on the browser OAuth
// fallback in src/lib/auth/google.ts instead).
const googleSignInPlugin = iosUrlScheme
  ? ["@react-native-google-signin/google-signin", { iosUrlScheme }]
  : "@react-native-google-signin/google-signin";

module.exports = {
  expo: {
    name: "music-room",
    slug: "music-room",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "musicroom",
    userInterfaceStyle: "automatic",
    ios: {
      bundleIdentifier: "com.anonymous.music-room",
      icon: "./assets/expo.icon",
      infoPlist: {
        NSAppTransportSecurity: {
          NSAllowsLocalNetworking: true,
        },
      },
    },
    android: {
      package: "com.anonymous.musicroom",
      softwareKeyboardLayoutMode: "resize",
      adaptiveIcon: {
        backgroundColor: "#E6F4FE",
        foregroundImage: "./assets/images/android-icon-foreground.png",
        backgroundImage: "./assets/images/android-icon-background.png",
        monochromeImage: "./assets/images/android-icon-monochrome.png",
      },
      predictiveBackGestureEnabled: false,
    },
    web: {
      output: "static",
      favicon: "./assets/images/favicon.png",
    },
    plugins: [
      "expo-router",
      [
        "expo-splash-screen",
        {
          backgroundColor: "#208AEF",
          image: "./assets/images/splash-icon.png",
          imageWidth: 76,
        },
      ],
      googleSignInPlugin,
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
  },
};
