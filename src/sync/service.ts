/**
 * Sync boundary for per-account lists (saved places, trusted contacts). The server owns the copy; the app keeps
 * working from local storage and syncs in the background. Writes are versioned: a push names the version it was
 * based on and a stale one is answered with the current list ("conflict") instead of overwriting it.
 */
export type SyncKey = "places" | "contacts";
export interface SyncList { owner: string; version: number; items: unknown[] }
export type PullResult = ({ status: "ok" } & SyncList) | { status: "failed"; message: string };
export type PushResult = ({ status: "ok" } & SyncList) | ({ status: "conflict" } & SyncList) | { status: "failed"; message: string };

export interface SyncService {
  pull(key: SyncKey): Promise<PullResult>;
  push(key: SyncKey, baseVersion: number, items: unknown[]): Promise<PushResult>;
}
