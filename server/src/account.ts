import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Db } from "./db.js";

/**
 * Data export and account deletion.
 *
 * Both need the CURRENT PASSWORD (a stolen session alone must not be enough to download someone's data or erase
 * their account) and both are rate-limited. Wrong passwords count toward the same lockout as sign-in.
 *
 * Deletion keeps the user row as an anonymous "Deleted user" tombstone instead of removing it, so other people's trip
 * history, ratings and conversations stay intact and consistent. Everything personal to the deleted person is erased:
 *   name, phone, email, password hash, sessions, synced lists (places, contacts), the messages they sent, the
 *   comments/tags they wrote in reviews (the star count is kept so a driver's average isn't rewritten), and the pickup
 *   and drop-off addresses of the trips they booked. Records another person owns (e.g. a rider's address in a deleted
 *   driver's history) are untouched. An account with a ride in progress can't be deleted until the ride ends.
 */
export const DELETED_NAME = "Deleted user";
export const firstName = (n: string) => (n === DELETED_NAME ? n : n.trim().split(/\s+/)[0] || "Rider");

type Role = "passenger" | "driver";
type Authed = { user: { id: string; name: string; phone: string; email: string | null; role: Role; password_hash: string; failed_logins: number; locked_until: number }; tokenHash: string };
export type ConfirmResult = "ok" | "wrong" | "locked";

