import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { buildApp } from "../src/app.js";
import { openDb, type Db } from "../src/db.js";
import { hashPassword } from "../src/passwords.js";

let db: Db;
let app: ReturnType<typeof buildApp>;
const build = (limits = {}) => buildApp({ db, limits: { login: 1000, register: 1000, message: 1000, sync: 1000, account: 1000, ...limits } });
beforeEach(async () => { db = openDb(":memory:"); app = build(); await app.ready(); });
afterEach(async () => { await app.close(); });

const PW = "passenger-pass";
const cookieOf = (res: { cookies: { name: string; value: string }[] }) => `elego_sid=${res.cookies.find((c) => c.name === "elego_sid")!.value}`;
const call = (method: "GET" | "POST" | "PUT", url: string, cookie?: string, payload?: object) => app.inject({ method, url, payload, headers: cookie ? { cookie } : {} });
async function passenger(phone: string, name = "Amina Otieno") {
  return cookieOf(await app.inject({ method: "POST", url: "/api/auth/register", payload: { name, phone, email: `${phone}@example.com`, password: PW } }));
}
async function driver(phone: string, name: string) {
  db.prepare("INSERT INTO users (id, name, phone, email, password_hash, role, created_at) VALUES (?, ?, ?, NULL, ?, 'driver', ?)")
    .run(randomUUID(), name, "+254" + phone.slice(1), await hashPassword("driver-pass-1"), Date.now());
  return cookieOf(await app.inject({ method: "POST", url: "/api/auth/login", payload: { id: phone, password: "driver-pass-1", role: "driver" } }));
}
const body = { pickup: "Westlands, Nairobi", destination: "JKIA Terminal 1A", rideType: "electric", payment: "mpesa" };
async function trip(p: string, d: string, finish = true) {
  const id = (await call("POST", "/api/rides", p, body)).json().ride.id as string;
  await call("POST", `/api/driver/rides/${id}/accept`, d);
  if (finish) for (const s of ["arrived", "in_progress", "completed"]) await call("POST", `/api/driver/rides/${id}/status`, d, { status: s });
  return id;
}
const exportData = (c: string | undefined, password: unknown = PW) => call("POST", "/api/account/export", c, { password });
const del = (c: string | undefined, password: unknown = PW) => call("POST", "/api/account/delete", c, { password });

