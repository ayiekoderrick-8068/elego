import { useSyncExternalStore } from "react";

/**
 * Saved places — kept in localStorage on this device and cleared on sign-out. When a sync service is connected and someone
 * is signed in, the list is also kept in step with their account (see src/sync): local-first, so it works offline.
 * Without a sync service nothing leaves the device. Addresses are free text: no geocoding or map pin yet.
 * Location data is personal; the server returns it only to its owner.
 */
export type PlaceKind = "home" | "work" | "other";
export interface SavedPlace { id: string; kind: PlaceKind; name: string; address: string }

export const KEY = "elego.places.v1";
export const MAX_PLACES = 20;
export const MAX_NAME = 40;
export const MAX_ADDRESS = 120;
const KINDS: PlaceKind[] = ["home", "work", "other"];

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Validate whatever is in storage — never trust it. */
export function sanitize(raw: unknown): SavedPlace[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedPlace[] = [];
  for (const p of raw.slice(0, MAX_PLACES)) {
    const kind = KINDS.includes(p?.kind) ? (p.kind as PlaceKind) : null;
    const id = clean(p?.id, 40), name = clean(p?.name, MAX_NAME), address = clean(p?.address, MAX_ADDRESS);
    if (kind && id && name && address && !out.some((o) => o.id === id)) out.push({ id, kind, name, address });
  }
  return out;
}
function load(): SavedPlace[] {
  try { return sanitize(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { return []; }
}

let cache: SavedPlace[] | null = null;
export type ChangeOrigin = "local" | "remote" | "clear";
const subs = new Set<() => void>();
const listeners = new Set<(origin: ChangeOrigin) => void>();
const get = () => (cache ??= load());
function commit(next: SavedPlace[], origin: ChangeOrigin = "local") {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable: session only */ }
  subs.forEach((f) => f());
  listeners.forEach((f) => f(origin));
}

export type PlaceInput = { kind: PlaceKind; name: string; address: string };
export type SaveResult = { ok: true; place: SavedPlace } | { ok: false; error: string };

export function validatePlace(input: PlaceInput, existing: SavedPlace[], editingId?: string): { name?: string; address?: string; kind?: string } {
  const errs: { name?: string; address?: string; kind?: string } = {};
  if (!clean(input.name, MAX_NAME + 1)) errs.name = "Enter a name";
  else if (input.name.trim().length > MAX_NAME) errs.name = `Keep it under ${MAX_NAME} characters`;
  if (clean(input.address, MAX_ADDRESS + 1).length < 3) errs.address = "Enter an address";
  else if (input.address.trim().length > MAX_ADDRESS) errs.address = `Keep it under ${MAX_ADDRESS} characters`;
  if (input.kind !== "other" && existing.some((p) => p.kind === input.kind && p.id !== editingId)) errs.kind = `You already have a ${input.kind} place`;
  return errs;
}

export const places = {
  list: get,
  add(input: PlaceInput): SaveResult {
    const cur = get();
    if (cur.length >= MAX_PLACES) return { ok: false, error: `You can save up to ${MAX_PLACES} places.` };
    if (Object.keys(validatePlace(input, cur)).length) return { ok: false, error: "Check the details and try again." };
    const place: SavedPlace = { id: `pl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, kind: input.kind, name: clean(input.name, MAX_NAME), address: clean(input.address, MAX_ADDRESS) };
    commit([...cur, place]);
    return { ok: true, place };
  },
  update(id: string, input: PlaceInput): SaveResult {
    const cur = get();
    if (!cur.some((p) => p.id === id)) return { ok: false, error: "That place no longer exists." };
    if (Object.keys(validatePlace(input, cur, id)).length) return { ok: false, error: "Check the details and try again." };
    const place: SavedPlace = { id, kind: input.kind, name: clean(input.name, MAX_NAME), address: clean(input.address, MAX_ADDRESS) };
    commit(cur.map((p) => (p.id === id ? place : p)));
    return { ok: true, place };
  },
  remove(id: string) { commit(get().filter((p) => p.id !== id)); },
  /** Used on sign-out so personal locations don't linger on a shared device. */
  clear() { cache = []; try { localStorage.removeItem(KEY); } catch { /* ignore */ } subs.forEach((f) => f()); listeners.forEach((f) => f("clear")); },
  /** Adopt a list that came from the server (re-validated here). Not treated as a user edit, so it is never pushed back. */
  replaceAll(raw: unknown) { commit(sanitize(raw), "remote"); },
  /** Subscribe to changes with their origin (used by sync). */
  onChange(fn: (origin: ChangeOrigin) => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  /** Test hook: forget the in-memory cache so the next read re-parses storage. */
  _reset() { cache = null; subs.forEach((f) => f()); },
};

export function useSavedPlaces(): SavedPlace[] {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, get, get);
}
