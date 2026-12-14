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
const call = (method: "GET" | "POST", url: string, cookie?: string, payload?: object) =>
  app.inject({ method, url, payload, headers: cookie ? { cookie } : {} });

async function passenger(phone = "0712000001") {
  const r = await app.inject({ method: "POST", url: "/api/auth/register", payload: { name: "Pat Passenger", phone, password: "passenger-pass" } });
  return cookieOf(r);
}
async function driver(phone = "0722000001", name = "Dina Driver") {
  db.prepare("INSERT INTO users (id, name, phone, email, password_hash, role, created_at) VALUES (?, ?, ?, NULL, ?, 'driver', ?)")
    .run(randomUUID(), name, "+254" + phone.slice(1), await hashPassword("driver-pass-1"), Date.now());
  const r = await app.inject({ method: "POST", url: "/api/auth/login", payload: { id: phone, password: "driver-pass-1", role: "driver" } });
  return cookieOf(r);
}
const body = { pickup: "Westlands, Nairobi", destination: "JKIA Terminal 1A", rideType: "electric", payment: "mpesa" };

describe("requesting a ride", () => {
  it("requires a signed-in passenger", async () => {
    expect((await call("POST", "/api/rides", undefined, body)).statusCode).toBe(401);
    expect((await call("POST", "/api/rides", await driver(), body)).statusCode).toBe(403);
  });

  it("creates a searching ride and returns it as the current ride", async () => {
    const p = await passenger();
    const r = await call("POST", "/api/rides", p, body);
    expect(r.statusCode).toBe(201);
    expect(r.json().ride).toMatchObject({ status: "searching", pickup: "Westlands, Nairobi", rideType: "electric", driver: null });
    expect((await call("GET", "/api/rides/current", p)).json().ride.id).toBe(r.json().ride.id);
  });

  it("validates input and ignores any fare or status the client sends", async () => {
    const p = await passenger();
    for (const bad of [{ ...body, pickup: "" }, { ...body, destination: "x".repeat(300) }, { ...body, rideType: "limo" }, { ...body, payment: "bitcoin" }]) {
      expect((await call("POST", "/api/rides", p, bad)).statusCode).toBe(400);
    }
    const r = await call("POST", "/api/rides", p, { ...body, fare: 1, status: "completed", driver_id: "x" });
    expect(r.json().ride.status).toBe("searching");
    expect(JSON.stringify(r.json())).not.toContain("fare");
  });

  it("allows only one active ride per passenger", async () => {
    const p = await passenger();
    await call("POST", "/api/rides", p, body);
    expect((await call("POST", "/api/rides", p, body)).statusCode).toBe(409);
  });
});

describe("last ride", () => {
  it("reports completed or cancelled once the ride is no longer active, and only to its owner", async () => {
    const a = await passenger("0712000001"), b = await passenger("0712000002"), d = await driver();
    expect((await call("GET", "/api/rides/last", a)).json().ride).toBeNull();
    const id = (await call("POST", "/api/rides", a, body)).json().ride.id;
    await call("POST", `/api/driver/rides/${id}/accept`, d);
    for (const s of ["arrived", "in_progress", "completed"]) await call("POST", `/api/driver/rides/${id}/status`, d, { status: s });
    expect((await call("GET", "/api/rides/current", a)).json().ride).toBeNull();
    expect((await call("GET", "/api/rides/last", a)).json().ride).toMatchObject({ id, status: "completed", driver: { name: "Dina Driver" } });
    expect((await call("GET", "/api/rides/last", b)).json().ride).toBeNull();
    await call("POST", "/api/rides", a, body);
    await call("POST", "/api/rides/current/cancel", a, {});
    expect((await call("GET", "/api/rides/last", a)).json().ride.status).toBe("cancelled");
    expect((await call("GET", "/api/rides/last")).statusCode).toBe(401);
    expect((await call("GET", "/api/rides/last", d)).statusCode).toBe(403);
  });
});

