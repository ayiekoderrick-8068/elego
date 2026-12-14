import { describe, expect, it, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildApp } from "../src/app.js";
import { openDb } from "../src/db.js";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it("uses safe dev defaults", () => {
    const c = loadConfig({});
    expect(c.production).toBe(false);
    expect(c.host).toBe("127.0.0.1");
    expect(c.port).toBe(8787);
    expect(c.trustProxy).toBe(false);
  });
  it("refuses production without ALLOWED_ORIGINS", () => {
    expect(() => loadConfig({ NODE_ENV: "production" })).toThrow(/ALLOWED_ORIGINS/);
  });
  it("refuses non-https origins in production", () => {
    expect(() => loadConfig({ NODE_ENV: "production", ALLOWED_ORIGINS: "http://example.com" })).toThrow(/https/);
    expect(() => loadConfig({ NODE_ENV: "production", ALLOWED_ORIGINS: "https://example.com/app" })).toThrow(/https/);
  });
  it("accepts a valid production config", () => {
    const c = loadConfig({ NODE_ENV: "production", ALLOWED_ORIGINS: "https://a.example.com, https://b.example.com", TRUST_PROXY: "true", PORT: "9000" });
    expect(c.allowedOrigins).toEqual(["https://a.example.com", "https://b.example.com"]);
    expect(c.trustProxy).toBe(true);
    expect(c.port).toBe(9000);
  });
  it("rejects a bad port", () => {
    expect(() => loadConfig({ PORT: "abc" })).toThrow(/PORT/);
  });
});

describe("static serving", () => {
  const dirs: string[] = [];
  afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

  function setup() {
    const dir = mkdtempSync(join(tmpdir(), "elego-web-"));
    dirs.push(dir);
    mkdirSync(join(dir, "assets"));
    writeFileSync(join(dir, "index.html"), "<!doctype html><title>shell</title>");
    writeFileSync(join(dir, "assets", "app-abc123.js"), "console.log(1)");
    return buildApp({ db: openDb(":memory:"), staticDir: dir });
  }

  it("serves the shell, with CSP and no caching", async () => {
    const app = setup();
    const r = await app.inject("/");
    expect(r.statusCode).toBe(200);
    expect(r.body).toContain("shell");
    expect(r.headers["cache-control"]).toBe("no-cache");
    expect(String(r.headers["content-security-policy"])).toContain("frame-ancestors 'none'");
    await app.close();
  });
  it("caches hashed assets long-term", async () => {
    const app = setup();
    const r = await app.inject("/assets/app-abc123.js");
    expect(r.statusCode).toBe(200);
    expect(r.headers["cache-control"]).toContain("immutable");
    await app.close();
  });
  it("falls back to the shell for client routes", async () => {
    const app = setup();
    const r = await app.inject("/trips/123");
    expect(r.statusCode).toBe(200);
    expect(r.body).toContain("shell");
    await app.close();
  });
  it("returns JSON 404 for unknown api paths and missing files", async () => {
    const app = setup();
    const a = await app.inject("/api/nope");
    expect(a.statusCode).toBe(404);
    expect(a.headers["content-type"]).toContain("application/json");
    const f = await app.inject("/assets/missing.js");
    expect(f.statusCode).toBe(404);
    await app.close();
  });
  it("does not allow path traversal", async () => {
    const app = setup();
    const r = await app.inject("/..%2f..%2fetc%2fpasswd");
    expect(r.body).not.toContain("root:");
    await app.close();
  });
  it("keeps the api working alongside", async () => {
    const app = setup();
    const r = await app.inject("/api/health");
    expect(r.json()).toEqual({ ok: true });
    await app.close();
  });
  it("sets no CSP when not serving the app (dev)", async () => {
    const app = buildApp({ db: openDb(":memory:") });
    const r = await app.inject("/api/health");
    expect(r.headers["content-security-policy"]).toBeUndefined();
    await app.close();
  });
});
