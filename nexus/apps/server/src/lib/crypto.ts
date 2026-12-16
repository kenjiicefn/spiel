import crypto from "node:crypto";
import { config } from "./config.js";

const key = crypto.createHash("sha256").update(config.secretKey).digest();

/** AES-256-GCM encryption for connector secrets stored at rest. */
export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64");
}

export function decrypt(blob: string): string {
  const buf = Buffer.from(blob, "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", key, buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8");
}

/** Marker für at-rest verschlüsselte Werte in Spalten, die früher Klartext enthielten (abwärtskompatibel). */
const SEAL_PREFIX = "enc1:";
export const isSealed = (v: unknown): v is string => typeof v === "string" && v.startsWith(SEAL_PREFIX);
/** Verschlüsselt (idempotent: bereits versiegelte Werte bleiben unverändert). */
export function seal(plain: string): string { return isSealed(plain) ? plain : SEAL_PREFIX + encrypt(plain); }
/** Entschlüsselt versiegelte Werte; Altwerte ohne Marker (Klartext) werden unverändert zurückgegeben. */
export function unseal(v: string): string { return isSealed(v) ? decrypt(v.slice(SEAL_PREFIX.length)) : v; }
/** Zeitkonstanter Vergleich zweier Strings. */
export function safeEqual(a: string, b: string): boolean {
  const x = crypto.createHash("sha256").update(a).digest(), y = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(x, y);
}
