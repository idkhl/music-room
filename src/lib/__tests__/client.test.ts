jest.mock("react-native", () => ({
  Platform: { OS: "ios" },
}));

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { version: "1.0.0" } },
}));

jest.mock("expo-device", () => ({
  modelName: "JestDevice",
}));

jest.mock("../auth/session", () => ({
  getToken: jest.fn(),
}));

const store: Record<string, string> = {};
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn(async (key: string) => store[key] ?? null),
  setItem: jest.fn(async (key: string, value: string) => {
    store[key] = value;
  }),
  removeItem: jest.fn(async (key: string) => {
    delete store[key];
  }),
}));

import { getToken } from "../auth/session";
import {
  apiFetch,
  ApiError,
  getActiveApiBaseUrl,
  normalizeApiBaseUrl,
  setApiBaseUrlOverride,
} from "../api/client";

describe("apiFetch", () => {
  beforeEach(async () => {
    jest.resetAllMocks();
    (getToken as jest.Mock).mockResolvedValue("test-jwt-token");
    Object.keys(store).forEach((key) => delete store[key]);
    await setApiBaseUrlOverride(null);
  });

  it("sends Bearer token and device headers", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ email: "a@example.com" }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await apiFetch("/user/me");

    expect(getToken).toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/user/me");
    const headers = options.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer test-jwt-token");
    expect(headers["X-Platform"]).toBe("iOS");
    expect(headers["X-Device"]).toBe("JestDevice");
    expect(headers["X-App-Version"]).toBe("1.0.0");
  });

  it("throws ApiError with server message on failure", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      text: async () => JSON.stringify({ error: "Forbidden" }),
    }) as unknown as typeof fetch;

    await expect(apiFetch("/playlists/x")).rejects.toEqual(
      new ApiError(403, "Forbidden"),
    );
  });

  it("throws ApiError when the response body is not JSON", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => "<!DOCTYPE html>",
    }) as unknown as typeof fetch;

    await expect(apiFetch("/auth/login")).rejects.toMatchObject({
      status: 200,
      message: expect.stringContaining("non-JSON"),
    });
  });

  it("throws ApiError on network failure", async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError("Network failed"));

    await expect(apiFetch("/auth/login")).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining("Impossible de joindre le serveur"),
    });
  });

  it("uses a runtime override once set, persisted across calls", async () => {
    await setApiBaseUrlOverride("http://192.168.1.42:4000/");
    expect(await getActiveApiBaseUrl()).toBe("http://192.168.1.42:4000");

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ ok: true }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await apiFetch("/user/me");

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://192.168.1.42:4000/user/me");
  });

  it("sends ngrok-skip-browser-warning when the base URL is ngrok", async () => {
    await setApiBaseUrlOverride("https://abc123.ngrok-free.dev");

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ ok: true }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await apiFetch("/auth/login", { auth: false });

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = options.headers as Record<string, string>;
    expect(headers["ngrok-skip-browser-warning"]).toBe("true");
  });

  it("clearing the override falls back to the default base URL", async () => {
    await setApiBaseUrlOverride("http://192.168.1.42:4000");
    await setApiBaseUrlOverride(null);
    expect(await getActiveApiBaseUrl()).toBe("http://localhost:3000");
  });

  it("rejects invalid server addresses", () => {
    expect(() => normalizeApiBaseUrl("not-a-url")).toThrow();
    expect(normalizeApiBaseUrl(" http://example.com:3000/ ")).toBe(
      "http://example.com:3000",
    );
  });
});

describe("resolveApiBaseUrl on web with same-origin proxying", () => {
  const originalEnvUrl = process.env.EXPO_PUBLIC_API_URL;

  afterEach(() => {
    process.env.EXPO_PUBLIC_API_URL = originalEnvUrl;
    jest.resetModules();
  });

  it("returns '' when EXPO_PUBLIC_API_URL is explicitly empty (Docker web build)", async () => {
    jest.resetModules();
    jest.doMock("react-native", () => ({ Platform: { OS: "web" } }));
    process.env.EXPO_PUBLIC_API_URL = "";

    const { resolveApiBaseUrl } = await import("../api/client");
    expect(resolveApiBaseUrl()).toBe("");
  });

  it("still honors an explicit non-empty EXPO_PUBLIC_API_URL on web", async () => {
    jest.resetModules();
    jest.doMock("react-native", () => ({ Platform: { OS: "web" } }));
    process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";

    const { resolveApiBaseUrl } = await import("../api/client");
    expect(resolveApiBaseUrl()).toBe("https://api.example.com");
  });
});
