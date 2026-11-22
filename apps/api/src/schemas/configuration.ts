import { configurationSchema } from "@configurable-map/config-schema";
import { z } from "zod";
import { VISIBILITIES } from "../db/schema.ts";

/** API response shapes (the HTTP contract). They also generate the OpenAPI components. */

export const ownerSchema = z
  .object({ id: z.uuid(), displayName: z.string() })
  .meta({ id: "Owner" });

export const configurationSummarySchema = z
  .object({
    id: z.uuid(),
    datasetId: z.string(),
    name: z.string(),
    description: z.string().nullable(),
    visibility: z.enum(VISIBILITIES),
    isDefault: z.boolean(),
    owner: ownerSchema.nullable().describe("null for system (standard) configurations"),
    schemaVersion: z.number().int().describe("Version of the `body` schema (currently 1)"),
    createdAt: z.iso.datetime(),
    publishedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: "ConfigurationSummary" });

export const configurationResponseSchema = configurationSummarySchema
  .extend({
    body: configurationSchema.describe("The display configuration: symbology + attribute table"),
  })
  .meta({ id: "Configuration" });

/**
 * Create request. A strict object: anything other than name, description and body
 * (e.g. `visibility`, `isDefault`, `ownerId`) is rejected with a 400 rather than ignored,
 * so clients can't assume they set it. Server-owned fields aren't client-settable.
 */
export const createConfigurationRequestSchema = z
  .strictObject({
    name: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(100, "Name must be at most 100 characters")
      .describe("Unique per user and dataset"),
    description: z.string().trim().max(500, "Description must be at most 500 characters").nullish(),
    body: configurationSchema,
  })
  .meta({ id: "CreateConfigurationRequest" });

export const LIST_SCOPES = ["all", "system", "mine", "published"] as const;
export type ListScope = (typeof LIST_SCOPES)[number];

export type ConfigurationSummaryDto = z.infer<typeof configurationSummarySchema>;
export type ConfigurationDto = z.infer<typeof configurationResponseSchema>;
