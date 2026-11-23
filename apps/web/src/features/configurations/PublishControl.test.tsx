// @vitest-environment jsdom
import type { ConfigurationResponse } from "@configurable-map/config-schema";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../api/client.ts";
import { PublishControl } from "./PublishControl.tsx";

afterEach(cleanup);

const ALICE = { id: "alice", displayName: "Alice" };

const config = (over: Partial<ConfigurationResponse> = {}): ConfigurationResponse => ({
  id: "c1",
  datasetId: "landscape-trees",
  name: "Carbon view",
  description: null,
  visibility: "private",
  isDefault: false,
  owner: ALICE,
  schemaVersion: 1,
  createdAt: "2026-11-23T00:00:00.000Z",
  publishedAt: null,
  body: { symbolConfig: {}, tableConfig: { columns: ["Height"] } },
  ...over,
});

const setup = (props: Partial<Parameters<typeof PublishControl>[0]> = {}) => {
  const onPublish = vi.fn();
  const confirm = vi.fn<(message: string) => boolean>(() => true);
  const { container } = render(
    <PublishControl
      configuration={config()}
      currentUserId="alice"
      onPublish={onPublish}
      isPublishing={false}
      error={null}
      confirm={confirm}
      {...props}
    />,
  );
  return { onPublish, confirm, container };
};

describe("PublishControl", () => {
  it("lets the owner publish their private config after confirming", () => {
    const { onPublish, confirm } = setup();
    expect(screen.getByText("private")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Publish…" }));
    expect(confirm.mock.calls[0]![0]).toMatch(/can't be undone/);
    expect(onPublish).toHaveBeenCalledWith("c1");
  });

  it("does nothing if the owner cancels", () => {
    const { onPublish } = setup({ confirm: () => false });
    fireEvent.click(screen.getByRole("button", { name: "Publish…" }));
    expect(onPublish).not.toHaveBeenCalled();
  });

  it.each([
    ["a standard config", config({ visibility: "system", owner: null })],
    ["someone else's config", config({ owner: { id: "bob", displayName: "Bob" } })],
  ])("offers nothing for %s", (_case, configuration) => {
    const { container } = setup({ configuration });
    expect(container.textContent).toBe("");
  });

  it("offers nothing when anonymous", () => {
    const { container } = setup({ currentUserId: null });
    expect(container.textContent).toBe("");
  });

  it("shows a published badge with who published it", () => {
    setup({
      configuration: config({ visibility: "published", publishedAt: "2026-11-23T10:00:00.000Z" }),
      currentUserId: "bob",
    });
    const badge = screen.getByText("published");
    expect(badge.getAttribute("title")).toMatch(/^Published by Alice on /);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("disables the button while publishing and shows API errors", () => {
    setup({
      isPublishing: true,
      error: new ApiError({
        status: 403,
        title: "Forbidden",
        detail: "Only the owner can publish a configuration.",
      }),
    });
    expect(screen.getByRole("button", { name: "Publishing…" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("alert").textContent).toBe(
      "Only the owner can publish a configuration.",
    );
  });
});
