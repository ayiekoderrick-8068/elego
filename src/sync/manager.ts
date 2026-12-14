import type { SyncKey, SyncService } from "./service";

/** Why a store changed. Only "local" (the user edited something) is ever pushed to the server. */
export type ChangeOrigin = "local" | "remote" | "clear";
export interface Syncable {
  key: SyncKey;
  get(): unknown[];
  /** Adopt a list that came from the server (validated by the store). */
  replaceAll(items: unknown): void;
  /** Forget everything on this device (different account signed in). */
  clear(): void;
  onChange(fn: (origin: ChangeOrigin) => void): () => void;
}
export interface SyncOptions {
  debounceMs?: number;
  retryMs?: number;
  onConflict?: (key: SyncKey) => void;
  storage?: Pick<Storage, "getItem" | "setItem">;
}
export const OWNER_KEY = "elego.sync.owner.v1";

/**
 * Local-first sync. On start: pull each list; server wins when it has data; a never-synced server (version 0) takes this
 * device's existing list (so places saved before accounts existed aren't lost). Afterwards every LOCAL edit is pushed
 * (debounced); a stale push gets the server's list back and adopts it. Network failures keep the edit and retry.
 *
 * Safety rules:
 *  - sign-out/clear and server-originated changes are never pushed (so signing out can't wipe the server copy);
 *  - if a different account signed in on this device, the previous account's local lists are cleared BEFORE pulling,
 *    so one person's places can never be uploaded into another person's account.
 */
export function startSync(service: SyncService, targets: Syncable[], opts: SyncOptions = {}): () => void {
  const { debounceMs = 800, retryMs = 15_000, onConflict } = opts;
  const store = opts.storage ?? localStorage;
  let stopped = false;
  const version: Partial<Record<SyncKey, number>> = {};
  const dirty: Partial<Record<SyncKey, boolean>> = {};
  const busy: Partial<Record<SyncKey, boolean>> = {};
  const timers = new Map<SyncKey, ReturnType<typeof setTimeout>>();
  const byKey = new Map(targets.map((t) => [t.key, t]));

  const later = (key: SyncKey, ms: number) => {
    clearTimeout(timers.get(key));
    timers.set(key, setTimeout(() => void flush(key), ms));
  };

  async function flush(key: SyncKey) {
    const t = byKey.get(key)!;
    if (stopped || busy[key]) return;
    busy[key] = true;
    try {
      if (version[key] === undefined) { // never managed to pull: do that first
        await pullOne(key);
        if (stopped || version[key] === undefined) { if (!stopped) later(key, retryMs); return; }
        if (!dirty[key]) return;
      }
      if (!dirty[key]) return;
      const sent = JSON.stringify(t.get());
      const r = await service.push(key, version[key]!, t.get());
      if (stopped) return;
      if (r.status === "ok") {
        version[key] = r.version;
        if (JSON.stringify(t.get()) === sent) dirty[key] = false;
        else later(key, debounceMs); // edited again while saving
      } else if (r.status === "conflict") {
        version[key] = r.version;
        dirty[key] = false;
        t.replaceAll(r.items); // another device got there first: its list wins
        onConflict?.(key);
      } else {
        later(key, retryMs); // offline or server error: keep the edit and try again
      }
    } finally { busy[key] = false; }
  }

  async function pullOne(key: SyncKey) {
    const t = byKey.get(key)!;
    const r = await service.pull(key);
    if (stopped || r.status !== "ok") return;
    version[key] = r.version;
    if (r.version > 0) t.replaceAll(r.items);
    else if (t.get().length > 0) { dirty[key] = true; } // first sync: upload what this device already has
  }

  const unsubs = targets.map((t) => t.onChange((origin) => {
    if (origin !== "local") return; // never push a clear or a server-originated change
    dirty[t.key] = true;
    later(t.key, debounceMs);
  }));

  void (async () => {
    // Identify the account before touching any list.
    const probe = await service.pull(targets[0].key);
    if (stopped) return;
    if (probe.status !== "ok") { targets.forEach((t) => later(t.key, retryMs)); return; }
    let owner: string | null = null;
    try { owner = store.getItem(OWNER_KEY); } catch { /* ignore */ }
    if (owner && owner !== probe.owner) targets.forEach((t) => t.clear()); // someone else's data: not ours to upload
    try { store.setItem(OWNER_KEY, probe.owner); } catch { /* ignore */ }
    for (const t of targets) {
      await pullOne(t.key);
      if (stopped) return;
      if (version[t.key] === undefined) later(t.key, retryMs);
      else if (dirty[t.key]) void flush(t.key);
    }
  })();

  return () => {
    stopped = true;
    timers.forEach((id) => clearTimeout(id));
    unsubs.forEach((u) => u());
  };
}
