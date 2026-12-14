import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { randomUUID } from "node:crypto";
import type { Db } from "./db.js";

/**
 * Ride lifecycle: searching -> accepted -> arrived -> in_progress -> completed, or cancelled.
 * Every route authenticates the caller and checks their role; ownership is enforced in the SQL (a passenger can only
 * touch their own ride, a driver only the ride they accepted). Fares are NOT handled here yet: pricing needs a distance
 * source and a pricing decision, and the server will never trust a fare sent by the client.
 */
export const RIDE_TYPES = ["electric", "standard"] as const;
export const PAYMENTS = ["mpesa", "wallet", "card", "cash"] as const;
const ACTIVE = "('searching','accepted','arrived','in_progress')";
const DRIVER_ACTIVE = "('accepted','arrived','in_progress')";
const NEXT: Record<string, string> = { accepted: "arrived", arrived: "in_progress", in_progress: "completed" };

interface Row { id: string; passenger_id: string; driver_id: string | null; pickup: string; destination: string; ride_type: string; payment: string; status: string; created_at: number; updated_at: number; driver_name?: string | null; rider_name?: string | null }
type Authed = { user: { id: string; role: "passenger" | "driver" } };
type AuthFn = (req: FastifyRequest) => Authed | null;

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim().length >= 2 && v.length <= max ? v.trim() : null);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

// Passenger phone/email are never included in what a driver sees.
const view = (r: Row) => ({
  id: r.id, status: r.status, pickup: r.pickup, destination: r.destination, rideType: r.ride_type, payment: r.payment,
  driver: r.driver_name ? { name: r.driver_name } : null, createdAt: r.created_at, updatedAt: r.updated_at,
});

