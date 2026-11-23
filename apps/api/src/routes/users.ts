import { meResponseSchema, userListResponseSchema } from "@configurable-map/config-schema";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { problemSchema } from "../errors.ts";
import { identityHeadersSchema } from "../plugins/identity.ts";
import type { UserRepository } from "../repositories/user-repository.ts";

/**
 * ⚠️ Demo identity endpoints, part of the stub identity (decision D4). Listing every user
 * is only acceptable because these are seeded demo accounts. With real auth (OIDC), drop
 * GET /users and derive /me from the verified token.
 */
export const userRoutes: FastifyPluginAsyncZod<{ users: UserRepository }> = async (
  app,
  { users },
) => {
  app.get(
    "/users",
    {
      schema: {
        tags: ["identity"],
        summary: "List the demo users (stub identity only)",
        description:
          "Feeds the web app's “Viewing as” switcher. Send a user's `id` as `X-User-Id` to act as them. **Not authentication.**",
        response: { 200: userListResponseSchema },
      },
    },
    async () => ({ items: await users.list() }),
  );

  app.get(
    "/me",
    {
      schema: {
        tags: ["identity"],
        summary: "Who the API thinks the caller is",
        description:
          "Resolved from `X-User-Id`: `user` is null when anonymous, and an unknown id is a 401.",
        headers: identityHeadersSchema,
        response: { 200: meResponseSchema, 401: problemSchema },
      },
    },
    async (request) => ({ user: request.user }),
  );
};
