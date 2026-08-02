import * as ExpoClipboard from "expo-clipboard";
import { Platform } from "react-native";

export async function copyText(value: string): Promise<boolean> {
  try {
    if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(value);
      return true;
    }
    await ExpoClipboard.setStringAsync(value);
    return true;
  } catch {
    return false;
  }
}
