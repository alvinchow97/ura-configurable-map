import type FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import type { DatasetField } from "@configurable-map/config-schema";

/**
 * The JS SDK names field types differently from the REST API ("integer" vs
 * "esriFieldTypeInteger"). The shared validators, like the API's field snapshot, use the
 * REST names, so convert once here and the browser applies exactly the server's rules.
 */
const REST_TYPES: Record<string, string> = {
  "small-integer": "esriFieldTypeSmallInteger",
  integer: "esriFieldTypeInteger",
  long: "esriFieldTypeInteger",
  "big-integer": "esriFieldTypeBigInteger",
  single: "esriFieldTypeSingle",
  double: "esriFieldTypeDouble",
  oid: "esriFieldTypeOID",
  string: "esriFieldTypeString",
  date: "esriFieldTypeDate",
  guid: "esriFieldTypeGUID",
  "global-id": "esriFieldTypeGlobalID",
};

type JsField = { name: string; type: string; alias?: string | null };

export const toDatasetFields = (fields: readonly JsField[]): DatasetField[] =>
  fields.map((field) => ({
    name: field.name,
    type: REST_TYPES[field.type] ?? `esriFieldType:${field.type}`,
    alias: field.alias || field.name,
  }));

export type FieldRange = { min: number; max: number };

/**
 * The field's min and max across the whole layer (a server-side statistics query), used
 * to give a newly chosen ramp field sensible first and last stops. Returns null if the
 * query fails or the field has no values. The editor then keeps the user's stops.
 */
export const fetchFieldRange = async (
  layer: FeatureLayer,
  field: string,
): Promise<FieldRange | null> => {
  try {
    const query = layer.createQuery();
    query.outStatistics = [
      { statisticType: "min", onStatisticField: field, outStatisticFieldName: "min_value" },
      { statisticType: "max", onStatisticField: field, outStatisticFieldName: "max_value" },
    ];
    const { features } = await layer.queryFeatures(query);
    const attrs = features[0]?.attributes as
      { min_value?: unknown; max_value?: unknown } | undefined;
    const min = Number(attrs?.min_value);
    const max = Number(attrs?.max_value);
    return Number.isFinite(min) && Number.isFinite(max) ? { min, max } : null;
  } catch {
    return null;
  }
};
