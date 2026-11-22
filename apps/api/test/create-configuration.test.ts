import type { Configuration } from "@configurable-map/config-schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp, type App } from "../src/app.ts";
import { DEMO_USERS, LANDSCAPE_TREES, seedDatabase } from "../src/db/seed/index.ts";
import { createTestDb } from "./helpers/db.ts";

const ALICE = DEMO_USERS[0].id;
const BOB = DEMO_USERS[1].id;
const URL = `/api/datasets/${LANDSCAPE_TREES.id}/configurations`;

const BODY: Configuration = {
  symbolConfig: {
    size: {
      field: "C_Storage",
      stops: [
        { value: 0, size: 4 },
        { value: 5000, size: 30 },
      ],
    },
  },
  tableConfig: { columns: ["Cmn_Name", "C_Storage", "Height"] },
};

let app: App;

beforeAll(async () => {
  const { db, pool } = await createTestDb();
  await seedDatabase(db);
  app = await buildApp({
    config: { DATABASE_URL: "unused", LOG_LEVEL: "silent" },
    pool,
    logger: false,
  });
  await app.ready();
});

afterAll(() => app.close());

// userId null = anonymous (undefined would fall back to the ALICE default).
const create = (payload: unknown, userId: string | null = ALICE, url = URL) =>
  app.inject({
    method: "POST",
    url,
    payload: payload as object,
    headers: userId ? { "x-user-id": userId } : {},
  });

const get = (url: string, userId?: string) =>
  app.inject({ method: "GET", url, headers: userId ? { "x-user-id": userId } : {} });

describe("POST /api/datasets/:datasetId/configurations", () => {
  it("creates a private configuration owned by the caller (201 + Location)", async () => {
    const res = await create({ name: "Carbon storage", description: "Size by carbon", body: BODY });
    expect(res.statusCode).toBe(201);
    const created = res.json();
    expect(res.headers.location).toBe(`/api/configurations/${created.id}`);
    expect(created).toMatchObject({
      datasetId: LANDSCAPE_TREES.id,
      name: "Carbon storage",
      description: "Size by carbon",
      visibility: "private",
      isDefault: false,
      owner: { id: ALICE, displayName: "Alice" },
      schemaVersion: 1,
      publishedAt: null,
      body: BODY,
    });
  });

  it("can be reopened by its owner and stays hidden from others", async () => {
    const created = (await create({ name: "Reopen me", body: BODY })).json();
    const location = `/api/configurations/${created.id}`;

    const reopened = await get(location, ALICE);
    expect(reopened.statusCode).toBe(200);
    expect(reopened.json()).toEqual(created);

    expect((await get(location, BOB)).statusCode).toBe(404);
    const mine = (await get(`${URL}?scope=mine`, ALICE))
      .json()
      .items.map((i: { id: string }) => i.id);
    expect(mine).toContain(created.id);
  });

  it("trims the name and stores a missing description as null", async () => {
    const res = await create({ name: "  Trimmed  ", body: BODY });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ name: "Trimmed", description: null });
  });

  it("requires an identity (401)", async () => {
    const res = await create({ name: "Anon", body: BODY }, null);
    expect(res.statusCode).toBe(401);
    expect(res.headers["content-type"]).toMatch(/problem\+json/);
  });

  it("404s for an unknown dataset", async () => {
    const res = await create(
      { name: "Nope", body: BODY },
      ALICE,
      "/api/datasets/nope/configurations",
    );
    expect(res.statusCode).toBe(404);
  });

  describe("duplicate names (409)", () => {
    it("rejects a name the caller already uses on this dataset, even with extra spaces", async () => {
      expect((await create({ name: "Mine twice", body: BODY })).statusCode).toBe(201);
      const res = await create({ name: " Mine twice ", body: BODY });
      expect(res.statusCode).toBe(409);
      expect(res.json()).toMatchObject({
        status: 409,
        errors: [{ path: "body.name", message: "Name already in use" }],
      });
    });

    it("allows the same name for a different user", async () => {
      expect((await create({ name: "Shared name", body: BODY }, ALICE)).statusCode).toBe(201);
      expect((await create({ name: "Shared name", body: BODY }, BOB)).statusCode).toBe(201);
    });
  });

  describe("malformed requests (400)", () => {
    it("reports structural config errors with request-relative paths", async () => {
      const bad = structuredClone(BODY);
      bad.symbolConfig.size!.stops = [
        { value: 10, size: 4 },
        { value: 5, size: 999 },
      ];
      const res = await create({ name: "Bad stops", body: bad });
      expect(res.statusCode).toBe(400);
      expect(
        res
          .json()
          .errors.map((e: { path: string }) => e.path)
          .sort(),
      ).toEqual([
        "body.body.symbolConfig.size.stops[1].size",
        "body.body.symbolConfig.size.stops[1].value",
      ]);
    });

    it.each([
      ["an empty name", { name: "   ", body: BODY }, "body.name"],
      ["a missing body", { name: "No body" }, "body.body"],
      [
        "a too-long description",
        { name: "Long", description: "x".repeat(501), body: BODY },
        "body.description",
      ],
    ])("rejects %s", async (_case, payload, path) => {
      const res = await create(payload);
      expect(res.statusCode).toBe(400);
      expect(res.json().errors).toEqual([expect.objectContaining({ path })]);
    });

    it.each([
      ["visibility", "published"],
      ["isDefault", true],
      ["ownerId", BOB],
    ])("rejects the server-owned field %s instead of honouring it", async (key, value) => {
      const res = await create({ name: `Sneaky ${key}`, body: BODY, [key]: value });
      expect(res.statusCode).toBe(400);
    });
  });

  describe("configs that don't fit the dataset (422)", () => {
    it("rejects unknown and non-numeric fields with paths to each", async () => {
      const bad: Configuration = {
        symbolConfig: {
          ...BODY.symbolConfig,
          color: {
            field: "Cmn_Name",
            stops: [
              { value: 0, color: "#000000" },
              { value: 1, color: "#ffffff" },
            ],
          },
        },
        tableConfig: { columns: ["Cmn_Name", "Not_A_Field"] },
      };
      const res = await create({ name: "Wrong fields", body: bad });
      expect(res.statusCode).toBe(422);
      expect(res.headers["content-type"]).toMatch(/problem\+json/);
      expect(res.json()).toMatchObject({ title: "Invalid configuration", status: 422 });
      expect(res.json().errors).toEqual([
        { path: "body.body.symbolConfig.color.field", message: "Field 'Cmn_Name' is not numeric" },
        { path: "body.body.tableConfig.columns[1]", message: "Unknown field 'Not_A_Field'" },
      ]);
    });

    it("does not store a rejected configuration", async () => {
      await create({ name: "Never stored", body: { ...BODY, tableConfig: { columns: ["Nope"] } } });
      const mine = (await get(`${URL}?scope=mine`, ALICE))
        .json()
        .items.map((i: { name: string }) => i.name);
      expect(mine).not.toContain("Never stored");
    });
  });

  it("is documented in OpenAPI with its error responses", async () => {
    const spec = (await get("/docs/json")).json();
    const post = spec.paths["/api/datasets/{datasetId}/configurations"].post;
    expect(Object.keys(post.responses).sort()).toEqual(["201", "400", "401", "404", "409", "422"]);
    expect(post.requestBody).toBeDefined();
  });
});
