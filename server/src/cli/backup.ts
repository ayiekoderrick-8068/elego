import { DatabaseSync, backup } from "node:sqlite";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

/**
 * Consistent online backup of the SQLite database (safe while the server is running).
 *   DATABASE_PATH   source (default data/elego.db)
 *   BACKUP_DIR      destination folder (default data/backups)
 *   BACKUP_KEEP     how many newest backups to keep (default 14)
 * Note: a backup taken before an account deletion still contains that account's data until it is rotated out.
 */
const src = process.env.DATABASE_PATH ?? "data/elego.db";
const dir = process.env.BACKUP_DIR ?? "data/backups";
const keep = Math.max(1, Number(process.env.BACKUP_KEEP ?? 14) || 14);

mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const dest = join(dir, `elego-${stamp}.db`);

const db = new DatabaseSync(src, { readOnly: true });
try {
  await backup(db, dest);
} finally {
  db.close();
}

const old = readdirSync(dir).filter((f) => /^elego-.*\.db$/.test(f)).sort().reverse().slice(keep);
for (const f of old) rmSync(join(dir, f));
console.log(`Backup written to ${dest} (kept newest ${keep}).`);
