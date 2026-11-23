import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp, type App } from "../src/app.ts";
import { DEMO_USERS, seedDatabase } from "../src/db/seed/index.ts";
import { createTestDb } from "./helpers/db.ts";

const [ALICE, BOB] = DEMO_USERS;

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

const get = (url: string, userId?: string) =>
  app.inject({ method: "GET", url, headers: userId ? { "x-user-id": userId } : {} });

describe("GET /api/users", () => {
  it("lists the demo users by name", async () => {
    const res = await get("/api/users");
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      items: [
        { id: ALICE.id, displayName: "Alice" },
        { id: BOB.id, displayName: "Bob" },
      ],
    });
  });
});

describe("GET /api/me", () => {
  it("is null when anonymous", async () => {
    expect((await get("/api/me")).json()).toEqual({ user: null });
  });

  it("returns the user named by X-User-Id", async () => {
    expect((await get("/api/me", BOB.id)).json()).toEqual({
      user: { id: BOB.id, displayName: "Bob" },
    });
  });

  it("401s for an unknown or malformed id", async () => {
    expect((await get("/api/me", "99999999-9999-4999-8999-999999999999")).statusCode).toBe(401);
    expect((await get("/api/me", "bob")).statusCode).toBe(401);
  });
});

describe("OpenAPI", () => {
  it("documents the identity endpoints under their own tag", async () => {
    const spec = (await get("/docs/json")).json();
    expect(spec.paths["/api/users"].get.tags).toEqual(["identity"]);
    expect(spec.paths["/api/me"].get.tags).toEqual(["identity"]);
  });
});
