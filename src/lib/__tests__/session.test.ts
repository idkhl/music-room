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

import AsyncStorage from "@react-native-async-storage/async-storage";
import { clearToken, getToken, setToken } from "../auth/session";

describe("session", () => {
  beforeEach(() => {
    Object.keys(store).forEach((key) => delete store[key]);
    jest.clearAllMocks();
  });

  it("stores and retrieves access token", async () => {
    await setToken("abc123");
    expect(await getToken()).toBe("abc123");
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      "musicroom.access_token",
      "abc123",
    );
  });

  it("clears token", async () => {
    await setToken("abc123");
    await clearToken();
    expect(await getToken()).toBeNull();
  });
});
