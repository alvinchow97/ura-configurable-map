import type { ConfigurationSummary, Visibility } from "@configurable-map/config-schema";
import { describe, expect, it } from "vitest";
import { groupConfigurations } from "./group.ts";

const ALICE = { id: "11111111-1111-4111-8111-111111111111", displayName: "Alice" };
const BOB = { id: "22222222-2222-4222-8222-222222222222", displayName: "Bob" };

let n = 0;
const summary = (
  name: string,
  visibility: Visibility,
  owner: typeof ALICE | null = null,
  isDefault = false,
): ConfigurationSummary => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
  datasetId: "landscape-trees",
  name,
  description: null,
  visibility,
  isDefault,
  owner,
  schemaVersion: 1,
  createdAt: "2026-11-23T00:00:00.000Z",
  publishedAt: visibility === "published" ? "2026-11-23T00:00:00.000Z" : null,
});

const standard = summary("Standard view", "system", null, true);
const aliceDraft = summary("Alice draft", "private", ALICE);
const aliceShared = summary("Alice shared", "published", ALICE);
const bobShared = summary("Bob shared", "published", BOB);
const items = [standard, aliceShared, aliceDraft, bobShared];

const names = (list: ConfigurationSummary[]) => list.map((i) => i.name);

describe("groupConfigurations", () => {
  it("puts system configs in Standard, own in Mine, others' published in Shared", () => {
    const groups = groupConfigurations(items, ALICE.id);
    expect(names(groups.standard)).toEqual(["Standard view"]);
    expect(names(groups.mine)).toEqual(["Alice shared", "Alice draft"]);
    expect(names(groups.shared)).toEqual(["Bob shared"]);
  });

  it("treats an anonymous viewer's published configs as Shared and Mine as empty", () => {
    const groups = groupConfigurations([standard, aliceShared, bobShared], null);
    expect(groups.mine).toEqual([]);
    expect(names(groups.shared)).toEqual(["Alice shared", "Bob shared"]);
  });

  it("keeps the API's order within each group", () => {
    const groups = groupConfigurations([bobShared, aliceShared], BOB.id);
    expect(names(groups.mine)).toEqual(["Bob shared"]);
    expect(names(groups.shared)).toEqual(["Alice shared"]);
  });

  it("never shows someone else's private config, even if the API returned one", () => {
    const groups = groupConfigurations([aliceDraft], BOB.id);
    expect(groups).toEqual({ standard: [], mine: [], shared: [] });
  });
});
