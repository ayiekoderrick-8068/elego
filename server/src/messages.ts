import type { FastifyInstance, FastifyRequest } from "fastify";
import { randomUUID } from "node:crypto";
import type { Db } from "./db.js";

/**
 * Trip chat. A conversation exists only for an ACTIVE ride that has a driver (accepted, arrived or in progress), and
 * only the passenger and that driver can read or write it. The caller never names a ride: it is always their own
 * active ride, so there is nothing to guess or tamper with. A client-chosen `clientId` makes retries safe (a message
 * whose first attempt actually succeeded is not saved twice).
 */
export const MAX_MESSAGE = 500;

type Authed = { user: { id: string; role: "passenger" | "driver" } };
type AuthFn = (req: FastifyRequest) => Authed | null;
interface Chat { ride_id: string; passenger_id: string; driver_id: string; driver_name: string; rider_name: string }
interface MsgRow { id: string; sender_id: string; body: string; created_at: number; client_id: string | null }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const firstName = (n: string) => n.trim().split(/\s+/)[0] || "Rider";

export function registerMessages(app: FastifyInstance, db: Db, auth: AuthFn, sendLimit: { max: number; timeWindow: number }) {
  const q = {
    chat: db.prepare(
      "SELECT r.id AS ride_id, r.passenger_id, r.driver_id, d.name AS driver_name, p.name AS rider_name FROM rides r " +
      "JOIN users d ON d.id = r.driver_id JOIN users p ON p.id = r.passenger_id " +
      "WHERE (r.passenger_id = ? OR r.driver_id = ?) AND r.status IN ('accepted','arrived','in_progress') LIMIT 1"),
    list: db.prepare("SELECT id, sender_id, body, created_at, client_id FROM messages WHERE ride_id = ? ORDER BY created_at ASC, rowid ASC LIMIT 200"),
    insert: db.prepare("INSERT INTO messages (id, ride_id, sender_id, body, client_id, created_at) VALUES (?, ?, ?, ?, ?, ?)"),
    byClient: db.prepare("SELECT id, sender_id, body, created_at, client_id FROM messages WHERE sender_id = ? AND client_id = ?"),
  };

  const mine = (a: Authed) => q.chat.get(a.user.id, a.user.id) as unknown as Chat | undefined;
  const view = (m: MsgRow, me: string) => ({ id: m.id, from: m.sender_id === me ? "me" : "them", text: m.body, createdAt: m.created_at, clientId: m.sender_id === me ? m.client_id : null });

  app.get("/api/messages", async (req, reply) => {
    const a = auth(req);
    if (!a) return reply.code(401).send({ message: "Not signed in." });
    const c = mine(a);
    if (!c) return { open: false, other: null, messages: [] };
    const other = a.user.role === "passenger" ? c.driver_name : firstName(c.rider_name);
    return { open: true, other, messages: (q.list.all(c.ride_id) as unknown as MsgRow[]).map((m) => view(m, a.user.id)) };
  });

  app.post("/api/messages", { config: { rateLimit: sendLimit } }, async (req, reply) => {
    const a = auth(req);
    if (!a) return reply.code(401).send({ message: "Not signed in." });
    const b = isRecord(req.body) ? req.body : {};
    const text = typeof b.text === "string" ? b.text.trim() : "";
    const clientId = typeof b.clientId === "string" && /^[\w-]{1,64}$/.test(b.clientId) ? b.clientId : null;
    if (!text) return reply.code(400).send({ message: "Type a message to send." });
    if (text.length > MAX_MESSAGE) return reply.code(400).send({ message: `Messages can be up to ${MAX_MESSAGE} characters.` });
    const c = mine(a);
    if (!c) return reply.code(409).send({ message: "Chat opens once a driver has accepted the ride." });
    if (clientId) {
      const dup = q.byClient.get(a.user.id, clientId) as unknown as MsgRow | undefined;
      if (dup) return reply.code(200).send({ message: view(dup, a.user.id) }); // retry of a message that already saved
    }
    const id = randomUUID(), now = Date.now();
    try { q.insert.run(id, c.ride_id, a.user.id, text, clientId, now); }
    catch (e) {
      if (/UNIQUE/i.test(String(e)) && clientId) {
        const dup = q.byClient.get(a.user.id, clientId) as unknown as MsgRow | undefined;
        if (dup) return reply.code(200).send({ message: view(dup, a.user.id) });
      }
      throw e;
    }
    return reply.code(201).send({ message: view({ id, sender_id: a.user.id, body: text, created_at: now, client_id: clientId }, a.user.id) });
  });
}
