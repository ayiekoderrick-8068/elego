import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { SAMPLE_WALLET_BALANCE } from "../demo/sample";
import { unavailablePaymentService, type ConfirmedPayment, type PayKind, type PayMethod, type PaymentService } from "./service";

export interface Draft { kind: PayKind; method: PayMethod; amount: number }
interface Ctx {
  /** DEMO balance until a wallet API exists. */
  balance: number;
  draft: Draft | null;
  setDraft: (d: Draft) => void;
  confirmed: ConfirmedPayment | null;
  setConfirmed: (p: ConfirmedPayment | null) => void;
  service: PaymentService;
}
const C = createContext<Ctx | null>(null);

export function WalletProvider({ children, service = unavailablePaymentService }: { children: ReactNode; service?: PaymentService }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedPayment | null>(null);
  const value = useMemo(() => ({ balance: SAMPLE_WALLET_BALANCE, draft, setDraft, confirmed, setConfirmed, service }), [draft, confirmed, service]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export function useWallet() {
  const c = useContext(C);
  if (!c) throw new Error("useWallet must be used inside WalletProvider");
  return c;
}
