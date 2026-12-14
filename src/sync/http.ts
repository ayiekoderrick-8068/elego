import type { PullResult, PushResult, SyncKey, SyncList, SyncService } from "./service";

/** SyncService backed by the Elego server (GET/PUT /api/sync/:key). */
const UNREACHABLE = "Can't reach the server.";
type Wire = Partial<SyncList> & { message?: unknown };
const isList = (j: Wire): j is SyncList => typeof j.owner === "string" && typeof j.version === "number" && Array.isArray(j.items);

export function createHttpSyncService(base = "/api"): SyncService {
  async function call(method: string, key: SyncKey, body?: unknown): Promise<{ status: number; json: Wire } | null> {
    try {
      const r = await fetch(`${base}/sync/${key}`, {
        method, credentials: "include",
        headers: body === undefined ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: r.status, json: (await r.json().catch(() => ({}))) as Wire };
    } catch { return null; }
  }
  const fail = (r: { json: Wire } | null) => ({ status: "failed" as const, message: r ? (typeof r.json.message === "string" ? r.json.message : "Sync failed.") : UNREACHABLE });
  return {
    async pull(key): Promise<PullResult> {
      const r = await call("GET", key);
      return r && r.status === 200 && isList(r.json) ? { status: "ok", owner: r.json.owner, version: r.json.version, items: r.json.items } : fail(r);
    },
    async push(key, baseVersion, items): Promise<PushResult> {
      const r = await call("PUT", key, { baseVersion, items });
      if (r && r.status === 200 && isList(r.json)) return { status: "ok", owner: r.json.owner, version: r.json.version, items: r.json.items };
      if (r && r.status === 409 && isList(r.json)) return { status: "conflict", owner: r.json.owner, version: r.json.version, items: r.json.items };
      return fail(r);
    },
  };
}
