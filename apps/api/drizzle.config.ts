import { defineConfig } from "drizzle-kit";

// Used by `pnpm db:generate` (SQL migration from src/db/schema.ts) and `pnpm db:studio`.
// Migrations are applied by src/db/migrate.ts (`pnpm db:migrate`), not by drizzle-kit.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://configmap:configmap@localhost:5432/configmap",
  },
  strict: true,
  verbose: true,
});
