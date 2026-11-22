import {
  createConfigurationSchema,
  type Configuration,
  type DatasetField,
} from "@configurable-map/config-schema";
import { sql } from "drizzle-orm";
import type { Db } from "../client.ts";
import { configurations, datasets, users } from "../schema.ts";
import landscapeTreesFields from "./landscape-trees.fields.json" with { type: "json" };

/**
 * Seed data: the predefined content the brief requires (1 default configuration) plus
 * what the demo needs (the dataset and two users for sharing). Idempotent, so it's safe
 * to run on every deploy:
 *  - users and the dataset are upserted (re-running refreshes the field snapshot)
 *  - the default configuration is inserted only if the dataset has none. Configurations
 *    are immutable, so an existing default is never overwritten.
 */

/** Fixed ids, so the stub identity (X-User-Id) and demo links stay stable across resets. */
export const DEMO_USERS = [
  { id: "11111111-1111-4111-8111-111111111111", displayName: "Alice" },
  { id: "22222222-2222-4222-8222-222222222222", displayName: "Bob" },
] as const;

export const LANDSCAPE_TREES = {
  id: "landscape-trees",
  title: "Landscape Trees",
  layerUrl:
    "https://services.arcgis.com/V6ZHFr6zdgNZuVG0/arcgis/rest/services/Landscape_Trees/FeatureServer/0",
  // Snapshot of `<layerUrl>?f=json` → fields (56 fields). Refresh by re-fetching that
  // URL. Extension: refresh automatically on startup.
  fields: landscapeTreesFields as DatasetField[],
};

/**
 * The default configuration loaded on first start. The symbology matches the starter
 * app's sample (colour by leaf area, size by leaf biomass). The table leads with
 * identification and health attributes, so the default view is useful without
 * reconfiguring.
 */
export const DEFAULT_CONFIGURATION = {
  name: "Standard view",
  description:
    "Colour by leaf area, size by leaf biomass. The table shows identification, condition and size attributes.",
  body: {
    symbolConfig: {
      color: {
        field: "Leaf_Area",
        stops: [
          { value: 10, color: "#ffffff" },
          { value: 40000, color: "#00fd00" },
        ],
      },
      size: {
        field: "Leaf_Bmass",
        stops: [
          { value: 0, size: 5 },
          { value: 700, size: 40 },
        ],
      },
    },
    tableConfig: {
      columns: [
        "Tree_ID",
        "Cmn_Name",
        "Sci_Name",
        "Condition",
        "Height",
        "Leaf_Area",
        "Leaf_Bmass",
      ],
    },
  } satisfies Configuration,
};

export type SeedResult = { users: number; datasets: number; defaultConfigurationCreated: boolean };

export const seedDatabase = async (db: Db): Promise<SeedResult> => {
  // Fail loudly if the seed data itself is invalid against the dataset's field snapshot.
  const body = createConfigurationSchema(LANDSCAPE_TREES.fields).parse(DEFAULT_CONFIGURATION.body);

  return db.transaction(async (tx) => {
    await tx
      .insert(users)
      .values([...DEMO_USERS])
      .onConflictDoUpdate({ target: users.id, set: { displayName: sql`excluded.display_name` } });

    await tx
      .insert(datasets)
      .values(LANDSCAPE_TREES)
      .onConflictDoUpdate({
        target: datasets.id,
        set: {
          title: sql`excluded.title`,
          layerUrl: sql`excluded.layer_url`,
          fields: sql`excluded.fields`,
        },
      });

    // Conflicts on the partial "one default per dataset" index (or on the name) leave
    // the existing default untouched.
    const inserted = await tx
      .insert(configurations)
      .values({
        datasetId: LANDSCAPE_TREES.id,
        ownerId: null,
        name: DEFAULT_CONFIGURATION.name,
        description: DEFAULT_CONFIGURATION.description,
        visibility: "system",
        isDefault: true,
        body,
      })
      .onConflictDoNothing()
      .returning({ id: configurations.id });

    return {
      users: DEMO_USERS.length,
      datasets: 1,
      defaultConfigurationCreated: inserted.length > 0,
    };
  });
};
