import type { AuthService, Result, Role } from "./service";

/**
 * AuthService backed by the Elego server (server/). The server owns the session (httpOnly cookie, never readable by
 * this code) and decides the role. Anything the server doesn't support yet (SMS codes, password reset by code) stays
 * unavailable rather than pretending to work.
 */
const UNREACHABLE = "Can't reach the server. Check your connection and try again.";
const NOT_SUPPORTED = "Phone verification isn't available yet. Nothing was sent.";

export function createHttpAuthService(base = "/api"): AuthService {
  async function call<T>(method: string, path: string, body?: unknown): Promise<{ status: number; res: Result<T> }> {
    try {
      const r = await fetch(base + path, {
        method,
        credentials: "include",
        headers: body === undefined ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const json = (await r.json().catch(() => ({}))) as { message?: unknown };
      if (r.ok) return { status: r.status, res: { ok: true, data: json as T } };
      return { status: r.status, res: { ok: false, message: typeof json.message === "string" ? json.message : "Something went wrong. Please try again." } };
    } catch {
      return { status: 0, res: { ok: false, message: UNREACHABLE } };
    }
  }
  const off = async (): Promise<{ ok: false; message: string }> => ({ ok: false, message: NOT_SUPPORTED });

  return {
    async signIn({ id, password, role }) {
      return (await call<{ role: Role }>("POST", "/auth/login", { id, password, role })).res;
    },
    async register({ name, phone, email, password }) {
      const { res } = await call<{ role: Role }>("POST", "/auth/register", { name, phone, email, password });
      return res.ok ? { ok: true, data: { role: res.data.role } } : res;
    },
    requestOtp: off,
    verifyOtp: off,
    requestPasswordReset: off,
    resetPassword: off,
    async restoreSession() {
      const { status, res } = await call<{ role: Role }>("GET", "/auth/me");
      if (res.ok) return { ok: true, data: { role: res.data.role } };
      return status === 401 ? { ok: true, data: null } : res;
    },
    async updateProfile({ name, phone, email }) {
      const { res } = await call("PATCH", "/auth/profile", { name, phone, email });
      return res.ok ? { ok: true, data: undefined } : res;
    },
    async changePassword({ current, next }) {
      const { res } = await call("POST", "/auth/password", { current, next });
      return res.ok ? { ok: true, data: undefined } : res;
    },
    async exportData({ password }) {
      try {
        const r = await fetch(base + "/account/export", {
          method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }),
        });
        if (!r.ok) {
          const j = (await r.json().catch(() => ({}))) as { message?: unknown };
          return { ok: false, message: typeof j.message === "string" ? j.message : "Something went wrong. Please try again." };
        }
        const name = /filename="([\w.-]+)"/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? "elego-data.json";
        return { ok: true, data: { filename: name, contents: await r.text() } };
      } catch { return { ok: false, message: UNREACHABLE }; }
    },
    async deleteAccount({ password }) {
      const { res } = await call("POST", "/account/delete", { password });
      return res.ok ? { ok: true, data: undefined } : res;
    },
    async signOut() {
      await call("POST", "/auth/logout", {});
    },
  };
}
