import { asc, eq } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { users } from "../db/schema.ts";

export type User = { id: string; displayName: string };

export const createUserRepository = (db: Db) => ({
  async findById(id: string): Promise<User | null> {
    const [row] = await db
      .select({ id: users.id, displayName: users.displayName })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return row ?? null;
  },

  /** Every user, by name. Only for the demo user switcher (see routes/users.ts). */
  list(): Promise<User[]> {
    return db
      .select({ id: users.id, displayName: users.displayName })
      .from(users)
      .orderBy(asc(users.displayName), asc(users.id));
  },
});

export type UserRepository = ReturnType<typeof createUserRepository>;
