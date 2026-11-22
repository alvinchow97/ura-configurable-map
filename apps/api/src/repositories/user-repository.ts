import { eq } from "drizzle-orm";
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
});

export type UserRepository = ReturnType<typeof createUserRepository>;
