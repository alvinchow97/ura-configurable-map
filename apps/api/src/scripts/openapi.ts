// Writes the OpenAPI document to docs/openapi.json (#58), so the API can be read on
// GitHub without running it. It's generated from the real route schemas, the same ones
// served at /docs, and CI fails if the committed file drifts from the code.
//
//   pnpm openapi:generate          (repo root)
//   node src/scripts/openapi.ts [output path]
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { buildApp } from "../app.ts";
import { createPool } from "../plugins/database.ts";

const DEFAULT_OUTPUT = fileURLToPath(new URL("../../../../docs/openapi.json", import.meta.url));
const output = process.argv[2] ?? DEFAULT_OUTPUT;

// Building the app registers every route. A pg pool only connects on its first query,
// so no database is needed (the URL is never used).
const app = await buildApp({
  config: { DATABASE_URL: "postgres://unused@localhost/unused", LOG_LEVEL: "silent" },
  pool: createPool("postgres://unused@localhost/unused"),
  logger: false,
});
await app.ready();

const spec = app.swagger();
await writeFile(output, `${JSON.stringify(spec, null, 2)}\n`);
await app.close();

const paths = Object.keys(spec.paths ?? {});
const version = "openapi" in spec ? spec.openapi : "?";
console.log(`✓ wrote ${output} (OpenAPI ${version}, ${paths.length} paths)`);
