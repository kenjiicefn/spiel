/**
 * SSRF-geschützte ausgehende HTTP-Aufrufe für alle Konnektoren und den Social-Planer.
 * - nur http(s), keine Zugangsdaten in der URL, keine internen Hostnamen/IP-Literale
 * - DNS-Auflösung wird beim Verbinden geprüft (Schutz vor DNS-Rebinding), private Ziele werden abgelehnt
 * - Weiterleitungen werden nicht automatisch gefolgt (manuell, mit erneuter Prüfung, max. 3)
 * - Zeitlimit und Größenlimit für Antworten
 * Nur für Tests/E2E: `NEXUS_ALLOW_PRIVATE_HOSTS="127.0.0.1:4499,…"` erlaubt genau diese Host:Port-Paare (außerhalb von production).
 */
import dns from "node:dns";
import net from "node:net";
import http from "node:http";
import https from "node:https";
import { isPrivateAddress, validatePublicUrl } from "../../lib/linkPreview.js";

export interface HttpRes {
  ok: boolean; status: number; headers: { get(n: string): string | null };
  text(): Promise<string>; json(): Promise<any>; buffer: Buffer;
}
export interface HttpOpts {
  method?: string; headers?: Record<string, string>; body?: string | Buffer; timeoutMs?: number; maxBytes?: number; redirects?: number;
}

/** Nur Tests/E2E (nie in production): Basis-Adressen je Anbieter auf eine simulierte Gegenstelle umlenken. */
export function endpointOverrides(): Record<string, string> {
  if (process.env.NODE_ENV === "production") return {};
  try { return JSON.parse(process.env.NEXUS_ENDPOINT_OVERRIDES ?? "{}"); } catch { return {}; }
}
/** Ersetzt Schema+Host einer URL durch die Test-Gegenstelle des Anbieters (falls gesetzt). */
export function rebase(provider: string, url: string): string {
  const o = endpointOverrides()[provider];
  if (!o) return url;
  const u = new URL(url); const b = new URL(o);
  return b.origin + u.pathname + u.search;
}

export function allowedPrivate(): Set<string> {
  if (process.env.NODE_ENV === "production") return new Set();
  return new Set((process.env.NEXUS_ALLOW_PRIVATE_HOSTS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean));
}
const hostKey = (u: URL) => `${u.hostname.replace(/^\[|\]$/g, "")}:${u.port || (u.protocol === "https:" ? "443" : "80")}`.toLowerCase();

/** Wirft bei internen/ungültigen Zielen; liefert die geprüfte URL. */
export function assertPublicUrl(raw: string): URL {
  let u: URL;
  try { u = new URL(raw); } catch { throw new Error("Ungültige Adresse"); }
  if (allowedPrivate().has(hostKey(u)) && (u.protocol === "http:" || u.protocol === "https:")) return u;
  try { return validatePublicUrl(raw); } catch (e) {
    throw new Error(`Adresse nicht erlaubt: ${(e as Error).message === "Interne Adresse" ? "interne Adressen sind gesperrt" : (e as Error).message}`);
  }
}

const lookupFor = (u: URL): any => (hostname: string, opts: any, cb: any) => {
  const priv = allowedPrivate().has(hostKey(u));
  dns.lookup(hostname, { ...(typeof opts === "object" ? opts : {}), all: true }, (err, addrs: any) => {
    if (err) return cb(err);
    const list = (addrs as { address: string; family: number }[]).filter((a) => priv || !isPrivateAddress(a.address));
    if (!list.length) return cb(new Error("Interne Adresse"));
    if (opts && typeof opts === "object" && opts.all) return cb(null, list);
    cb(null, list[0].address, list[0].family);
  });
};

function once(u: URL, o: HttpOpts): Promise<{ status: number; headers: http.IncomingHttpHeaders; buffer: Buffer }> {
  const timeout = o.timeoutMs ?? 15_000;
  const max = o.maxBytes ?? 8 * 1024 * 1024;
  return new Promise((resolve, reject) => {
    const lib = u.protocol === "https:" ? https : http;
    const headers: Record<string, string> = { "user-agent": "Nexus-Konnektoren/1.0", ...(o.headers ?? {}) };
    if (o.body !== undefined && !Object.keys(headers).some((k) => k.toLowerCase() === "content-length")) headers["content-length"] = String(Buffer.byteLength(o.body));
    const req = lib.request(u, { method: o.method ?? "GET", headers, lookup: net.isIP(u.hostname.replace(/^\[|\]$/g, "")) ? undefined : lookupFor(u), timeout }, (res) => {
      const chunks: Buffer[] = []; let size = 0;
      res.on("data", (c: Buffer) => { size += c.length; if (size > max) { req.destroy(new Error("Antwort zu groß")); return; } chunks.push(c); });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, buffer: Buffer.concat(chunks) }));
      res.on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error("Zeitüberschreitung")));
    req.on("error", reject);
    const hard = setTimeout(() => req.destroy(new Error("Zeitüberschreitung")), timeout * 2);
    req.on("close", () => clearTimeout(hard));
    if (o.body !== undefined) req.write(o.body);
    req.end();
  });
}

export async function safeRequest(url: string, o: HttpOpts = {}): Promise<HttpRes> {
  let u = assertPublicUrl(url);
  let method = o.method ?? "GET"; let body = o.body;
  for (let hop = 0; ; hop++) {
    // IP-Literale werden ohne DNS verbunden → hier prüfen
    const lit = u.hostname.replace(/^\[|\]$/g, "");
    if (net.isIP(lit) && isPrivateAddress(lit) && !allowedPrivate().has(hostKey(u))) throw new Error("Adresse nicht erlaubt: interne Adressen sind gesperrt");
    const r = await once(u, { ...o, method, body });
    if (r.status >= 300 && r.status < 400 && r.headers.location && hop < (o.redirects ?? 3)) {
      u = assertPublicUrl(new URL(String(r.headers.location), u).toString());
      if (r.status === 303 || ((r.status === 301 || r.status === 302) && method === "POST")) { method = "GET"; body = undefined; }
      continue;
    }
    const text = r.buffer.toString("utf8");
    return {
      ok: r.status >= 200 && r.status < 300, status: r.status, buffer: r.buffer,
      headers: { get: (n) => { const v = r.headers[n.toLowerCase()]; return Array.isArray(v) ? v[0] : v ?? null; } },
      text: async () => text, json: async () => JSON.parse(text),
    };
  }
}

/** fetch-kompatible Hülle (für oauthCore.FetchLike). */
export async function safeFetch(url: string, init: any = {}): Promise<HttpRes> {
  return safeRequest(url, { method: init.method, headers: init.headers, body: init.body, timeoutMs: 15_000 });
}

// ------------------------------------------------------------------ Multipart (ohne Zusatzpakete)
export interface Part { name: string; value?: string; file?: { filename: string; mime: string; data: Buffer } }
export function multipart(parts: Part[]): { body: Buffer; contentType: string } {
  const boundary = "----nexus" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  const bufs: Buffer[] = [];
  const clean = (s: string) => s.replace(/[\r\n"]/g, "_");
  for (const p of parts) {
    if (p.file) {
      bufs.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${clean(p.name)}"; filename="${clean(p.file.filename)}"\r\nContent-Type: ${clean(p.file.mime)}\r\n\r\n`), p.file.data, Buffer.from("\r\n"));
    } else bufs.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${clean(p.name)}"\r\n\r\n${p.value ?? ""}\r\n`));
  }
  bufs.push(Buffer.from(`--${boundary}--\r\n`));
  return { body: Buffer.concat(bufs), contentType: `multipart/form-data; boundary=${boundary}` };
}
