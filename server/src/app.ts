import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Db } from "./db.js";
import { DUMMY_HASH, hashPassword, verifyPassword } from "./passwords.js";
import { normalizePhone } from "./phone.js";
import { registerRides } from "./rides.js";
import { registerMessages } from "./messages.js";
import { registerSync } from "./sync.js";
import { registerAccount, type ConfirmResult } from "./account.js";
import { registerStatic } from "./static.js";

export interface AppOptions {
  db: Db;
  /** Origins allowed to make state-changing requests (CSRF defence in depth on top of SameSite=Lax). */
  allowedOrigins?: string[];
  /** true in production: cookies are marked Secure. */
  secureCookies?: boolean;
  logger?: boolean;
  /** Trust X-Forwarded-* from the reverse proxy in front of the server (true only when behind one). */
  trustProxy?: boolean;
  /** Directory of the built web app to serve (with SPA fallback + CSP). Omit in dev, where Vite serves it. */
  staticDir?: string;
  limits?: { login?: number; register?: number; message?: number; sync?: number; account?: number; windowMs?: number };
}

const COOKIE = "elego_sid";
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_FAILED = 5;
const LOCK_MS = 15 * 60 * 1000;
const MIN_PASSWORD = 8, MAX_PASSWORD = 128;

type Role = "passenger" | "driver";
interface UserRow { id: string; name: string; phone: string; email: string | null; password_hash: string; role: Role; failed_logins: number; locked_until: number }

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : null);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function buildApp(opts: AppOptions) {
  const { db } = opts;
  const allowed = new Set(opts.allowedOrigins ?? ["http://localhost:5173", "http://127.0.0.1:5173"]);
  const app = Fastify({
    logger: opts.logger ? { level: "info", redact: ["req.headers.cookie", "req.headers.authorization", "res.headers['set-cookie']"] } : false,
    bodyLimit: 10 * 1024,
    trustProxy: opts.trustProxy ?? false,
  });

  void app.register(helmet, {
    contentSecurityPolicy: opts.staticDir
      ? { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", "data:", "blob:"], fontSrc: ["'self'"], connectSrc: ["'self'"], objectSrc: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"] } }
      : false,
  });
  void app.register(cookie);
  void app.register(rateLimit, { global: false });

  // Generic error responses: never leak internals.
  app.setErrorHandler((err: { statusCode?: number }, _req, reply) => {
    const code = err.statusCode && err.statusCode >= 400 && err.statusCode < 500 ? err.statusCode : 500;
    void reply.code(code).send({ message: code === 500 ? "Something went wrong. Please try again." : code === 429 ? "Too many attempts. Please wait a moment and try again." : "Invalid request." });
  });

  // CSRF defence in depth: when a browser sends an Origin on a state-changing request, it must be allowed.
  app.addHook("onRequest", async (req, reply) => {
    if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return;
    const origin = req.headers.origin;
    if (origin && !allowed.has(origin)) return reply.code(403).send({ message: "Request origin not allowed." });
  });

  const q = {
    userById: db.prepare("SELECT * FROM users WHERE id = ?"),
    userByPhone: db.prepare("SELECT * FROM users WHERE phone = ?"),
    userByEmail: db.prepare("SELECT * FROM users WHERE email = ?"),
    insertUser: db.prepare("INSERT INTO users (id, name, phone, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, 'passenger', ?)"),
    insertSession: db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)"),
    sessionUser: db.prepare("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?"),
    deleteSession: db.prepare("DELETE FROM sessions WHERE token_hash = ?"),
    deleteOtherSessions: db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?"),
    deleteExpired: db.prepare("DELETE FROM sessions WHERE expires_at <= ?"),
    setFailed: db.prepare("UPDATE users SET failed_logins = ?, locked_until = ? WHERE id = ?"),
    setPassword: db.prepare("UPDATE users SET password_hash = ? WHERE id = ?"),
    setProfile: db.prepare("UPDATE users SET name = ?, phone = ?, email = ? WHERE id = ?"),
  };

  function startSession(reply: FastifyReply, userId: string) {
    const token = randomBytes(32).toString("base64url");
    const now = Date.now();
    q.deleteExpired.run(now);
    q.insertSession.run(sha256(token), userId, now, now + SESSION_MS);
    void reply.setCookie(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: !!opts.secureCookies, path: "/", maxAge: SESSION_MS / 1000 });
  }

  function auth(req: FastifyRequest): { user: UserRow; tokenHash: string } | null {
    const token = req.cookies[COOKIE];
    if (!token || token.length > 100) return null;
    const tokenHash = sha256(token);
    const user = q.sessionUser.get(tokenHash, Date.now()) as unknown as UserRow | undefined;
    return user ? { user, tokenHash } : null;
  }

  const publicUser = (u: UserRow) => ({ role: u.role, name: u.name, phone: u.phone, email: u.email });
  const windowMs = opts.limits?.windowMs ?? 60_000;

  // Routes live in a child plugin so they load AFTER the rate-limit/cookie/helmet plugins.
  void app.register(async (app) => {
  // Re-confirm the current password (for export/deletion). Wrong attempts share the sign-in lockout.
  async function confirmPassword(u: UserRow, password: string): Promise<ConfirmResult> {
    if (u.locked_until > Date.now()) { await verifyPassword(password, DUMMY_HASH); return "locked"; }
    if (await verifyPassword(password, u.password_hash)) { if (u.failed_logins) q.setFailed.run(0, 0, u.id); return "ok"; }
    const fails = u.failed_logins + 1;
    q.setFailed.run(fails >= MAX_FAILED ? 0 : fails, fails >= MAX_FAILED ? Date.now() + LOCK_MS : 0, u.id);
    return "wrong";
  }
  registerAccount(app, { db, auth, confirmPassword, clearSession: (reply) => void reply.clearCookie(COOKIE, { path: "/" }), limit: { max: opts.limits?.account ?? 5, timeWindow: opts.limits?.windowMs ?? 60_000 } });

  registerRides(app, db, auth);
  registerSync(app, db, auth, { max: opts.limits?.sync ?? 60, timeWindow: opts.limits?.windowMs ?? 60_000 });
  registerMessages(app, db, auth, { max: opts.limits?.message ?? 30, timeWindow: opts.limits?.windowMs ?? 60_000 });

  app.get("/api/health", async () => ({ ok: true }));

  app.post("/api/auth/register", { config: { rateLimit: { max: opts.limits?.register ?? 5, timeWindow: windowMs } } }, async (req, reply) => {
    const b = isRecord(req.body) ? req.body : {};
    const name = str(b.name, 80)?.trim() ?? "";
    const phone = typeof b.phone === "string" ? normalizePhone(b.phone) : null;
    const emailRaw = b.email === undefined || b.email === "" ? null : str(b.email, 254)?.trim().toLowerCase() ?? "";
    const password = str(b.password, MAX_PASSWORD) ?? "";
    if (name.length < 2) return reply.code(400).send({ message: "Enter your full name." });
    if (!phone) return reply.code(400).send({ message: "Enter a valid Kenyan mobile number." });
    if (emailRaw !== null && !EMAIL.test(emailRaw)) return reply.code(400).send({ message: "Enter a valid email address." });
    if (password.length < MIN_PASSWORD) return reply.code(400).send({ message: `Password must be at least ${MIN_PASSWORD} characters.` });
    if (q.userByPhone.get(phone) || (emailRaw && q.userByEmail.get(emailRaw))) {
      return reply.code(409).send({ message: "An account with these details already exists. Try signing in." });
    }
    const id = randomUUID();
    q.insertUser.run(id, name, phone, emailRaw, await hashPassword(password), Date.now());
    startSession(reply, id);
    // Self-registration only ever creates passengers. Phone verification (OTP) needs an SMS provider and is not enabled yet.
    return reply.code(201).send({ role: "passenger" satisfies Role });
  });

  app.post("/api/auth/login", { config: { rateLimit: { max: opts.limits?.login ?? 10, timeWindow: windowMs } } }, async (req, reply) => {
    const b = isRecord(req.body) ? req.body : {};
    const id = str(b.id, 254)?.trim() ?? "";
    const password = str(b.password, MAX_PASSWORD) ?? "";
    const role = b.role === "driver" ? "driver" : b.role === "passenger" ? "passenger" : null;
    const generic = () => reply.code(401).send({ message: "Incorrect details. Check your email or phone and password." });
    if (!id || !password || !role) return reply.code(400).send({ message: "Enter your email or phone and password." });

    const key = id.includes("@") ? id.toLowerCase() : normalizePhone(id);
    const user = key ? ((id.includes("@") ? q.userByEmail.get(key) : q.userByPhone.get(key)) as unknown as UserRow | undefined) : undefined;
    if (user && user.locked_until > Date.now()) {
      await verifyPassword(password, DUMMY_HASH);
      return reply.code(429).send({ message: "Too many failed attempts. Try again in a few minutes." });
    }
    const ok = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH);
    // The role the user asks for must match the role the SERVER assigned; otherwise treat it like a wrong password.
    if (!user || !ok || user.role !== role) {
      if (user) {
        const fails = user.failed_logins + 1;
        q.setFailed.run(fails >= MAX_FAILED ? 0 : fails, fails >= MAX_FAILED ? Date.now() + LOCK_MS : 0, user.id);
      }
      return generic();
    }
    q.setFailed.run(0, 0, user.id);
    startSession(reply, user.id);
    return { role: user.role };
  });

  app.post("/api/auth/logout", async (req, reply) => {
    const a = auth(req);
    if (a) q.deleteSession.run(a.tokenHash);
    void reply.clearCookie(COOKIE, { path: "/" });
    return { ok: true };
  });

  app.get("/api/auth/me", async (req, reply) => {
    const a = auth(req);
    if (!a) return reply.code(401).send({ message: "Not signed in." });
    return publicUser(a.user);
  });

  app.patch("/api/auth/profile", async (req, reply) => {
    const a = auth(req);
    if (!a) return reply.code(401).send({ message: "Not signed in." });
    const b = isRecord(req.body) ? req.body : {};
    const name = str(b.name, 80)?.trim() ?? "";
    const phone = typeof b.phone === "string" ? normalizePhone(b.phone) : null;
    const email = b.email === undefined || b.email === "" ? null : str(b.email, 254)?.trim().toLowerCase() ?? "";
    if (name.length < 2) return reply.code(400).send({ message: "Enter your full name." });
    if (!phone) return reply.code(400).send({ message: "Enter a valid Kenyan mobile number." });
    if (email !== null && !EMAIL.test(email)) return reply.code(400).send({ message: "Enter a valid email address." });
    const byPhone = q.userByPhone.get(phone) as unknown as UserRow | undefined;
    const byEmail = email ? (q.userByEmail.get(email) as unknown as UserRow | undefined) : undefined;
    if ((byPhone && byPhone.id !== a.user.id) || (byEmail && byEmail.id !== a.user.id)) {
      return reply.code(409).send({ message: "Those details are already used by another account." });
    }
    q.setProfile.run(name, phone, email, a.user.id);
    return publicUser({ ...a.user, name, phone, email });
  });

  app.post("/api/auth/password", { config: { rateLimit: { max: opts.limits?.login ?? 10, timeWindow: windowMs } } }, async (req, reply) => {
    const a = auth(req);
    if (!a) return reply.code(401).send({ message: "Not signed in." });
    const b = isRecord(req.body) ? req.body : {};
    const current = str(b.current, MAX_PASSWORD) ?? "";
    const next = str(b.next, MAX_PASSWORD) ?? "";
    if (next.length < MIN_PASSWORD) return reply.code(400).send({ message: `Password must be at least ${MIN_PASSWORD} characters.` });
    if (!(await verifyPassword(current, a.user.password_hash))) return reply.code(403).send({ message: "Your current password is incorrect." });
    q.setPassword.run(await hashPassword(next), a.user.id);
    q.deleteOtherSessions.run(a.user.id, a.tokenHash); // revoke every other device
    return { ok: true };
  });

  });

  if (opts.staticDir) registerStatic(app, opts.staticDir);

  return app;
}
