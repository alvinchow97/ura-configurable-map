import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { problemSchema } from "../errors.ts";
import { identityHeadersSchema } from "../plugins/identity.ts";
import {
  configurationResponseSchema,
  configurationSummarySchema,
  LIST_SCOPES,
} from "../schemas/configuration.ts";
import type { ConfigurationService } from "../services/configuration-service.ts";

const datasetParams = z.object({
  datasetId: z.string().min(1).describe('Dataset slug, e.g. "landscape-trees"'),
});

/**
 * HTTP layer only: parse and validate input, call the service, shape output. Rules
 * (visibility, ownership) live in the service.
 * #8 adds POST create and #15 adds POST publish to this plugin.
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
          200: z.object({ items: z.array(configurationSummarySchema) }),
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
};
