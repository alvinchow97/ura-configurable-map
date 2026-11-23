import { isNumericField } from "@configurable-map/config-schema";
import { describe, expect, it } from "vitest";
import { toDatasetFields } from "./fields.ts";

describe("toDatasetFields", () => {
  it("maps JS SDK field types to the REST types the shared validators use", () => {
    const fields = toDatasetFields([
      { name: "FID", type: "oid", alias: "FID" },
      { name: "Height", type: "integer", alias: "Height (ft)" },
      { name: "LAI", type: "double", alias: null },
      { name: "Cmn_Name", type: "string" },
      { name: "Collected", type: "date" },
      { name: "Small", type: "small-integer" },
      { name: "Big", type: "big-integer" },
    ]);
    expect(fields.map((f) => f.type)).toEqual([
      "esriFieldTypeOID",
      "esriFieldTypeInteger",
      "esriFieldTypeDouble",
      "esriFieldTypeString",
      "esriFieldTypeDate",
      "esriFieldTypeSmallInteger",
      "esriFieldTypeBigInteger",
    ]);
    expect(fields[1]!.alias).toBe("Height (ft)");
    expect(fields[2]!.alias).toBe("LAI"); // falls back to the name
  });

  it("agrees with the server on which fields can drive a ramp", () => {
    const fields = toDatasetFields([
      { name: "FID", type: "oid" },
      { name: "Height", type: "integer" },
      { name: "LAI", type: "double" },
      { name: "Cmn_Name", type: "string" },
      { name: "Collected", type: "date" },
    ]);
    expect(fields.filter(isNumericField).map((f) => f.name)).toEqual(["Height", "LAI"]);
  });

  it("keeps unknown types non-numeric", () => {
    const [field] = toDatasetFields([{ name: "Shape", type: "geometry" }]);
    expect(isNumericField(field!)).toBe(false);
  });
});
