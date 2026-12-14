import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { buildApp } from "../src/app.js";
import { openDb, type Db } from "../src/db.js";
import { hashPassword } from "../src/passwords.js";

let db: Db;
let app: ReturnType<typeof buildApp>;
beforeEach(async () => { db = openDb(":memory:"); app = buildApp({ db, limits: { login: 1000, register: 1000 } }); await app.ready(); });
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
async function ride(p: string, d: string, finish = true) {
  const id = (await call("POST", "/api/rides", p, body)).json().ride.id as string;
  await call("POST", `/api/driver/rides/${id}/accept`, d);
  if (finish) for (const s of ["arrived", "in_progress", "completed"]) await call("POST", `/api/driver/rides/${id}/status`, d, { status: s });
  return id;
}
const rate = (c: string | undefined, id: string, payload: object) => call("POST", `/api/rides/${id}/rating`, c, payload);

describe("rating a ride", () => {
  it("lets the rider rate a completed trip once, and shows it back to them", async () => {
    const p = await passenger("0712000001"), d = await driver("0722000001", "Dina Driver");
    const id = await ride(p, d);
    expect((await call("GET", "/api/rides/last", p)).json().ride.rating).toBeNull();
    const r = await rate(p, id, { stars: 5, tags: ["Smooth ride", "Clean vehicle"], comment: "  Great ride  " });
    expect(r.statusCode).toBe(201);
    expect((await call("GET", "/api/rides/last", p)).json().ride.rating).toBe(5);
    expect((await call("GET", "/api/rides/history", p)).json().trips[0].rating).toBe(5);
    expect((await rate(p, id, { stars: 1 })).statusCode).toBe(409); // can't change or double-rate
    expect((db.prepare("SELECT stars, comment FROM ratings").get() as { stars: number; comment: string })).toMatchObject({ stars: 5, comment: "Great ride" });
  });

  it("validates stars, tags and comment length", async () => {
    const p = await passenger("0712000001"), d = await driver("0722000001", "Dina Driver");
    const id = await ride(p, d);
    for (const bad of [{}, { stars: 0 }, { stars: 6 }, { stars: 3.5 }, { stars: "5" }, { stars: 5, tags: ["Made up"] }, { stars: 5, tags: ["Smooth ride", "Smooth ride", "Clean vehicle", "Safe driving", "Friendly driver"] }]) {
      expect((await rate(p, id, bad)).statusCode, JSON.stringify(bad)).toBe(400);
    }
    expect((await rate(p, id, { stars: 4, comment: "x".repeat(5000) })).statusCode).toBe(201);
    expect(((db.prepare("SELECT comment FROM ratings").get() as { comment: string }).comment).length).toBe(500);
  });

  it("only the rider can rate, only completed trips, and 404s look the same for foreign or unknown rides", async () => {
    const p = await passenger("0712000001"), other = await passenger("0712000002"), d = await driver("0722000001", "Dina Driver");
    const done = await ride(p, d);
    expect((await rate(other, done, { stars: 5 })).statusCode).toBe(404);
    expect((await rate(p, randomUUID(), { stars: 5 })).statusCode).toBe(404);
    expect((await rate(undefined, done, { stars: 5 })).statusCode).toBe(401);
    expect((await rate(d, done, { stars: 5 })).statusCode).toBe(403); // drivers can't rate themselves
    const p2 = await passenger("0712000003"), d2 = await driver("0722000002", "Evan Driver");
    const inProgress = await ride(p2, d2, false);
    expect((await rate(p2, inProgress, { stars: 5 })).statusCode).toBe(409);
    expect(db.prepare("SELECT COUNT(*) AS n FROM ratings").get()).toMatchObject({ n: 0 });
  });

  it("can't rate a cancelled trip", async () => {
    const p = await passenger("0712000001");
    const id = (await call("POST", "/api/rides", p, body)).json().ride.id;
    await call("POST", "/api/rides/current/cancel", p, {});
    expect((await rate(p, id, { stars: 5 })).statusCode).toBe(409);
  });
});

describe("driver ratings", () => {
  it("returns the distribution, average and reviews with rider first names only", async () => {
    const d = await driver("0722000001", "Dina Driver");
    const a = await passenger("0712000001", "Amina Otieno"), b = await passenger("0712000002", "Brian Kamau");
    await rate(a, await ride(a, d), { stars: 5, tags: ["Smooth ride"], comment: "Lovely" });
    await rate(b, await ride(b, d), { stars: 4 });
    const res = await call("GET", "/api/driver/ratings", d);
    const j = res.json();
    expect(j).toMatchObject({ count: 2, average: 4.5, counts: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 } });
    expect(j.reviews.map((r: { rider: string }) => r.rider).sort()).toEqual(["Amina", "Brian"]);
    expect(j.reviews.find((r: { rider: string }) => r.rider === "Amina")).toMatchObject({ stars: 5, comment: "Lovely", tags: ["Smooth ride"] });
    expect(JSON.stringify(j)).not.toMatch(/Otieno|Kamau|71200000|phone|passenger_id/);
  });

  it("is empty (null average) for a new driver, scoped per driver, and drivers-only", async () => {
    const d1 = await driver("0722000001", "Dina Driver"), d2 = await driver("0722000002", "Evan Driver");
    const p = await passenger("0712000001");
    await rate(p, await ride(p, d1), { stars: 2 });
    expect((await call("GET", "/api/driver/ratings", d2)).json()).toMatchObject({ count: 0, average: null, reviews: [] });
    expect((await call("GET", "/api/driver/ratings", d1)).json()).toMatchObject({ count: 1, average: 2 });
    expect((await call("GET", "/api/driver/ratings", p)).statusCode).toBe(403);
    expect((await call("GET", "/api/driver/ratings")).statusCode).toBe(401);
  });

  it("a driver never sees the rating through ride routes meant for passengers", async () => {
    const p = await passenger("0712000001"), d = await driver("0722000001", "Dina Driver");
    const id = await ride(p, d);
    await rate(p, id, { stars: 1 });
    expect(JSON.stringify((await call("GET", "/api/rides/history", d)).json())).not.toMatch(/"rating"/);
  });
});
