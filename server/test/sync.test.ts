import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { openDb, type Db } from "../src/db.js";

let db: Db;
let app: ReturnType<typeof buildApp>;
const build = (limits = {}) => buildApp({ db, limits: { login: 1000, register: 1000, sync: 1000, ...limits } });
beforeEach(async () => { db = openDb(":memory:"); app = build(); await app.ready(); });
afterEach(async () => { await app.close(); });

const cookieOf = (res: { cookies: { name: string; value: string }[] }) => `elego_sid=${res.cookies.find((c) => c.name === "elego_sid")!.value}`;
async function user(phone: string) {
  return cookieOf(await app.inject({ method: "POST", url: "/api/auth/register", payload: { name: "Pat Passenger", phone, password: "passenger-pass" } }));
}
const get = (c: string | undefined, key: string) => app.inject({ method: "GET", url: `/api/sync/${key}`, headers: c ? { cookie: c } : {} });
const put = (c: string | undefined, key: string, payload: unknown) => app.inject({ method: "PUT", url: `/api/sync/${key}`, payload: payload as object, headers: c ? { cookie: c } : {} });

const home = { id: "pl-1", kind: "home", name: "Home", address: "Lavington, Nairobi" };
const work = { id: "pl-2", kind: "work", name: "Work", address: "Westlands, Nairobi" };
const cafe = { id: "pl-3", kind: "other", name: "Cafe", address: "Kilimani, Nairobi" };

describe("synced lists", () => {
  it("requires sign-in and knows only its lists", async () => {
    expect((await get(undefined, "places")).statusCode).toBe(401);
    expect((await put(undefined, "places", { baseVersion: 0, items: [] })).statusCode).toBe(401);
    const c = await user("0712000001");
    expect((await get(c, "secrets")).statusCode).toBe(404);
    expect((await put(c, "secrets", { baseVersion: 0, items: [] })).statusCode).toBe(404);
  });

  it("starts empty at version 0, then saves and returns the list with an incremented version", async () => {
    const c = await user("0712000001");
    expect((await get(c, "places")).json()).toMatchObject({ version: 0, items: [] });
    const a = await put(c, "places", { baseVersion: 0, items: [home, work] });
    expect(a.statusCode).toBe(200);
    expect(a.json()).toMatchObject({ version: 1, items: [home, work] });
    const b = await put(c, "places", { baseVersion: 1, items: [home, work, cafe] });
    expect(b.json().version).toBe(2);
    expect((await get(c, "places")).json()).toMatchObject({ version: 2, items: [home, work, cafe] });
  });

  it("refuses a stale write and hands back the current list instead of overwriting it", async () => {
    const c = await user("0712000001");
    await put(c, "places", { baseVersion: 0, items: [home] });
    await put(c, "places", { baseVersion: 1, items: [home, work] }); // "another device" got to v2
    const stale = await put(c, "places", { baseVersion: 1, items: [home, cafe] });
    expect(stale.statusCode).toBe(409);
    expect(stale.json()).toMatchObject({ version: 2, items: [home, work] });
    expect((await get(c, "places")).json().items).toEqual([home, work]); // unchanged
    expect((await put(c, "places", { baseVersion: 0, items: [cafe] })).statusCode).toBe(409); // can't "start over" either
  });

  it("keeps each account's data private to it", async () => {
    const a = await user("0712000001"), b = await user("0712000002");
    await put(a, "places", { baseVersion: 0, items: [home] });
    expect((await get(b, "places")).json()).toMatchObject({ version: 0, items: [] });
    expect((await put(b, "places", { baseVersion: 0, items: [cafe] })).json().version).toBe(1);
    expect((await get(a, "places")).json().items).toEqual([home]);
    expect((await get(a, "places")).json().owner).not.toBe((await get(b, "places")).json().owner);
  });

  it("ignores any user id the client tries to supply", async () => {
    const a = await user("0712000001"), b = await user("0712000002");
    const bOwner = (await get(b, "places")).json().owner;
    await put(a, "places", { baseVersion: 0, items: [home], userId: bOwner, user_id: bOwner });
    expect((await get(b, "places")).json().items).toEqual([]);
  });

  it("validates places strictly and normalises them", async () => {
    const c = await user("0712000001");
    const bad = [
      "nope", { baseVersion: 0 }, { items: [] }, { baseVersion: -1, items: [] }, { baseVersion: "0", items: [] },
      { baseVersion: 0, items: [{ ...home, kind: "castle" }] },
      { baseVersion: 0, items: [{ ...home, name: "  " }] },
      { baseVersion: 0, items: [{ ...home, address: "ab" }] },
      { baseVersion: 0, items: [{ ...home, id: "has spaces!" }] },
      { baseVersion: 0, items: [home, { ...work, id: "pl-9", kind: "home" }] }, // two homes
      { baseVersion: 0, items: [home, { ...work, id: "pl-1" }] }, // duplicate id
      { baseVersion: 0, items: Array.from({ length: 21 }, (_, i) => ({ ...cafe, id: `p-${i}` })) },
    ];
    for (const b of bad) {
      const code = (await put(c, "places", b)).statusCode;
      if (b === "nope") expect(code).toBeGreaterThanOrEqual(400); // not JSON: rejected before validation
      else expect(code, JSON.stringify(b).slice(0, 60)).toBe(400);
    }
    const ok = await put(c, "places", { baseVersion: 0, items: [{ ...home, name: "  My   home ", address: "x".repeat(300) + "yz", evil: "<script>" }] });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().items[0]).toEqual({ id: "pl-1", kind: "home", name: "My home", address: "x".repeat(120) });
    expect((await get(c, "places")).json().version).toBe(1); // none of the bad writes bumped it
  });

  it("validates contacts: normalised Kenyan numbers, no duplicates, max 5", async () => {
    const c = await user("0712000001");
    const a = { id: "tc-1", name: "Mum", phone: "0722 000 111" }, b = { id: "tc-2", name: "Dad", phone: "+254733000222" };
    const ok = await put(c, "contacts", { baseVersion: 0, items: [a, b] });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().items.map((x: { phone: string }) => x.phone)).toEqual(["+254722000111", "+254733000222"]);
    for (const bad of [
      [{ ...a, phone: "12345" }], [a, { ...b, phone: "0722000111" }], [a, { ...b, id: "tc-1" }], [{ ...a, name: "" }],
      Array.from({ length: 6 }, (_, i) => ({ id: `t-${i}`, name: "N", phone: `07220001${10 + i}` })),
    ]) expect((await put(c, "contacts", { baseVersion: 1, items: bad })).statusCode).toBe(400);
  });

  it("rate-limits writes", async () => {
    await app.close();
    app = build({ sync: 2 });
    await app.ready();
    const c = await user("0712000001");
    const codes: number[] = [];
    for (let i = 0; i < 4; i++) codes.push((await put(c, "places", { baseVersion: i, items: [] })).statusCode);
    expect(codes.slice(0, 2)).toEqual([200, 200]);
    expect(codes.slice(2)).toEqual([429, 429]);
  });
});
