import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Db } from "./db.js";
import { normalizePhone } from "./phone.js";

/**
 * Per-user synced lists (saved places, trusted contacts). Each list belongs to exactly one account: the owner is always
 * the signed-in caller, never a client-supplied id. Lists are replaced whole and VERSIONED: a write must name the
 * version it was based on, so a stale device can't silently overwrite a newer one (it gets the current list back
 * with a 409). Everything is re-validated here; the server never trusts what the app already checked.
 *
 * These lists are personal data (locations, and third parties' phone numbers). They are returned only to their owner.
 */
export const MAX_PLACES = 20, MAX_CONTACTS = 5, MAX_NAME = 40, MAX_ADDRESS = 120;
type Authed = { user: { id: string } };
type AuthFn = (req: FastifyRequest) => Authed | null;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const ID = /^[\w-]{1,40}$/;
const KINDS = ["home", "work", "other"];

type Validator = (raw: unknown) => unknown[] | null;

const places: Validator = (raw) => {
  if (!Array.isArray(raw) || raw.length > MAX_PLACES) return null;
  const out: { id: string; kind: string; name: string; address: string }[] = [];
  for (const p of raw) {
    if (!isRecord(p) || typeof p.id !== "string" || !ID.test(p.id) || typeof p.kind !== "string" || !KINDS.includes(p.kind)) return null;
    const name = clean(p.name, MAX_NAME), address = clean(p.address, MAX_ADDRESS);
    if (!name || address.length < 3) return null;
    if (out.some((o) => o.id === p.id || (p.kind !== "other" && o.kind === p.kind))) return null; // one home, one work
    out.push({ id: p.id, kind: p.kind, name, address });
  }
  return out;
};

const contacts: Validator = (raw) => {
  if (!Array.isArray(raw) || raw.length > MAX_CONTACTS) return null;
  const out: { id: string; name: string; phone: string }[] = [];
  for (const c of raw) {
    if (!isRecord(c) || typeof c.id !== "string" || !ID.test(c.id) || typeof c.phone !== "string") return null;
    const name = clean(c.name, MAX_NAME), phone = normalizePhone(c.phone);
    if (!name || !phone) return null;
    if (out.some((o) => o.id === c.id || o.phone === phone)) return null;
    out.push({ id: c.id, name, phone });
  }
  return out;
};

const KEYS: Record<string, Validator> = { places, contacts };

export function registerSync(app: FastifyInstance, db: Db, auth: AuthFn, limit: { max: number; timeWindow: number }) {
  const q = {
    get: db.prepare("SELECT version, data FROM user_data WHERE user_id = ? AND key = ?"),
    insert: db.prepare("INSERT INTO user_data (user_id, key, version, data, updated_at) VALUES (?, ?, 1, ?, ?)"),
    update: db.prepare("UPDATE user_data SET version = version + 1, data = ?, updated_at = ? WHERE user_id = ? AND key = ? AND version = ?"),
  };
  const read = (uid: string, key: string) => {
    const row = q.get.get(uid, key) as unknown as { version: number; data: string } | undefined;
    return { version: row?.version ?? 0, items: row ? (JSON.parse(row.data) as unknown[]) : [] };
  };

  app.get<{ Params: { key: string } }>("/api/sync/:key", async (req, reply) => {
    const a = auth(req);
    if (!a) return reply.code(401).send({ message: "Not signed in." });
    if (!KEYS[req.params.key]) return reply.code(404).send({ message: "Unknown list." });
    return { owner: a.user.id, ...read(a.user.id, req.params.key) };
  });

  app.put<{ Params: { key: string } }>("/api/sync/:key", { config: { rateLimit: limit } }, async (req, reply) => {
    const a = auth(req);
    if (!a) return reply.code(401).send({ message: "Not signed in." });
    const validate = KEYS[req.params.key];
    if (!validate) return reply.code(404).send({ message: "Unknown list." });
    const b = isRecord(req.body) ? req.body : {};
    const base = typeof b.baseVersion === "number" && Number.isInteger(b.baseVersion) && b.baseVersion >= 0 ? b.baseVersion : null;
    const items = validate(b.items);
    if (base === null || !items) return reply.code(400).send({ message: "That list isn't valid." });

    const cur = read(a.user.id, req.params.key);
    const stale = () => reply.code(409).send({ message: "Your list changed on another device.", owner: a.user.id, ...read(a.user.id, req.params.key) });
    if (cur.version !== base) return stale();
    const now = Date.now(), data = JSON.stringify(items);
    try {
      if (cur.version === 0) q.insert.run(a.user.id, req.params.key, data, now);
      else if (!q.update.run(data, now, a.user.id, req.params.key, base).changes) return stale();
    } catch (e) {
      if (/UNIQUE|constraint/i.test(String(e))) return stale(); // someone else created it first
      throw e;
    }
    return { owner: a.user.id, version: cur.version + 1, items };
  });
}
