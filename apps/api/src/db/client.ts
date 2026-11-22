import { drizzle } from "drizzle-orm/node-postgres";
import type pg from "pg";
import * as schema from "./schema.ts";

/** Drizzle on top of the app's shared pg pool (one pool per process). */
export const createDb = (pool: pg.Pool) => drizzle({ client: pool, schema });

export type Db = ReturnType<typeof createDb>;
