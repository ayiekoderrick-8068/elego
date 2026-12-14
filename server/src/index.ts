import { openDb } from "./db.js";
import { buildApp } from "./app.js";
import { loadConfig, type Config } from "./config.js";

let cfg: Config;
try {
  cfg = loadConfig(process.env);
} catch (err) {
  console.error(`Configuration error: ${(err as Error).message}`);
  process.exit(1);
}

const db = openDb(cfg.databasePath);
const app = buildApp({
  db,
  allowedOrigins: cfg.allowedOrigins,
  secureCookies: cfg.production,
  trustProxy: cfg.trustProxy,
  staticDir: cfg.staticDir,
  logger: true,
});

// Bind to loopback by default; a deployment must opt in to exposing it (and sit behind TLS).
app.listen({ port: cfg.port, host: cfg.host }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});

// Graceful shutdown: stop accepting requests, let in-flight ones finish, then close the database.
let stopping = false;
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.on(sig, () => {
    if (stopping) return;
    stopping = true;
    app.log.info({ sig }, "shutting down");
    app.close().then(
      () => { db.close(); process.exit(0); },
      (err) => { app.log.error(err); process.exit(1); },
    );
  });
}
