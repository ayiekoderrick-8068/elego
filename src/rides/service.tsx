import { createContext, useContext, type ReactNode } from "react";

/**
 * Ride service boundary. No booking/dispatch backend exists, so the default service has no `cancel`:
 * the UI must never claim a driver was notified, a booking was cancelled, or a fee was (or wasn't) charged
 * unless a real service confirms it. A real implementation must authenticate the caller and only allow the
 * rider who owns the booking to cancel it.
 */
export type CancelStage = "searching" | "arriving";
export interface CancelRequest { stage: CancelStage; reason?: string }
export type CancelResult =
  | { status: "confirmed"; message?: string }
  | { status: "unavailable" | "failed"; message: string };
export interface RideService { cancel?(req: CancelRequest): Promise<CancelResult> }

export const unavailableRideService: RideService = {};
const C = createContext<RideService>(unavailableRideService);
export const RideProvider = ({ service, children }: { service: RideService; children: ReactNode }) => <C.Provider value={service}>{children}</C.Provider>;
export const useRides = () => useContext(C);

export const CANCEL_REASONS: Record<CancelStage, string[]> = {
  searching: ["Changed my plans", "Waiting too long", "Booked by mistake", "Wrong pickup or destination", "Other"],
  arriving: ["Changed my plans", "Driver is taking too long", "Booked by mistake", "Wrong pickup or destination", "Other"],
};
export const parseStage = (s: string | null): CancelStage => (s === "searching" ? "searching" : "arriving");
