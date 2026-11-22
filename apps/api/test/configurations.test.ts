import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp, type App } from "../src/app.ts";
import { configurations } from "../src/db/schema.ts";
import {
  DEFAULT_CONFIGURATION,
  DEMO_USERS,
  LANDSCAPE_TREES,
  seedDatabase,
} from "../src/db/seed/index.ts";
import { createTestDb } from "./helpers/db.ts";

const ALICE = DEMO_USERS[0].id;
const BOB = DEMO_USERS[1].id;
const DATASET = LANDSCAPE_TREES.id;
const MISSING_ID = "99999999-9999-4999-8999-999999999999";

let app: App;
const ids: Record<"alicePrivate" | "alicePublished" | "bobPrivate" | "defaultConfig", string> = {
  alicePrivate: "",
  alicePublished: "",
  bobPrivate: "",
  defaultConfig: "",
};

beforeAll(async () => {
  const { db, pool } = await createTestDb();
  await seedDatabase(db);

  const body = DEFAULT_CONFIGURATION.body;
  const rows = await db
    .insert(configurations)
    .values([
      { datasetId: DATASET, ownerId: ALICE, name: "Alice draft", visibility: "private", body },
      {
        datasetId: DATASET,
        ownerId: ALICE,
        name: "Alice shared",
        visibility: "published",
        publishedAt: new Date(),
        body,
      },
      { datasetId: DATASET, ownerId: BOB, name: "Bob draft", visibility: "private", body },
    ])
    .returning({ id: configurations.id, name: configurations.name });
  ids.alicePrivate = rows.find((r) => r.name === "Alice draft")!.id;
  ids.alicePublished = rows.find((r) => r.name === "Alice shared")!.id;
  ids.bobPrivate = rows.find((r) => r.name === "Bob draft")!.id;

  app = await buildApp({
    config: { DATABASE_URL: "unused", LOG_LEVEL: "silent" },
    pool,
    logger: false,
  });
  await app.ready();
});

afterAll(() => app.close()); // also ends the shared pool

const get = (url: string, userId?: string) =>
  app.inject({ method: "GET", url, headers: userId ? { "x-user-id": userId } : {} });

const names = (res: { json: () => { items: { name: string }[] } }) =>
  res.json().items.map((i) => i.name);

describe("GET /api/datasets/:datasetId/configurations/default", () => {
  it("returns the seeded default with its body", async () => {
    const res = await get(`/api/datasets/${DATASET}/configurations/default`);
    expect(res.statusCode).toBe(200);
    const config = res.json();
    ids.defaultConfig = config.id;
    expect(config).toMatchObject({
      datasetId: DATASET,
      name: "Standard view",
      visibility: "system",
      isDefault: true,
      owner: null,
      schemaVersion: 1,
      publishedAt: null,
      body: DEFAULT_CONFIGURATION.body,
    });
    expect(new Date(config.createdAt).toString()).not.toBe("Invalid Date");
  });

  it("404s for an unknown dataset", async () => {
    const res = await get("/api/datasets/nope/configurations/default");
    expect(res.statusCode).toBe(404);
    expect(res.headers["content-type"]).toMatch(/problem\+json/);
    expect(res.json().detail).toBe("Dataset 'nope' does not exist.");
  });
});

describe("GET /api/configurations/:id", () => {
  it("lets anyone read a system configuration", async () => {
    const res = await get(`/api/configurations/${ids.defaultConfig}`);
    expect(res.statusCode).toBe(200);
  });

  it("lets anyone read a published configuration, with its owner", async () => {
    const res = await get(`/api/configurations/${ids.alicePublished}`, BOB);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      visibility: "published",
      owner: { id: ALICE, displayName: "Alice" },
    });
    expect(res.json().publishedAt).toEqual(expect.any(String));
  });

  it("lets the owner read their private configuration", async () => {
    const res = await get(`/api/configurations/${ids.alicePrivate}`, ALICE);
    expect(res.statusCode).toBe(200);
    expect(res.json().name).toBe("Alice draft");
  });

  it.each([
    ["another user", BOB],
    ["an anonymous caller", undefined],
  ])("hides a private configuration from %s with a 404", async (_who, userId) => {
    const hidden = await get(`/api/configurations/${ids.alicePrivate}`, userId);
    const missing = await get(`/api/configurations/${MISSING_ID}`, userId);
    expect(hidden.statusCode).toBe(404);
    // Indistinguishable from a configuration that doesn't exist (apart from the id).
    expect(hidden.json().title).toBe(missing.json().title);
  });

  it("400s for a malformed id", async () => {
    const res = await get("/api/configurations/not-a-uuid");
    expect(res.statusCode).toBe(400);
    expect(res.json().errors).toEqual([expect.objectContaining({ path: "params.id" })]);
  });
});

