import type { CancelResult, CurrentResult, HistoryResult, RateResult, RequestResult, RideService, RideSnapshot, RideState, TripRecord } from "./service";

/** RideService backed by the Elego server. Only reports success when the server confirms it. */
const UNREACHABLE = "Can't reach the server. Check your connection and try again.";

interface Wire { id?: string; rating?: number | null; status: RideState; driver: { name: string } | null; pickup?: string; destination?: string; payment?: string }
const snap = (r: Wire): RideSnapshot => ({ id: r.id, rating: r.rating, state: r.status, driverName: r.driver?.name, pickup: r.pickup, destination: r.destination, payment: r.payment });

interface WireTrip { id: string; status: "completed" | "cancelled"; pickup: string; destination: string; payment: string; driver?: { name: string } | null; rider?: string; updatedAt: number; rating?: number | null }
export const toTrip = (t: WireTrip): TripRecord => ({ id: t.id, status: t.status, pickup: t.pickup, destination: t.destination, payment: t.payment, driverName: t.driver?.name, riderName: t.rider, finishedAt: t.updatedAt, rating: t.rating });

/** Shared by the rider and driver services: GET /rides/history. */
export async function fetchHistory(base: string): Promise<HistoryResult> {
  try {
    const r = await fetch(base + "/rides/history", { credentials: "include" });
    const j = (await r.json().catch(() => ({}))) as { trips?: WireTrip[]; message?: unknown };
    if (r.ok && Array.isArray(j.trips)) return { status: "ok", trips: j.trips.map(toTrip) };
    return { status: "failed", message: typeof j.message === "string" ? j.message : "Something went wrong. Please try again." };
  } catch { return { status: "failed", message: UNREACHABLE }; }
}

export function createHttpRideService(base = "/api"): RideService {
  async function call(method: string, path: string, body?: unknown): Promise<{ ok: boolean; status: number; json: { message?: unknown; ride?: Wire | null } } | null> {
    try {
      const r = await fetch(base + path, {
        method, credentials: "include",
        headers: body === undefined ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { ok: r.ok, status: r.status, json: (await r.json().catch(() => ({}))) as { message?: unknown; ride?: Wire | null } };
    } catch { return null; }
  }
  const msg = (j: { message?: unknown }) => (typeof j.message === "string" ? j.message : "Something went wrong. Please try again.");

  return {
    async request(req): Promise<RequestResult> {
      const r = await call("POST", "/rides", req);
      if (!r) return { status: "failed", message: UNREACHABLE };
      if (r.ok && r.json.ride) return { status: "ok", ride: snap(r.json.ride) };
      return { status: "failed", message: msg(r.json) };
    },
    async current(): Promise<CurrentResult> {
      const r = await call("GET", "/rides/current");
      if (!r) return { status: "failed", message: UNREACHABLE };
      if (r.ok) return { status: "ok", ride: r.json.ride ? snap(r.json.ride) : null };
      return { status: "failed", message: msg(r.json) };
    },
    history: () => fetchHistory(base),
    async rate({ rideId, stars, tags, comment }): Promise<RateResult> {
      const r = await call("POST", `/rides/${encodeURIComponent(rideId)}/rating`, { stars, tags, comment });
      if (!r) return { status: "failed", message: UNREACHABLE };
      if (r.ok) return { status: "ok" };
      return { status: "failed", message: msg(r.json) };
    },
    async last(): Promise<CurrentResult> {
      const r = await call("GET", "/rides/last");
      if (!r) return { status: "failed", message: UNREACHABLE };
      if (r.ok) return { status: "ok", ride: r.json.ride ? snap(r.json.ride) : null };
      return { status: "failed", message: msg(r.json) };
    },
    async cancel({ reason }): Promise<CancelResult> {
      const r = await call("POST", "/rides/current/cancel", { reason });
      if (!r) return { status: "failed", message: UNREACHABLE };
      if (r.ok) return { status: "confirmed", message: "Your ride was cancelled." };
      return { status: "failed", message: msg(r.json) };
    },
  };
}
