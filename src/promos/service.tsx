import { createContext, useContext, type ReactNode } from "react";

/**
 * Promo service boundary. No promotions backend exists, so the default service has no `redeem`: the UI must never
 * show a code as applied, a discount, or a credit unless a real service returns `applied`. Codes must be validated
 * and rate-limited server-side; the client-side format check below is only to catch typos.
 */
export type RedeemResult =
  | { status: "applied"; message: string }
  | { status: "invalid" | "unavailable" | "failed"; message: string };
export interface PromoService { redeem?(code: string): Promise<RedeemResult> }

export const unavailablePromoService: PromoService = {};
const C = createContext<PromoService>(unavailablePromoService);
export const PromoProvider = ({ service, children }: { service: PromoService; children: ReactNode }) => <C.Provider value={service}>{children}</C.Provider>;
export const usePromos = () => useContext(C);

export const MIN_CODE = 4;
export const MAX_CODE = 20;
/** Upper-case, strip spaces. Codes are letters, digits and hyphens only. */
export const normalizeCode = (s: string) => s.replace(/\s+/g, "").toUpperCase();
export function codeError(raw: string): string | undefined {
  const c = normalizeCode(raw);
  if (!c) return "Enter a promo code";
  if (c.length < MIN_CODE) return `Codes are at least ${MIN_CODE} characters`;
  if (c.length > MAX_CODE) return `Codes are at most ${MAX_CODE} characters`;
  if (!/^[A-Z0-9-]+$/.test(c)) return "Use letters, numbers and hyphens only";
  return undefined;
}
