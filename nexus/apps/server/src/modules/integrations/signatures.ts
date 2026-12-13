/** Signaturprüfung eingehender Webhooks (reine Funktionen, getestet in test/integrations.test.ts). */
import crypto from "node:crypto";
import type { SignatureKind, SigSpec, WebhookDef } from "./providers/types.js";

type Headers = Record<string, string | string[] | undefined>;
const h = (headers: Headers, name: string) => { const v = headers[name.toLowerCase()]; return Array.isArray(v) ? v[0] : v; };

export type VerifyResult = { ok: true } | { ok: false; reason: string };

const hmac = (secret: string | Buffer, data: Buffer | string, enc: "hex" | "base64", algo: "sha256" | "sha1" = "sha256") => crypto.createHmac(algo, secret).update(data).digest(enc);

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


// ------------------------------------------------------------------ Deklarative Verfahren (providers/*.ts → spec)
type HmacSpec = Extract<SigSpec, { scheme: "hmac" }>;
type TsSpec = Extract<SigSpec, { scheme: "timestamped" }>;

/** HMAC über den Rohinhalt, optional mit Zeitstempel-Header davor (Zendesk: ts+body, Webflow: ts:body). */
function hmacPayload(spec: HmacSpec, raw: Buffer, headers: Headers): Buffer | null {
  if (!spec.timestampHeader) return raw;
  const ts = h(headers, spec.timestampHeader);
  if (!ts) return null;
  return Buffer.concat([Buffer.from(`${ts}${spec.join ?? ""}`), raw]);
}
export function verifyHmacSpec(spec: HmacSpec, raw: Buffer, headers: Headers, secret: string): VerifyResult {
  const got = h(headers, spec.header);
  if (!got) return { ok: false, reason: `${spec.header} fehlt` };
  const payload = hmacPayload(spec, raw, headers);
  if (!payload) return { ok: false, reason: `${spec.timestampHeader} fehlt` };
  let v = got.trim();
  if (spec.prefix) { if (!v.toLowerCase().startsWith(spec.prefix.toLowerCase())) return { ok: false, reason: `${spec.header} ungültig formatiert` }; v = v.slice(spec.prefix.length); }
  const expected = hmac(secret, payload, spec.encoding, spec.algo ?? "sha256");
  if (spec.encoding === "hex") v = v.toLowerCase();
  return safeEqual(v, expected) ? { ok: true } : { ok: false, reason: "Signatur stimmt nicht" };
}

/** „t=…,v1=…“ (Calendly, Mux) bzw. „ts=…;h1=…“ (Paddle): signiert wird `${t}${join}${body}`. */
export function verifyTimestamped(spec: TsSpec, raw: Buffer, headers: Headers, secret: string, nowSec = Math.floor(Date.now() / 1000)): VerifyResult {
  const header = h(headers, spec.header);
  if (!header) return { ok: false, reason: `${spec.header} fehlt` };
  let t = ""; const sigs: string[] = [];
  for (const part of header.split(spec.partSep)) {
    const [k, v] = part.split("=", 2).map((x) => x?.trim());
    if (k === spec.tsKey) t = v ?? "";
    else if (k === spec.sigKey && v) sigs.push(v.toLowerCase());
  }
  if (!/^\d+$/.test(t) || !sigs.length) return { ok: false, reason: `${spec.header} ungültig formatiert` };
  const expected = hmac(secret, Buffer.concat([Buffer.from(`${t}${spec.join}`), raw]), "hex");
  if (!sigs.some((x) => safeEqual(x, expected))) return { ok: false, reason: "Signatur stimmt nicht" };
  if (Math.abs(nowSec - Number(t)) > (spec.toleranceSec ?? 300)) return { ok: false, reason: "Zeitstempel außerhalb der Toleranz" };
  return { ok: true };
}

/** Standard Webhooks / Svix: `${id}.${ts}.${body}`, Secret „whsec_<base64>“, Signaturen „v1,<base64>“ (mehrere mit Leerzeichen). */
const standardKey = (secret: string) => Buffer.from(secret.replace(/^whsec_/, ""), "base64");
export function verifyStandard(raw: Buffer, headers: Headers, secret: string, nowSec = Math.floor(Date.now() / 1000)): VerifyResult {
  const id = h(headers, "webhook-id") ?? h(headers, "svix-id");
  const ts = h(headers, "webhook-timestamp") ?? h(headers, "svix-timestamp");
  const sig = h(headers, "webhook-signature") ?? h(headers, "svix-signature");
  if (!id || !ts || !sig) return { ok: false, reason: "webhook-id/-timestamp/-signature fehlen" };
  if (!/^\d+$/.test(ts)) return { ok: false, reason: "Zeitstempel ungültig" };
  const expected = hmac(standardKey(secret), Buffer.concat([Buffer.from(`${id}.${ts}.`), raw]), "base64");
  const ok = sig.split(" ").some((s) => { const [v, val] = s.split(",", 2); return v === "v1" && !!val && safeEqual(val, expected); });
  if (!ok) return { ok: false, reason: "Signatur stimmt nicht" };
  if (Math.abs(nowSec - Number(ts)) > 300) return { ok: false, reason: "Zeitstempel außerhalb der Toleranz" };
  return { ok: true };
}

