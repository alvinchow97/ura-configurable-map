// CLI for database tasks: `node src/scripts/db.ts <migrate|seed|setup>`.
// Exposed as `pnpm db:migrate`, `pnpm db:seed` and `pnpm db:setup` (migrate, then seed).
import { loadConfig } from "../config.ts";
import { createDb } from "../db/client.ts";
import { runMigrations } from "../db/migrate.ts";
import { seedDatabase } from "../db/seed/index.ts";
import { createPool } from "../plugins/database.ts";

const command = process.argv[2];
if (!["migrate", "seed", "setup"].includes(command ?? "")) {
  console.error("Usage: node src/scripts/db.ts <migrate|seed|setup>");
  process.exit(2);
}

const { DATABASE_URL } = loadConfig();
const pool = createPool(DATABASE_URL);
const db = createDb(pool);

try {
  if (command === "migrate" || command === "setup") {
    await runMigrations(db);
    console.log("✓ migrations applied");
  }
  if (command === "seed" || command === "setup") {
    const result = await seedDatabase(db);
    console.log(
      `✓ seeded ${result.users} users, ${result.datasets} dataset; default configuration ${
        result.defaultConfigurationCreated ? "created" : "already present"
      }`,
    );
  }
} catch (err) {
  console.error(`✗ db ${command} failed:`, err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
