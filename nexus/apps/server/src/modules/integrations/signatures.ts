/** Signaturprüfung eingehender Webhooks (reine Funktionen, getestet in test/integrations.test.ts). */
import crypto from "node:crypto";
import type { SignatureKind } from "./providers.js";

export type VerifyResult = { ok: true } | { ok: false; reason: string };

const hmac = (secret: string, data: Buffer | string, enc: "hex" | "base64") => crypto.createHmac("sha256", secret).update(data).digest(enc);

/** Konstante Laufzeit; unterschiedliche Längen → false. */
export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a), bb = Buffer.from(b);
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/** Stripe: Header „t=…,v1=…“, signiert wird `${t}.${rawBody}`; Zeitstempel-Toleranz (Standard 5 Min.). */
export function verifyStripe(raw: Buffer, header: string | undefined, secret: string, toleranceSec = 300, nowSec = Math.floor(Date.now() / 1000)): VerifyResult {
  if (!header) return { ok: false, reason: "Stripe-Signature fehlt" };
  let t = "";
  const v1: string[] = [];
  for (const part of header.split(",")) {
    const [k, v] = part.split("=", 2).map((s) => s?.trim());
    if (k === "t") t = v ?? "";
    else if (k === "v1" && v) v1.push(v);
  }
  if (!/^\d+$/.test(t) || !v1.length) return { ok: false, reason: "Stripe-Signature ungültig formatiert" };
  const expected = hmac(secret, Buffer.concat([Buffer.from(`${t}.`), raw]), "hex");
  if (!v1.some((s) => safeEqual(s, expected))) return { ok: false, reason: "Signatur stimmt nicht" };
  if (Math.abs(nowSec - Number(t)) > toleranceSec) return { ok: false, reason: "Zeitstempel außerhalb der Toleranz" };
  return { ok: true };
}
export const signStripe = (raw: Buffer | string, secret: string, t = Math.floor(Date.now() / 1000)) =>
  `t=${t},v1=${hmac(secret, Buffer.concat([Buffer.from(`${t}.`), Buffer.from(raw)]), "hex")}`;

/** Shopify & WooCommerce: base64(HMAC-SHA256(rawBody)). */
export function verifyBase64Hmac(raw: Buffer, header: string | undefined, secret: string, name: string): VerifyResult {
  if (!header) return { ok: false, reason: `${name} fehlt` };
  return safeEqual(header.trim(), hmac(secret, raw, "base64")) ? { ok: true } : { ok: false, reason: "Signatur stimmt nicht" };
}
export const signBase64 = (raw: Buffer | string, secret: string) => hmac(secret, raw, "base64");

/** GitHub: „sha256=<hex>“. */
export function verifyGithub(raw: Buffer, header: string | undefined, secret: string): VerifyResult {
  if (!header) return { ok: false, reason: "X-Hub-Signature-256 fehlt" };
  if (!header.startsWith("sha256=")) return { ok: false, reason: "X-Hub-Signature-256 ungültig formatiert" };
  return safeEqual(header.slice(7).trim().toLowerCase(), hmac(secret, raw, "hex")) ? { ok: true } : { ok: false, reason: "Signatur stimmt nicht" };
}
export const signGithub = (raw: Buffer | string, secret: string) => `sha256=${hmac(secret, raw, "hex")}`;

/** Generisch: X-Nexus-Signature = hex(HMAC-SHA256(rawBody)), optional mit Präfix „sha256=“. */
export function verifyGeneric(raw: Buffer, header: string | undefined, secret: string): VerifyResult {
  if (!header) return { ok: false, reason: "X-Nexus-Signature fehlt" };
  const v = header.trim().replace(/^sha256=/i, "").toLowerCase();
  return safeEqual(v, hmac(secret, raw, "hex")) ? { ok: true } : { ok: false, reason: "Signatur stimmt nicht" };
}
export const signGeneric = (raw: Buffer | string, secret: string) => hmac(secret, raw, "hex");

type Headers = Record<string, string | string[] | undefined>;
const h = (headers: Headers, name: string) => { const v = headers[name.toLowerCase()]; return Array.isArray(v) ? v[0] : v; };

/** Prüft je nach Anbieter den passenden Header. */
export function verifySignature(kind: SignatureKind, raw: Buffer, headers: Headers, secret: string, nowSec?: number): VerifyResult {
  if (!secret) return { ok: false, reason: "Kein Secret hinterlegt" };
  switch (kind) {
    case "stripe": return verifyStripe(raw, h(headers, "stripe-signature"), secret, 300, nowSec);
    case "shopify": return verifyBase64Hmac(raw, h(headers, "x-shopify-hmac-sha256"), secret, "X-Shopify-Hmac-Sha256");
    case "woocommerce": return verifyBase64Hmac(raw, h(headers, "x-wc-webhook-signature"), secret, "X-WC-Webhook-Signature");
    case "github": return verifyGithub(raw, h(headers, "x-hub-signature-256"), secret);
    default: return verifyGeneric(raw, h(headers, "x-nexus-signature"), secret);
  }
}

/** Header für ein selbst signiertes Test-Ereignis. */
export function signHeaders(kind: SignatureKind, raw: string, secret: string, eventType: string): Record<string, string> {
  switch (kind) {
    case "stripe": return { "stripe-signature": signStripe(raw, secret) };
    case "shopify": return { "x-shopify-hmac-sha256": signBase64(raw, secret), "x-shopify-topic": eventType };
    case "woocommerce": return { "x-wc-webhook-signature": signBase64(raw, secret), "x-wc-webhook-topic": eventType };
    case "github": return { "x-hub-signature-256": signGithub(raw, secret), "x-github-event": eventType };
    default: return { "x-nexus-signature": signGeneric(raw, secret), "x-nexus-event": eventType };
  }
}

/** Ereignistyp aus Headern/Body ableiten. */
export function eventTypeOf(kind: SignatureKind, headers: Headers, body: any): string {
  switch (kind) {
    case "stripe": return String(body?.type ?? "");
    case "shopify": return h(headers, "x-shopify-topic") ?? "";
    case "woocommerce": return h(headers, "x-wc-webhook-topic") ?? "";
    case "github": return h(headers, "x-github-event") ?? "";
    default: return String(h(headers, "x-nexus-event") ?? body?.event ?? body?.type ?? "");
  }
}
