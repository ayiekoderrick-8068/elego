/**
 * Payment provider boundary. No provider (M-Pesa/Daraja, bank, card processor) is connected yet, so the
 * default service reports "unavailable". The UI may only show a success state for a "confirmed" result
 * that came from a real provider/backend — never simulate one.
 */
export type PayKind = "deposit" | "withdraw";
export type PayMethod = "mpesa" | "bank" | "card";

export interface PaymentRequest { kind: PayKind; method: PayMethod; amount: number; phone?: string }
export interface ConfirmedPayment { reference: string; kind: PayKind; method: PayMethod; amount: number }
export type PaymentResult =
  | { status: "confirmed"; payment: ConfirmedPayment }
  | { status: "unavailable" | "failed"; message: string };

export interface PaymentService { submit(req: PaymentRequest): Promise<PaymentResult> }

export const unavailablePaymentService: PaymentService = {
  async submit() {
    return { status: "unavailable", message: "Payments aren't connected yet. No money was moved." };
  },
};

/** Safaricom numbers: 07xx / 01xx / +2547xx / +2541xx. */
export const isKenyanMobile = (s: string) => /^(?:\+?254|0)[17]\d{8}$/.test(s.replace(/[\s-]/g, ""));
export const MAX_DEPOSIT = 150_000;
export function validateAmount(kind: PayKind, amount: number, balance: number): string | null {
  if (!Number.isInteger(amount) || amount < 1) return "Enter an amount of at least KES 1";
  if (kind === "deposit" && amount > MAX_DEPOSIT) return `Maximum deposit is KES ${MAX_DEPOSIT.toLocaleString("en-KE")}`;
  if (kind === "withdraw" && amount > balance) return "Amount is more than your available balance";
  return null;
}
export const parseAmount = (s: string) => (s.replace(/[^\d]/g, "") ? Number(s.replace(/[^\d]/g, "")) : 0);