describe("cancelling", () => {
  it("cancels the caller's own searching ride, frees them to book again, and records the reason", async () => {
    const p = await passenger();
    await call("POST", "/api/rides", p, body);
    const c = await call("POST", "/api/rides/current/cancel", p, { reason: "Changed my plans" });
    expect(c.json().ride.status).toBe("cancelled");
    expect((db.prepare("SELECT cancel_reason, cancelled_by FROM rides").get() as { cancel_reason: string; cancelled_by: string })).toMatchObject({ cancel_reason: "Changed my plans", cancelled_by: "passenger" });
    expect((await call("GET", "/api/rides/current", p)).json().ride).toBeNull();
    expect((await call("POST", "/api/rides", p, body)).statusCode).toBe(201);
  });

  it("says so when there is nothing to cancel, and can't touch another passenger's ride", async () => {
    const a = await passenger("0712000001"), b = await passenger("0712000002");
    await call("POST", "/api/rides", a, body);
    expect((await call("POST", "/api/rides/current/cancel", b, {})).statusCode).toBe(404);
    expect((await call("GET", "/api/rides/current", a)).json().ride.status).toBe("searching");
  });

  it("is refused once the trip is under way", async () => {
    const p = await passenger(), d = await driver();
    const id = (await call("POST", "/api/rides", p, body)).json().ride.id;
    await call("POST", `/api/driver/rides/${id}/accept`, d);
    await call("POST", `/api/driver/rides/${id}/status`, d, { status: "arrived" });
    await call("POST", `/api/driver/rides/${id}/status`, d, { status: "in_progress" });
    expect((await call("POST", "/api/rides/current/cancel", p, {})).statusCode).toBe(409);
  });
});

describe("driver side", () => {
  it("is for drivers only and shows no passenger contact details", async () => {
    const p = await passenger(), d = await driver();
    await call("POST", "/api/rides", p, body);
    expect((await call("GET", "/api/driver/requests", p)).statusCode).toBe(403);
    expect((await call("GET", "/api/driver/requests")).statusCode).toBe(401);
    const list = await call("GET", "/api/driver/requests", d);
    expect(list.json().requests).toHaveLength(1);
    expect(JSON.stringify(list.json())).not.toMatch(/712000001|passenger_id|phone/);
  });

  it("lets exactly one driver accept a request, and the passenger sees who", async () => {
    const p = await passenger(), d1 = await driver("0722000001", "Dina Driver"), d2 = await driver("0722000002", "Evan Driver");
    const id = (await call("POST", "/api/rides", p, body)).json().ride.id;
    expect((await call("POST", `/api/driver/rides/${id}/accept`, d1)).json().ride.status).toBe("accepted");
    expect((await call("POST", `/api/driver/rides/${id}/accept`, d2)).statusCode).toBe(409);
    expect((await call("GET", "/api/rides/current", p)).json().ride.driver).toEqual({ name: "Dina Driver" });
    expect((await call("GET", "/api/driver/requests", d2)).json().requests).toHaveLength(0);
  });

  it("walks the trip through arrived, in_progress and completed in order, and only for the assigned driver", async () => {
    const p = await passenger(), d = await driver(), other = await driver("0722000002", "Evan Driver");
    const id = (await call("POST", "/api/rides", p, body)).json().ride.id;
    await call("POST", `/api/driver/rides/${id}/accept`, d);
    const step = (c: string, status: string) => call("POST", `/api/driver/rides/${id}/status`, c, { status });
    expect((await step(d, "completed")).statusCode).toBe(409); // can't skip steps
    expect((await step(other, "arrived")).statusCode).toBe(409); // not their ride
    expect((await step(d, "bogus")).statusCode).toBe(400);
    expect((await step(d, "arrived")).json().ride.status).toBe("arrived");
    expect((await step(d, "in_progress")).json().ride.status).toBe("in_progress");
    expect((await step(d, "completed")).json().ride.status).toBe("completed");
    expect((await call("GET", "/api/driver/rides/current", d)).json().ride).toBeNull();
    expect((await call("GET", "/api/rides/current", p)).json().ride).toBeNull();
  });

  it("won't let a driver hold two rides at once", async () => {
    const p1 = await passenger("0712000001"), p2 = await passenger("0712000002"), d = await driver();
    const a = (await call("POST", "/api/rides", p1, body)).json().ride.id;
    const b = (await call("POST", "/api/rides", p2, body)).json().ride.id;
    expect((await call("POST", `/api/driver/rides/${a}/accept`, d)).statusCode).toBe(200);
    expect((await call("POST", `/api/driver/rides/${b}/accept`, d)).statusCode).toBe(409);
  });

  it("can't accept a cancelled request", async () => {
    const p = await passenger(), d = await driver();
    const id = (await call("POST", "/api/rides", p, body)).json().ride.id;
    await call("POST", "/api/rides/current/cancel", p, {});
    expect((await call("POST", `/api/driver/rides/${id}/accept`, d)).statusCode).toBe(409);
  });
});
