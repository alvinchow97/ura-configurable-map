import Fastify, { type FastifyServerOptions } from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import type pg from "pg";
import type { Config } from "./config.ts";
import { createDb } from "./db/client.ts";
import { createPool, registerDatabase } from "./plugins/database.ts";
import { registerErrorHandling } from "./plugins/error-handler.ts";
import { registerIdentity } from "./plugins/identity.ts";
import { registerOpenApi } from "./plugins/openapi.ts";
import { createConfigurationRepository } from "./repositories/configuration-repository.ts";
import { createUserRepository } from "./repositories/user-repository.ts";
import { configurationRoutes } from "./routes/configurations.ts";
import { userRoutes } from "./routes/users.ts";
import { healthRoutes } from "./routes/health.ts";
import { createConfigurationService } from "./services/configuration-service.ts";

export type BuildAppOptions = {
  config: Pick<Config, "DATABASE_URL" | "LOG_LEVEL">;
  /** Inject a pool (tests). Defaults to one created from config.DATABASE_URL. */
  pool?: pg.Pool;
  logger?: FastifyServerOptions["logger"];
};

/**
 * Builds the Fastify app without listening, so tests can use app.inject() and server.ts
 * stays a thin entrypoint. Layering (see docs/architecture.md §3):
 * routes (HTTP + schemas) → services (business rules) → repositories (DB), wired here.
 */
export const buildApp = async ({ config, pool, logger }: BuildAppOptions) => {
  const app = Fastify({
    logger: logger ?? { level: config.LOG_LEVEL },
  }).withTypeProvider<ZodTypeProvider>();

  // Zod schemas on routes do request validation and response serialization.
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  registerErrorHandling(app);
  const dbPool = pool ?? createPool(config.DATABASE_URL);
  registerDatabase(app, dbPool);
  await registerOpenApi(app);

  // Composition root: repositories → services → routes, wired by hand (no DI container).
  const db = createDb(dbPool);
  const configurationService = createConfigurationService(createConfigurationRepository(db));
  const userRepository = createUserRepository(db);
  registerIdentity(app, userRepository);

  await app.register(healthRoutes);
  await app.register(configurationRoutes, { prefix: "/api", service: configurationService });
  await app.register(userRoutes, { prefix: "/api", users: userRepository });

  return app;
};

export type App = Awaited<ReturnType<typeof buildApp>>;