describe("data export", () => {
  it("needs a session and the current password, and counts wrong passwords toward the lockout", async () => {
    const c = await passenger("0712000001");
    expect((await exportData(undefined)).statusCode).toBe(401);
    expect((await exportData(c, "")).statusCode).toBe(400);
    expect((await exportData(c, null)).statusCode).toBe(400);
    expect((await exportData(c, "wrong-password")).statusCode).toBe(403);
    for (let i = 0; i < 4; i++) await exportData(c, "wrong-password");
    expect((await exportData(c, PW)).statusCode).toBe(429); // locked, even with the right password
  });

  it("returns the person's own data as a downloadable file, and never their password or sessions", async () => {
    const p = await passenger("0712000001"), d = await driver("0722000001", "Dina Driver");
    const id = await trip(p, d);
    await call("POST", `/api/rides/${id}/rating`, p, { stars: 4, tags: ["Smooth ride"], comment: "Nice" });
    await call("PUT", "/api/sync/places", p, { baseVersion: 0, items: [{ id: "pl-1", kind: "home", name: "Home", address: "Lavington" }] });
    await call("PUT", "/api/sync/contacts", p, { baseVersion: 0, items: [{ id: "tc-1", name: "Mum", phone: "0722000111" }] });
    const r = await exportData(p);
    expect(r.statusCode).toBe(200);
    expect(r.headers["content-disposition"]).toMatch(/attachment; filename="elego-data-\d{4}-\d{2}-\d{2}\.json"/);
    expect(r.headers["cache-control"]).toBe("no-store");
    const j = r.json();
    expect(j.account).toMatchObject({ name: "Amina Otieno", phone: "+254712000001", email: "0712000001@example.com", role: "passenger" });
    expect(j.savedPlaces).toHaveLength(1);
    expect(j.trustedContacts[0]).toMatchObject({ name: "Mum", phone: "+254722000111" });
    expect(j.rides[0]).toMatchObject({ id, status: "completed", pickup: "Westlands, Nairobi", otherParty: "Dina Driver" });
    expect(j.ratingsGiven[0]).toMatchObject({ stars: 4, comment: "Nice", tags: ["Smooth ride"] });
    expect(JSON.stringify(j)).not.toMatch(/password_hash|scrypt|token|elego_sid/);
  });

  it("includes the conversation, and only that person's own records", async () => {
    const p1 = await passenger("0712000001"), p2 = await passenger("0712000002", "Brian Kamau"), d1 = await driver("0722000001", "Dina Driver"), d2 = await driver("0722000002", "Evan Driver");
    await trip(p1, d1, false);
    await call("POST", "/api/messages", p1, { text: "I am at the gate" });
    await call("POST", "/api/messages", d1, { text: "On my way" });
    await trip(p2, d2);
    const j = (await exportData(p1)).json();
    expect(j.messages.map((m: { direction: string; text: string }) => [m.direction, m.text])).toEqual([["sent", "I am at the gate"], ["received", "On my way"]]);
    expect(j.rides).toHaveLength(1);
    const text = JSON.stringify(j);
    expect(text).not.toMatch(/Brian|Kamau|Evan|712000002|722000002/);
  });

  it("a driver's export shows riders by first name only and leaves out riders' cancellation reasons", async () => {
    const p = await passenger("0712000001", "Amina Otieno Wanjiru"), d = await driver("0722000001", "Dina Driver");
    const id = await trip(p, d, false);
    await call("POST", "/api/rides/current/cancel", p, { reason: "private reason" });
    const id2 = await trip(p, d);
    await call("POST", `/api/rides/${id2}/rating`, p, { stars: 5, comment: "Lovely" });
    const j = (await exportData(d, "driver-pass-1")).json();
    expect(j.account.role).toBe("driver");
    expect(j.rides.map((r: { otherParty: string }) => r.otherParty)).toEqual(["Amina", "Amina"]);
    expect(j.ratingsReceived[0]).toMatchObject({ stars: 5, rider: "Amina" });
    expect(JSON.stringify(j)).not.toMatch(/Otieno|Wanjiru|712000001|private reason/);
    expect(id).toBeTruthy();
  });

  it("is rate-limited", async () => {
    await app.close();
    app = build({ account: 2 });
    await app.ready();
    const c = await passenger("0712000001");
    const codes: number[] = [];
    for (let i = 0; i < 4; i++) codes.push((await exportData(c)).statusCode);
    expect(codes).toEqual([200, 200, 429, 429]);
  });
});

