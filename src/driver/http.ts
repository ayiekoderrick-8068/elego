import { fetchHistory } from "../rides/http";
import type { DriverResult, DriverRide, DriverService, RatingsData } from "./service";

/** DriverService backed by the Elego server. */
const UNREACHABLE = "Can't reach the server. Check your connection and try again.";
type Wire = { message?: unknown; ride?: DriverRide | null; requests?: DriverRide[]; counts?: unknown; reviews?: unknown };

export function createHttpDriverService(base = "/api"): DriverService {
  async function call<T>(method: string, path: string, pick: (j: Wire) => T | undefined, body?: unknown): Promise<DriverResult<T>> {
    try {
      const r = await fetch(base + path, {
        method, credentials: "include",
        headers: body === undefined ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const j = (await r.json().catch(() => ({}))) as Wire;
      const data = r.ok ? pick(j) : undefined;
      if (r.ok && data !== undefined) return { status: "ok", data };
      return { status: "failed", message: typeof j.message === "string" ? j.message : "Something went wrong. Please try again." };
    } catch {
      return { status: "failed", message: UNREACHABLE };
    }
  }
  const ride = (j: Wire) => j.ride ?? undefined;
  return {
    history: () => fetchHistory(base),
    ratings: () => call<RatingsData>("GET", "/driver/ratings", (j) => (j.counts && Array.isArray(j.reviews) ? (j as unknown as RatingsData) : undefined)),
    requests: () => call("GET", "/driver/requests", (j) => j.requests),
    current: () => call("GET", "/driver/rides/current", (j) => (j.ride === undefined ? undefined : j.ride)),
    accept: (id) => call("POST", `/driver/rides/${encodeURIComponent(id)}/accept`, ride, {}),
    advance: (id, to) => call("POST", `/driver/rides/${encodeURIComponent(id)}/status`, ride, { status: to }),
  };
}