/** Geheimer Token im Header (GitLab, Telegram, Cloudflare). */
export function verifyToken(header: string, headers: Headers, secret: string): VerifyResult {
  const v = h(headers, header);
  if (!v) return { ok: false, reason: `${header} fehlt` };
  return safeEqual(v.trim(), secret) ? { ok: true } : { ok: false, reason: "Token stimmt nicht" };
}

/** Geheimer Schlüssel im URL-Pfad (Dienste ohne Signatur). */
export function verifyPathToken(pathToken: string | undefined, secret: string): VerifyResult {
  if (!pathToken) return { ok: false, reason: "Schlüssel in der URL fehlt – nutze die vollständige Webhook-URL" };
  return safeEqual(pathToken, secret) ? { ok: true } : { ok: false, reason: "Schlüssel in der URL stimmt nicht" };
}

/** Prüft je nach Anbieter den passenden Header. */
export function verifySignature(kind: SignatureKind, raw: Buffer, headers: Headers, secret: string, nowSec?: number, spec?: SigSpec, pathToken?: string): VerifyResult {
  if (!secret) return { ok: false, reason: "Kein Secret hinterlegt" };
  if (kind === "path") return verifyPathToken(pathToken, secret);
  if (spec?.scheme === "hmac") return verifyHmacSpec(spec, raw, headers, secret);
  if (spec?.scheme === "timestamped") return verifyTimestamped(spec, raw, headers, secret, nowSec);
  if (spec?.scheme === "token") return verifyToken(spec.header, headers, secret);
  if (spec?.scheme === "standard" || kind === "standard") return verifyStandard(raw, headers, secret, nowSec);
  switch (kind) {
    case "stripe": return verifyStripe(raw, h(headers, "stripe-signature"), secret, 300, nowSec);
    case "shopify": return verifyBase64Hmac(raw, h(headers, "x-shopify-hmac-sha256"), secret, "X-Shopify-Hmac-Sha256");
    case "woocommerce": return verifyBase64Hmac(raw, h(headers, "x-wc-webhook-signature"), secret, "X-WC-Webhook-Signature");
    case "github": return verifyGithub(raw, h(headers, "x-hub-signature-256"), secret);
    default: return verifyGeneric(raw, h(headers, "x-nexus-signature"), secret);
  }
}

/** Header für ein selbst signiertes Test-Ereignis. */
export function signHeaders(kind: SignatureKind, raw: string, secret: string, eventType: string, spec?: SigSpec, now = Math.floor(Date.now() / 1000)): Record<string, string> {
  if (kind === "path") return {};
  if (spec?.scheme === "hmac") {
    const out: Record<string, string> = {};
    let payload = Buffer.from(raw);
    if (spec.timestampHeader) { out[spec.timestampHeader.toLowerCase()] = String(now); payload = Buffer.concat([Buffer.from(`${now}${spec.join ?? ""}`), payload]); }
    out[spec.header.toLowerCase()] = (spec.prefix ?? "") + hmac(secret, payload, spec.encoding, spec.algo ?? "sha256");
    return out;
  }
  if (spec?.scheme === "timestamped") {
    const sig = hmac(secret, Buffer.concat([Buffer.from(`${now}${spec.join}`), Buffer.from(raw)]), "hex");
    return { [spec.header.toLowerCase()]: `${spec.tsKey}=${now}${spec.partSep}${spec.sigKey}=${sig}` };
  }
  if (spec?.scheme === "token") return { [spec.header.toLowerCase()]: secret };
  if (spec?.scheme === "standard") {
    const id = `msg_${now}`;
    return { "webhook-id": id, "webhook-timestamp": String(now), "webhook-signature": `v1,${hmac(standardKey(secret), Buffer.concat([Buffer.from(`${id}.${now}.`), Buffer.from(raw)]), "base64")}` };
  }
  switch (kind) {
    case "stripe": return { "stripe-signature": signStripe(raw, secret) };
    case "shopify": return { "x-shopify-hmac-sha256": signBase64(raw, secret), "x-shopify-topic": eventType };
    case "woocommerce": return { "x-wc-webhook-signature": signBase64(raw, secret), "x-wc-webhook-topic": eventType };
    case "github": return { "x-hub-signature-256": signGithub(raw, secret), "x-github-event": eventType };
    default: return { "x-nexus-signature": signGeneric(raw, secret), "x-nexus-event": eventType };
  }
}

/** Ereignistyp aus Headern/Body ableiten. */
export function eventTypeOf(kind: SignatureKind, headers: Headers, body: any, ev?: WebhookDef["event"]): string {
  if (ev?.header) return h(headers, ev.header) ?? "";
  if (ev?.template) return ev.template.replace(/\{([^{}]+)\}/g, (_, paths: string) => {
    for (const p of paths.split(",")) { const v = p.trim().split(".").reduce((o: any, k) => (o == null ? undefined : o[k]), body); if (v != null && v !== "") return String(v); }
    return "";
  });
  if (ev?.keys) return ev.keys.find((k) => body && typeof body === "object" && k in body) ?? "";
  switch (kind) {
    case "stripe": return String(body?.type ?? "");
    case "shopify": return h(headers, "x-shopify-topic") ?? "";
    case "woocommerce": return h(headers, "x-wc-webhook-topic") ?? "";
    case "github": return h(headers, "x-github-event") ?? "";
    default: return String(h(headers, "x-nexus-event") ?? body?.event ?? body?.type ?? "");
  }
}
