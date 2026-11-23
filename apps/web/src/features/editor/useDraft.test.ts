// @vitest-environment jsdom
import type { Configuration } from "@configurable-map/config-schema";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useDraft } from "./useDraft.ts";

const body = (columns: string[]): Configuration => ({ symbolConfig: {}, tableConfig: { columns } });
const A = { id: "a", body: body(["Height"]) };
const B = { id: "b", body: body(["LAI"]) };

describe("useDraft", () => {
  it("starts as the saved body, not dirty", () => {
    const { result } = renderHook(() => useDraft(A));
    expect(result.current.body).toBe(A.body);
    expect(result.current.isDirty).toBe(false);
  });

  it("tracks edits without touching the saved body", () => {
    const { result } = renderHook(() => useDraft(A));
    act(() => result.current.setDraft((b) => ({ ...b, tableConfig: { columns: ["LAI"] } })));
    expect(result.current.body?.tableConfig.columns).toEqual(["LAI"]);
    expect(result.current.isDirty).toBe(true);
    expect(A.body.tableConfig.columns).toEqual(["Height"]);
  });

  it("is not dirty when an edit is undone by hand", () => {
    const { result } = renderHook(() => useDraft(A));
    act(() => result.current.setDraft((b) => ({ ...b, tableConfig: { columns: ["LAI"] } })));
    act(() => result.current.setDraft((b) => ({ ...b, tableConfig: { columns: ["Height"] } })));
    expect(result.current.isDirty).toBe(false);
  });

  it("reset() returns to the saved body", () => {
    const { result } = renderHook(() => useDraft(A));
    act(() => result.current.setDraft((b) => ({ ...b, tableConfig: { columns: ["LAI"] } })));
    act(() => result.current.reset());
    expect(result.current.body).toBe(A.body);
    expect(result.current.isDirty).toBe(false);
  });

  it("drops the draft when the base configuration changes", () => {
    const { result, rerender } = renderHook(({ base }) => useDraft(base), {
      initialProps: { base: A },
    });
    act(() => result.current.setDraft((b) => ({ ...b, tableConfig: { columns: ["X"] } })));
    rerender({ base: B });
    expect(result.current.body).toBe(B.body);
    expect(result.current.isDirty).toBe(false);
  });
});
