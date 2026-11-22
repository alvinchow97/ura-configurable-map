import { buildApp } from "./app.ts";
import { loadConfig } from "./config.ts";

const config = loadConfig();
const app = await buildApp({ config });

// Graceful shutdown: stop accepting requests, finish in-flight ones, close the DB pool.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    app.log.info({ signal }, "Shutting down");
    await app.close();
    process.exit(0);
  });
}

try {
  await app.listen({ host: config.HOST, port: config.API_PORT });
  app.log.info(`API docs at http://${config.HOST}:${config.API_PORT}/docs`);
} catch (err) {
  app.log.fatal({ err }, "Failed to start");
  process.exit(1);
}
