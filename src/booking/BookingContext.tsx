import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { paymentPrefs } from "../payments/preferences";
import { SAMPLE_PICKUP, SAMPLE_RIDES, type RideOption } from "../demo/sample";

export type PaymentMethod = "mpesa" | "wallet" | "card" | "cash";
export interface Booking {
  pickup: string;
  destination: string;
  ride: RideOption;
  payment: PaymentMethod;
  pickupNote: string;
  scheduledFor?: { date: string; time: string };
}
interface Ctx { booking: Booking; update: (p: Partial<Booking>) => void }
const C = createContext<Ctx | null>(null);

export function BookingProvider({ children }: { children: ReactNode }) {
  const [booking, setBooking] = useState<Booking>({
    pickup: SAMPLE_PICKUP, destination: "", ride: SAMPLE_RIDES[0], payment: paymentPrefs.get().defaultMethod ?? "mpesa", pickupNote: "",
  });
  const value = useMemo(() => ({ booking, update: (p: Partial<Booking>) => setBooking((b) => ({ ...b, ...p })) }), [booking]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export function useBooking() {
  const c = useContext(C);
  if (!c) throw new Error("useBooking must be used inside BookingProvider");
  return c;
}
