import { useSyncExternalStore } from "react";
import { formatPhone, normalizePhone } from "../lib/phone";
export { formatPhone, normalizePhone };

/**
 * Trusted contacts — kept in localStorage on this device and cleared on sign-out. When a sync service is connected and
 * someone is signed in, the list is also kept in step with their account (see src/sync). Without a sync service nothing
 * leaves the device. Elego does NOT notify these people: the screen only lets you call them yourself.
 */
export interface TrustedContact { id: string; name: string; phone: string }

export const KEY = "elego.safety.contacts.v1";
export const MAX_CONTACTS = 5;
export const MAX_NAME = 40;

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");

export function sanitize(raw: unknown): TrustedContact[] {
  if (!Array.isArray(raw)) return [];
  const out: TrustedContact[] = [];
  for (const c of raw.slice(0, MAX_CONTACTS)) {
    const id = clean(c?.id, 40), name = clean(c?.name, MAX_NAME), phone = typeof c?.phone === "string" ? normalizePhone(c.phone) : null;
    if (id && name && phone && !out.some((o) => o.id === id || o.phone === phone)) out.push({ id, name, phone });
  }
  return out;
}
function load(): TrustedContact[] {
  try { return sanitize(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { return []; }
}

let cache: TrustedContact[] | null = null;
export type ChangeOrigin = "local" | "remote" | "clear";
const subs = new Set<() => void>();
const listeners = new Set<(origin: ChangeOrigin) => void>();
const get = () => (cache ??= load());
function commit(next: TrustedContact[], origin: ChangeOrigin = "local") {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable: session only */ }
  subs.forEach((f) => f());
  listeners.forEach((f) => f(origin));
}

export type ContactErrors = { name?: string; phone?: string };
export function validateContact(input: { name: string; phone: string }, existing: TrustedContact[]): ContactErrors {
  const errs: ContactErrors = {};
  if (!clean(input.name, MAX_NAME + 1)) errs.name = "Enter a name";
  else if (input.name.trim().length > MAX_NAME) errs.name = `Keep it under ${MAX_NAME} characters`;
  const phone = normalizePhone(input.phone);
  if (!phone) errs.phone = "Enter a valid Kenyan mobile number";
  else if (existing.some((c) => c.phone === phone)) errs.phone = "That number is already added";
  return errs;
}

export type AddResult = { ok: true; contact: TrustedContact } | { ok: false; error: string };
export const contacts = {
  list: get,
  add(input: { name: string; phone: string }): AddResult {
    const cur = get();
    if (cur.length >= MAX_CONTACTS) return { ok: false, error: `You can add up to ${MAX_CONTACTS} contacts.` };
    if (Object.keys(validateContact(input, cur)).length) return { ok: false, error: "Check the details and try again." };
    const contact: TrustedContact = { id: `tc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, name: clean(input.name, MAX_NAME), phone: normalizePhone(input.phone)! };
    commit([...cur, contact]);
    return { ok: true, contact };
  },
  remove(id: string) { commit(get().filter((c) => c.id !== id)); },
  /** Used on sign-out so personal contacts don't linger on a shared device. */
  clear() { cache = []; try { localStorage.removeItem(KEY); } catch { /* ignore */ } subs.forEach((f) => f()); listeners.forEach((f) => f("clear")); },
  /** Adopt a list that came from the server (re-validated here). Not treated as a user edit, so it is never pushed back. */
  replaceAll(raw: unknown) { commit(sanitize(raw), "remote"); },
  /** Subscribe to changes with their origin (used by sync). */
  onChange(fn: (origin: ChangeOrigin) => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  /** Test hook: forget the in-memory cache so the next read re-parses storage. */
  _reset() { cache = null; subs.forEach((f) => f()); },
};

export function useTrustedContacts(): TrustedContact[] {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, get, get);
}
