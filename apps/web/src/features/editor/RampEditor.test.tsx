// @vitest-environment jsdom
import type { DatasetField } from "@configurable-map/config-schema";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FieldRange } from "../../map/fields.ts";
import { RampEditor, type AnyRamp } from "./RampEditor.tsx";

afterEach(cleanup);

const FIELDS: DatasetField[] = [
  { name: "Height", type: "esriFieldTypeInteger", alias: "Height" },
  { name: "C_Storage", type: "esriFieldTypeInteger", alias: "Carbon storage" },
];

/** Renders the editor with real state, so functional updates behave like in the app. */
const setup = (
  initial: AnyRamp | undefined,
  getRange: (field: string) => Promise<FieldRange | null> = vi.fn(async () => null),
  issues: Record<string, string> = {},
) => {
  let latest = initial;
  const Harness = () => {
    const [ramp, setRamp] = useState(initial);
    latest = ramp;
    return (
      <RampEditor
        kind="color"
        ramp={ramp}
        fields={FIELDS}
        getRange={getRange}
        issues={issues}
        onChange={(update) => setRamp((r) => update(r))}
      />
    );
  };
  render(<Harness />);
  return { getRange, ramp: () => latest };
};

const COLOR_RAMP: AnyRamp = {
  field: "Height",
  stops: [
    { value: 0, color: "#ffffff" },
    { value: 100, color: "#00ff00" },
  ],
};

describe("RampEditor", () => {
  it("turns a ramp on with the first numeric field, then fits stops to its range", async () => {
    const getRange = vi.fn(async () => ({ min: 2, max: 88 }));
    const { ramp } = setup(undefined, getRange);
    await act(async () => {
      fireEvent.click(screen.getByLabelText("Colour points by a field"));
    });
    expect(getRange).toHaveBeenCalledWith("Height");
    expect(ramp()?.field).toBe("Height");
    expect(ramp()?.stops.map((s) => s.value)).toEqual([2, 88]);
  });

  it("turns a ramp off", () => {
    const { ramp } = setup(COLOR_RAMP);
    fireEvent.click(screen.getByLabelText("Colour points by a field"));
    expect(ramp()).toBeUndefined();
  });

  it("switching field keeps the colours and refits the values", async () => {
    const { ramp } = setup(
      COLOR_RAMP,
      vi.fn(async () => ({ min: 0, max: 5000 })),
    );
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Field"), { target: { value: "C_Storage" } });
    });
    expect(ramp()).toEqual({
      field: "C_Storage",
      stops: [
        { value: 0, color: "#ffffff" },
        { value: 5000, color: "#00ff00" },
      ],
    });
  });

  it("ignores a slow range result for a field the user already left", async () => {
    let resolveFirst: (r: FieldRange) => void = () => {};
    const getRange = vi
      .fn<(field: string) => Promise<FieldRange | null>>()
      .mockImplementationOnce(() => new Promise((r) => (resolveFirst = r)))
      .mockResolvedValueOnce(null);
    const { ramp } = setup(COLOR_RAMP, getRange);
    const select = screen.getByLabelText("Field");
    await act(async () => {
      fireEvent.change(select, { target: { value: "C_Storage" } });
    });
    await act(async () => {
      fireEvent.change(select, { target: { value: "Height" } });
    });
    await act(async () => resolveFirst({ min: 1000, max: 2000 }));
    expect(ramp()?.field).toBe("Height");
    expect(ramp()?.stops.map((s) => s.value)).toEqual([0, 100]);
  });

  it("edits stop values and colours", () => {
    const { ramp } = setup(COLOR_RAMP);
    fireEvent.change(screen.getByLabelText("Stop 2 value"), { target: { value: "75" } });
    fireEvent.change(screen.getByLabelText("Stop 1 colour"), { target: { value: "#123456" } });
    expect(ramp()?.stops).toEqual([
      { value: 0, color: "#123456" },
      { value: 75, color: "#00ff00" },
    ]);
  });

  it("adds and removes stops within the 2–10 limits", () => {
    const { ramp } = setup(COLOR_RAMP);
    expect((screen.getByLabelText("Remove stop 1") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByLabelText("Add a stop after stop 1"));
    expect(ramp()?.stops.map((s) => s.value)).toEqual([0, 50, 100]);
    fireEvent.click(screen.getByLabelText("Remove stop 2"));
    expect(ramp()?.stops.map((s) => s.value)).toEqual([0, 100]);
  });

  it("shows validation messages next to the right inputs", () => {
    setup(COLOR_RAMP, undefined, { "stops[1].value": "Stop values must be strictly ascending" });
    expect(screen.getByRole("alert").textContent).toBe("Stop values must be strictly ascending");
  });
});
