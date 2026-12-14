/**
 * Creates a DRIVER account. Drivers can never self-register: the role is assigned server-side only.
 * Usage:  DRIVER_PASSWORD='…' npm run create-driver -- "Full Name" 0712345678 [email]
 * The password comes from the environment so it doesn't end up in shell history or the process list.
 */
import { randomUUID } from "node:crypto";
import { openDb } from "../db.js";
import { hashPassword } from "../passwords.js";
import { normalizePhone } from "../phone.js";

const [name, phoneRaw, emailRaw] = process.argv.slice(2);
const password = process.env.DRIVER_PASSWORD ?? "";
const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
const email = emailRaw ? emailRaw.trim().toLowerCase() : null;

if (!name || name.trim().length < 2 || !phone || password.length < 8) {
  console.error('Usage: DRIVER_PASSWORD=<min 8 chars> npm run create-driver -- "Full Name" <Kenyan mobile> [email]');
  process.exit(1);
}
const db = openDb(process.env.DATABASE_PATH ?? "data/elego.db");
try {
  db.prepare("INSERT INTO users (id, name, phone, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, 'driver', ?)")
    .run(randomUUID(), name.trim(), phone, email, await hashPassword(password), Date.now());
  console.log(`Driver account created for ${phone}.`);
} catch (e) {
  console.error(/UNIQUE/.test(String(e)) ? "An account with that phone or email already exists." : "Could not create the driver account.");
  process.exit(1);
}
