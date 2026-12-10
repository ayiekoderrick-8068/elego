import type { SampleTrip } from "../demo/sample";

export type StatusFilter = "all" | "completed" | "cancelled";
export type PeriodFilter = "any" | "7" | "30";
export const PAYMENTS = ["M-Pesa", "Wallet", "Card", "Cash"] as const;
export type PaymentFilter = "any" | (typeof PAYMENTS)[number];
export interface TripFilters { status: StatusFilter; period: PeriodFilter; pay: PaymentFilter; q: string }
export const DEFAULT_FILTERS: TripFilters = { status: "all", period: "any", pay: "any", q: "" };

const oneOf = <T extends string>(v: string | null, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);

/** Parse filters from URL params, ignoring anything unrecognised (never trust the URL). */
export function parseFilters(p: URLSearchParams): TripFilters {
  return {
    status: oneOf(p.get("status"), ["all", "completed", "cancelled"], "all"),
    period: oneOf(p.get("period"), ["any", "7", "30"], "any"),
    pay: oneOf(p.get("pay"), ["any", ...PAYMENTS], "any"),
    q: (p.get("q") ?? "").slice(0, 60),
  };
}
/** Only non-default values go in the URL. */
export function serializeFilters(f: TripFilters): Record<string, string> {
  const out: Record<string, string> = {};
  (Object.keys(DEFAULT_FILTERS) as (keyof TripFilters)[]).forEach((k) => { if (f[k] !== DEFAULT_FILTERS[k]) out[k] = f[k]; });
  return out;
}
/** Number of active filters in the advanced panel (period + payment); status and search are shown inline. */
export const advancedCount = (f: TripFilters) => (f.period !== "any" ? 1 : 0) + (f.pay !== "any" ? 1 : 0);
export const isFiltered = (f: TripFilters) => (Object.keys(DEFAULT_FILTERS) as (keyof TripFilters)[]).some((k) => f[k] !== DEFAULT_FILTERS[k]);

export function applyFilters(trips: SampleTrip[], f: TripFilters): SampleTrip[] {
  const q = f.q.trim().toLowerCase();
  return trips.filter((t) =>
    (f.status === "all" || t.status === f.status) &&
    (f.period === "any" || t.daysAgo < Number(f.period)) &&
    (f.pay === "any" || t.payment === f.pay) &&
    (!q || `${t.pickup} ${t.dropoff}`.toLowerCase().includes(q)),
  );
}
