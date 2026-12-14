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

async function completedRide(p: string, d: string) {
  const id = (await call("POST", "/api/rides", p, body)).json().ride.id;
  await call("POST", `/api/driver/rides/${id}/accept`, d);
  for (const s of ["arrived", "in_progress", "completed"]) await call("POST", `/api/driver/rides/${id}/status`, d, { status: s });
  return id as string;
}

describe("trip history", () => {
  it("requires sign-in", async () => {
    expect((await call("GET", "/api/rides/history")).statusCode).toBe(401);
  });

  it("lists a passenger's finished rides, newest first, and never active ones or other people's", async () => {
    const a = await passenger("0712000001"), b = await passenger("0712000002"), d = await driver("0722000001", "Dina Driver");
    const first = await completedRide(a, d);
    await call("POST", "/api/rides", a, body);
    await call("POST", "/api/rides/current/cancel", a, { reason: "x" });
    await call("POST", "/api/rides", a, body); // still searching: must not appear
    const trips = (await call("GET", "/api/rides/history", a)).json().trips;
    expect(trips.map((t: { status: string }) => t.status)).toEqual(["cancelled", "completed"]);
    expect(trips[1]).toMatchObject({ id: first, driver: { name: "Dina Driver" }, pickup: "Westlands, Nairobi" });
    expect((await call("GET", "/api/rides/history", b)).json().trips).toEqual([]);
  });

  it("lists a driver's rides with the rider's first name only, and no contact details", async () => {
    const p = await passenger("0712000001", "Amina Otieno Wanjiru"), d = await driver("0722000001", "Dina Driver"), other = await driver("0722000002", "Evan Driver");
    await completedRide(p, d);
    const res = await call("GET", "/api/rides/history", d);
    const trips = res.json().trips;
    expect(trips).toHaveLength(1);
    expect(trips[0].rider).toBe("Amina");
    expect(JSON.stringify(res.json())).not.toMatch(/Otieno|Wanjiru|712000001|phone|passenger_id/);
    expect((await call("GET", "/api/rides/history", other)).json().trips).toEqual([]);
  });

  it("shows a cancelled ride to the driver only if they had accepted it", async () => {
    const p = await passenger("0712000001"), d = await driver("0722000001", "Dina Driver");
    await call("POST", "/api/rides", p, body);
    await call("POST", "/api/rides/current/cancel", p, {});
    expect((await call("GET", "/api/rides/history", d)).json().trips).toEqual([]);
    const id = (await call("POST", "/api/rides", p, body)).json().ride.id;
    await call("POST", `/api/driver/rides/${id}/accept`, d);
    await call("POST", "/api/rides/current/cancel", p, {});
    expect((await call("GET", "/api/rides/history", d)).json().trips[0]).toMatchObject({ status: "cancelled", rider: "Pat" });
  });

  it("carries no fare", async () => {
    const p = await passenger("0712000001"), d = await driver("0722000001", "Dina Driver");
    await completedRide(p, d);
    expect(JSON.stringify((await call("GET", "/api/rides/history", p)).json())).not.toMatch(/fare|price|amount/i);
  });
});
