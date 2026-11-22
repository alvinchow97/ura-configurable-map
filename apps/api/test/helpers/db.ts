import { sql } from "drizzle-orm";
import type pg from "pg";
import { createDb, type Db } from "../../src/db/client.ts";
import { runMigrations } from "../../src/db/migrate.ts";
import { createPool } from "../../src/plugins/database.ts";

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://configmap:configmap@localhost:5432/configmap_test";

/**
 * A freshly migrated, empty test database. Drops everything first, so each test file
 * starts from a known state. Test files run sequentially (vitest.config.ts) because they
 * share this database.
 */
export const createTestDb = async (): Promise<{
  db: Db;
  pool: pg.Pool;
  close: () => Promise<void>;
}> => {
  const pool = createPool(TEST_DATABASE_URL);
  const db = createDb(pool);
  await db.execute(sql`DROP SCHEMA IF EXISTS public CASCADE`);
  await db.execute(sql`DROP SCHEMA IF EXISTS drizzle CASCADE`);
  await db.execute(sql`CREATE SCHEMA public`);
  await runMigrations(db);
  return { db, pool, close: () => pool.end() };
};

/** The name of the Postgres constraint that rejected a query (drizzle wraps pg errors). */
export const violatedConstraint = async (query: Promise<unknown>): Promise<string> => {
  try {
    await query;
  } catch (err) {
    const pgError = (err as { cause?: { constraint?: string } }).cause ?? err;
    const constraint = (pgError as { constraint?: string }).constraint;
    if (constraint) return constraint;
    throw err;
  }
  throw new Error("Expected the query to violate a constraint, but it succeeded");
};