export function registerRides(app: FastifyInstance, db: Db, auth: AuthFn) {
  const sel = "SELECT r.*, d.name AS driver_name FROM rides r LEFT JOIN users d ON d.id = r.driver_id";
  const q = {
    insert: db.prepare("INSERT INTO rides (id, passenger_id, pickup, destination, ride_type, payment, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'searching', ?, ?)"),
    byId: db.prepare(`${sel} WHERE r.id = ?`),
    passengerActive: db.prepare(`${sel} WHERE r.passenger_id = ? AND r.status IN ${ACTIVE}`),
    passengerLast: db.prepare(`${sel} WHERE r.passenger_id = ? ORDER BY r.updated_at DESC, r.created_at DESC LIMIT 1`),
    historyPassenger: db.prepare(`${sel} WHERE r.passenger_id = ? AND r.status IN ('completed','cancelled') ORDER BY r.updated_at DESC LIMIT 50`),
    historyDriver: db.prepare("SELECT r.*, p.name AS rider_name FROM rides r JOIN users p ON p.id = r.passenger_id WHERE r.driver_id = ? AND r.status IN ('completed','cancelled') ORDER BY r.updated_at DESC LIMIT 50"),
    driverActive: db.prepare(`${sel} WHERE r.driver_id = ? AND r.status IN ${DRIVER_ACTIVE}`),
    open: db.prepare(`${sel} WHERE r.status = 'searching' ORDER BY r.created_at ASC LIMIT 20`),
    cancel: db.prepare("UPDATE rides SET status = 'cancelled', cancelled_by = 'passenger', cancel_reason = ?, updated_at = ? WHERE id = ? AND passenger_id = ? AND status IN ('searching','accepted','arrived')"),
    accept: db.prepare("UPDATE rides SET status = 'accepted', driver_id = ?, updated_at = ? WHERE id = ? AND status = 'searching'"),
    advance: db.prepare("UPDATE rides SET status = ?, updated_at = ? WHERE id = ? AND driver_id = ? AND status = ?"),
  };

  function need(req: FastifyRequest, reply: FastifyReply, role: "passenger" | "driver"): Authed | null {
    const a = auth(req);
    if (!a) { void reply.code(401).send({ message: "Not signed in." }); return null; }
    if (a.user.role !== role) { void reply.code(403).send({ message: "This account can't do that." }); return null; }
    return a;
  }
  const isUnique = (e: unknown) => /UNIQUE/i.test(String(e));

  // ---- passenger ----
  app.post("/api/rides", async (req, reply) => {
    const a = need(req, reply, "passenger"); if (!a) return;
    const b = isRecord(req.body) ? req.body : {};
    const pickup = text(b.pickup, 200), destination = text(b.destination, 200);
    const rideType = RIDE_TYPES.find((t) => t === b.rideType), payment = PAYMENTS.find((p) => p === b.payment);
    if (!pickup || !destination || !rideType || !payment) return reply.code(400).send({ message: "Choose a pickup, a destination, a ride type and a payment method." });
    const id = randomUUID(), now = Date.now();
    try { q.insert.run(id, a.user.id, pickup, destination, rideType, payment, now, now); }
    catch (e) {
      if (isUnique(e)) return reply.code(409).send({ message: "You already have a ride in progress." });
      throw e;
    }
    return reply.code(201).send({ ride: view(q.byId.get(id) as unknown as Row) });
  });

  app.get("/api/rides/current", async (req, reply) => {
    const a = need(req, reply, "passenger"); if (!a) return;
    const r = q.passengerActive.get(a.user.id) as unknown as Row | undefined;
    return { ride: r ? view(r) : null };
  });

  // Most recent ride in any state, so the app can tell "completed" from "cancelled" once a ride is no longer active.
  app.get("/api/rides/last", async (req, reply) => {
    const a = need(req, reply, "passenger"); if (!a) return;
    const r = q.passengerLast.get(a.user.id) as unknown as Row | undefined;
    return { ride: r ? view(r) : null };
  });

  // Finished rides (completed or cancelled) for whoever is signed in: rides they booked, or rides they drove.
  // A driver sees the rider's FIRST name only. No fares: pricing doesn't exist yet.
  app.get("/api/rides/history", async (req, reply) => {
    const a = auth(req);
    if (!a) return reply.code(401).send({ message: "Not signed in." });
    if (a.user.role === "driver") {
      const rows = q.historyDriver.all(a.user.id) as unknown as Row[];
      return { trips: rows.map((r) => ({ ...view(r), rider: (r.rider_name ?? "").trim().split(/\s+/)[0] || "Rider" })) };
    }
    return { trips: (q.historyPassenger.all(a.user.id) as unknown as Row[]).map(view) };
  });

  app.post("/api/rides/current/cancel", async (req, reply) => {
    const a = need(req, reply, "passenger"); if (!a) return;
    const b = isRecord(req.body) ? req.body : {};
    const reason = typeof b.reason === "string" ? b.reason.slice(0, 120) : null;
    const r = q.passengerActive.get(a.user.id) as unknown as Row | undefined;
    if (!r) return reply.code(404).send({ message: "You don't have a ride to cancel." });
    const res = q.cancel.run(reason, Date.now(), r.id, a.user.id);
    if (!res.changes) return reply.code(409).send({ message: "This ride has already started, so it can't be cancelled here." });
    return { ride: view(q.byId.get(r.id) as unknown as Row) };
  });

  // ---- driver ----
  app.get("/api/driver/requests", async (req, reply) => {
    const a = need(req, reply, "driver"); if (!a) return;
    return { requests: (q.open.all() as unknown as Row[]).map(view) };
  });

  app.get("/api/driver/rides/current", async (req, reply) => {
    const a = need(req, reply, "driver"); if (!a) return;
    const r = q.driverActive.get(a.user.id) as unknown as Row | undefined;
    return { ride: r ? view(r) : null };
  });

  app.post<{ Params: { id: string } }>("/api/driver/rides/:id/accept", async (req, reply) => {
    const a = need(req, reply, "driver"); if (!a) return;
    if (q.driverActive.get(a.user.id)) return reply.code(409).send({ message: "Finish your current ride first." });
    const res = q.accept.run(a.user.id, Date.now(), req.params.id);
    if (!res.changes) return reply.code(409).send({ message: "This request is no longer available." });
    return { ride: view(q.byId.get(req.params.id) as unknown as Row) };
  });

  app.post<{ Params: { id: string } }>("/api/driver/rides/:id/status", async (req, reply) => {
    const a = need(req, reply, "driver"); if (!a) return;
    const b = isRecord(req.body) ? req.body : {};
    const to = typeof b.status === "string" ? b.status : "";
    const from = Object.keys(NEXT).find((k) => NEXT[k] === to);
    if (!from) return reply.code(400).send({ message: "Unknown status." });
    const res = q.advance.run(to, Date.now(), req.params.id, a.user.id, from);
    if (!res.changes) return reply.code(409).send({ message: "That step isn't available for this ride." });
    return { ride: view(q.byId.get(req.params.id) as unknown as Row) };
  });
}
