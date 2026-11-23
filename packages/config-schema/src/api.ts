import { z } from "zod";
import { configurationSchema } from "./configuration.ts";

/**
 * The HTTP contract of the Configuration API: request and response shapes shared by
 * apps/api (runtime validation + OpenAPI components via .meta ids) and apps/web (types
 * only: `import type` keeps Zod out of the browser bundle). One definition means the
 * client can't drift from the server.
 */

export const VISIBILITIES = ["system", "private", "published"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const LIST_SCOPES = ["all", "system", "mine", "published"] as const;
export type ListScope = (typeof LIST_SCOPES)[number];

export const ownerSchema = z
  .object({ id: z.uuid(), displayName: z.string() })
  .meta({ id: "Owner" });

/** A (stub) user, as listed for the demo switcher and returned by /api/me. */
export const userSchema = z.object({ id: z.uuid(), displayName: z.string() }).meta({ id: "User" });

export const userListResponseSchema = z
  .object({ items: z.array(userSchema) })
  .meta({ id: "UserList" });

export const meResponseSchema = z
  .object({ user: userSchema.nullable().describe("null when the request is anonymous") })
  .meta({ id: "Me" });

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

export const configurationListResponseSchema = z
  .object({ items: z.array(configurationSummarySchema) })
  .meta({ id: "ConfigurationList" });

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

/**
 * RFC 7807 "Problem Details" (application/problem+json): the single error format of the API.
 * `errors` is our extension member for field-level issues, with the same
 * { path, message } shape as validateConfiguration(), so the web app can show server
 * errors next to the right form field.
 */
export const problemIssueSchema = z.object({
  path: z.string().describe('Location of the problem, e.g. "body.symbolConfig.size.field"'),
  message: z.string(),
});

export const problemSchema = z
  .object({
    type: z.string().describe('URI identifying the problem type ("about:blank" = see title)'),
    title: z.string().describe("Short, human-readable summary of the problem type"),
    status: z.number().int().describe("HTTP status code"),
    detail: z.string().optional().describe("Explanation specific to this occurrence"),
    instance: z.string().optional().describe("Request path that produced the problem"),
    errors: z.array(problemIssueSchema).optional(),
  })
  .meta({ id: "Problem" });

export type Owner = z.infer<typeof ownerSchema>;
export type User = z.infer<typeof userSchema>;
export type UserListResponse = z.infer<typeof userListResponseSchema>;
export type MeResponse = z.infer<typeof meResponseSchema>;
export type ConfigurationSummary = z.infer<typeof configurationSummarySchema>;
export type ConfigurationResponse = z.infer<typeof configurationResponseSchema>;
export type ConfigurationListResponse = z.infer<typeof configurationListResponseSchema>;
export type CreateConfigurationRequest = z.input<typeof createConfigurationRequestSchema>;
export type Problem = z.infer<typeof problemSchema>;
export type ProblemIssue = z.infer<typeof problemIssueSchema>;
