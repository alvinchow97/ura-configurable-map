import { describe, expect, it } from "vitest";
import { ApiError } from "../../api/client.ts";
import { isUnavailableLink, shareability, shareUrlFor } from "./share.ts";

const PAGE = "http://localhost:5173/?config=old&x=1#map";

describe("shareUrlFor", () => {
  it("links to the configuration, replacing any current ?config and dropping the hash", () => {
    expect(shareUrlFor(PAGE, { id: "abc", isDefault: false })).toBe(
      "http://localhost:5173/?x=1&config=abc",
    );
  });

  it("uses the plain app URL for the default configuration", () => {
    expect(shareUrlFor(PAGE, { id: "std", isDefault: true })).toBe("http://localhost:5173/?x=1");
  });
});

describe("shareability", () => {
  it("is everyone for standard and published configs, only you for private", () => {
    expect(shareability({ visibility: "system" })).toBe("everyone");
    expect(shareability({ visibility: "published" })).toBe("everyone");
    expect(shareability({ visibility: "private" })).toBe("only-you");
  });
});

describe("isUnavailableLink", () => {
  it("treats 404 (missing or someone else's private) and 400 (malformed id) as unavailable", () => {
    expect(isUnavailableLink(new ApiError({ status: 404, title: "Not Found" }))).toBe(true);
    expect(isUnavailableLink(new ApiError({ status: 400, title: "Invalid request" }))).toBe(true);
  });

  it("leaves outages and other errors to the normal error + Retry path", () => {
    expect(isUnavailableLink(new ApiError({ status: 502, title: "API unavailable" }))).toBe(false);
    expect(isUnavailableLink(new ApiError({ status: 0, title: "Network error" }))).toBe(false);
    expect(isUnavailableLink(null)).toBe(false);
    expect(isUnavailableLink(new Error("x"))).toBe(false);
  });
});
