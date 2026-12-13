import { useSyncExternalStore } from "react";
import { normalizePhone } from "../lib/phone";

/**
 * Payment preferences — stored ON THIS DEVICE only (localStorage): which method is the default for rides and which
 * M-Pesa numbers you've saved to pre-fill forms. Elego has no payment provider, so nothing here is verified or linked
 * to an account, and NO card data of any kind is ever collected or stored. Cleared on sign-out.
 */
export type DefaultMethod = "mpesa" | "wallet" | "cash";
export interface SavedNumber { id: string; phone: string }
export interface PaymentPrefs { defaultMethod: DefaultMethod | null; numbers: SavedNumber[] }

export const KEY = "elego.payments.v1";
export const MAX_NUMBERS = 3;
const METHODS: DefaultMethod[] = ["mpesa", "wallet", "cash"];
const EMPTY: PaymentPrefs = { defaultMethod: null, numbers: [] };

function load(): PaymentPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!raw || typeof raw !== "object") return EMPTY;
    const defaultMethod = METHODS.includes(raw.defaultMethod) ? (raw.defaultMethod as DefaultMethod) : null;
    const numbers: SavedNumber[] = [];
    for (const n of Array.isArray(raw.numbers) ? raw.numbers.slice(0, MAX_NUMBERS) : []) {
      const phone = typeof n?.phone === "string" ? normalizePhone(n.phone) : null;
      const id = typeof n?.id === "string" ? n.id.slice(0, 40) : "";
      if (phone && id && !numbers.some((o) => o.id === id || o.phone === phone)) numbers.push({ id, phone });
    }
    return { defaultMethod, numbers };
  } catch { return EMPTY; }
}

let cache: PaymentPrefs | null = null;
const subs = new Set<() => void>();
const get = () => (cache ??= load());
function commit(next: PaymentPrefs) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable: session only */ }
  subs.forEach((f) => f());
}

export function validateNumber(input: string, existing: SavedNumber[]): string | undefined {
  const phone = normalizePhone(input);
  if (!phone) return "Enter a valid Safaricom number, e.g. 0712 345 678";
  if (existing.some((n) => n.phone === phone)) return "That number is already saved";
  return undefined;
}

export type AddNumberResult = { ok: true } | { ok: false; error: string };
export const paymentPrefs = {
  get,
  setDefault(m: DefaultMethod | null) { commit({ ...get(), defaultMethod: m }); },
  addNumber(input: string): AddNumberResult {
    const cur = get();
    if (cur.numbers.length >= MAX_NUMBERS) return { ok: false, error: `You can save up to ${MAX_NUMBERS} numbers.` };
    const err = validateNumber(input, cur.numbers);
    if (err) return { ok: false, error: err };
    commit({ ...cur, numbers: [...cur.numbers, { id: `pn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, phone: normalizePhone(input)! }] });
    return { ok: true };
  },
  removeNumber(id: string) { const cur = get(); commit({ ...cur, numbers: cur.numbers.filter((n) => n.id !== id) }); },
  /** Used on sign-out so payment details don't linger on a shared device. */
  clear() { cache = EMPTY; try { localStorage.removeItem(KEY); } catch { /* ignore */ } subs.forEach((f) => f()); },
  /** Test hook: forget the in-memory cache so the next read re-parses storage. */
  _reset() { cache = null; subs.forEach((f) => f()); },
};

export function usePaymentPrefs(): PaymentPrefs {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, get, get);
}
