import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Test files share one Postgres test database (and some reset it), so run them one at
    // a time. Tests within a file still run in order.
    fileParallelism: false,
  },
});
