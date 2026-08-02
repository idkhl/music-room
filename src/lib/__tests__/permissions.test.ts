import { canEditPlaylist } from "../playlists/permissions";

describe("canEditPlaylist", () => {
  const base = {
    owner_email: "owner@example.com",
    license: "invited",
    can_edit: false,
  };

  it("uses server can_edit when provided", () => {
    expect(
      canEditPlaylist({ ...base, can_edit: true }, "invitee@example.com"),
    ).toBe(true);
    expect(
      canEditPlaylist({ ...base, can_edit: false }, "owner@example.com"),
    ).toBe(false);
  });

  it("falls back to owner check", () => {
    expect(
      canEditPlaylist(
        { owner_email: "owner@example.com", license: "invited" } as never,
        "owner@example.com",
      ),
    ).toBe(true);
  });

  it("falls back to everyone license for non-owners", () => {
    expect(
      canEditPlaylist(
        {
          owner_email: "owner@example.com",
          license: "everyone",
        } as never,
        "stranger@example.com",
      ),
    ).toBe(true);
  });

  it("denies invited license without can_edit flag", () => {
    expect(
      canEditPlaylist(
        { owner_email: "owner@example.com", license: "invited" } as never,
        "invitee@example.com",
      ),
    ).toBe(false);
  });
});
