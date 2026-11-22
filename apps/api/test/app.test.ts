import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { buildApp, type App } from "../src/app.ts";
import { ProblemError } from "../src/errors.ts";
import { createPool } from "../src/plugins/database.ts";

// Integration tests against a real PostgreSQL: CI provides it as a service container, and
// locally `pnpm db:up` provides it. The default matches docker-compose.yml / .env.example.
const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://configmap:configmap@localhost:5432/configmap_test";

const build = (databaseUrl = TEST_DATABASE_URL) =>
  buildApp({
    config: { DATABASE_URL: databaseUrl, LOG_LEVEL: "silent" },
    pool: createPool(databaseUrl),
    logger: false,
  });

describe("API scaffold", () => {
  let app: App;

  beforeAll(async () => {
    app = await build();
    // Test-only routes that exercise the central error handler.
    app.post(
      "/test/validate",
      { schema: { body: z.object({ name: z.string().min(1), stops: z.array(z.number()) }) } },
      async (request) => request.body,
    );
    app.get("/test/problem", async () => {
      throw new ProblemError({
        status: 409,
        title: "Conflict",
        detail: "A configuration named 'Trees' already exists.",
      });
    });
    app.get("/test/crash", async () => {
      throw new Error("db password is hunter2");
    });
    await app.ready();
  });

  afterAll(() => app.close());

  describe("GET /health", () => {
    it("reports ok when the database is reachable", async () => {
      const res = await app.inject({ method: "GET", url: "/health" });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ status: "ok", checks: { database: "ok" } });
    });

    it("reports 503 when the database is unreachable", async () => {
      const broken = await build("postgres://configmap:configmap@127.0.0.1:1/nope");
      try {
        const res = await broken.inject({ method: "GET", url: "/health" });
        expect(res.statusCode).toBe(503);
        expect(res.json()).toEqual({ status: "error", checks: { database: "error" } });
      } finally {
        await broken.close();
      }
    });
  });

  describe("problem+json errors", () => {
    it("returns 404 as a problem for unknown routes", async () => {
      const res = await app.inject({ method: "GET", url: "/api/nope?x=1" });
      expect(res.statusCode).toBe(404);
      expect(res.headers["content-type"]).toMatch(/^application\/problem\+json/);
      expect(res.json()).toEqual({
        type: "about:blank",
        title: "Not Found",
        status: 404,
        detail: "No route for GET /api/nope?x=1",
        instance: "/api/nope?x=1",
      });
    });

    it("returns 400 with field-level errors when the request fails its schema", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/test/validate",
        payload: { name: "", stops: [1, "two"] },
      });
      expect(res.statusCode).toBe(400);
      expect(res.headers["content-type"]).toMatch(/^application\/problem\+json/);
      const body = res.json();
      expect(body).toMatchObject({ title: "Invalid request", status: 400 });
      expect(body.errors.map((e: { path: string }) => e.path).sort()).toEqual([
        "body.name",
        "body.stops[1]",
      ]);
    });

    it("passes ProblemError status, title and detail through", async () => {
      const res = await app.inject({ method: "GET", url: "/test/problem" });
      expect(res.statusCode).toBe(409);
      expect(res.json()).toEqual({
        type: "about:blank",
        title: "Conflict",
        status: 409,
        detail: "A configuration named 'Trees' already exists.",
        instance: "/test/problem",
      });
    });

    it("hides internal error details behind a generic 500", async () => {
      const res = await app.inject({ method: "GET", url: "/test/crash" });
      expect(res.statusCode).toBe(500);
      expect(res.body).not.toContain("hunter2");
      expect(res.json()).toMatchObject({ title: "Internal Server Error", status: 500 });
    });

    it("returns malformed JSON as a 400 problem", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/test/validate",
        headers: { "content-type": "application/json" },
        payload: "{not json",
      });
      expect(res.statusCode).toBe(400);
      expect(res.headers["content-type"]).toMatch(/^application\/problem\+json/);
      expect(res.json()).toMatchObject({ status: 400, title: "Bad Request" });
    });
  });

  describe("OpenAPI", () => {
    it("serves an OpenAPI 3.1 document that includes /health", async () => {
      const res = await app.inject({ method: "GET", url: "/docs/json" });
      expect(res.statusCode).toBe(200);
      const spec = res.json();
      expect(spec.openapi).toBe("3.1.0");
      expect(spec.paths["/health"].get.responses).toHaveProperty("200");
      expect(spec.paths["/health"].get.responses).toHaveProperty("503");
    });

    it("serves Swagger UI at /docs", async () => {
      const res = await app.inject({ method: "GET", url: "/docs/" });
      expect(res.statusCode).toBe(200);
      expect(res.headers["content-type"]).toMatch(/text\/html/);
    });
  });
});
