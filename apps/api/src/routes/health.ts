import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

const healthSchema = z.object({
  status: z.enum(["ok", "error"]),
  checks: z.object({ database: z.enum(["ok", "error"]) }),
});

/**
 * Liveness + dependency check, for Docker/Kubernetes probes and CI smoke tests.
 * Returns 503 (not a problem+json error) when the database is down: it's an expected
 * state that the endpoint reports, not a failure of the endpoint itself.
 * Extension: split into /health/live (process up) and /health/ready (dependencies OK).
 */
export const healthRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/health",
    {
      schema: {
        tags: ["system"],
        summary: "Service health, including database connectivity",
        response: { 200: healthSchema, 503: healthSchema },
      },
    },
    async (request, reply) => {
      try {
        await app.db.query("SELECT 1");
        return { status: "ok" as const, checks: { database: "ok" as const } };
      } catch (err) {
        request.log.warn({ err }, "Health check: database unreachable");
        return reply.status(503).send({ status: "error", checks: { database: "error" } });
      }
    },
  );
};
