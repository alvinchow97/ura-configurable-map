// @vitest-environment jsdom
import type { ConfigurationResponse } from "@configurable-map/config-schema";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShareControl } from "./ShareControl.tsx";
import { UnavailableLinkNotice } from "./UnavailableLinkNotice.tsx";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const PAGE = "http://localhost:5173/";

const config = (over: Partial<ConfigurationResponse> = {}): ConfigurationResponse => ({
  id: "c1",
  datasetId: "landscape-trees",
  name: "Carbon view",
  description: null,
  visibility: "published",
  isDefault: false,
  owner: { id: "alice", displayName: "Alice" },
  schemaVersion: 1,
  createdAt: "2026-11-23T00:00:00.000Z",
  publishedAt: "2026-11-23T00:00:00.000Z",
  body: { symbolConfig: {}, tableConfig: { columns: ["Height"] } },
  ...over,
});

const copy = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
  });
};

describe("ShareControl", () => {
  it("copies the ?config= link of a published configuration and confirms briefly", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(async () => {});
    render(<ShareControl configuration={config()} writeText={writeText} pageHref={PAGE} />);
    await copy();
    expect(writeText).toHaveBeenCalledWith("http://localhost:5173/?config=c1");
    expect(screen.getByRole("status").textContent).toBe("Link copied");
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("is disabled for a private configuration, with the reason", () => {
    render(
      <ShareControl
        configuration={config({ visibility: "private", publishedAt: null })}
        pageHref={PAGE}
      />,
    );
    const button = screen.getByRole("button", { name: "Copy link" });
    expect(button).toHaveProperty("disabled", true);
    expect(button.getAttribute("title")).toMatch(/Publish it first/);
  });

  it("shows the link to copy by hand if the clipboard is unavailable", async () => {
    const writeText = vi.fn(async () => {
      throw new Error("NotAllowedError");
    });
    render(<ShareControl configuration={config()} writeText={writeText} pageHref={PAGE} />);
    await copy();
    expect((screen.getByLabelText("Share link") as HTMLInputElement).value).toBe(
      "http://localhost:5173/?config=c1",
    );
  });

  it("renders nothing without a configuration", () => {
    const { container } = render(<ShareControl configuration={undefined} pageHref={PAGE} />);
    expect(container.textContent).toBe("");
  });
});

describe("UnavailableLinkNotice", () => {
  it("explains without revealing whether the config exists, and offers the standard view", () => {
    const onDismiss = vi.fn();
    render(<UnavailableLinkNotice isAnonymous={false} onDismiss={onDismiss} />);
    const notice = screen.getByRole("alert");
    expect(notice.textContent).toMatch(
      /isn't available\. It may be private, or the link may be wrong/,
    );
    expect(notice.textContent).not.toMatch(/Viewing as/);
    fireEvent.click(screen.getByRole("button", { name: "Show standard view" }));
    expect(onDismiss).toHaveBeenCalled();
  });

  it("suggests choosing a user when anonymous", () => {
    render(<UnavailableLinkNotice isAnonymous onDismiss={() => {}} />);
    expect(screen.getByRole("alert").textContent).toMatch(/choose your user in “Viewing as”/);
  });
});
