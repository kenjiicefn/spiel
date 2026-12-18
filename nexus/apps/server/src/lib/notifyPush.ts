/**
 * Web-Push ohne Zusatzpakete: VAPID (RFC 8292) + Nachrichtenverschlüsselung aes128gcm (RFC 8291) mit node:crypto.
 * Der VAPID-Schlüssel wird beim ersten Bedarf erzeugt und verschlüsselt (AES-256-GCM, SECRET_KEY) im Datenverzeichnis
 * gespeichert – nie im Repository, nie in der Datenbank-Sicherung im Klartext.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";
import { encrypt, decrypt } from "./crypto.js";
import { assertPublicUrl, safeRequest } from "../modules/integrations/safeHttp.js";

const b64u = (b: Buffer | Uint8Array) => Buffer.from(b).toString("base64url");
const fromB64u = (s: string) => Buffer.from(s, "base64url");

// ---------------------------------------------------------------- VAPID-Schlüssel
export interface VapidKeys { publicKey: string; privateJwk: Record<string, any> }
let vapidCache: VapidKeys | null = null;
const vapidFile = () => path.join(config.dataDir, "vapid.enc");

export function generateVapid(): VapidKeys {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwk = publicKey.export({ format: "jwk" });
  const raw = Buffer.concat([Buffer.from([4]), fromB64u(jwk.x!), fromB64u(jwk.y!)]);
  return { publicKey: b64u(raw), privateJwk: privateKey.export({ format: "jwk" }) };
}

export function getVapid(): VapidKeys {
  if (vapidCache) return vapidCache;
  const f = vapidFile();
  try {
    const v = JSON.parse(decrypt(fs.readFileSync(f, "utf8").trim())) as VapidKeys;
    if (v?.publicKey && v?.privateJwk?.d) return (vapidCache = v);
  } catch { /* fehlt oder unlesbar → neu erzeugen */ }
  const v = generateVapid();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, encrypt(JSON.stringify(v)), { mode: 0o600 });
  try { fs.linkSync(tmp, f); } catch { /* parallel angelegt → bestehende Datei gewinnt */ }
  fs.rmSync(tmp, { force: true });
  try { return (vapidCache = JSON.parse(decrypt(fs.readFileSync(f, "utf8").trim()))); } catch { return (vapidCache = v); }
}
export const vapidPublicKey = () => getVapid().publicKey;
export function _resetVapidCache() { vapidCache = null; }

function vapidSubject() {
  if (process.env.VAPID_SUBJECT) return process.env.VAPID_SUBJECT;
  return config.publicUrl.startsWith("https://") ? config.publicUrl : "mailto:push@nexus.invalid";
}

export function vapidAuthHeader(endpoint: string, keys: VapidKeys = getVapid(), now = Date.now()): string {
  const aud = new URL(endpoint).origin;
  const head = b64u(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(Buffer.from(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: vapidSubject() })));
  const key = crypto.createPrivateKey({ key: keys.privateJwk, format: "jwk" });
  const sig = crypto.sign("sha256", Buffer.from(`${head}.${claims}`), { key, dsaEncoding: "ieee-p1363" });
  return `vapid t=${head}.${claims}.${b64u(sig)}, k=${keys.publicKey}`;
}

// ---------------------------------------------------------------- Verschlüsselung (RFC 8291)
const enc = (s: string) => Buffer.from(s, "utf8");
const hkdf = (ikm: Buffer, salt: Buffer, info: Buffer, len: number) => Buffer.from(crypto.hkdfSync("sha256", ikm, salt, info, len));

export function encryptPayload(plain: Buffer, uaPublic: Buffer, authSecret: Buffer, fixed?: { salt?: Buffer; asKeys?: crypto.ECDH }): Buffer {
  if (uaPublic.length !== 65 || uaPublic[0] !== 4) throw new Error("Ungültiger Abo-Schlüssel");
  if (authSecret.length !== 16) throw new Error("Ungültiges Auth-Geheimnis");
  const as = fixed?.asKeys ?? crypto.createECDH("prime256v1");
  if (!fixed?.asKeys) as.generateKeys();
  const asPublic = as.getPublicKey();
  const shared = as.computeSecret(uaPublic);
  const ikm = hkdf(shared, authSecret, Buffer.concat([enc("WebPush: info\0"), uaPublic, asPublic]), 32);
  const salt = fixed?.salt ?? crypto.randomBytes(16);
  const cek = hkdf(ikm, salt, enc("Content-Encoding: aes128gcm\0"), 16);
  const nonce = hkdf(ikm, salt, enc("Content-Encoding: nonce\0"), 12);
  if (plain.length > 3993) throw new Error("Nachricht zu groß");
  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const body = Buffer.concat([cipher.update(Buffer.concat([plain, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const header = Buffer.alloc(21); salt.copy(header, 0); header.writeUInt32BE(4096, 16); header[20] = 65;
  return Buffer.concat([header, asPublic, body]);
}

// ---------------------------------------------------------------- Abo prüfen & senden
export interface PushSub { endpoint: string; p256dh: string; auth: string }

/** Prüft Endpunkt (https, öffentlich) und Schlüssel eines Abos. Wirft mit deutscher Meldung. */
export function validateSubscription(s: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }): PushSub {
  const endpoint = typeof s.endpoint === "string" ? s.endpoint : "";
  if (!endpoint || endpoint.length > 1000) throw new Error("Ungültiger Push-Endpunkt");
  const u = assertPublicUrl(endpoint);
  if (u.protocol !== "https:" && process.env.NODE_ENV === "production") throw new Error("Push-Endpunkte müssen https verwenden");
  if (u.username || u.password) throw new Error("Ungültiger Push-Endpunkt");
  const p = typeof s.keys?.p256dh === "string" ? s.keys.p256dh : "", a = typeof s.keys?.auth === "string" ? s.keys.auth : "";
  const pk = fromB64u(p), au = fromB64u(a);
  if (pk.length !== 65 || pk[0] !== 4 || au.length !== 16) throw new Error("Ungültige Abo-Schlüssel");
  try { const e = crypto.createECDH("prime256v1"); e.generateKeys(); e.computeSecret(pk); } catch { throw new Error("Ungültiger Abo-Schlüssel"); }
  return { endpoint, p256dh: p, auth: a };
}

export type PushResult = { ok: true } | { ok: false; gone: boolean; status: number; error: string };

export async function sendPush(sub: PushSub, payload: unknown, opts: { ttl?: number; urgency?: "very-low" | "low" | "normal" | "high" } = {}): Promise<PushResult> {
  try {
    const body = encryptPayload(Buffer.from(JSON.stringify(payload)), fromB64u(sub.p256dh), fromB64u(sub.auth));
    const r = await safeRequest(sub.endpoint, {
      method: "POST", body, redirects: 0, timeoutMs: 10_000, maxBytes: 64 * 1024,
      headers: {
        "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: String(opts.ttl ?? 86400),
        urgency: opts.urgency ?? "normal", authorization: vapidAuthHeader(sub.endpoint),
      },
    });
    if (r.ok) return { ok: true };
    return { ok: false, gone: r.status === 404 || r.status === 410, status: r.status, error: `Push-Dienst antwortet ${r.status}` };
  } catch (e: any) {
    return { ok: false, gone: false, status: 0, error: String(e?.message ?? e).slice(0, 200) };
  }
}
