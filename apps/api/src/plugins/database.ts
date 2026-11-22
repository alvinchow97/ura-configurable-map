import type { FastifyInstance } from "fastify";
import pg from "pg";

declare module "fastify" {
  interface FastifyInstance {
    /**
     * Shared PostgreSQL pool. #6 layers Drizzle ORM on top of this same pool, and
     * repositories receive it through dependency injection rather than importing it.
     */
    db: pg.Pool;
  }
}

export const createPool = (connectionString: string): pg.Pool =>
  new pg.Pool({
    connectionString,
    max: 10,
    // Fail fast instead of hanging requests (and /health) when the database is unreachable.
    connectionTimeoutMillis: 2_000,
    idleTimeoutMillis: 30_000,
  });

/** Decorates the app with the pool and closes it when the app closes (graceful shutdown, tests). */
export const registerDatabase = (app: FastifyInstance, pool: pg.Pool) => {
  app.decorate("db", pool);
  // An idle client can error (e.g. DB restart). Without a listener, pg would crash the process.
  pool.on("error", (err) => app.log.error({ err }, "Idle PostgreSQL client error"));
  app.addHook("onClose", async () => {
    await pool.end();
  });
};
