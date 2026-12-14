import { createContext, useContext, type ReactNode } from "react";
import type { HistoryResult, RideState } from "../rides/service";

/**
 * Driver dispatch boundary. With no service the driver screens show clearly-labelled sample data and never
 * claim a trip was accepted, started or completed. A real implementation must authenticate the driver and only
 * allow them to act on requests and on the ride they accepted. Fares are not part of this boundary yet.
 */
export interface DriverRide { id: string; status: RideState; pickup: string; destination: string; rideType: string; payment: string }
export type DriverResult<T> = { status: "ok"; data: T } | { status: "unavailable" | "failed"; message: string };
export type TripStep = "arrived" | "in_progress" | "completed";

export interface RatingReview { id: string; stars: 1 | 2 | 3 | 4 | 5; comment: string | null; tags: string[]; createdAt: number; rider: string }
export interface RatingsData { count: number; average: number | null; counts: Record<1 | 2 | 3 | 4 | 5, number>; reviews: RatingReview[] }
export interface DriverService {
  requests?(): Promise<DriverResult<DriverRide[]>>;
  current?(): Promise<DriverResult<DriverRide | null>>;
  accept?(id: string): Promise<DriverResult<DriverRide>>;
  advance?(id: string, to: TripStep): Promise<DriverResult<DriverRide>>;
  /** Rides this driver drove (completed or cancelled), newest first. Riders appear by first name only. */
  history?(): Promise<HistoryResult>;
  /** This driver's real ratings and reviews. Absent => the ratings screen shows labelled sample data. */
  ratings?(): Promise<DriverResult<RatingsData>>;
}

export const unavailableDriverService: DriverService = {};
const C = createContext<DriverService>(unavailableDriverService);
export const DriverProvider = ({ service, children }: { service: DriverService; children: ReactNode }) => <C.Provider value={service}>{children}</C.Provider>;
export const useDriverService = () => useContext(C);
/** True when a real dispatch service is connected. */
export const isLive = (s: DriverService) => !!(s.requests && s.current && s.accept && s.advance);
