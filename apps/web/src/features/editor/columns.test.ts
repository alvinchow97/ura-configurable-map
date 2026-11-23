import type { DatasetField } from "@configurable-map/config-schema";
import { describe, expect, it } from "vitest";
import {
  buildColumnRows,
  matchesFilter,
  moveColumn,
  setColumnVisible,
  showAllColumns,
} from "./columns.ts";

const FIELDS: DatasetField[] = [
  { name: "FID", type: "esriFieldTypeOID", alias: "FID" },
  { name: "Cmn_Name", type: "esriFieldTypeString", alias: "Common name" },
  { name: "Height", type: "esriFieldTypeInteger", alias: "Height" },
  { name: "LAI", type: "esriFieldTypeDouble", alias: "LAI" },
];

describe("buildColumnRows", () => {
  it("lists visible columns first in table order, then hidden fields in layer order", () => {
    const rows = buildColumnRows(["Height", "Cmn_Name"], FIELDS);
    expect(rows.map((r) => [r.name, r.visible, r.position])).toEqual([
      ["Height", true, 0],
      ["Cmn_Name", true, 1],
      ["FID", false, -1],
      ["LAI", false, -1],
    ]);
  });

  it("labels with the alias when it differs from the name", () => {
    const [row] = buildColumnRows(["Cmn_Name"], FIELDS);
    expect(row?.label).toBe("Common name (Cmn_Name)");
  });

  it("keeps a column that isn't in the layer, flagged so it can be removed", () => {
    const [row] = buildColumnRows(["Gone"], FIELDS);
    expect(row).toMatchObject({ name: "Gone", visible: true, unavailable: true });
  });
});

describe("column edits", () => {
  it("shows a field at the end and hides one without disturbing the order", () => {
    expect(setColumnVisible(["Height", "LAI"], "FID", true)).toEqual(["Height", "LAI", "FID"]);
    expect(setColumnVisible(["Height", "LAI", "FID"], "LAI", false)).toEqual(["Height", "FID"]);
  });

  it("is idempotent", () => {
    expect(setColumnVisible(["Height"], "Height", true)).toEqual(["Height"]);
    expect(setColumnVisible(["Height"], "LAI", false)).toEqual(["Height"]);
  });

  it("moves a column up or down, clamped at the ends", () => {
    const cols = ["A", "B", "C"];
    expect(moveColumn(cols, "B", -1)).toEqual(["B", "A", "C"]);
    expect(moveColumn(cols, "B", 1)).toEqual(["A", "C", "B"]);
    expect(moveColumn(cols, "A", -1)).toEqual(cols);
    expect(moveColumn(cols, "C", 1)).toEqual(cols);
    expect(moveColumn(cols, "Z", 1)).toEqual(cols);
  });

  it("never mutates its input", () => {
    const cols = ["A", "B"];
    moveColumn(cols, "A", 1);
    setColumnVisible(cols, "A", false);
    expect(cols).toEqual(["A", "B"]);
  });

  it("show all keeps the current order and appends the rest in layer order", () => {
    expect(showAllColumns(["LAI", "Height"], FIELDS)).toEqual(["LAI", "Height", "FID", "Cmn_Name"]);
  });
});

describe("matchesFilter", () => {
  const [row] = buildColumnRows(["Cmn_Name"], FIELDS);
  it.each([
    ["", true],
    ["common", true],
    ["CMN_", true],
    ["  name ", true],
    ["height", false],
  ])("%j → %s", (filter, expected) => {
    expect(matchesFilter(row!, filter)).toBe(expected);
  });
});
