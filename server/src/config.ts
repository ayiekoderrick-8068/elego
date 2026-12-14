export interface Config {
  production: boolean;
  port: number;
  host: string;
  databasePath: string;
  allowedOrigins: string[] | undefined;
  trustProxy: boolean;
  staticDir: string | undefined;
}

/** Reads the environment into a validated config. Throws (so the process fails fast) on unsafe production settings. */
export function loadConfig(env: Record<string, string | undefined>): Config {
  const production = env.NODE_ENV === "production";
  const allowedOrigins = env.ALLOWED_ORIGINS?.split(",").map((s) => s.trim()).filter(Boolean);
  const port = Number(env.PORT ?? 8787);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT must be a number between 1 and 65535.");

  if (production) {
    if (!allowedOrigins?.length) {
      throw new Error("ALLOWED_ORIGINS is required in production (comma-separated, e.g. https://app.example.com).");
    }
    for (const o of allowedOrigins) {
      if (!/^https:\/\/[^/\s]+$/.test(o)) throw new Error(`ALLOWED_ORIGINS entry "${o}" must be an https origin without a path.`);
    }
  }

  return {
    production,
    port,
    host: env.HOST ?? "127.0.0.1",
    databasePath: env.DATABASE_PATH ?? "data/elego.db",
    allowedOrigins,
    trustProxy: env.TRUST_PROXY === "true",
    staticDir: env.STATIC_DIR || undefined,
  };
}
