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

interface Row { id: string; passenger_id: string; driver_id: string | null; pickup: string; destination: string; ride_type: string; payment: string; status: string; created_at: number; updated_at: number; driver_name?: string | null; rider_name?: string | null; my_stars?: number | null }
type Authed = { user: { id: string; role: "passenger" | "driver" } };
type AuthFn = (req: FastifyRequest) => Authed | null;

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim().length >= 2 && v.length <= max ? v.trim() : null);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

// Passenger phone/email are never included in what a driver sees.
const view = (r: Row) => ({
  id: r.id, status: r.status, pickup: r.pickup, destination: r.destination, rideType: r.ride_type, payment: r.payment,
  driver: r.driver_name ? { name: r.driver_name } : null, createdAt: r.created_at, updatedAt: r.updated_at,
});

export const RATING_TAGS = ["Smooth ride", "Friendly driver", "Clean vehicle", "Safe driving"] as const;
/** Passenger-facing view: adds the passenger's OWN rating for the ride (never exposed on driver routes). */
const pview = (r: Row) => ({ ...view(r), rating: r.my_stars ?? null });

export function registerRides(app: FastifyInstance, db: Db, auth: AuthFn) {
  const sel = "SELECT r.*, d.name AS driver_name, (SELECT stars FROM ratings WHERE ride_id = r.id) AS my_stars FROM rides r LEFT JOIN users d ON d.id = r.driver_id";
  const q = {
    insert: db.prepare("INSERT INTO rides (id, passenger_id, pickup, destination, ride_type, payment, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'searching', ?, ?)"),
    byId: db.prepare(`${sel} WHERE r.id = ?`),
    passengerActive: db.prepare(`${sel} WHERE r.passenger_id = ? AND r.status IN ${ACTIVE}`),
    passengerLast: db.prepare(`${sel} WHERE r.passenger_id = ? ORDER BY r.updated_at DESC, r.created_at DESC LIMIT 1`),
    historyPassenger: db.prepare(`${sel} WHERE r.passenger_id = ? AND r.status IN ('completed','cancelled') ORDER BY r.updated_at DESC LIMIT 50`),
    historyDriver: db.prepare("SELECT r.*, p.name AS rider_name FROM rides r JOIN users p ON p.id = r.passenger_id WHERE r.driver_id = ? AND r.status IN ('completed','cancelled') ORDER BY r.updated_at DESC LIMIT 50"),
    insertRating: db.prepare("INSERT INTO ratings (ride_id, passenger_id, driver_id, stars, tags, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"),
    ratingCounts: db.prepare("SELECT stars, COUNT(*) AS n FROM ratings WHERE driver_id = ? GROUP BY stars"),
    ratingReviews: db.prepare("SELECT t.ride_id AS id, t.stars, t.comment, t.tags, t.created_at, p.name AS rider_name FROM ratings t JOIN users p ON p.id = t.passenger_id WHERE t.driver_id = ? ORDER BY t.created_at DESC LIMIT 50"),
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
    return reply.code(201).send({ ride: pview(q.byId.get(id) as unknown as Row) });
  });

  app.get("/api/rides/current", async (req, reply) => {
    const a = need(req, reply, "passenger"); if (!a) return;
    const r = q.passengerActive.get(a.user.id) as unknown as Row | undefined;
    return { ride: r ? pview(r) : null };
  });

  // Most recent ride in any state, so the app can tell "completed" from "cancelled" once a ride is no longer active.
  app.get("/api/rides/last", async (req, reply) => {
    const a = need(req, reply, "passenger"); if (!a) return;
    const r = q.passengerLast.get(a.user.id) as unknown as Row | undefined;
    return { ride: r ? pview(r) : null };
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
    return { trips: (q.historyPassenger.all(a.user.id) as unknown as Row[]).map(pview) };
  });

  app.post("/api/rides/current/cancel", async (req, reply) => {
    const a = need(req, reply, "passenger"); if (!a) return;
    const b = isRecord(req.body) ? req.body : {};
    const reason = typeof b.reason === "string" ? b.reason.slice(0, 120) : null;
    const r = q.passengerActive.get(a.user.id) as unknown as Row | undefined;
    if (!r) return reply.code(404).send({ message: "You don't have a ride to cancel." });
    const res = q.cancel.run(reason, Date.now(), r.id, a.user.id);
    if (!res.changes) return reply.code(409).send({ message: "This ride has already started, so it can't be cancelled here." });
    return { ride: pview(q.byId.get(r.id) as unknown as Row) };
  });

  // Rate a COMPLETED ride you took. One rating per ride; it can't be changed or deleted here.
  app.post<{ Params: { id: string } }>("/api/rides/:id/rating", async (req, reply) => {
    const a = need(req, reply, "passenger"); if (!a) return;
    const b = isRecord(req.body) ? req.body : {};
    const stars = typeof b.stars === "number" && Number.isInteger(b.stars) && b.stars >= 1 && b.stars <= 5 ? b.stars : null;
    const tagsIn = Array.isArray(b.tags) ? b.tags : [];
    const tags = [...new Set(tagsIn.filter((t): t is string => typeof t === "string" && (RATING_TAGS as readonly string[]).includes(t)))];
    const comment = typeof b.comment === "string" ? b.comment.trim().slice(0, 500) : "";
    if (stars === null) return reply.code(400).send({ message: "Choose a rating from 1 to 5 stars." });
    if (tagsIn.length > RATING_TAGS.length || tags.length !== tagsIn.length) return reply.code(400).send({ message: "Unknown feedback option." });
    const ride = q.byId.get(req.params.id) as unknown as (Row & { passenger_id: string }) | undefined;
    // Same answer whether the ride doesn't exist or belongs to someone else.
    if (!ride || ride.passenger_id !== a.user.id) return reply.code(404).send({ message: "Trip not found." });
    if (ride.status !== "completed" || !ride.driver_id) return reply.code(409).send({ message: "You can rate a trip once it is complete." });
    try { q.insertRating.run(ride.id, a.user.id, ride.driver_id, stars, JSON.stringify(tags), comment || null, Date.now()); }
    catch (e) {
      if (isUnique(e) || /constraint/i.test(String(e))) return reply.code(409).send({ message: "You've already rated this trip." });
      throw e;
    }
    return reply.code(201).send({ rating: stars });
  });

  // ---- driver ----
  app.get("/api/driver/requests", async (req, reply) => {
    const a = need(req, reply, "driver"); if (!a) return;
    return { requests: (q.open.all() as unknown as Row[]).map(view) };
  });

  // The driver's own ratings: distribution, average and recent reviews. Riders appear by FIRST name only.
  app.get("/api/driver/ratings", async (req, reply) => {
    const a = need(req, reply, "driver"); if (!a) return;
    const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const row of q.ratingCounts.all(a.user.id) as unknown as { stars: 1 | 2 | 3 | 4 | 5; n: number }[]) counts[row.stars] = row.n;
    const count = Object.values(counts).reduce((x, y) => x + y, 0);
    const sum = ([1, 2, 3, 4, 5] as const).reduce((x, l) => x + l * counts[l], 0);
    const reviews = (q.ratingReviews.all(a.user.id) as unknown as { id: string; stars: number; comment: string | null; tags: string; created_at: number; rider_name: string }[]).map((r) => ({
      id: r.id, stars: r.stars, comment: r.comment, tags: JSON.parse(r.tags) as string[], createdAt: r.created_at, rider: r.rider_name.trim().split(/\s+/)[0] || "Rider",
    }));
    return { count, average: count ? Math.round((sum / count) * 10) / 10 : null, counts, reviews };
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
