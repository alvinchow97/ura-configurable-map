import { validateConfiguration } from "@configurable-map/config-schema";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../src/db/client.ts";
import { configurations, datasets, users, type NewConfigurationRow } from "../src/db/schema.ts";
import {
  DEFAULT_CONFIGURATION,
  DEMO_USERS,
  LANDSCAPE_TREES,
  seedDatabase,
} from "../src/db/seed/index.ts";
import { createTestDb, violatedConstraint } from "./helpers/db.ts";

const ALICE = DEMO_USERS[0].id;
const BOB = DEMO_USERS[1].id;

let db: Db;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  await seedDatabase(db);
});

afterAll(() => close());

// Each constraint test starts from the seeded state (users, dataset, default config only).
beforeEach(async () => {
  await db.delete(configurations).where(eq(configurations.isDefault, false));
});

const privateConfig = (overrides: Partial<NewConfigurationRow> = {}): NewConfigurationRow => ({
  datasetId: LANDSCAPE_TREES.id,
  ownerId: ALICE,
  name: "My view",
  visibility: "private",
  body: DEFAULT_CONFIGURATION.body,
  ...overrides,
});

const insert = (row: NewConfigurationRow) => db.insert(configurations).values(row);

describe("seed", () => {
  it("creates the demo users, the dataset snapshot and exactly one default", async () => {
    expect(await db.select().from(users)).toHaveLength(2);
    const [dataset] = await db.select().from(datasets);
    expect(dataset?.fields).toHaveLength(56);

    const defaults = await db
      .select()
      .from(configurations)
      .where(eq(configurations.isDefault, true));
    expect(defaults).toHaveLength(1);
    expect(defaults[0]).toMatchObject({
      name: "Standard view",
      visibility: "system",
      ownerId: null,
      schemaVersion: 1,
    });
  });

  it("seeds a default that passes full validation against the field snapshot", async () => {
    const [row] = await db.select().from(configurations).where(eq(configurations.isDefault, true));
    expect(validateConfiguration(row?.body, LANDSCAPE_TREES.fields).success).toBe(true);
  });

  it("is idempotent", async () => {
    const second = await seedDatabase(db);
    expect(second.defaultConfigurationCreated).toBe(false);
    expect(await db.select().from(users)).toHaveLength(2);
    expect(await db.select().from(configurations)).toHaveLength(1);
  });
});

describe("configuration constraints", () => {
  it("accepts a valid private configuration", async () => {
    await expect(insert(privateConfig())).resolves.toBeDefined();
  });

  it("allows only one default per dataset", async () => {
    const constraint = await violatedConstraint(
      insert(
        privateConfig({ ownerId: null, visibility: "system", isDefault: true, name: "Other" }),
      ),
    );
    expect(constraint).toBe("configurations_one_default_per_dataset");
  });

  it("requires system configs to have no owner", async () => {
    expect(
      await violatedConstraint(insert(privateConfig({ visibility: "system", ownerId: ALICE }))),
    ).toBe("configurations_system_iff_no_owner");
  });

  it("requires user configs to have an owner", async () => {
    expect(await violatedConstraint(insert(privateConfig({ ownerId: null })))).toBe(
      "configurations_system_iff_no_owner",
    );
  });

  it("only allows system configs to be the default", async () => {
    expect(await violatedConstraint(insert(privateConfig({ isDefault: true })))).toBe(
      "configurations_default_is_system",
    );
  });

  it("rejects unknown visibilities", async () => {
    expect(
      await violatedConstraint(insert(privateConfig({ visibility: "secret" as "private" }))),
    ).toBe("configurations_visibility_valid");
  });

  it("requires published_at exactly when published", async () => {
    expect(await violatedConstraint(insert(privateConfig({ visibility: "published" })))).toBe(
      "configurations_published_at_iff_published",
    );
    expect(await violatedConstraint(insert(privateConfig({ publishedAt: new Date() })))).toBe(
      "configurations_published_at_iff_published",
    );
    await expect(
      insert(privateConfig({ visibility: "published", publishedAt: new Date() })),
    ).resolves.toBeDefined();
  });

  it("makes names unique per owner and dataset, but not across owners", async () => {
    await insert(privateConfig());
    expect(await violatedConstraint(insert(privateConfig()))).toBe(
      "configurations_owner_dataset_name",
    );
    await expect(insert(privateConfig({ ownerId: BOB }))).resolves.toBeDefined();
  });

  it("makes system config names unique too (NULLS NOT DISTINCT)", async () => {
    const system = { ownerId: null, visibility: "system" as const, name: "Shared standard" };
    await insert(privateConfig(system));
    expect(await violatedConstraint(insert(privateConfig(system)))).toBe(
      "configurations_owner_dataset_name",
    );
  });

  it.each(["", "   ", " padded ", "x".repeat(101)])("rejects name %j", async (name) => {
    expect(await violatedConstraint(insert(privateConfig({ name })))).toBe(
      "configurations_name_length",
    );
  });

  it("limits descriptions to 500 characters", async () => {
    expect(await violatedConstraint(insert(privateConfig({ description: "x".repeat(501) })))).toBe(
      "configurations_description_length",
    );
  });

  it("rejects a non-object body", async () => {
    expect(await violatedConstraint(insert(privateConfig({ body: [] as never })))).toBe(
      "configurations_body_is_object",
    );
  });

  it("references existing datasets and users", async () => {
    expect(await violatedConstraint(insert(privateConfig({ datasetId: "nope" })))).toBe(
      "configurations_dataset_id_datasets_id_fk",
    );
    expect(
      await violatedConstraint(
        insert(privateConfig({ ownerId: "33333333-3333-4333-8333-333333333333" })),
      ),
    ).toBe("configurations_owner_id_users_id_fk");
  });

  it("prevents deleting a user who owns configurations", async () => {
    await insert(privateConfig());
    expect(await violatedConstraint(db.delete(users).where(eq(users.id, ALICE)))).toBe(
      "configurations_owner_id_users_id_fk",
    );
  });
});

describe("dataset constraints", () => {
  it("requires a slug id and an array of fields", async () => {
    const base = { title: "X", layerUrl: "https://example.com", fields: [] };
    expect(
      await violatedConstraint(db.insert(datasets).values({ ...base, id: "Not A Slug" })),
    ).toBe("datasets_id_slug");
    expect(
      await violatedConstraint(
        db.insert(datasets).values({ ...base, id: "x", fields: {} as never }),
      ),
    ).toBe("datasets_fields_is_array");
  });
});
