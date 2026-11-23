import { describe, expect, it } from "vitest";
import { isVisibleTo } from "./switching.ts";

const ALICE = { id: "alice", displayName: "Alice" };

describe("isVisibleTo", () => {
  it("keeps system and published configurations for anyone", () => {
    expect(isVisibleTo({ visibility: "system", owner: null }, null)).toBe(true);
    expect(isVisibleTo({ visibility: "published", owner: ALICE }, "bob")).toBe(true);
  });

  it("keeps a private configuration only for its owner", () => {
    expect(isVisibleTo({ visibility: "private", owner: ALICE }, "alice")).toBe(true);
    expect(isVisibleTo({ visibility: "private", owner: ALICE }, "bob")).toBe(false);
    expect(isVisibleTo({ visibility: "private", owner: ALICE }, null)).toBe(false);
  });

  it("has nothing to hide when no configuration is active yet", () => {
    expect(isVisibleTo(undefined, "bob")).toBe(true);
  });
});
