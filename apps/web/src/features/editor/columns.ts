import type { DatasetField } from "@configurable-map/config-schema";

/**
 * Pure helpers for the attribute-table section. The model is the config's own:
 * `columns` is the ordered list of visible fields, and anything not listed is hidden.
 */

export type ColumnRow = {
  name: string;
  label: string;
  visible: boolean;
  /** Position among the visible columns, or -1 when hidden. */
  position: number;
  /** In the config, but not a field of the layer (shown so it can be removed). */
  unavailable: boolean;
};

/** Visible columns first, in table order, then hidden fields in the layer's order. */
export const buildColumnRows = (
  columns: readonly string[],
  fields: readonly DatasetField[],
): ColumnRow[] => {
  const byName = new Map(fields.map((field) => [field.name, field]));
  const visible = columns.map((name, position) => {
    const field = byName.get(name);
    return {
      name,
      label: labelOf(field) ?? name,
      visible: true,
      position,
      unavailable: !field,
    };
  });
  const shown = new Set(columns);
  const hidden = fields
    .filter((field) => !shown.has(field.name))
    .map((field) => ({
      name: field.name,
      label: labelOf(field)!,
      visible: false,
      position: -1,
      unavailable: false,
    }));
  return [...visible, ...hidden];
};

const labelOf = (field: DatasetField | undefined) =>
  field &&
  (field.alias && field.alias !== field.name ? `${field.alias} (${field.name})` : field.name);

/** Showing appends to the end of the table, and hiding removes it. Idempotent. */
export const setColumnVisible = (columns: readonly string[], name: string, visible: boolean) => {
  if (visible) return columns.includes(name) ? [...columns] : [...columns, name];
  return columns.filter((column) => column !== name);
};

/** Moves a visible column by `delta` (−1 = left/up, +1 = right/down), clamped at the ends. */
export const moveColumn = (columns: readonly string[], name: string, delta: number) => {
  const from = columns.indexOf(name);
  const to = from + delta;
  if (from === -1 || to < 0 || to >= columns.length) return [...columns];
  const copy = [...columns];
  copy.splice(from, 1);
  copy.splice(to, 0, name);
  return copy;
};

/** Shows every field: keeps the current order, then appends the rest in layer order. */
export const showAllColumns = (columns: readonly string[], fields: readonly DatasetField[]) => [
  ...columns,
  ...fields.map((f) => f.name).filter((name) => !columns.includes(name)),
];

/** Case-insensitive match on name or alias. */
export const matchesFilter = (row: ColumnRow, filter: string) => {
  const needle = filter.trim().toLowerCase();
  return needle === "" || row.label.toLowerCase().includes(needle);
};
