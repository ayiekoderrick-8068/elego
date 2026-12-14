import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export type Db = DatabaseSync;

/** Open (and migrate) the SQLite database. Pass ":memory:" for tests. */
export function openDb(path: string): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id            TEXT PRIMARY KEY,
      name          TEXT NOT NULL,
      phone         TEXT NOT NULL UNIQUE,
      email         TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      role          TEXT NOT NULL CHECK (role IN ('passenger', 'driver')),
      failed_logins INTEGER NOT NULL DEFAULT 0,
      locked_until  INTEGER NOT NULL DEFAULT 0,
      created_at    INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
    CREATE TABLE IF NOT EXISTS rides (
      id           TEXT PRIMARY KEY,
      passenger_id TEXT NOT NULL REFERENCES users(id),
      driver_id    TEXT REFERENCES users(id),
      pickup       TEXT NOT NULL,
      destination  TEXT NOT NULL,
      ride_type    TEXT NOT NULL,
      payment      TEXT NOT NULL,
      status       TEXT NOT NULL CHECK (status IN ('searching','accepted','arrived','in_progress','completed','cancelled')),
      cancelled_by TEXT,
      cancel_reason TEXT,
      created_at   INTEGER NOT NULL,
      updated_at   INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS rides_one_active_per_passenger ON rides(passenger_id) WHERE status IN ('searching','accepted','arrived','in_progress');
    CREATE UNIQUE INDEX IF NOT EXISTS rides_one_active_per_driver ON rides(driver_id) WHERE driver_id IS NOT NULL AND status IN ('accepted','arrived','in_progress');
    CREATE TABLE IF NOT EXISTS ratings (
      ride_id      TEXT PRIMARY KEY REFERENCES rides(id),
      passenger_id TEXT NOT NULL REFERENCES users(id),
      driver_id    TEXT NOT NULL REFERENCES users(id),
      stars        INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
      tags         TEXT NOT NULL DEFAULT '[]',
      comment      TEXT,
      created_at   INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ratings_driver ON ratings(driver_id, created_at);
    CREATE TABLE IF NOT EXISTS messages (
      id         TEXT PRIMARY KEY,
      ride_id    TEXT NOT NULL REFERENCES rides(id),
      sender_id  TEXT NOT NULL REFERENCES users(id),
      body       TEXT NOT NULL,
      client_id  TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS messages_ride ON messages(ride_id, created_at);
    CREATE UNIQUE INDEX IF NOT EXISTS messages_client ON messages(sender_id, client_id) WHERE client_id IS NOT NULL;
    CREATE TABLE IF NOT EXISTS user_data (
      user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      key        TEXT NOT NULL,
      version    INTEGER NOT NULL,
      data       TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, key)
    );
  `);
  return db;
}
