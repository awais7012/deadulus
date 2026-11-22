import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 32;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}.${scryptSync(password, salt, KEY_LENGTH).toString("hex")}`;
}

export function verifyPassword(password: string, saved: string | null): boolean {
  if (!saved) return false;
  const [salt, hash] = saved.split(".");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, KEY_LENGTH);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export function digestToken(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function newToken(): string {
  return randomBytes(32).toString("hex");
}

export function parseSessionCookie(cookieHeader: string | undefined): string {
  if (!cookieHeader) return "";
  const entry = cookieHeader.split(/;\s*/).find((part) => part.startsWith("sid="));
  return entry ? entry.slice(4) : "";
}
