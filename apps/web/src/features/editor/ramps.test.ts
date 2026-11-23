import { validateConfiguration } from "@configurable-map/config-schema";
import { describe, expect, it } from "vitest";
import {
  insertStop,
  newColorRamp,
  newSizeRamp,
  removeStop,
  retargetRamp,
  roundNice,
  updateStop,
} from "./ramps.ts";

const valid = (symbolConfig: object) =>
  validateConfiguration({ symbolConfig, tableConfig: { columns: ["Height"] } }).success;

describe("new ramps", () => {
  it("span the field's range when known", () => {
    expect(newColorRamp("Height", { min: 3, max: 90 }).stops.map((s) => s.value)).toEqual([3, 90]);
    expect(newSizeRamp("Height", { min: 3, max: 90 }).stops.map((s) => s.size)).toEqual([4, 30]);
  });

  it("fall back to 0–100 without a range", () => {
    expect(newSizeRamp("Height", null).stops.map((s) => s.value)).toEqual([0, 100]);
  });

  it("stay strictly ascending for a constant field", () => {
    const ramp = newColorRamp("Height", { min: 5, max: 5 });
    expect(ramp.stops.map((s) => s.value)).toEqual([5, 6]);
    expect(valid({ color: ramp })).toBe(true);
  });

  it("always produce schema-valid ramps", () => {
    expect(valid({ color: newColorRamp("Height", null), size: newSizeRamp("LAI", null) })).toBe(
      true,
    );
  });
});

describe("retargetRamp", () => {
  const ramp = {
    field: "Height",
    stops: [
      { value: 0, color: "#000000" },
      { value: 50, color: "#777777" },
      { value: 100, color: "#ffffff" },
    ],
  };

  it("keeps the colours and spreads the values over the new range", () => {
    expect(retargetRamp(ramp, "C_Storage", { min: 10, max: 5010 })).toEqual({
      field: "C_Storage",
      stops: [
        { value: 10, color: "#000000" },
        { value: 2510, color: "#777777" },
        { value: 5010, color: "#ffffff" },
      ],
    });
  });

  it("only changes the field when the range is unknown", () => {
    expect(retargetRamp(ramp, "LAI", null)).toEqual({ ...ramp, field: "LAI" });
  });
});

describe("stop editing", () => {
  const stops = [
    { value: 0, size: 4 },
    { value: 100, size: 30 },
  ];

  it("inserts halfway between neighbours, copying the styling", () => {
    expect(insertStop(stops, 0)).toEqual([
      { value: 0, size: 4 },
      { value: 50, size: 4 },
      { value: 100, size: 30 },
    ]);
  });

  it("inserts after the last stop by extending the range", () => {
    expect(insertStop(stops, 1).map((s) => s.value)).toEqual([0, 100, 110]);
  });

  it("never goes below 2 or above 10 stops", () => {
    expect(removeStop(stops, 0)).toBe(stops);
    let many = stops;
    for (let i = 0; i < 20; i++) many = insertStop(many, many.length - 1);
    expect(many).toHaveLength(10);
  });

  it("removes and updates without mutating", () => {
    const three = insertStop(stops, 0);
    expect(removeStop(three, 1)).toEqual(stops);
    const updated = updateStop(stops, 1, { size: 40 });
    expect(updated[1]).toEqual({ value: 100, size: 40 });
    expect(stops[1]).toEqual({ value: 100, size: 30 });
  });

  it("rounds away float noise", () => {
    expect(roundNice(0.1 + 0.2)).toBe(0.3);
    expect(roundNice(2 / 3)).toBe(0.67);
  });
});
