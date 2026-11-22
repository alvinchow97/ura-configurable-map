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

export const LIST_SCOPES = ["all", "system", "mine", "published"] as const;
export type ListScope = (typeof LIST_SCOPES)[number];

export type ConfigurationSummaryDto = z.infer<typeof configurationSummarySchema>;
export type ConfigurationDto = z.infer<typeof configurationResponseSchema>;