interface Deps {
  db: Db;
  auth: (req: FastifyRequest) => Authed | null;
  confirmPassword: (user: Authed["user"], password: string) => Promise<ConfirmResult>;
  clearSession: (reply: FastifyReply) => void;
  limit: { max: number; timeWindow: number };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function registerAccount(app: FastifyInstance, { db, auth, confirmPassword, clearSession, limit }: Deps) {
  const q = {
    created: db.prepare("SELECT created_at FROM users WHERE id = ?"),
    ridesAsPassenger: db.prepare("SELECT r.*, d.name AS other_name FROM rides r LEFT JOIN users d ON d.id = r.driver_id WHERE r.passenger_id = ? ORDER BY r.created_at ASC"),
    ridesAsDriver: db.prepare("SELECT r.*, p.name AS other_name FROM rides r JOIN users p ON p.id = r.passenger_id WHERE r.driver_id = ? ORDER BY r.created_at ASC"),
    ratingsGiven: db.prepare("SELECT ride_id, stars, tags, comment, created_at FROM ratings WHERE passenger_id = ? ORDER BY created_at ASC"),
    ratingsReceived: db.prepare("SELECT t.ride_id, t.stars, t.tags, t.comment, t.created_at, p.name AS other_name FROM ratings t JOIN users p ON p.id = t.passenger_id WHERE t.driver_id = ? ORDER BY t.created_at ASC"),
    messages: db.prepare("SELECT m.ride_id, m.sender_id, m.body, m.created_at FROM messages m JOIN rides r ON r.id = m.ride_id WHERE r.passenger_id = ? OR r.driver_id = ? ORDER BY m.created_at ASC, m.rowid ASC"),
    lists: db.prepare("SELECT key, data FROM user_data WHERE user_id = ?"),
    active: db.prepare("SELECT 1 FROM rides WHERE (passenger_id = ? OR driver_id = ?) AND status IN ('searching','accepted','arrived','in_progress') LIMIT 1"),
  };

  /** Shared gate: signed in + body.password confirmed. */
  async function gate(req: FastifyRequest, reply: FastifyReply): Promise<Authed | null> {
    const a = auth(req);
    if (!a) { void reply.code(401).send({ message: "Not signed in." }); return null; }
    const b = isRecord(req.body) ? req.body : {};
    const password = typeof b.password === "string" && b.password.length <= 128 ? b.password : "";
    if (!password) { void reply.code(400).send({ message: "Enter your password to continue." }); return null; }
    const res = await confirmPassword(a.user, password);
    if (res === "locked") { void reply.code(429).send({ message: "Too many failed attempts. Try again in a few minutes." }); return null; }
    if (res === "wrong") { void reply.code(403).send({ message: "Your password is incorrect." }); return null; }
    return a;
  }

  app.post("/api/account/export", { config: { rateLimit: limit } }, async (req, reply) => {
    const a = await gate(req, reply); if (!a) return;
    const u = a.user, me = u.id;
    const created = (q.created.get(me) as unknown as { created_at: number } | undefined)?.created_at ?? null;
    const isDriver = u.role === "driver";
    type RideRow = { id: string; status: string; pickup: string; destination: string; ride_type: string; payment: string; created_at: number; updated_at: number; cancelled_by: string | null; cancel_reason: string | null; other_name: string | null };
    const rides = (q[isDriver ? "ridesAsDriver" : "ridesAsPassenger"].all(me) as unknown as RideRow[]).map((r) => ({
      id: r.id, role: u.role, status: r.status, pickup: r.pickup, destination: r.destination, rideType: r.ride_type, payment: r.payment,
      createdAt: new Date(r.created_at).toISOString(), updatedAt: new Date(r.updated_at).toISOString(),
      otherParty: r.other_name ? (isDriver ? firstName(r.other_name) : r.other_name) : null,
      // A rider's free-text cancellation reason is the rider's own data, so it only appears in the rider's export.
      ...(!isDriver ? { cancelledBy: r.cancelled_by, cancelReason: r.cancel_reason } : {}),
    }));
    type RatingRow = { ride_id: string; stars: number; tags: string; comment: string | null; created_at: number; other_name?: string };
    const mapRating = (r: RatingRow) => ({ rideId: r.ride_id, stars: r.stars, tags: JSON.parse(r.tags) as string[], comment: r.comment, createdAt: new Date(r.created_at).toISOString(), ...(r.other_name ? { rider: firstName(r.other_name) } : {}) });
    const given = isDriver ? [] : (q.ratingsGiven.all(me) as unknown as RatingRow[]).map(mapRating);
    const received = isDriver ? (q.ratingsReceived.all(me) as unknown as RatingRow[]).map(mapRating) : [];
    const messages = (q.messages.all(me, me) as unknown as { ride_id: string; sender_id: string; body: string; created_at: number }[]).map((m) => ({
      rideId: m.ride_id, direction: m.sender_id === me ? "sent" : "received", text: m.body, createdAt: new Date(m.created_at).toISOString(),
    }));
    const lists: Record<string, unknown> = {};
    for (const row of q.lists.all(me) as unknown as { key: string; data: string }[]) lists[row.key] = JSON.parse(row.data);

    const file = {
      format: "elego-data-export-v1",
      exportedAt: new Date().toISOString(),
      note: "This is the personal data Elego holds about your account. It does not include your password or sign-in sessions.",
      account: { id: me, name: u.name, phone: u.phone, email: u.email, role: u.role, createdAt: created ? new Date(created).toISOString() : null },
      savedPlaces: lists.places ?? [],
      trustedContacts: lists.contacts ?? [],
      rides, ratingsGiven: given, ratingsReceived: received, messages,
    };
    void reply.header("content-disposition", `attachment; filename="elego-data-${new Date().toISOString().slice(0, 10)}.json"`);
    void reply.header("cache-control", "no-store");
    return file;
  });

  app.post("/api/account/delete", { config: { rateLimit: limit } }, async (req, reply) => {
    const a = auth(req);
    if (!a) return reply.code(401).send({ message: "Not signed in." });
    // Check this BEFORE the password so the answer is clear, but only reveals the user's own ride state.
    if (q.active.get(a.user.id, a.user.id)) return reply.code(409).send({ message: "You have a ride in progress. Finish or cancel it before deleting your account." });
    const ok = await gate(req, reply); if (!ok) return;
    const me = a.user.id;

    db.exec("BEGIN");
    try {
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(me);
      db.prepare("DELETE FROM user_data WHERE user_id = ?").run(me);
      db.prepare("DELETE FROM messages WHERE sender_id = ?").run(me);
      db.prepare("UPDATE ratings SET comment = NULL, tags = '[]' WHERE passenger_id = ?").run(me);
      db.prepare("UPDATE rides SET pickup = 'Removed', destination = 'Removed', cancel_reason = NULL WHERE passenger_id = ?").run(me);
      // Tombstone: no sign-in is possible (password_hash is not a valid hash; the phone can't be normalised), and the
      // original phone/email are free for someone to register again.
      db.prepare("UPDATE users SET name = ?, phone = ?, email = NULL, password_hash = '!', failed_logins = 0, locked_until = 0 WHERE id = ?")
        .run(DELETED_NAME, `deleted:${me}`, me);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    clearSession(reply);
    return { ok: true };
  });
}