describe("GET /api/datasets/:datasetId/configurations", () => {
  const list = (scope: string | undefined, userId?: string) =>
    get(`/api/datasets/${DATASET}/configurations${scope ? `?scope=${scope}` : ""}`, userId);

  it("scope=all (default) for anonymous: system + published only", async () => {
    const res = await list(undefined);
    expect(res.statusCode).toBe(200);
    expect(names(res)).toEqual(["Standard view", "Alice shared"]);
  });

  it("scope=all for Alice also includes her private configs, default first", async () => {
    const res = await list("all", ALICE);
    expect(names(res)[0]).toBe("Standard view");
    expect(names(res).sort()).toEqual(["Alice draft", "Alice shared", "Standard view"]);
  });

  it("scope=all for Bob includes his own private config but not Alice's", async () => {
    expect(names(await list("all", BOB)).sort()).toEqual([
      "Alice shared",
      "Bob draft",
      "Standard view",
    ]);
  });

  it("scope=system returns only standard configurations", async () => {
    expect(names(await list("system", BOB))).toEqual(["Standard view"]);
  });

  it("scope=published returns every published configuration", async () => {
    expect(names(await list("published"))).toEqual(["Alice shared"]);
  });

  it("scope=mine returns the caller's own configurations", async () => {
    expect(names(await list("mine", ALICE)).sort()).toEqual(["Alice draft", "Alice shared"]);
    expect(names(await list("mine", BOB))).toEqual(["Bob draft"]);
  });

  it("scope=mine without identity is a 401", async () => {
    const res = await list("mine");
    expect(res.statusCode).toBe(401);
    expect(res.json().detail).toMatch(/X-User-Id/);
  });

  it("returns summaries without the body", async () => {
    const [first] = (await list(undefined)).json().items;
    expect(first).not.toHaveProperty("body");
    expect(first).toHaveProperty("isDefault", true);
  });

  it("400s for an unknown scope and 404s for an unknown dataset", async () => {
    expect((await list("everything")).statusCode).toBe(400);
    expect((await get("/api/datasets/nope/configurations")).statusCode).toBe(404);
  });
});

describe("identity stub (X-User-Id)", () => {
  it("401s for a malformed user id instead of falling back to anonymous", async () => {
    const res = await get(`/api/configurations/${ids.defaultConfig}`, "alice");
    expect(res.statusCode).toBe(401);
    expect(res.headers["content-type"]).toMatch(/problem\+json/);
  });

  it("401s for an unknown user", async () => {
    const res = await get(`/api/configurations/${ids.defaultConfig}`, MISSING_ID);
    expect(res.statusCode).toBe(401);
    expect(res.json().detail).toBe(`Unknown user ${MISSING_ID}.`);
  });
});

describe("OpenAPI", () => {
  it("documents the configuration endpoints and the X-User-Id header", async () => {
    const spec = (await get("/docs/json")).json();
    expect(Object.keys(spec.paths)).toEqual(
      expect.arrayContaining([
        "/api/datasets/{datasetId}/configurations/default",
        "/api/datasets/{datasetId}/configurations",
        "/api/configurations/{id}",
      ]),
    );
    const params = spec.paths["/api/configurations/{id}"].get.parameters;
    expect(params).toEqual(
      expect.arrayContaining([expect.objectContaining({ in: "header", name: "x-user-id" })]),
    );
  });
});
