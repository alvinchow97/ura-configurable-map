import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp, type App } from "../src/app.ts";
import {
  DEFAULT_CONFIGURATION,
  DEMO_USERS,
  LANDSCAPE_TREES,
  seedDatabase,
} from "../src/db/seed/index.ts";
import { createTestDb } from "./helpers/db.ts";

const ALICE = DEMO_USERS[0].id;
const BOB = DEMO_USERS[1].id;
const LIST = `/api/datasets/${LANDSCAPE_TREES.id}/configurations`;

let app: App;
let defaultId: string;

beforeAll(async () => {
  const { db, pool } = await createTestDb();
  await seedDatabase(db);
  app = await buildApp({
    config: { DATABASE_URL: "unused", LOG_LEVEL: "silent" },
    pool,
    logger: false,
  });
  await app.ready();
  defaultId = (await req("GET", `${LIST}/default`)).json().id;
});

afterAll(() => app.close());

function req(method: "GET" | "POST", url: string, userId?: string, payload?: object) {
  return app.inject({ method, url, payload, headers: userId ? { "x-user-id": userId } : {} });
}

let n = 0;
const createAs = async (userId: string) =>
  (
    await req("POST", LIST, userId, { name: `Config ${++n}`, body: DEFAULT_CONFIGURATION.body })
  ).json();

const publish = (id: string, userId?: string) =>
  req("POST", `/api/configurations/${id}/publish`, userId);

describe("POST /api/configurations/:id/publish", () => {
  it("publishes the owner's private configuration", async () => {
    const created = await createAs(ALICE);
    const res = await publish(created.id, ALICE);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      id: created.id,
      visibility: "published",
      owner: { id: ALICE, displayName: "Alice" },
      body: DEFAULT_CONFIGURATION.body,
    });
    expect(new Date(res.json().publishedAt).getTime()).toBeGreaterThan(0);
  });

  it("makes it visible to other users (by id and in their lists)", async () => {
    const created = await createAs(ALICE);
    expect((await req("GET", `/api/configurations/${created.id}`, BOB)).statusCode).toBe(404);
    await publish(created.id, ALICE);

    expect((await req("GET", `/api/configurations/${created.id}`, BOB)).statusCode).toBe(200);
    expect((await req("GET", `/api/configurations/${created.id}`)).statusCode).toBe(200);
    const bobsList = (await req("GET", `${LIST}?scope=published`, BOB)).json();
    expect(bobsList.items.map((i: { id: string }) => i.id)).toContain(created.id);
  });

  it("is idempotent and keeps the original publishedAt", async () => {
    const created = await createAs(ALICE);
    const first = (await publish(created.id, ALICE)).json();
    const second = await publish(created.id, ALICE);
    expect(second.statusCode).toBe(200);
    expect(second.json().publishedAt).toBe(first.publishedAt);
  });

  it("requires an identity (401)", async () => {
    const created = await createAs(ALICE);
    expect((await publish(created.id)).statusCode).toBe(401);
  });

  it("hides someone else's private config as a 404, like a missing one", async () => {
    const created = await createAs(ALICE);
    const res = await publish(created.id, BOB);
    expect(res.statusCode).toBe(404);
    expect((await publish("99999999-9999-4999-8999-999999999999", BOB)).statusCode).toBe(404);
    // ...and it stays private.
    expect((await req("GET", `/api/configurations/${created.id}`, BOB)).statusCode).toBe(404);
  });

  it("forbids publishing someone else's published config (403)", async () => {
    const created = await createAs(ALICE);
    await publish(created.id, ALICE);
    const res = await publish(created.id, BOB);
    expect(res.statusCode).toBe(403);
    expect(res.json().detail).toBe("Only the owner can publish a configuration.");
  });

  it("forbids publishing a standard (system) config (403)", async () => {
    const res = await publish(defaultId, ALICE);
    expect(res.statusCode).toBe(403);
    expect(res.json().detail).toMatch(/already available to everyone/);
  });

  it("400s for a malformed id", async () => {
    expect((await publish("nope", ALICE)).statusCode).toBe(400);
  });

  it("is documented with its responses", async () => {
    const spec = (await req("GET", "/docs/json")).json();
    expect(
      Object.keys(spec.paths["/api/configurations/{id}/publish"].post.responses).sort(),
    ).toEqual(["200", "400", "401", "403", "404"]);
  });
});
