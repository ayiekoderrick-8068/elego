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
export interface RideRequest { pickup: string; destination: string; rideType: string; payment: string }
export type RideState = "searching" | "accepted" | "arrived" | "in_progress" | "completed" | "cancelled";
export interface RideSnapshot { id?: string; rating?: number | null; state: RideState; driverName?: string; pickup?: string; destination?: string; payment?: string }
export type RequestResult = { status: "ok"; ride: RideSnapshot } | { status: "unavailable" | "failed"; message: string };
export type CurrentResult = { status: "ok"; ride: RideSnapshot | null } | { status: "unavailable" | "failed"; message: string };
/** A finished ride (completed or cancelled) as recorded by the server. There is no fare: pricing isn't connected. */
export interface TripRecord {
  id: string; status: "completed" | "cancelled"; pickup: string; destination: string; payment: string;
  driverName?: string; /** first name only, driver view */ riderName?: string; finishedAt: number; /** the rider's own rating, if given */ rating?: number | null;
}
export type HistoryResult = { status: "ok"; trips: TripRecord[] } | { status: "unavailable" | "failed"; message: string };
export const RATING_TAGS = ["Smooth ride", "Friendly driver", "Clean vehicle", "Safe driving"] as const;
export interface RateRequest { rideId: string; stars: number; tags: string[]; comment?: string }
export type RateResult = { status: "ok" } | { status: "unavailable" | "failed"; message: string };
export interface RideService {
  cancel?(req: CancelRequest): Promise<CancelResult>;
  /** Create a real ride request. Absent => nothing is sent to anyone. */
  request?(req: RideRequest): Promise<RequestResult>;
  /** The signed-in rider ride in progress (matched driver, progress), or null. */
  current?(): Promise<CurrentResult>;
  /** The most recent ride in any state, to tell a finished trip from a cancelled one. */
  last?(): Promise<CurrentResult>;
  /** Finished rides for the signed-in rider, newest first. Absent => trip history isn't connected. */
  history?(): Promise<HistoryResult>;
  /** Save a rating for a completed trip. Absent => reviews aren't saved and the UI says so. */
  rate?(req: RateRequest): Promise<RateResult>;
}

export const unavailableRideService: RideService = {};
const C = createContext<RideService>(unavailableRideService);
export const RideProvider = ({ service, children }: { service: RideService; children: ReactNode }) => <C.Provider value={service}>{children}</C.Provider>;
export const useRides = () => useContext(C);

export const CANCEL_REASONS: Record<CancelStage, string[]> = {
  searching: ["Changed my plans", "Waiting too long", "Booked by mistake", "Wrong pickup or destination", "Other"],
  arriving: ["Changed my plans", "Driver is taking too long", "Booked by mistake", "Wrong pickup or destination", "Other"],
};
export const parseStage = (s: string | null): CancelStage => (s === "searching" ? "searching" : "arriving");
