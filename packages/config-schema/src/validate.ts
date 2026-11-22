import type { z } from "zod";
import { configurationSchema, type Configuration } from "./configuration.ts";
import { isNumericField, type DatasetField } from "./fields.ts";

/**
 * Full (structural + semantic) schema for one dataset. Semantic rules:
 *  - size and colour ramps must use a field that exists and is numeric
 *  - every table column must be a field that exists
 *
 * Used by the API before storing a configuration (422 on failure) and by the web editor
 * for inline errors, so both sides apply exactly the same rules.
 */
export const createConfigurationSchema = (fields: readonly DatasetField[]) => {
  const byName = new Map(fields.map((field) => [field.name, field]));

  return configurationSchema.superRefine((config, ctx) => {
    const ramps = [
      ["size", config.symbolConfig.size?.field],
      ["color", config.symbolConfig.color?.field],
    ] as const;
    for (const [kind, name] of ramps) {
      if (name === undefined) continue;
      const field = byName.get(name);
      const path = ["symbolConfig", kind, "field"];
      if (!field) {
        ctx.addIssue({ code: "custom", path, message: `Unknown field '${name}'` });
      } else if (!isNumericField(field)) {
        ctx.addIssue({ code: "custom", path, message: `Field '${name}' is not numeric` });
      }
    }

    config.tableConfig.columns.forEach((name, i) => {
      if (!byName.has(name)) {
        ctx.addIssue({
          code: "custom",
          path: ["tableConfig", "columns", i],
          message: `Unknown field '${name}'`,
        });
      }
    });
  });
};

/** A flattened validation error, e.g. { path: "symbolConfig.size.stops[1].value", message }. */
export type ConfigurationIssue = { path: string; message: string };

export type ValidationResult =
  { success: true; data: Configuration } | { success: false; issues: ConfigurationIssue[] };

/**
 * Validates unknown input. With `fields`, it also applies the dataset's semantic rules;
 * without them, it checks structure only.
 */
export const validateConfiguration = (
  input: unknown,
  fields?: readonly DatasetField[],
): ValidationResult => {
  const schema = fields ? createConfigurationSchema(fields) : configurationSchema;
  const result = schema.safeParse(input);
  return result.success
    ? { success: true, data: result.data }
    : { success: false, issues: formatIssues(result.error) };
};

/** Converts Zod issues into stable, UI- and API-friendly paths (used in problem+json `errors`). */
export const formatIssues = (error: z.ZodError): ConfigurationIssue[] =>
  error.issues.map((issue) => ({ path: formatPath(issue.path), message: issue.message }));

/** Formats an issue path like ["a", "b", 1, "c"] as "a.b[1].c". */
export const formatPath = (path: readonly PropertyKey[]): string =>
  path.reduce<string>(
    (acc, key) =>
      typeof key === "number" ? `${acc}[${key}]` : acc ? `${acc}.${String(key)}` : String(key),
    "",
  );
