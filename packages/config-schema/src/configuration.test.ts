import { describe, expect, it } from "vitest";
import {
  createConfigurationSchema,
  validateConfiguration,
  type Configuration,
  type DatasetField,
} from "./index.ts";

// Subset of the Landscape_Trees field snapshot.
const FIELDS: DatasetField[] = [
  { name: "FID", type: "esriFieldTypeOID" },
  { name: "Cmn_Name", type: "esriFieldTypeString", alias: "Common name" },
  { name: "Height", type: "esriFieldTypeInteger" },
  { name: "Leaf_Area", type: "esriFieldTypeInteger" },
  { name: "Leaf_Bmass", type: "esriFieldTypeInteger" },
  { name: "LAI", type: "esriFieldTypeDouble" },
  { name: "Collected", type: "esriFieldTypeDate" },
];

// The starter app's sample configuration: must stay valid (schema v1 = starter shape).
const STARTER: Configuration = {
  symbolConfig: {
    color: {
      field: "Leaf_Area",
      stops: [
        { value: 10, color: "#ffffff" },
        { value: 40000, color: "#00fd00" },
      ],
    },
    size: {
      field: "Leaf_Bmass",
      stops: [
        { value: 0, size: 5 },
        { value: 700, size: 40 },
      ],
    },
  },
  tableConfig: { columns: ["Leaf_Area", "Leaf_Bmass"] },
};

const withChanges = (mutate: (c: Configuration) => void): Configuration => {
  const copy: Configuration = JSON.parse(JSON.stringify(STARTER)); // plain-JSON data, so a JSON round-trip is a deep copy
  mutate(copy);
  return copy;
};

const issuesOf = (input: unknown, fields?: DatasetField[]) => {
  const result = validateConfiguration(input, fields);
  return result.success ? [] : result.issues;
};

describe("structural validation", () => {
  it("accepts the starter's sample configuration", () => {
    expect(validateConfiguration(STARTER)).toEqual({ success: true, data: STARTER });
  });

  it("accepts a configuration without any ramps (default symbol)", () => {
    expect(issuesOf({ symbolConfig: {}, tableConfig: { columns: ["Height"] } })).toEqual([]);
  });

  it("rejects fewer than 2 stops", () => {
    const config = withChanges((c) => c.symbolConfig.size!.stops.splice(1));
    expect(issuesOf(config)).toEqual([
      { path: "symbolConfig.size.stops", message: "At least 2 stops are required" },
    ]);
  });

  it("rejects stops that are not strictly ascending", () => {
    const config = withChanges((c) => {
      c.symbolConfig.color!.stops = [
        { value: 5, color: "#000000" },
        { value: 5, color: "#111111" },
        { value: 1, color: "#222222" },
      ];
    });
    expect(issuesOf(config).map((i) => i.path)).toEqual([
      "symbolConfig.color.stops[1].value",
      "symbolConfig.color.stops[2].value",
    ]);
  });

  it.each(["red", "#fff", "#00fd0", "00fd00", "#00fd00ff"])("rejects colour %j", (color) => {
    const config = withChanges((c) => (c.symbolConfig.color!.stops[0]!.color = color));
    expect(issuesOf(config)).toEqual([
      expect.objectContaining({ path: "symbolConfig.color.stops[0].color" }),
    ]);
  });

  it.each([0, 0.5, 65, -1])("rejects size %d outside 1–64", (size) => {
    const config = withChanges((c) => (c.symbolConfig.size!.stops[0]!.size = size));
    expect(issuesOf(config)).toEqual([
      expect.objectContaining({ path: "symbolConfig.size.stops[0].size" }),
    ]);
  });

  it.each([1, 64])("accepts boundary size %d", (size) => {
    const config = withChanges((c) => (c.symbolConfig.size!.stops[0]!.size = size));
    expect(issuesOf(config)).toEqual([]);
  });

  it("rejects non-finite stop values", () => {
    const config = withChanges((c) => (c.symbolConfig.size!.stops[1]!.value = Infinity));
    expect(issuesOf(config)).toEqual([
      expect.objectContaining({ path: "symbolConfig.size.stops[1].value" }),
    ]);
  });

  it("rejects an empty column list", () => {
    const config = withChanges((c) => (c.tableConfig.columns = []));
    expect(issuesOf(config)).toEqual([
      { path: "tableConfig.columns", message: "At least one column must be shown" },
    ]);
  });

  it("rejects duplicate columns", () => {
    const config = withChanges((c) => (c.tableConfig.columns = ["Height", "LAI", "Height"]));
    expect(issuesOf(config)).toEqual([
      { path: "tableConfig.columns[2]", message: "Duplicate column 'Height'" },
    ]);
  });

  it("rejects unknown keys instead of silently dropping them", () => {
    const config = { ...STARTER, extra: true };
    expect(issuesOf(config)).toEqual([expect.objectContaining({ path: "" })]);
    const nested = withChanges((c) => Object.assign(c.symbolConfig, { opacity: 0.5 }));
    expect(issuesOf(nested)).toEqual([expect.objectContaining({ path: "symbolConfig" })]);
  });

  it("rejects non-object input", () => {
    expect(issuesOf(null)).toHaveLength(1);
    expect(issuesOf("config")).toHaveLength(1);
  });
});

describe("semantic validation against dataset fields", () => {
  it("accepts the starter configuration for the trees dataset", () => {
    expect(issuesOf(STARTER, FIELDS)).toEqual([]);
  });

  it("rejects a ramp on an unknown field", () => {
    const config = withChanges((c) => (c.symbolConfig.size!.field = "Nope"));
    expect(issuesOf(config, FIELDS)).toEqual([
      { path: "symbolConfig.size.field", message: "Unknown field 'Nope'" },
    ]);
  });

  it.each(["Cmn_Name", "FID", "Collected"])("rejects a ramp on non-numeric field %s", (field) => {
    const config = withChanges((c) => (c.symbolConfig.color!.field = field));
    expect(issuesOf(config, FIELDS)).toEqual([
      { path: "symbolConfig.color.field", message: `Field '${field}' is not numeric` },
    ]);
  });

  it("accepts double fields for ramps", () => {
    const config = withChanges((c) => (c.symbolConfig.size!.field = "LAI"));
    expect(issuesOf(config, FIELDS)).toEqual([]);
  });

  it("allows any existing field (including strings and OID) as a column", () => {
    const config = withChanges((c) => (c.tableConfig.columns = ["FID", "Cmn_Name", "Collected"]));
    expect(issuesOf(config, FIELDS)).toEqual([]);
  });

  it("reports every unknown column with its index", () => {
    const config = withChanges((c) => (c.tableConfig.columns = ["Height", "Foo", "Bar"]));
    expect(issuesOf(config, FIELDS)).toEqual([
      { path: "tableConfig.columns[1]", message: "Unknown field 'Foo'" },
      { path: "tableConfig.columns[2]", message: "Unknown field 'Bar'" },
    ]);
  });

  it("returns the parsed configuration on success", () => {
    const parsed = createConfigurationSchema(FIELDS).parse(STARTER);
    expect(parsed).toEqual(STARTER);
  });

  it("trims whitespace around field names before checking them", () => {
    const config = withChanges((c) => (c.tableConfig.columns = [" Height "]));
    const result = validateConfiguration(config, FIELDS);
    expect(result).toEqual({
      success: true,
      data: expect.objectContaining({ tableConfig: { columns: ["Height"] } }),
    });
  });
});
