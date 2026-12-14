import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const N = 32768, R = 8, P = 1, KEYLEN = 64;
const MAXMEM = 128 * 1024 * 1024;

function derive(password: string, salt: Buffer, opts: ScryptOptions, keylen: number): Promise<Buffer> {
  return new Promise((res, rej) => scrypt(password.normalize("NFKC"), salt, keylen, opts, (e, k) => (e ? rej(e) : res(k))));
}

/** Format: scrypt$N$r$p$saltB64$hashB64. Passwords are never stored or logged in plain text. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, { N, r: R, p: P, maxmem: MAXMEM }, KEYLEN);
  return ["scrypt", N, R, P, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, saltB64, hashB64] = stored.split("$");
  if (alg !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const key = await derive(password, Buffer.from(saltB64, "base64"), { N: +n, r: +r, p: +p, maxmem: MAXMEM }, expected.length);
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/** Verified against when the account doesn't exist, so response time doesn't reveal which accounts exist. */
export const DUMMY_HASH = await hashPassword(randomBytes(12).toString("hex"));
