import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { buildApp } from "../src/app.js";
import { openDb, type Db } from "../src/db.js";
import { hashPassword } from "../src/passwords.js";

let db: Db;
let app: ReturnType<typeof buildApp>;
const big = { login: 1000, register: 1000 };

beforeEach(async () => {
  db = openDb(":memory:");
  app = buildApp({ db, limits: big });
  await app.ready();
});
afterEach(async () => { await app.close(); });

const post = (url: string, payload: unknown, cookie?: string, headers: Record<string, string> = {}) =>
  app.inject({ method: "POST", url, payload: payload as object, headers: { ...(cookie ? { cookie } : {}), ...headers } });
const sid = (res: { cookies: { name: string; value: string }[] }) => {
  const c = res.cookies.find((x) => x.name === "elego_sid");
  return c ? `elego_sid=${c.value}` : undefined;
};
const reg = { name: "Amina Otieno", phone: "0712345678", email: "Amina@Example.com", password: "correct horse" };

async function makeDriver(password = "driverpass1") {
  db.prepare("INSERT INTO users (id, name, phone, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, 'driver', ?)")
    .run(randomUUID(), "Sam Driver", "+254722000111", null, await hashPassword(password), Date.now());
}

describe("health", () => {
  it("responds and sends security headers", async () => {
    const r = await app.inject({ method: "GET", url: "/api/health" });
    expect(r.statusCode).toBe(200);
    expect(r.headers["x-content-type-options"]).toBe("nosniff");
  });
});

describe("register", () => {
  it("creates a passenger, signs them in with an httpOnly cookie, and never stores the password in plain text", async () => {
    const r = await post("/api/auth/register", reg);
    expect(r.statusCode).toBe(201);
    expect(r.json()).toEqual({ role: "passenger" });
    const c = r.cookies.find((x) => x.name === "elego_sid")!;
    expect(c.httpOnly).toBe(true);
    expect(String(c.sameSite).toLowerCase()).toBe("lax");
    const row = db.prepare("SELECT * FROM users").get() as { password_hash: string; phone: string; email: string };
    expect(row.phone).toBe("+254712345678");
    expect(row.email).toBe("amina@example.com");
    expect(row.password_hash.startsWith("scrypt$")).toBe(true);
    expect(row.password_hash).not.toContain(reg.password);
    const tokens = db.prepare("SELECT token_hash FROM sessions").all() as { token_hash: string }[];
    expect(tokens[0].token_hash).not.toBe(c.value); // only a hash of the token is stored
  });

  it("cannot be used to create a driver, whatever the body says", async () => {
    const r = await post("/api/auth/register", { ...reg, role: "driver" });
    expect(r.json()).toEqual({ role: "passenger" });
    expect((db.prepare("SELECT role FROM users").get() as { role: string }).role).toBe("passenger");
  });

  it("validates input", async () => {
    expect((await post("/api/auth/register", { ...reg, name: "A" })).statusCode).toBe(400);
    expect((await post("/api/auth/register", { ...reg, phone: "12345" })).statusCode).toBe(400);
    expect((await post("/api/auth/register", { ...reg, email: "nope" })).statusCode).toBe(400);
    expect((await post("/api/auth/register", { ...reg, password: "short" })).statusCode).toBe(400);
    expect((await post("/api/auth/register", { ...reg, password: "x".repeat(500) })).statusCode).toBe(400);
    expect((await post("/api/auth/register", "not an object")).statusCode).toBeGreaterThanOrEqual(400);
  });

  it("rejects a duplicate phone or email", async () => {
    await post("/api/auth/register", reg);
    expect((await post("/api/auth/register", { ...reg, email: "other@example.com" })).statusCode).toBe(409);
    expect((await post("/api/auth/register", { ...reg, phone: "0799999999" })).statusCode).toBe(409);
  });
});

