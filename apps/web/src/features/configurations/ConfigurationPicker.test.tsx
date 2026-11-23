// @vitest-environment jsdom
import type { ConfigurationSummary } from "@configurable-map/config-schema";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfigurationPicker } from "./ConfigurationPicker.tsx";

afterEach(cleanup);

const ALICE = { id: "11111111-1111-4111-8111-111111111111", displayName: "Alice" };
const BOB = { id: "22222222-2222-4222-8222-222222222222", displayName: "Bob" };

const item = (
  id: string,
  name: string,
  over: Partial<ConfigurationSummary> = {},
): ConfigurationSummary => ({
  id,
  datasetId: "landscape-trees",
  name,
  description: null,
  visibility: "system",
  isDefault: false,
  owner: null,
  schemaVersion: 1,
  createdAt: "2026-11-23T00:00:00.000Z",
  publishedAt: null,
  ...over,
});

const ITEMS = [
  item("std", "Standard view", { isDefault: true }),
  item("mine", "My draft", { visibility: "private", owner: ALICE }),
  item("shared", "Carbon hotspots", {
    visibility: "published",
    owner: BOB,
    publishedAt: "2026-11-23T00:00:00.000Z",
  }),
];

const renderPicker = (props: Partial<Parameters<typeof ConfigurationPicker>[0]> = {}) => {
  const onChange = vi.fn();
  render(
    <ConfigurationPicker
      items={ITEMS}
      currentUserId={ALICE.id}
      value="std"
      onChange={onChange}
      isLoading={false}
      hasError={false}
      {...props}
    />,
  );
  return { onChange, select: screen.getByLabelText("Configuration") as HTMLSelectElement };
};

describe("ConfigurationPicker", () => {
  it("groups options into Standard, My configurations and Shared (with owner)", () => {
    const { select } = renderPicker();
    const groups = within(select).getAllByRole("group");
    expect(groups.map((g) => g.getAttribute("label"))).toEqual([
      "Standard",
      "My configurations",
      "Shared",
    ]);
    expect(within(groups[0]!).getByRole("option").textContent).toBe("Standard view (default)");
    expect(within(groups[2]!).getByRole("option").textContent).toBe("Carbon hotspots by Bob");
  });

  it("omits empty groups", () => {
    const { select } = renderPicker({ currentUserId: null, items: [ITEMS[0]!] });
    expect(
      within(select)
        .getAllByRole("group")
        .map((g) => g.getAttribute("label")),
    ).toEqual(["Standard"]);
  });

  it("shows the applied configuration and reports a new choice", () => {
    const { select, onChange } = renderPicker();
    expect(select.value).toBe("std");
    fireEvent.change(select, { target: { value: "shared" } });
    expect(onChange).toHaveBeenCalledWith("shared");
  });

  it("keeps an applied configuration selectable even if it isn't in the list", () => {
    const { select } = renderPicker({ value: "from-a-link" });
    expect(select.value).toBe("from-a-link");
    expect(screen.getByRole("option", { name: "Current configuration" })).toBeTruthy();
  });

  it("is disabled while the list is loading", () => {
    const { select } = renderPicker({ items: undefined, value: null, isLoading: true });
    expect(select.disabled).toBe(true);
    expect(screen.getByRole("option", { name: "Loading…" })).toBeTruthy();
  });

  it("explains a failed list without blocking the applied configuration", () => {
    const { select } = renderPicker({ items: undefined, hasError: true });
    expect(screen.getByText("Couldn't load the list")).toBeTruthy();
    expect(select.disabled).toBe(false);
  });
});
