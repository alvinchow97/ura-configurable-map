import { and, asc, desc, eq, getTableColumns, inArray, or, sql, type SQL } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import type { DatasetField } from "@configurable-map/config-schema";
import {
  configurations,
  datasets,
  users,
  type ConfigurationRow,
  type NewConfigurationRow,
} from "../db/schema.ts";

/** A configuration row plus its owner's display name (null for system configs). */
export type ConfigurationRecord = ConfigurationRow & { ownerDisplayName: string | null };

/**
 * Which configurations a list query returns. The service decides the filter from the
 * scope and the caller; the repository just translates it to SQL.
 */
export type ListFilter =
  | { kind: "visibleTo"; userId: string | null } // system + published (+ the user's own)
  | { kind: "system" }
  | { kind: "published" }
  | { kind: "ownedBy"; userId: string };

/** Data access only: no visibility rules here (those live in the service). */
export const createConfigurationRepository = (db: Db) => {
  const selectWithOwner = () =>
    db
      .select({ ...getTableColumns(configurations), ownerDisplayName: users.displayName })
      .from(configurations)
      .leftJoin(users, eq(users.id, configurations.ownerId));

  const filterToSql = (filter: ListFilter): SQL | undefined => {
    switch (filter.kind) {
      case "visibleTo": {
        const shared = inArray(configurations.visibility, ["system", "published"]);
        return filter.userId ? or(shared, eq(configurations.ownerId, filter.userId)) : shared;
      }
      case "system":
        return eq(configurations.visibility, "system");
      case "published":
        return eq(configurations.visibility, "published");
      case "ownedBy":
        return eq(configurations.ownerId, filter.userId);
    }
  };

  return {
    async datasetExists(datasetId: string): Promise<boolean> {
      const [row] = await db
        .select({ id: datasets.id })
        .from(datasets)
        .where(eq(datasets.id, datasetId))
        .limit(1);
      return row !== undefined;
    },

    /** The dataset's field snapshot, or null if the dataset doesn't exist. */
    async findDatasetFields(datasetId: string): Promise<DatasetField[] | null> {
      const [row] = await db
        .select({ fields: datasets.fields })
        .from(datasets)
        .where(eq(datasets.id, datasetId))
        .limit(1);
      return row?.fields ?? null;
    },

    /**
     * Inserts a configuration. Constraint violations propagate as errors; the service
     * maps the ones it expects (e.g. a duplicate name, via isUniqueViolation) to problems.
     */
    async insert(values: NewConfigurationRow): Promise<ConfigurationRow> {
      const [row] = await db.insert(configurations).values(values).returning();
      return row!;
    },

    async findDefault(datasetId: string): Promise<ConfigurationRecord | null> {
      const [row] = await selectWithOwner()
        .where(and(eq(configurations.datasetId, datasetId), eq(configurations.isDefault, true)))
        .limit(1);
      return row ?? null;
    },

    /**
     * Publishes a private config, but only if `ownerId` owns it and it's still private. The
     * conditions are in the UPDATE itself, so two concurrent publishes can't both win or
     * reset published_at. Returns null when nothing matched; the service works out why.
     * The body is never touched: publishing is a one-way visibility change.
     */
    async publish(id: string, ownerId: string): Promise<ConfigurationRow | null> {
      const [row] = await db
        .update(configurations)
        .set({ visibility: "published", publishedAt: sql`now()` })
        .where(
          and(
            eq(configurations.id, id),
            eq(configurations.ownerId, ownerId),
            eq(configurations.visibility, "private"),
          ),
        )
        .returning();
      return row ?? null;
    },

    async findById(id: string): Promise<ConfigurationRecord | null> {
      const [row] = await selectWithOwner().where(eq(configurations.id, id)).limit(1);
      return row ?? null;
    },

    /**
     * Ordered for display: the default first, then standard (system) configs, then
     * newest first. Unpaginated: the volume is a handful per user here.
     * Extension: keyset pagination on (created_at, id) if it grows.
     */
    list(datasetId: string, filter: ListFilter): Promise<ConfigurationRecord[]> {
      return selectWithOwner()
        .where(and(eq(configurations.datasetId, datasetId), filterToSql(filter)))
        .orderBy(
          desc(configurations.isDefault),
          desc(eq(configurations.visibility, "system")),
          desc(configurations.createdAt),
          asc(configurations.id),
        );
    },
  };
};

export type ConfigurationRepository = ReturnType<typeof createConfigurationRepository>;

/**
 * True if `err` is a Postgres unique violation (SQLSTATE 23505) on `constraint`.
 * Drizzle wraps driver errors, so check both the error and its cause.
 */
export const isUniqueViolation = (err: unknown, constraint: string): boolean => {
  const pgError = (err as { cause?: unknown })?.cause ?? err;
  const { code, constraint: name } = (pgError ?? {}) as { code?: string; constraint?: string };
  return code === "23505" && name === constraint;
};
