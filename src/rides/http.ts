import type { CancelResult, CurrentResult, RequestResult, RideService, RideSnapshot, RideState } from "./service";

/** RideService backed by the Elego server. Only reports success when the server confirms it. */
const UNREACHABLE = "Can't reach the server. Check your connection and try again.";

interface Wire { status: RideState; driver: { name: string } | null; pickup?: string; destination?: string; payment?: string }
const snap = (r: Wire): RideSnapshot => ({ state: r.status, driverName: r.driver?.name, pickup: r.pickup, destination: r.destination, payment: r.payment });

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
