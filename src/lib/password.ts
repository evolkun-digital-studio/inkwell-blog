import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const DUMMY_PASSWORD_HASH = `scrypt:00000000000000000000000000000000:${scryptSync("invalid-password", "00000000000000000000000000000000", 64).toString("hex")}`;

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string | null | undefined) {
  if (!stored) return false;
  const [, salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, "hex");
  const b = scryptSync(password, salt, 64);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Always performs scrypt, even when an account was not found, to reduce login timing disclosure. */
export function verifyPasswordOrDummy(password: string, stored: string | null | undefined) {
  return verifyPassword(password, stored || DUMMY_PASSWORD_HASH) && !!stored;
}
