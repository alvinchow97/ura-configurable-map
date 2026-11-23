import type { ColorStop, Configuration, SizeStop } from "@configurable-map/config-schema";
import { LIMITS } from "@configurable-map/config-schema";
import type { FieldRange } from "../../map/fields.ts";

/**
 * Pure helpers for editing symbology ramps. Kept out of components so the rules are
 * unit-testable without rendering, and so the editor never mutates the draft in place.
 */

export type RampKind = "color" | "size";
type SymbolConfig = Configuration["symbolConfig"];
export type ColorRamp = NonNullable<SymbolConfig["color"]>;
export type SizeRamp = NonNullable<SymbolConfig["size"]>;

/** End colours/sizes for a new ramp: light→dark green (like the default), small→large. */
export const RAMP_DEFAULTS = {
  color: { from: "#f7fcf5", to: "#00441b" },
  size: { from: 4, to: 30 },
} as const;

/** Ramps start from the field's real range when known, else 0–100. */
const endpoints = (range: FieldRange | null): [number, number] => {
  if (!range) return [0, 100];
  // A constant field still needs strictly ascending stops.
  return range.max > range.min ? [range.min, range.max] : [range.min, range.min + 1];
};

export const newColorRamp = (field: string, range: FieldRange | null): ColorRamp => {
  const [lo, hi] = endpoints(range);
  return {
    field,
    stops: [
      { value: lo, color: RAMP_DEFAULTS.color.from },
      { value: hi, color: RAMP_DEFAULTS.color.to },
    ],
  };
};

export const newSizeRamp = (field: string, range: FieldRange | null): SizeRamp => {
  const [lo, hi] = endpoints(range);
  return {
    field,
    stops: [
      { value: lo, size: RAMP_DEFAULTS.size.from },
      { value: hi, size: RAMP_DEFAULTS.size.to },
    ],
  };
};

/**
 * Re-targets a ramp at another field. With a known range, the first and last stop values
 * move to the new field's min and max (the styling, colours or sizes, is kept). Middle
 * stops are spread evenly between them.
 */
export const retargetRamp = <S extends ColorStop | SizeStop>(
  ramp: { field: string; stops: S[] },
  field: string,
  range: FieldRange | null,
): { field: string; stops: S[] } => {
  if (!range) return { field, stops: ramp.stops };
  const [lo, hi] = endpoints(range);
  const last = ramp.stops.length - 1;
  return {
    field,
    stops: ramp.stops.map((stop, i) => ({
      ...stop,
      value: last === 0 ? lo : roundNice(lo + ((hi - lo) * i) / last),
    })),
  };
};

/** Adds a stop after `index`, halfway to the next one (or 10% beyond the last). */
export const insertStop = <S extends ColorStop | SizeStop>(stops: S[], index: number): S[] => {
  if (stops.length >= LIMITS.maxStops) return stops;
  const current = stops[index]!;
  const next = stops[index + 1];
  const span = next ? next.value - current.value : Math.abs(current.value) * 0.1 || 1;
  const value = roundNice(next ? current.value + span / 2 : current.value + span);
  const copy = [...stops];
  copy.splice(index + 1, 0, { ...current, value });
  return copy;
};

export const removeStop = <S extends ColorStop | SizeStop>(stops: S[], index: number): S[] =>
  stops.length <= LIMITS.minStops ? stops : stops.filter((_, i) => i !== index);

export const updateStop = <S extends ColorStop | SizeStop>(
  stops: S[],
  index: number,
  patch: Partial<S>,
): S[] => stops.map((stop, i) => (i === index ? { ...stop, ...patch } : stop));

/** Rounds to at most 2 decimals and strips float noise (e.g. 0.30000000000000004). */
export const roundNice = (n: number) => Math.round(n * 100) / 100;
