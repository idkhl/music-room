import Constants from "expo-constants";
import * as Device from "expo-device";
import { Platform } from "react-native";
import { getToken } from "../auth/session";

function stripTrailingSlash(url: string): string {
  return url.replace(/\/$/, "");
}

/** True when the URL targets this device, not your dev machine. */
function isDeviceLocalhost(url: string): boolean {
  return /localhost|127\.0\.0\.1/i.test(url);
}

function metroDevHost(): string | undefined {
  const hostUri = Constants.expoConfig?.hostUri;
  const host = hostUri?.split(":")[0];
  if (!host || isDeviceLocalhost(host)) return undefined;
  return host;
}

/**
 * On a physical phone, `localhost` is the phone itself. When Metro serves the
 * bundle from your Mac, reuse that LAN IP for the API unless EXPO_PUBLIC_API_URL
 * explicitly points elsewhere.
 */
export function resolveApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

  if (envUrl && !isDeviceLocalhost(envUrl)) {
    return stripTrailingSlash(envUrl);
  }

  if (Platform.OS !== "web") {
    const host = metroDevHost();
    if (host) {
      return `http://${host}:3000`;
    }
  }

  if (envUrl) {
    return stripTrailingSlash(envUrl);
  }

  return "http://localhost:3000";
}

export const API_BASE_URL = resolveApiBaseUrl();

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function platformHeader(): string {
  if (Platform.OS === "ios") return "iOS";
  if (Platform.OS === "android") return "Android";
  return Platform.OS;
}

function deviceHeaders(): Record<string, string> {
  return {
    "X-Platform": platformHeader(),
    "X-Device": Device.modelName ?? `${Platform.OS} device`,
    "X-App-Version": Constants.expoConfig?.version ?? "1.0.0",
  };
}

type ApiFetchOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  auth?: boolean;
};

function parseJsonBody(raw: string, path: string, status: number): unknown {
  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch {
    const preview = raw.slice(0, 80).replace(/\s+/g, " ");
    throw new ApiError(
      status,
      `Server returned a non-JSON response (${API_BASE_URL}${path}). ` +
        "Check that the backend is running on port 3000 and reachable from this device. " +
        (preview ? `Preview: ${preview}` : ""),
    );
  }
}

export async function apiFetch<T>(
  path: string,
  { method = "GET", body, auth = true }: ApiFetchOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...deviceHeaders(),
  };

  if (auth) {
    const token = await getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      0,
      `Cannot reach the backend at ${API_BASE_URL}. ` +
        "Start it with `cargo run` in backend/ and ensure the phone is on the same Wi‑Fi.",
    );
  }

  const raw = await response.text();
  const data = parseJsonBody(raw, path, response.status);

  if (!response.ok) {
    const message =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : `Request failed with status ${response.status}`;
    throw new ApiError(response.status, message);
  }

  return data as T;
}
