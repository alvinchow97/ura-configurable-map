import { z } from "zod";

/**
 * Configuration schema v1: the contract between apps/web and apps/api.
 *
 * The shape is identical to the starter's `Configuration` type, so the provided
 * `configure()` helper keeps working unchanged (architecture decision D7). Rules here are
 * *structural*: they need no knowledge of the dataset. Field-level rules (does the field
 * exist, is it numeric?) live in ./validate.ts because they depend on the dataset.
 *
 * Objects are strict (unknown keys are rejected), so typos fail loudly instead of being
 * silently stored. New capabilities therefore need a new schema version:
 * bump CONFIGURATION_SCHEMA_VERSION, add a v2 schema, and migrate or dual-read v1.
 * Planned v2 candidates:
 *  - a fixed symbol without a field (e.g. "all points red, 8px")
 *  - categorical (unique-value) colour, e.g. by `Condition`
 *  - explicit columns `{ field, visible, label }`, so hidden columns keep their position
 */
export const CONFIGURATION_SCHEMA_VERSION = 1;

export const LIMITS = {
  minStops: 2,
  maxStops: 10,
  minSize: 1,
  maxSize: 64,
  maxColumns: 100,
  maxFieldNameLength: 64,
} as const;

const fieldName = z
  .string()
  .trim()
  .min(1, "Field name is required")
  .max(LIMITS.maxFieldNameLength)
  .describe("Dataset field name");

const hexColor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Colour must be a hex colour like #00fd00")
  .describe("Hex colour #rrggbb");

export const sizeStopSchema = z.strictObject({
  value: z.number().describe("Field value at this stop"),
  size: z
    .number()
    .min(LIMITS.minSize, `Size must be at least ${LIMITS.minSize}px`)
    .max(LIMITS.maxSize, `Size must be at most ${LIMITS.maxSize}px`)
    .describe("Marker size in px"),
});

export const colorStopSchema = z.strictObject({
  value: z.number().describe("Field value at this stop"),
  color: hexColor,
});

/** Stops must be strictly ascending by value: a ramp with repeated or reversed values is ambiguous. */
const stops = <T extends z.ZodType<{ value: number }>>(stop: T) =>
  z
    .array(stop)
    .min(LIMITS.minStops, `At least ${LIMITS.minStops} stops are required`)
    .max(LIMITS.maxStops, `At most ${LIMITS.maxStops} stops are allowed`)
    .superRefine((list, ctx) => {
      for (let i = 1; i < list.length; i++) {
        if (list[i]!.value <= list[i - 1]!.value) {
          ctx.addIssue({
            code: "custom",
            path: [i, "value"],
            message: "Stop values must be strictly ascending",
          });
        }
      }
    });

export const sizeRampSchema = z.strictObject({ field: fieldName, stops: stops(sizeStopSchema) });
export const colorRampSchema = z.strictObject({ field: fieldName, stops: stops(colorStopSchema) });

/**
 * Both ramps are optional. With neither, points use the default symbol, which is a valid
 * "plain" configuration. The brief asks for size and/or colour support, not for one to be set.
 */
export const symbolConfigSchema = z.strictObject({
  size: sizeRampSchema.optional(),
  color: colorRampSchema.optional(),
});

/** Array order = column order in the attribute table. Fields not listed are hidden. */
export const tableConfigSchema = z.strictObject({
  columns: z
    .array(fieldName)
    .min(1, "At least one column must be shown")
    .max(LIMITS.maxColumns)
    .superRefine((columns, ctx) => {
      const seen = new Set<string>();
      columns.forEach((column, i) => {
        if (seen.has(column)) {
          ctx.addIssue({ code: "custom", path: [i], message: `Duplicate column '${column}'` });
        }
        seen.add(column);
      });
    }),
});

/** Structural schema: valid for any dataset. Use createConfigurationSchema() for full validation. */
export const configurationSchema = z.strictObject({
  symbolConfig: symbolConfigSchema,
  tableConfig: tableConfigSchema,
});

export type Configuration = z.infer<typeof configurationSchema>;
export type SizeStop = z.infer<typeof sizeStopSchema>;
export type ColorStop = z.infer<typeof colorStopSchema>;
