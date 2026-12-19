import { customAlphabet } from "nanoid";
import crypto from "node:crypto";

const alpha = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 12);
let last = 0;
let seq = 0;

/** Time-sortable id: 9 chars base36 millis + 3 seq + random. */
export function id(): string {
  const now = Date.now();
  seq = now === last ? seq + 1 : 0;
  last = now;
  return now.toString(36).padStart(9, "0") + seq.toString(36).padStart(3, "0") + alpha().slice(0, 6);
}

export function token(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function sha256(s: string): string {
  return crypto.createHash("sha256").update(s).digest("hex");
}
