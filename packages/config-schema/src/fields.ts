/**
 * A dataset field, as snapshotted from the ArcGIS feature service (`<layer_url>?f=json`,
 * the `fields` array). The API stores this snapshot per dataset (`datasets.fields`) and
 * uses it for semantic validation, so configurations can only reference real fields.
 */
export type DatasetField = {
  name: string;
  /** ArcGIS field type, e.g. "esriFieldTypeInteger". */
  type: string;
  alias?: string;
};

/**
 * Field types that can drive a size or colour ramp.
 * esriFieldTypeOID is numeric but deliberately excluded: a ramp over object ids is
 * meaningless. Dates are excluded too. Extension: support date ramps (epoch ms) if needed.
 */
const NUMERIC_FIELD_TYPES: ReadonlySet<string> = new Set([
  "esriFieldTypeSmallInteger",
  "esriFieldTypeInteger",
  "esriFieldTypeBigInteger",
  "esriFieldTypeSingle",
  "esriFieldTypeDouble",
]);

export const isNumericField = (field: DatasetField): boolean => NUMERIC_FIELD_TYPES.has(field.type);
