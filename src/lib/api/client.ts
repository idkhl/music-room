import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Device from "expo-device";
import { Platform } from "react-native";
import { clearToken, getToken } from "../auth/session";

const API_BASE_URL_OVERRIDE_KEY = "musicroom.api_base_url_override";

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
 * explicitly points elsewhere. This is the build-time default; it is used
 * unless the user has set a runtime override (see `setApiBaseUrlOverride`).
 */
export function resolveApiBaseUrl(): string {
  const rawEnvUrl = process.env.EXPO_PUBLIC_API_URL;
  const envUrl = rawEnvUrl?.trim();

  // The Docker web build (docker/nginx-web.conf) sets EXPO_PUBLIC_API_URL to
  // an explicit empty string to mean "same origin": nginx reverse-proxies
  // /auth, /users, etc. to the backend container, so a relative fetch(path)
  // just works — including from a phone browser that only knows :8080.
  // This must win over the localhost/LAN defaults below, which would be
  // wrong on a phone opening the web build.
  if (rawEnvUrl === "" && Platform.OS === "web") {
    return "";
  }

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

/** Human-readable base URL for error messages ("" means same-origin web). */
function describeBaseUrl(baseUrl: string): string {
  if (baseUrl) return baseUrl;
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin} (same origin)`;
  }
  return "this page's server";
}

/** Build-time / auto-detected default, ignoring any runtime override. */
export function getDefaultApiBaseUrl(): string {
  return resolveApiBaseUrl();
}

export class InvalidApiBaseUrlError extends Error {}

/** Validates and normalizes a user-provided server address. */
export function normalizeApiBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\/.+/i.test(trimmed)) {
    throw new InvalidApiBaseUrlError(
      "Adresse invalide. Utilisez un format comme http://192.168.1.42:3000",
    );
  }
  return stripTrailingSlash(trimmed);
}

let overrideUrl: string | null = null;
let overrideLoaded = false;
let overrideLoadPromise: Promise<void> | null = null;

async function loadOverrideOnce(): Promise<void> {
  if (overrideLoaded) return;
  if (!overrideLoadPromise) {
    overrideLoadPromise = AsyncStorage.getItem(API_BASE_URL_OVERRIDE_KEY)
      .then((stored) => {
        overrideUrl = stored && stored.trim() ? stored.trim() : null;
      })
      .catch(() => {
        overrideUrl = null;
      })
      .finally(() => {
        overrideLoaded = true;
      });
  }
  await overrideLoadPromise;
}

/** Loads the persisted override, if any. Safe to call multiple times. */
export async function initApiBaseUrl(): Promise<string> {
  await loadOverrideOnce();
  return overrideUrl ?? resolveApiBaseUrl();
}

/** Current effective base URL: user override if set, else the default. */
export async function getActiveApiBaseUrl(): Promise<string> {
  await loadOverrideOnce();
  return overrideUrl ?? resolveApiBaseUrl();
}

/** Returns the raw override (null if the user hasn't set one). */
export async function getApiBaseUrlOverride(): Promise<string | null> {
  await loadOverrideOnce();
  return overrideUrl;
}

/**
 * Sets (or clears with `null`) a runtime server address override, persisted
 * on-device. Takes effect on the very next API call — no restart needed.
 */
export async function setApiBaseUrlOverride(
  url: string | null,
): Promise<string> {
  if (url === null) {
    overrideUrl = null;
    overrideLoaded = true;
    await AsyncStorage.removeItem(API_BASE_URL_OVERRIDE_KEY);
    return resolveApiBaseUrl();
  }

  const normalized = normalizeApiBaseUrl(url);
  overrideUrl = normalized;
  overrideLoaded = true;
  await AsyncStorage.setItem(API_BASE_URL_OVERRIDE_KEY, normalized);
  return normalized;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type SessionInvalidHandler = () => void;
let sessionInvalidHandler: SessionInvalidHandler | null = null;

/** Called when the backend rejects the JWT (expired / invalid). */
export function setSessionInvalidHandler(
  handler: SessionInvalidHandler | null,
): void {
  sessionInvalidHandler = handler;
}

function isAuthFailure(status: number, message: string): boolean {
  return (
    status === 401 ||
    (status === 400 && /invalid token/i.test(message))
  );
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

/** ngrok free tier returns an HTML warning page unless this header is set. */
function ngrokHeaders(baseUrl: string): Record<string, string> {
  if (/ngrok/i.test(baseUrl)) {
    return { "ngrok-skip-browser-warning": "true" };
  }
  return {};
}

/**
 * Browsers block HTTPS pages (Expo tunnel web) from calling http:// backends
 * (localhost, LAN IP, or http ngrok) — fetch fails with a generic NetworkError.
 */
function assertApiBaseUrlAllowedForWeb(baseUrl: string): void {
  if (Platform.OS !== "web" || typeof window === "undefined" || !baseUrl) {
    return;
  }
  if (window.location.protocol === "https:" && baseUrl.startsWith("http://")) {
    throw new ApiError(
      0,
      "Cette page utilise HTTPS mais le serveur est configuré en HTTP. " +
        "Modifiez « Adresse du serveur » avec une URL sécurisée (https://), puis réessayez.",
    );
  }
}

function describeNetworkFailure(baseUrl: string, error: unknown): string {
  if (
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    window.location.protocol === "https:" &&
    baseUrl.startsWith("http://")
  ) {
    return (
      "Cette page utilise HTTPS mais le serveur est configuré en HTTP. " +
      "Modifiez « Adresse du serveur » avec une URL sécurisée (https://), puis réessayez."
    );
  }
  const raw = error instanceof Error ? error.message : String(error);
  if (/failed to fetch|networkerror|network request failed/i.test(raw)) {
    return (
      `Impossible de joindre le serveur à ${describeBaseUrl(baseUrl)}. ` +
      "Vérifiez que le serveur est accessible et que « Adresse du serveur » est correcte."
    );
  }
  return (
    `Impossible de joindre le serveur à ${describeBaseUrl(baseUrl)}. ` +
    "Vérifiez l'adresse du serveur dans les réglages."
  );
}

type ApiFetchOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  auth?: boolean;
};

function parseJsonBody(
  raw: string,
  baseUrl: string,
  path: string,
  status: number,
): unknown {
  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch {
    const preview = raw.slice(0, 80).replace(/\s+/g, " ");
    throw new ApiError(
      status,
      `Server returned a non-JSON response (${describeBaseUrl(baseUrl)}${path}). ` +
        "Check that the backend is running on port 3000 and reachable from this device. " +
        (preview ? `Preview: ${preview}` : ""),
    );
  }
}

export async function apiFetch<T>(
  path: string,
  { method = "GET", body, auth = true }: ApiFetchOptions = {},
): Promise<T> {
  const baseUrl = await getActiveApiBaseUrl();
  assertApiBaseUrlAllowedForWeb(baseUrl);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...deviceHeaders(),
    ...ngrokHeaders(baseUrl),
  };

  if (auth) {
    const token = await getToken();
    if (!token) {
      throw new ApiError(401, "Session expirée. Reconnectez-vous.");
    }
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (error) {
    const timedOut =
      (error instanceof Error && error.name === "AbortError") ||
      (typeof DOMException !== "undefined" &&
        error instanceof DOMException &&
        error.name === "AbortError");
    throw new ApiError(
      0,
      timedOut
        ? `Le serveur à ${describeBaseUrl(baseUrl)} met trop de temps à répondre.`
        : describeNetworkFailure(baseUrl, error),
    );
  } finally {
    clearTimeout(timeout);
  }

  const raw = await response.text();
  const data = parseJsonBody(raw, baseUrl, path, response.status);

  if (!response.ok) {
    const message =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : `Request failed with status ${response.status}`;
    if (auth && isAuthFailure(response.status, message)) {
      await clearToken();
      sessionInvalidHandler?.();
    }
    throw new ApiError(response.status, message);
  }

  return data as T;
}
