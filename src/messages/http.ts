import type { ChatData, MessageService } from "./service";

/** MessageService backed by the Elego server. A message counts as sent only when the server confirms it. */
const UNREACHABLE = "Can't reach the server. Check your connection and try again.";

export function createHttpMessageService(base = "/api"): MessageService {
  async function call(method: string, body?: unknown): Promise<{ ok: boolean; json: Record<string, unknown> } | null> {
    try {
      const r = await fetch(base + "/messages", {
        method, credentials: "include",
        headers: body === undefined ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { ok: r.ok, json: (await r.json().catch(() => ({}))) as Record<string, unknown> };
    } catch { return null; }
  }
  const msg = (j: Record<string, unknown>) => (typeof j.message === "string" ? j.message : "Something went wrong. Please try again.");
  return {
    async send({ text, clientId }) {
      const r = await call("POST", { text, clientId });
      if (!r) return { ok: false, message: UNREACHABLE };
      return r.ok ? { ok: true, data: undefined } : { ok: false, message: msg(r.json) };
    },
    async list() {
      const r = await call("GET");
      if (!r) return { ok: false, message: UNREACHABLE };
      if (r.ok && Array.isArray(r.json.messages)) return { ok: true, data: r.json as unknown as ChatData };
      return { ok: false, message: msg(r.json) };
    },
  };
}
