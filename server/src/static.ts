import fastifyStatic from "@fastify/static";
import type { FastifyInstance } from "fastify";
import { resolve } from "node:path";

/**
 * Serves the built web app. Hashed files under /assets are cached for a year; index.html is never
 * cached so a new deploy is picked up. Unknown non-API GET paths fall back to index.html so client-side
 * routes work on refresh; unknown /api paths still return a JSON 404 (never HTML).
 */
export function registerStatic(app: FastifyInstance, dir: string) {
  void app.register(fastifyStatic, {
    root: resolve(dir),
    wildcard: false,
    index: ["index.html"],
    setHeaders(res, path) {
      res.header("Cache-Control", /[\\/]assets[\\/]/.test(path) ? "public, max-age=31536000, immutable" : "no-cache");
    },
  });

  app.setNotFoundHandler((req, reply) => {
    const isGet = req.method === "GET" || req.method === "HEAD";
    const path = req.url.split("?")[0];
    // Missing files with an extension (e.g. /assets/old.js) are real 404s, not the app shell.
    if (!isGet || path.startsWith("/api/") || /\.[a-z0-9]+$/i.test(path)) {
      return reply.code(404).send({ message: "Not found." });
    }
    return reply.header("Cache-Control", "no-cache").sendFile("index.html");
  });
}
