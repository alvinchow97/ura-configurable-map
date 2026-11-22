import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { unauthorized } from "../errors.ts";
import type { User, UserRepository } from "../repositories/user-repository.ts";

declare module "fastify" {
  interface FastifyRequest {
    /** The caller, or null when anonymous. Set by the identity stub below. */
    user: User | null;
  }
}

export const USER_ID_HEADER = "x-user-id";

/** Documents the header on routes (so Swagger's "Try it out" can send it). */
export const identityHeadersSchema = z.object({
  [USER_ID_HEADER]: z
    .uuid()
    .optional()
    .describe(
      "Demo identity (stub, NOT secure). Seeded users: Alice 11111111-1111-4111-8111-111111111111, Bob 22222222-2222-4222-8222-222222222222",
    ),
});

/**
 * ⚠️ STUB IDENTITY: NOT AUTHENTICATION. The caller says who they are in a header and we
 * believe them. This exists only so ownership and sharing can be demoed between users
 * without building auth (decision D4).
 *
 * - No header → anonymous (request.user = null): can read system and published configs.
 * - A valid header for a known user → request.user is set.
 * - A malformed or unknown id → 401. We don't silently fall back to anonymous, which
 *   would hide a client bug.
 *
 * Routes and services only ever read `request.user`, so replacing this one hook with
 * real auth (e.g. verify an OIDC JWT and map its `sub` to a user) changes nothing else.
 */
export const registerIdentity = (app: FastifyInstance, users: UserRepository) => {
  app.decorateRequest("user", null);

  app.addHook("onRequest", async (request) => {
    const header = request.headers[USER_ID_HEADER];
    if (header === undefined) return;

    const id = Array.isArray(header) ? header[0] : header;
    if (!z.uuid().safeParse(id).success) {
      throw unauthorized(`${USER_ID_HEADER} must be a user id (UUID).`);
    }
    const user = await users.findById(id!);
    if (!user) throw unauthorized(`Unknown user ${id}.`);
    request.user = user;
  });
};
