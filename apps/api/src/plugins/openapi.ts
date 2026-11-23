import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type { FastifyInstance } from "fastify";
import { jsonSchemaTransform, jsonSchemaTransformObject } from "fastify-type-provider-zod";

/**
 * OpenAPI 3 document generated from the Zod route schemas, so the docs can't drift from
 * the code (decision D9). Served at /docs (Swagger UI) and /docs/json (raw spec).
 * Must be registered before any routes, so @fastify/swagger sees them.
 */
export const registerOpenApi = async (app: FastifyInstance) => {
  await app.register(swagger, {
    openapi: {
      openapi: "3.1.0",
      info: {
        title: "Configurable Map — Configuration API",
        description:
          "Saved display configurations (symbology + attribute table) for the map app. " +
          "Errors are RFC 7807 `application/problem+json`.",
        version: "0.1.0",
      },
      tags: [
        { name: "configurations", description: "Saved display configurations" },
        {
          name: "identity",
          description: "Stub identity for the demo: X-User-Id, NOT authentication",
        },
        { name: "system", description: "Health and operational endpoints" },
      ],
    },
    transform: jsonSchemaTransform,
    // Emits schemas with .meta({ id }) (e.g. Problem) as reusable components.
    transformObject: jsonSchemaTransformObject,
  });

  await app.register(swaggerUi, { routePrefix: "/docs" });
};
