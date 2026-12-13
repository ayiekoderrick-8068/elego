import { useSyncExternalStore } from "react";
import { formatPhone, normalizePhone } from "../lib/phone";
export { formatPhone, normalizePhone };

/**
 * Trusted contacts — stored ON THIS DEVICE only (localStorage). There is no account/sync backend, so contacts are not
 * shared across devices, are never sent anywhere, and are cleared on sign-out. Elego does NOT notify these people:
 * the screen only lets you call them yourself.
 */
export interface TrustedContact { id: string; name: string; phone: string }

export const KEY = "elego.safety.contacts.v1";
export const MAX_CONTACTS = 5;
export const MAX_NAME = 40;

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");

function load(): TrustedContact[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    const out: TrustedContact[] = [];
    for (const c of raw.slice(0, MAX_CONTACTS)) {
      const id = clean(c?.id, 40), name = clean(c?.name, MAX_NAME), phone = typeof c?.phone === "string" ? normalizePhone(c.phone) : null;
      if (id && name && phone && !out.some((o) => o.id === id || o.phone === phone)) out.push({ id, name, phone });
    }
    return out;
  } catch { return []; }
}

let cache: TrustedContact[] | null = null;
const subs = new Set<() => void>();
const get = () => (cache ??= load());
function commit(next: TrustedContact[]) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable: session only */ }
  subs.forEach((f) => f());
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
  clear() { cache = []; try { localStorage.removeItem(KEY); } catch { /* ignore */ } subs.forEach((f) => f()); },
  /** Test hook: forget the in-memory cache so the next read re-parses storage. */
  _reset() { cache = null; subs.forEach((f) => f()); },
};

export function useTrustedContacts(): TrustedContact[] {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, get, get);
}
