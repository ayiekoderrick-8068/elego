import { openDb } from "./db.js";
import { buildApp } from "./app.js";

const prod = process.env.NODE_ENV === "production";
const db = openDb(process.env.DATABASE_PATH ?? "data/elego.db");
const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(",").map((s) => s.trim()).filter(Boolean);

const app = buildApp({ db, allowedOrigins, secureCookies: prod, logger: true });
const port = Number(process.env.PORT ?? 8787);
// Bind to loopback by default; a deployment must opt in to exposing it (and sit behind TLS).
const host = process.env.HOST ?? "127.0.0.1";

app.listen({ port, host }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
