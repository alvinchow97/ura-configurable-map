import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { problemSchema } from "../errors.ts";
import { identityHeadersSchema } from "../plugins/identity.ts";
import {
  configurationResponseSchema,
  createConfigurationRequestSchema,
  configurationListResponseSchema,
  LIST_SCOPES,
} from "../schemas/configuration.ts";
import type { ConfigurationService } from "../services/configuration-service.ts";

const datasetParams = z.object({
  datasetId: z.string().min(1).describe('Dataset slug, e.g. "landscape-trees"'),
});

/**
 * HTTP layer only: parse and validate input, call the service, shape output. Rules
 * (visibility, ownership) live in the service.
 */
export const configurationRoutes: FastifyPluginAsyncZod<{ service: ConfigurationService }> = async (
  app,
  { service },
) => {
  app.get(
    "/datasets/:datasetId/configurations/default",
    {
      schema: {
        tags: ["configurations"],
        summary: "Get the dataset's default configuration",
        description: "Loaded by the app on first start. Always a system (standard) configuration.",
        params: datasetParams,
        response: { 200: configurationResponseSchema, 404: problemSchema },
      },
    },
    (request) => service.getDefault(request.params.datasetId),
  );

  app.get(
    "/datasets/:datasetId/configurations",
    {
      schema: {
        tags: ["configurations"],
        summary: "List configurations visible to the caller",
        description: [
          "Summaries only (no `body`). Fetch one by id to apply it.",
          "",
          "- `all` (default): system + published + the caller's own private configs",
          "- `system`: the standard configurations",
          "- `mine`: the caller's own (private and published). Needs `X-User-Id`.",
          "- `published`: everything published, including the caller's own",
        ].join("\n"),
        params: datasetParams,
        querystring: z.object({ scope: z.enum(LIST_SCOPES).default("all") }),
        headers: identityHeadersSchema,
        response: {
          200: configurationListResponseSchema,
          400: problemSchema,
          401: problemSchema,
          404: problemSchema,
        },
      },
    },
    async (request) => ({
      items: await service.list(request.params.datasetId, request.query.scope, request.user),
    }),
  );

  app.post(
    "/datasets/:datasetId/configurations",
    {
      schema: {
        tags: ["configurations"],
        summary: "Create a custom configuration",
        description: [
          "Saves a new **private** configuration owned by the caller (`X-User-Id` required).",
          "Publish it separately to share it.",
          "",
          "- **400**: the request is malformed (wrong shape, extra keys, bad colours, unsorted stops…)",
          "- **401**: no or unknown `X-User-Id`",
          "- **404**: unknown dataset",
          "- **409**: the caller already has a configuration with this name for the dataset",
          "- **422**: well-formed, but references fields the dataset doesn't have (or non-numeric ramp fields)",
        ].join("\n"),
        params: datasetParams,
        headers: identityHeadersSchema,
        body: createConfigurationRequestSchema,
        response: {
          201: configurationResponseSchema,
          400: problemSchema,
          401: problemSchema,
          404: problemSchema,
          409: problemSchema,
          422: problemSchema,
        },
      },
    },
    async (request, reply) => {
      const created = await service.create(request.params.datasetId, request.body, request.user);
      return reply
        .status(201)
        .header("location", `/api/configurations/${created.id}`)
        .send(created);
    },
  );

  app.get(
    "/configurations/:id",
    {
      schema: {
        tags: ["configurations"],
        summary: "Get a configuration by id",
        description:
          "System and published configurations are readable by anyone. A private one only by its owner; for anyone else it's a 404, so existence isn't revealed.",
        params: z.object({ id: z.uuid() }),
        headers: identityHeadersSchema,
        response: {
          200: configurationResponseSchema,
          400: problemSchema,
          401: problemSchema,
          404: problemSchema,
        },
      },
    },
    (request) => service.getById(request.params.id, request.user),
  );

  app.post(
    "/configurations/:id/publish",
    {
      schema: {
        tags: ["configurations"],
        summary: "Publish your configuration so everyone can use it",
        description: [
          "Makes a private configuration **published**: it appears in everyone's list (`scope=all`/`published`), and its link works for anyone. One-way, with no unpublish.",
          "",
          "- **200**: published now, or already published (idempotent; `publishedAt` is unchanged)",
          "- **401**: no or unknown `X-User-Id`",
          "- **403**: you can see it but don't own it (a standard config or someone else's published one)",
          "- **404**: missing, or someone else's private config (existence isn't revealed)",
        ].join("\n"),
        params: z.object({ id: z.uuid() }),
        headers: identityHeadersSchema,
        response: {
          200: configurationResponseSchema,
          400: problemSchema,
          401: problemSchema,
          403: problemSchema,
          404: problemSchema,
        },
      },
    },
    (request) => service.publish(request.params.id, request.user),
  );
};
