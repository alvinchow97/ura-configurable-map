import type { Configuration, DatasetField } from "@configurable-map/config-schema";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Data model (docs/architecture.md §4). Business rules that must hold for every row are
 * enforced by the database itself (constraints), not just by the service layer, so a bug
 * or a manual SQL fix can't create an invalid state. Migrations are generated from this
 * file into ../../drizzle with `pnpm db:generate` and should be reviewed as plain SQL.
 */

/** Demo users for the stub identity (X-User-Id). Extension: replace with OIDC subject ids. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  displayName: text("display_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Datasets that configurations can target. `fields` is a snapshot of the ArcGIS service's
 * field list, used to validate configurations (fields must exist, ramp fields must be numeric).
 * Trade-off: it can drift from the live service. Extension: refresh it from
 * `<layer_url>?f=json` on startup or on a schedule.
 */
export const datasets = pgTable(
  "datasets",
  {
    id: text("id").primaryKey(), // slug, e.g. "landscape-trees"
    title: text("title").notNull(),
    layerUrl: text("layer_url").notNull(),
    fields: jsonb("fields").$type<DatasetField[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("datasets_id_slug", sql`${t.id} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check("datasets_fields_is_array", sql`jsonb_typeof(${t.fields}) = 'array'`),
  ],
);

export const VISIBILITIES = ["system", "private", "published"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

/**
 * Saved configurations. Immutable: no update or delete in scope, so a published
 * configuration can't change under the people using it.
 *
 * Visibility is text + CHECK rather than a Postgres enum: adding a value later (e.g.
 * "unlisted" for share-by-link) is a one-line constraint change instead of an
 * ALTER TYPE migration.
 */
export const configurations = pgTable(
  "configurations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    datasetId: text("dataset_id")
      .notNull()
      .references(() => datasets.id, { onDelete: "restrict" }),
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description"),
    visibility: text("visibility").$type<Visibility>().notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    schemaVersion: integer("schema_version").notNull().default(1),
    body: jsonb("body").$type<Configuration>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (t) => [
    check(
      "configurations_visibility_valid",
      sql`${t.visibility} IN ('system', 'private', 'published')`,
    ),
    // System configs have no owner. User configs always have one.
    check(
      "configurations_system_iff_no_owner",
      sql`(${t.visibility} = 'system') = (${t.ownerId} IS NULL)`,
    ),
    // Only system configs can be the default.
    check(
      "configurations_default_is_system",
      sql`NOT ${t.isDefault} OR ${t.visibility} = 'system'`,
    ),
    // published_at is set exactly when the config is published.
    check(
      "configurations_published_at_iff_published",
      sql`(${t.visibility} = 'published') = (${t.publishedAt} IS NOT NULL)`,
    ),
    check(
      "configurations_name_length",
      sql`char_length(btrim(${t.name})) BETWEEN 1 AND 100 AND ${t.name} = btrim(${t.name})`,
    ),
    check(
      "configurations_description_length",
      sql`${t.description} IS NULL OR char_length(${t.description}) <= 500`,
    ),
    check("configurations_schema_version_positive", sql`${t.schemaVersion} >= 1`),
    check("configurations_body_is_object", sql`jsonb_typeof(${t.body}) = 'object'`),
    // Exactly one default per dataset (enforced at most one here, and seeded once).
    uniqueIndex("configurations_one_default_per_dataset")
      .on(t.datasetId)
      .where(sql`${t.isDefault}`),
    // A name is unique per owner per dataset. NULLS NOT DISTINCT (PG 15+) also makes
    // system config names unique, since they all share owner_id = NULL.
    unique("configurations_owner_dataset_name")
      .on(t.ownerId, t.datasetId, t.name)
      .nullsNotDistinct(),
    // Listing queries filter by dataset + visibility (catalogue) or owner ("mine").
    index("configurations_dataset_visibility_idx").on(t.datasetId, t.visibility),
    index("configurations_owner_idx").on(t.ownerId),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type DatasetRow = typeof datasets.$inferSelect;
export type ConfigurationRow = typeof configurations.$inferSelect;
export type NewConfigurationRow = typeof configurations.$inferInsert;
