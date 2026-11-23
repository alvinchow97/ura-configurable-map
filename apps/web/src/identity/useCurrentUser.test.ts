// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { setCurrentUserId, useCurrentUserId } from "./useCurrentUser.ts";

afterEach(() => window.localStorage.clear());

describe("useCurrentUserId", () => {
  it("is anonymous by default", () => {
    expect(renderHook(() => useCurrentUserId()).result.current).toBeNull();
  });

  it("reads the stored user and updates when it changes in this tab", () => {
    window.localStorage.setItem("configurable-map:userId", "alice");
    const { result } = renderHook(() => useCurrentUserId());
    expect(result.current).toBe("alice");
    act(() => setCurrentUserId("bob"));
    expect(result.current).toBe("bob");
    act(() => setCurrentUserId(null));
    expect(result.current).toBeNull();
    expect(window.localStorage.getItem("configurable-map:userId")).toBeNull();
  });

  it("follows changes made in another tab (storage event)", () => {
    const { result } = renderHook(() => useCurrentUserId());
    act(() => {
      window.localStorage.setItem("configurable-map:userId", "carol");
      window.dispatchEvent(new StorageEvent("storage", { key: "configurable-map:userId" }));
    });
    expect(result.current).toBe("carol");
  });
});