describe("login, me, logout", () => {
  beforeEach(async () => { await post("/api/auth/register", reg); });

  it("signs in by phone (any format) or email, and /me reflects the session", async () => {
    for (const id of ["0712345678", "+254 712 345 678", "amina@example.com", "AMINA@example.com"]) {
      const r = await post("/api/auth/login", { id, password: reg.password, role: "passenger" });
      expect(r.statusCode, id).toBe(200);
      const me = await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie: sid(r)! } });
      expect(me.json()).toMatchObject({ role: "passenger", name: "Amina Otieno", phone: "+254712345678" });
      expect(JSON.stringify(me.json())).not.toMatch(/hash|password/i);
    }
  });

  it("gives the same generic answer for a wrong password and an unknown account", async () => {
    const a = await post("/api/auth/login", { id: "0712345678", password: "wrong-password", role: "passenger" });
    const b = await post("/api/auth/login", { id: "0700000000", password: "wrong-password", role: "passenger" });
    expect(a.statusCode).toBe(401);
    expect(b.statusCode).toBe(401);
    expect(a.json()).toEqual(b.json());
  });

  it("refuses a role the server did not assign", async () => {
    const r = await post("/api/auth/login", { id: "0712345678", password: reg.password, role: "driver" });
    expect(r.statusCode).toBe(401);
    expect(sid(r)).toBeUndefined();
  });

  it("locks the account after repeated failures, even for the right password", async () => {
    for (let i = 0; i < 5; i++) await post("/api/auth/login", { id: "0712345678", password: "wrong-password", role: "passenger" });
    const r = await post("/api/auth/login", { id: "0712345678", password: reg.password, role: "passenger" });
    expect(r.statusCode).toBe(429);
  });

  it("logout invalidates the session server-side", async () => {
    const login = await post("/api/auth/login", { id: "0712345678", password: reg.password, role: "passenger" });
    const cookie = sid(login)!;
    await post("/api/auth/logout", {}, cookie);
    const me = await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });
    expect(me.statusCode).toBe(401);
  });

  it("rejects missing, forged and expired sessions", async () => {
    expect((await app.inject({ method: "GET", url: "/api/auth/me" })).statusCode).toBe(401);
    expect((await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie: "elego_sid=forged" } })).statusCode).toBe(401);
    const login = await post("/api/auth/login", { id: "0712345678", password: reg.password, role: "passenger" });
    db.prepare("UPDATE sessions SET expires_at = 1").run();
    expect((await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie: sid(login)! } })).statusCode).toBe(401);
  });
});

describe("drivers", () => {
  it("can sign in as a driver only with the driver role", async () => {
    await makeDriver();
    expect((await post("/api/auth/login", { id: "0722000111", password: "driverpass1", role: "passenger" })).statusCode).toBe(401);
    const ok = await post("/api/auth/login", { id: "0722000111", password: "driverpass1", role: "driver" });
    expect(ok.json()).toEqual({ role: "driver" });
  });
});

describe("profile and password", () => {
  it("requires a session", async () => {
    expect((await app.inject({ method: "PATCH", url: "/api/auth/profile", payload: { name: "Zed Zed", phone: "0711111111" } })).statusCode).toBe(401);
    expect((await post("/api/auth/password", { current: "x", next: "yyyyyyyy" })).statusCode).toBe(401);
  });

  it("updates the profile and blocks details used by someone else", async () => {
    const r1 = await post("/api/auth/register", reg);
    await post("/api/auth/register", { name: "Other Person", phone: "0788888888", password: "another pass" });
    const cookie = sid(r1)!;
    const patch = (payload: object) => app.inject({ method: "PATCH", url: "/api/auth/profile", payload, headers: { cookie } });
    expect((await patch({ name: "Amina O", phone: "0712345678", email: "" })).json()).toMatchObject({ name: "Amina O", email: null });
    expect((await patch({ name: "Amina O", phone: "0788888888" })).statusCode).toBe(409);
  });

  it("changes the password only with the correct current one, and revokes other sessions", async () => {
    const r1 = await post("/api/auth/register", reg);
    const other = await post("/api/auth/login", { id: "0712345678", password: reg.password, role: "passenger" });
    const cookie = sid(r1)!;
    expect((await post("/api/auth/password", { current: "wrong-current", next: "brand new pass" }, cookie)).statusCode).toBe(403);
    expect((await post("/api/auth/password", { current: reg.password, next: "short" }, cookie)).statusCode).toBe(400);
    expect((await post("/api/auth/password", { current: reg.password, next: "brand new pass" }, cookie)).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie: sid(other)! } })).statusCode).toBe(401);
    expect((await post("/api/auth/login", { id: "0712345678", password: reg.password, role: "passenger" })).statusCode).toBe(401);
    expect((await post("/api/auth/login", { id: "0712345678", password: "brand new pass", role: "passenger" })).statusCode).toBe(200);
  });
});

describe("protections", () => {
  it("blocks state-changing requests from an origin that isn't allowed", async () => {
    const r = await post("/api/auth/login", { id: "0712345678", password: "whatever12", role: "passenger" }, undefined, { origin: "https://evil.example" });
    expect(r.statusCode).toBe(403);
    const ok = await post("/api/auth/login", { id: "0712345678", password: "whatever12", role: "passenger" }, undefined, { origin: "http://localhost:5173" });
    expect(ok.statusCode).not.toBe(403);
  });

  it("rate-limits login attempts", async () => {
    const limited = buildApp({ db: openDb(":memory:"), limits: { login: 3, register: 3 } });
    await limited.ready();
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) codes.push((await limited.inject({ method: "POST", url: "/api/auth/login", payload: { id: "0700000000", password: "wrong-password", role: "passenger" } })).statusCode);
    expect(codes.slice(0, 3)).toEqual([401, 401, 401]);
    expect(codes.slice(3)).toEqual([429, 429]);
    await limited.close();
  });

  it("rejects non-JSON bodies and oversized bodies", async () => {
    const t = await app.inject({ method: "POST", url: "/api/auth/login", payload: "id=1", headers: { "content-type": "text/plain" } });
    expect(t.statusCode).toBeGreaterThanOrEqual(400);
    const big = await post("/api/auth/register", { ...reg, name: "x".repeat(20_000) });
    expect(big.statusCode).toBe(413);
  });
});
