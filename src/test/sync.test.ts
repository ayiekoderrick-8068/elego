import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OWNER_KEY, startSync, type ChangeOrigin, type Syncable } from "../sync/manager";
import type { PullResult, PushResult, SyncKey, SyncService } from "../sync/service";
import { places } from "../places/store";
import { contacts } from "../safety/contacts";

/* ---- fakes ---- */
function fakeStore(key: SyncKey, initial: unknown[] = []) {
  let items = initial;
  const ls = new Set<(o: ChangeOrigin) => void>();
  const emit = (o: ChangeOrigin) => ls.forEach((f) => f(o));
  const s: Syncable & { edit(next: unknown[]): void } = {
    key, get: () => items,
    replaceAll(next) { items = next as unknown[]; emit("remote"); },
    clear() { items = []; emit("clear"); },
    onChange(fn) { ls.add(fn); return () => { ls.delete(fn); }; },
    edit(next) { items = next; emit("local"); },
  };
  return s;
}
function fakeServer(owner = "u1") {
  const data: Record<SyncKey, { version: number; items: unknown[] }> = { places: { version: 0, items: [] }, contacts: { version: 0, items: [] } };
  const calls = { pull: 0, push: [] as { key: SyncKey; base: number; items: unknown[] }[] };
  let down = 0;
  const svc: SyncService = {
    async pull(key): Promise<PullResult> {
      calls.pull++;
      if (down > 0) { down--; return { status: "failed", message: "offline" }; }
      return { status: "ok", owner, ...data[key] };
    },
    async push(key, base, items): Promise<PushResult> {
      calls.push.push({ key, base, items });
      if (down > 0) { down--; return { status: "failed", message: "offline" }; }
      if (base !== data[key].version) return { status: "conflict", owner, ...data[key] };
      data[key] = { version: base + 1, items };
      return { status: "ok", owner, ...data[key] };
    },
  };
  return { svc, data, calls, goOffline: (n = 1) => { down = n; } };
}
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }; };
const home = { id: "p1", kind: "home", name: "Home", address: "Lavington" };
const work = { id: "p2", kind: "work", name: "Work", address: "Westlands" };
const cafe = { id: "p3", kind: "other", name: "Cafe", address: "Kilimani" };
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("sync manager", () => {
  it("uploads what this device already has when the server has never seen a list", async () => {
    const server = fakeServer(), store = fakeStore("places", [home]);
    const stop = startSync(server.svc, [store], { storage: mem() });
    await vi.advanceTimersByTimeAsync(10);
    expect(server.calls.push).toHaveLength(1);
    expect(server.calls.push[0]).toMatchObject({ key: "places", base: 0, items: [home] });
    expect(server.data.places).toMatchObject({ version: 1, items: [home] });
    expect(store.get()).toEqual([home]);
    stop();
  });

  it("adopts the server's list when it has one, and doesn't push it back", async () => {
    const server = fakeServer(), store = fakeStore("places", [cafe]);
    server.data.places = { version: 3, items: [home, work] };
    const stop = startSync(server.svc, [store], { storage: mem() });
    await vi.advanceTimersByTimeAsync(2000);
    expect(store.get()).toEqual([home, work]);
    expect(server.calls.push).toHaveLength(0);
    stop();
  });

  it("pushes local edits after a short pause, each based on the latest version", async () => {
    const server = fakeServer(), store = fakeStore("places");
    const stop = startSync(server.svc, [store], { storage: mem(), debounceMs: 800 });
    await settle();
    store.edit([home]);
    store.edit([home, work]); // two quick edits become one push
    await vi.advanceTimersByTimeAsync(799);
    expect(server.calls.push).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(5);
    expect(server.calls.push).toHaveLength(1);
    expect(server.data.places).toMatchObject({ version: 1, items: [home, work] });
    store.edit([home, work, cafe]);
    await vi.advanceTimersByTimeAsync(900);
    expect(server.calls.push[1]).toMatchObject({ base: 1 });
    expect(server.data.places.version).toBe(2);
    stop();
  });

  it("when another device got there first, adopts the server's list instead of overwriting it", async () => {
    const server = fakeServer(), store = fakeStore("places", []);
    const onConflict = vi.fn();
    const stop = startSync(server.svc, [store], { storage: mem(), onConflict });
    await settle();
    server.data.places = { version: 4, items: [home, work] }; // another device saved meanwhile
    store.edit([cafe]);
    await vi.advanceTimersByTimeAsync(900);
    expect(store.get()).toEqual([home, work]);
    expect(server.data.places.items).toEqual([home, work]);
    expect(onConflict).toHaveBeenCalledWith("places");
    expect(server.calls.push).toHaveLength(1); // no retry loop
    stop();
  });

  it("never pushes a clear or a server-originated change (signing out can't wipe the server copy)", async () => {
    const server = fakeServer(), store = fakeStore("places", [home]);
    server.data.places = { version: 1, items: [home] };
    const stop = startSync(server.svc, [store], { storage: mem() });
    await vi.advanceTimersByTimeAsync(1000);
    store.clear();
    store.replaceAll([work]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.calls.push).toHaveLength(0);
    expect(server.data.places.items).toEqual([home]);
    stop();
  });

  it("keeps an edit made while offline and saves it when the network is back", async () => {
    const server = fakeServer(), store = fakeStore("places");
    const stop = startSync(server.svc, [store], { storage: mem(), retryMs: 15_000 });
    await settle();
    server.goOffline(1);
    store.edit([home]);
    await vi.advanceTimersByTimeAsync(900);
    expect(server.data.places.version).toBe(0);
    expect(store.get()).toEqual([home]); // not lost
    await vi.advanceTimersByTimeAsync(15_100);
    expect(server.data.places).toMatchObject({ version: 1, items: [home] });
    stop();
  });

  it("retries the first sync if the server can't be reached at start", async () => {
    const server = fakeServer(), store = fakeStore("places", [home]);
    server.goOffline(1);
    const stop = startSync(server.svc, [store], { storage: mem(), retryMs: 15_000 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(server.data.places.version).toBe(0);
    await vi.advanceTimersByTimeAsync(16_000);
    expect(server.data.places).toMatchObject({ version: 1, items: [home] });
    stop();
  });

  it("clears another account's leftover lists instead of uploading them to this account", async () => {
    const server = fakeServer("userB"), store = fakeStore("places", [home]), storage = mem();
    storage.setItem(OWNER_KEY, "userA");
    const stop = startSync(server.svc, [store], { storage });
    await vi.advanceTimersByTimeAsync(2000);
    expect(store.get()).toEqual([]);
    expect(server.calls.push).toHaveLength(0);
    expect(server.data.places.items).toEqual([]);
    expect(storage.m.get(OWNER_KEY)).toBe("userB");
    stop();
  });

  it("keeps local lists when the same account is signed in again", async () => {
    const server = fakeServer("userA"), store = fakeStore("places", [home]), storage = mem();
    storage.setItem(OWNER_KEY, "userA");
    const stop = startSync(server.svc, [store], { storage });
    await vi.advanceTimersByTimeAsync(2000);
    expect(server.data.places.items).toEqual([home]);
    stop();
  });

  it("syncs several lists independently", async () => {
    const server = fakeServer(), p = fakeStore("places", [home]), c = fakeStore("contacts", [{ id: "tc-1", name: "Mum", phone: "+254722000111" }]);
    const stop = startSync(server.svc, [p, c], { storage: mem() });
    await vi.advanceTimersByTimeAsync(2000);
    expect(server.data.places.version).toBe(1);
    expect(server.data.contacts.version).toBe(1);
    stop();
  });

  it("stops completely when stopped (no pushes after sign-out)", async () => {
    const server = fakeServer(), store = fakeStore("places");
    const stop = startSync(server.svc, [store], { storage: mem() });
    await settle();
    store.edit([home]);
    stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.calls.push).toHaveLength(0);
  });

  it("an edit made while a save is in flight is saved too", async () => {
    const server = fakeServer(), store = fakeStore("places");
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const realPush = server.svc.push.bind(server.svc);
    let first = true;
    server.svc.push = async (k, b, i) => { if (first) { first = false; await gate; } return realPush(k, b, i); };
    const stop = startSync(server.svc, [store], { storage: mem() });
    await settle();
    store.edit([home]);
    await vi.advanceTimersByTimeAsync(900); // first push starts and waits
    store.edit([home, work]);
    release();
    await vi.advanceTimersByTimeAsync(2000);
    expect(server.data.places.items).toEqual([home, work]);
    stop();
  });
});

describe("stores report where a change came from", () => {
  beforeEach(() => { vi.useRealTimers(); localStorage.clear(); places._reset(); contacts._reset(); });
  it("user edits are local; server lists are remote (and re-validated); sign-out is a clear", () => {
    const seen: ChangeOrigin[] = [];
    const off = places.onChange((o) => seen.push(o));
    places.add({ kind: "other", name: "Cafe", address: "Kilimani" });
    places.replaceAll([{ id: "x1", kind: "home", name: "Home", address: "Lavington" }, { id: "bad", kind: "castle", name: "N", address: "A" }, "junk"]);
    expect(places.list()).toEqual([{ id: "x1", kind: "home", name: "Home", address: "Lavington" }]);
    places.clear();
    off();
    expect(seen).toEqual(["local", "remote", "clear"]);
  });
  it("contacts normalise numbers from the server and drop invalid ones", () => {
    const seen: ChangeOrigin[] = [];
    const off = contacts.onChange((o) => seen.push(o));
    contacts.replaceAll([{ id: "a", name: "Mum", phone: "0722 000 111" }, { id: "b", name: "Bad", phone: "123" }]);
    expect(contacts.list()).toEqual([{ id: "a", name: "Mum", phone: "+254722000111" }]);
    contacts.add({ name: "Dad", phone: "0733000222" });
    off();
    expect(seen).toEqual(["remote", "local"]);
  });
});
