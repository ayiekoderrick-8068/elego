import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { buildApp } from "../src/app.js";
import { openDb, type Db } from "../src/db.js";
import { hashPassword } from "../src/passwords.js";

let db: Db;
let app: ReturnType<typeof buildApp>;
const build = (limits = {}) => buildApp({ db, limits: { login: 1000, register: 1000, message: 1000, ...limits } });
beforeEach(async () => { db = openDb(":memory:"); app = build(); await app.ready(); });
afterEach(async () => { await app.close(); });

const cookieOf = (res: { cookies: { name: string; value: string }[] }) => `elego_sid=${res.cookies.find((c) => c.name === "elego_sid")!.value}`;
const call = (method: "GET" | "POST", url: string, cookie?: string, payload?: object) => app.inject({ method, url, payload, headers: cookie ? { cookie } : {} });
async function passenger(phone: string, name = "Pat Passenger") {
  return cookieOf(await app.inject({ method: "POST", url: "/api/auth/register", payload: { name, phone, password: "passenger-pass" } }));
}
async function driver(phone: string, name: string) {
  db.prepare("INSERT INTO users (id, name, phone, email, password_hash, role, created_at) VALUES (?, ?, ?, NULL, ?, 'driver', ?)")
    .run(randomUUID(), name, "+254" + phone.slice(1), await hashPassword("driver-pass-1"), Date.now());
  return cookieOf(await app.inject({ method: "POST", url: "/api/auth/login", payload: { id: phone, password: "driver-pass-1", role: "driver" } }));
}
const body = { pickup: "Westlands, Nairobi", destination: "JKIA Terminal 1A", rideType: "electric", payment: "mpesa" };
async function matched(p: string, d: string) {
  const id = (await call("POST", "/api/rides", p, body)).json().ride.id as string;
  await call("POST", `/api/driver/rides/${id}/accept`, d);
  return id;
}
const say = (c: string | undefined, text: unknown, clientId?: string) => call("POST", "/api/messages", c, { text, ...(clientId ? { clientId } : {}) });

describe("trip chat", () => {
  it("requires sign-in", async () => {
    expect((await call("GET", "/api/messages")).statusCode).toBe(401);
    expect((await say(undefined, "hi")).statusCode).toBe(401);
  });

  it("is closed until a driver accepts, and says so", async () => {
    const p = await passenger("0712000001");
    expect((await call("GET", "/api/messages", p)).json()).toEqual({ open: false, other: null, messages: [] });
    expect((await say(p, "hello?")).statusCode).toBe(409);
    await call("POST", "/api/rides", p, body); // still searching
    expect((await say(p, "hello?")).statusCode).toBe(409);
  });

  it("lets the rider and the matched driver talk, each seeing the other's name and their own side", async () => {
    const p = await passenger("0712000001", "Amina Otieno"), d = await driver("0722000001", "Dina Driver");
    await matched(p, d);
    expect((await say(p, "  I'm at the gate  ")).statusCode).toBe(201);
    expect((await say(d, "On my way")).statusCode).toBe(201);
    const fromP = (await call("GET", "/api/messages", p)).json();
    expect(fromP).toMatchObject({ open: true, other: "Dina Driver" });
    expect(fromP.messages.map((m: { from: string; text: string }) => [m.from, m.text])).toEqual([["me", "I'm at the gate"], ["them", "On my way"]]);
    const fromD = (await call("GET", "/api/messages", d)).json();
    expect(fromD.other).toBe("Amina"); // rider's first name only
    expect(fromD.messages.map((m: { from: string }) => m.from)).toEqual(["them", "me"]);
    expect(JSON.stringify(fromD)).not.toMatch(/Otieno|712000001|sender_id|phone/);
  });

  it("keeps conversations private to the two people on the ride", async () => {
    const p1 = await passenger("0712000001"), p2 = await passenger("0712000002"), d1 = await driver("0722000001", "Dina Driver"), d2 = await driver("0722000002", "Evan Driver");
    await matched(p1, d1);
    await say(p1, "secret");
    // Someone on a different ride, and someone on no ride, see nothing of it.
    await matched(p2, d2);
    expect((await call("GET", "/api/messages", p2)).json().messages).toEqual([]);
    expect((await call("GET", "/api/messages", d2)).json().messages).toEqual([]);
    const p3 = await passenger("0712000003");
    expect((await call("GET", "/api/messages", p3)).json().open).toBe(false);
    expect(JSON.stringify((await call("GET", "/api/messages", d1)).json())).toContain("secret");
  });

  it("ignores any ride id the client tries to supply", async () => {
    const p1 = await passenger("0712000001"), p2 = await passenger("0712000002"), d1 = await driver("0722000001", "Dina Driver"), d2 = await driver("0722000002", "Evan Driver");
    const r1 = await matched(p1, d1);
    await matched(p2, d2);
    await call("POST", "/api/messages", p2, { text: "hi", rideId: r1, ride_id: r1 });
    expect((db.prepare("SELECT COUNT(*) AS n FROM messages WHERE ride_id = ?").get(r1) as { n: number }).n).toBe(0);
  });

  it("validates the text", async () => {
    const p = await passenger("0712000001"), d = await driver("0722000001", "Dina Driver");
    await matched(p, d);
    for (const bad of ["", "   ", undefined, 42, null, { a: 1 }]) expect((await say(p, bad)).statusCode, JSON.stringify(bad)).toBe(400);
    expect((await say(p, "x".repeat(501))).statusCode).toBe(400);
    expect((await say(p, "x".repeat(500))).statusCode).toBe(201);
  });

  it("a retried send with the same clientId is saved once", async () => {
    const p = await passenger("0712000001"), d = await driver("0722000001", "Dina Driver");
    await matched(p, d);
    const a = await say(p, "hello", "c-1"), b = await say(p, "hello", "c-1");
    expect(a.statusCode).toBe(201);
    expect(b.statusCode).toBe(200);
    expect(b.json().message.id).toBe(a.json().message.id);
    expect((db.prepare("SELECT COUNT(*) AS n FROM messages").get() as { n: number }).n).toBe(1);
    expect((await say(p, "x", "bad id with spaces")).statusCode).toBe(201); // invalid clientId is ignored, not trusted
  });

  it("closes when the ride ends", async () => {
    const p = await passenger("0712000001"), d = await driver("0722000001", "Dina Driver");
    const id = await matched(p, d);
    await say(p, "hi");
    for (const s of ["arrived", "in_progress", "completed"]) await call("POST", `/api/driver/rides/${id}/status`, d, { status: s });
    expect((await call("GET", "/api/messages", p)).json().open).toBe(false);
    expect((await say(p, "late")).statusCode).toBe(409);
  });

  it("rate-limits sending", async () => {
    await app.close();
    app = build({ message: 3 });
    await app.ready();
    const p = await passenger("0712000001"), d = await driver("0722000001", "Dina Driver");
    await matched(p, d);
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) codes.push((await say(p, `m${i}`)).statusCode);
    expect(codes).toEqual([201, 201, 201, 429, 429]);
  });
});
