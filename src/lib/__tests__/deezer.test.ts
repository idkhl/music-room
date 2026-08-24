jest.mock("../api/client", () => ({
  getActiveApiBaseUrl: jest.fn().mockResolvedValue("http://localhost:3000"),
}));

import {
  deezerTrackExternalUri,
  fetchDeezerPreviewUrl,
  parseDeezerTrackId,
} from "../deezer";
import type { DeezerTrack } from "../types";

describe("deezerTrackExternalUri", () => {
  it("builds canonical track page URL", () => {
    const track = {
      id: 12345,
      title: "Test",
      artist: { name: "Artist" },
      album: { cover_small: "https://example.com/cover.jpg" },
    } satisfies DeezerTrack;

    expect(deezerTrackExternalUri(track)).toBe(
      "https://www.deezer.com/track/12345",
    );
  });
});

describe("parseDeezerTrackId", () => {
  it("extracts id from deezer track URL", () => {
    expect(parseDeezerTrackId("https://www.deezer.com/track/99")).toBe("99");
  });

  it("returns null for non-deezer URLs", () => {
    expect(parseDeezerTrackId("https://example.com/audio.mp3")).toBeNull();
  });
});

describe("fetchDeezerPreviewUrl", () => {
  it("returns preview URL from Deezer API response", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ preview: "https://cdn.example.com/preview.mp3" }),
    }) as unknown as typeof fetch;

    await expect(fetchDeezerPreviewUrl("123")).resolves.toBe(
      "https://cdn.example.com/preview.mp3",
    );
  });

  it("returns null when preview missing", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ preview: "" }),
    }) as unknown as typeof fetch;

    await expect(fetchDeezerPreviewUrl("123")).resolves.toBeNull();
  });
});