describe("account deletion", () => {
  it("needs a session and the current password, and a wrong password deletes nothing", async () => {
    const c = await passenger("0712000001");
    expect((await del(undefined)).statusCode).toBe(401);
    expect((await del(c, "")).statusCode).toBe(400);
    expect((await del(c, "wrong-password")).statusCode).toBe(403);
    expect((await call("GET", "/api/auth/me", c)).statusCode).toBe(200);
    expect(db.prepare("SELECT name FROM users").get()).toMatchObject({ name: "Amina Otieno" });
  });

  it("is blocked while a ride is in progress, for riders and drivers alike", async () => {
    const p = await passenger("0712000001"), d = await driver("0722000001", "Dina Driver");
    await call("POST", "/api/rides", p, body); // searching
    expect((await del(p)).statusCode).toBe(409);
    const id = (await call("GET", "/api/rides/current", p)).json().ride.id;
    await call("POST", `/api/driver/rides/${id}/accept`, d);
    expect((await del(d, "driver-pass-1")).statusCode).toBe(409);
    expect((await del(p)).statusCode).toBe(409);
    expect((await call("GET", "/api/auth/me", p)).statusCode).toBe(200); // nothing happened
  });

  it("signs the person out everywhere, stops sign-in, and frees their phone and email", async () => {
    const c = await passenger("0712000001");
    const other = cookieOf(await app.inject({ method: "POST", url: "/api/auth/login", payload: { id: "0712000001", password: PW, role: "passenger" } }));
    const r = await del(c);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ ok: true });
    expect((await call("GET", "/api/auth/me", c)).statusCode).toBe(401);
    expect((await call("GET", "/api/auth/me", other)).statusCode).toBe(401);
    for (const id of ["0712000001", "0712000001@example.com"]) {
      expect((await call("POST", "/api/auth/login", undefined, { id, password: PW, role: "passenger" })).statusCode, id).toBe(401);
    }
    expect((await del(c)).statusCode).toBe(401); // can't delete twice
    const again = await app.inject({ method: "POST", url: "/api/auth/register", payload: { name: "New Person", phone: "0712000001", email: "0712000001@example.com", password: PW } });
    expect(again.statusCode).toBe(201); // the details are free to register again
  });

  it("erases the person's personal data but keeps the other people's records intact", async () => {
    const p = await passenger("0712000001", "Amina Otieno"), other = await passenger("0712000002", "Brian Kamau"), d = await driver("0722000001", "Dina Driver");
    const id = await trip(p, d, false);
    await call("POST", "/api/messages", p, { text: "I am at the gate" });
    await call("POST", "/api/messages", d, { text: "On my way" });
    for (const s of ["arrived", "in_progress", "completed"]) await call("POST", `/api/driver/rides/${id}/status`, d, { status: s });
    await call("POST", `/api/rides/${id}/rating`, p, { stars: 5, tags: ["Smooth ride"], comment: "Lovely" });
    await call("PUT", "/api/sync/places", p, { baseVersion: 0, items: [{ id: "pl-1", kind: "home", name: "Home", address: "Lavington" }] });
    await call("PUT", "/api/sync/places", other, { baseVersion: 0, items: [{ id: "pl-9", kind: "home", name: "Home", address: "Karen" }] });

    expect((await del(p)).statusCode).toBe(200);

    const row = db.prepare("SELECT name, phone, email, password_hash FROM users WHERE id = (SELECT passenger_id FROM rides WHERE id = ?)").get(id) as { name: string; phone: string; email: string | null; password_hash: string };
    expect(row).toMatchObject({ name: "Deleted user", email: null, password_hash: "!" });
    expect(row.phone.startsWith("deleted:")).toBe(true);
    expect(db.prepare("SELECT COUNT(*) AS n FROM user_data WHERE user_id = (SELECT passenger_id FROM rides WHERE id = ?)").get(id)).toMatchObject({ n: 0 });
    expect(db.prepare("SELECT body FROM messages").all()).toEqual([{ body: "On my way" }]); // only the driver's message remains
    expect(db.prepare("SELECT pickup, destination FROM rides WHERE id = ?").get(id)).toEqual({ pickup: "Removed", destination: "Removed" });
    expect(db.prepare("SELECT stars, comment, tags FROM ratings").get()).toEqual({ stars: 5, comment: null, tags: "[]" }); // stars stay, words go

    // The driver's history and average still work, and show the deleted rider anonymously.
    const hist = (await call("GET", "/api/rides/history", d)).json().trips[0];
    expect(hist).toMatchObject({ id, status: "completed", rider: "Deleted user" });
    expect((await call("GET", "/api/driver/ratings", d)).json()).toMatchObject({ count: 1, average: 5 });
    // Other people are untouched.
    expect((await call("GET", "/api/sync/places", other)).json().items).toHaveLength(1);
    expect((await call("GET", "/api/auth/me", other)).json().name).toBe("Brian Kamau");
  });

  it("a deleted driver shows as 'Deleted user' in riders' history and the rider's trip stays", async () => {
    const p = await passenger("0712000001"), d = await driver("0722000001", "Dina Driver");
    await trip(p, d);
    expect((await del(d, "driver-pass-1")).statusCode).toBe(200);
    const t = (await call("GET", "/api/rides/history", p)).json().trips[0];
    expect(t).toMatchObject({ status: "completed", driver: { name: "Deleted user" }, pickup: "Westlands, Nairobi" });
  });

  it("exports nothing for a deleted account (the session is gone)", async () => {
    const c = await passenger("0712000001");
    await del(c);
    expect((await exportData(c)).statusCode).toBe(401);
  });
});
