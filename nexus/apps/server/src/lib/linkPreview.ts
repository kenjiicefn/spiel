// Link-Vorschau: Seite serverseitig holen (SSRF-geschützt) und Open-Graph-Metadaten auslesen.
import dns from "node:dns";
import net from "node:net";
import http from "node:http";
import https from "node:https";
import { sql } from "./db.js";

export interface LinkPreview { url: string; title: string | null; description: string | null; image: string | null; siteName: string | null; favicon: string | null }

const MAX_BYTES = 512 * 1024;
const TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;
const TTL_MS = 6 * 3600_000;
const memory = new Map<string, { at: number; v: LinkPreview | null }>();

/** Private, Loopback-, Link-Local-, Multicast- und reservierte Adressen (IPv4 + IPv6). */
export function isPrivateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }
  if (net.isIPv6(ip)) {
    const x = ip.toLowerCase();
    if (x === "::" || x === "::1") return true;
    const mapped = x.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateAddress(mapped[1]);
    const mappedHex = x.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (mappedHex) { const n = (parseInt(mappedHex[1], 16) << 16) | parseInt(mappedHex[2], 16); return isPrivateAddress([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".")); }
    return /^(fc|fd|fe[89ab]|ff)/.test(x) || x.startsWith("64:ff9b:") || x.startsWith("2001:db8");
  }
  return true;
}

/** Nur http(s), keine Zugangsdaten in der URL, keine IP-Literale/Hostnamen im internen Bereich. */
export function validatePublicUrl(raw: string): URL {
  let u: URL;
  try { u = new URL(raw); } catch { throw new Error("Ungültige URL"); }
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("Nur http und https");
  if (u.username || u.password) throw new Error("Keine Zugangsdaten in der URL");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("Interne Adresse");
  if (net.isIP(host) && isPrivateAddress(host)) throw new Error("Interne Adresse");
  return u;
}

/** dns.lookup, das private Ziele ablehnt – wird beim Verbinden benutzt (schützt auch vor DNS-Rebinding). */
const safeLookup: any = (hostname: string, opts: any, cb: any) => {
  dns.lookup(hostname, { ...(typeof opts === "object" ? opts : {}), all: true }, (err, addrs: any) => {
    if (err) return cb(err);
    const list = (addrs as { address: string; family: number }[]).filter((a) => !isPrivateAddress(a.address));
    if (!list.length) return cb(new Error("Interne Adresse"));
    if (opts && typeof opts === "object" && opts.all) return cb(null, list);
    cb(null, list[0].address, list[0].family);
  });
};

function getOnce(u: URL): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const lib = u.protocol === "https:" ? https : http;
    const req = lib.request(u, {
      method: "GET", lookup: safeLookup, timeout: TIMEOUT_MS,
      headers: { "user-agent": "Mozilla/5.0 (compatible; NexusLinkPreview/1.0)", accept: "text/html,application/xhtml+xml", "accept-language": "de,en;q=0.8" },
    }, (res) => {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400) { res.resume(); return resolve({ status, headers: res.headers, body: "" }); }
      const type = String(res.headers["content-type"] ?? "");
      if (status >= 400 || !/text\/html|application\/xhtml/i.test(type)) { res.resume(); return resolve({ status, headers: res.headers, body: "" }); }
      const chunks: Buffer[] = []; let size = 0;
      res.on("data", (c: Buffer) => { size += c.length; chunks.push(c); if (size >= MAX_BYTES) { res.destroy(); } });
      const done = () => resolve({ status, headers: res.headers, body: Buffer.concat(chunks).subarray(0, MAX_BYTES).toString("utf8") });
      res.on("end", done); res.on("close", done); res.on("error", done);
    });
    req.on("timeout", () => req.destroy(new Error("Zeitüberschreitung")));
    req.on("error", reject);
    const hard = setTimeout(() => req.destroy(new Error("Zeitüberschreitung")), TIMEOUT_MS * 2);
    req.on("close", () => clearTimeout(hard));
    req.end();
  });
}

const decode = (s: string) => s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos|nbsp);/gi, (_, e: string) => {
  const l = e.toLowerCase();
  if (l === "amp") return "&"; if (l === "lt") return "<"; if (l === "gt") return ">"; if (l === "quot") return '"'; if (l === "apos") return "'"; if (l === "nbsp") return " ";
  const n = l.startsWith("#x") ? parseInt(l.slice(2), 16) : parseInt(l.slice(1), 10);
  return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : "";
}).replace(/\s+/g, " ").trim();

/** Liest Open-Graph/Twitter-Card/Title/Description aus HTML. Reine Funktion, getestet. */
export function parseHtmlMeta(html: string, baseUrl: string): LinkPreview {
  const head = html.slice(0, 200_000);
  const metas: Record<string, string> = {};
  for (const m of head.matchAll(/<meta\s+([^>]+?)\/?>/gi)) {
    const attrs: Record<string, string> = {};
    for (const a of m[1].matchAll(/([a-zA-Z:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1].toLowerCase()] = a[2] ?? a[3] ?? "";
    const key = (attrs.property ?? attrs.name ?? "").toLowerCase();
    if (key && attrs.content !== undefined && !(key in metas)) metas[key] = attrs.content;
  }
  const abs = (v?: string | null) => { if (!v) return null; try { const u = new URL(decode(v), baseUrl); return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null; } catch { return null; } };
  const titleTag = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  let icon: string | null = null;
  for (const l of head.matchAll(/<link\s+([^>]+?)\/?>/gi)) {
    if (!/rel\s*=\s*["'][^"']*icon[^"']*["']/i.test(l[1])) continue;
    icon = abs(l[1].match(/href\s*=\s*["']([^"']+)["']/i)?.[1]); if (icon) break;
  }
  const clip = (s: string | null | undefined, n: number) => { const v = s ? decode(s) : ""; return v ? (v.length > n ? v.slice(0, n - 1) + "…" : v) : null; };
  const host = (() => { try { return new URL(baseUrl).hostname.replace(/^www\./, ""); } catch { return null; } })();
  return {
    url: baseUrl,
    title: clip(metas["og:title"] ?? metas["twitter:title"] ?? titleTag, 200),
    description: clip(metas["og:description"] ?? metas["twitter:description"] ?? metas.description, 400),
    image: abs(metas["og:image"] ?? metas["twitter:image"] ?? metas["twitter:image:src"]),
    siteName: clip(metas["og:site_name"], 80) ?? host,
    favicon: icon ?? (host ? new URL("/favicon.ico", baseUrl).toString() : null),
  };
}

export async function fetchLinkPreview(rawUrl: string): Promise<LinkPreview | null> {
  let u = validatePublicUrl(rawUrl);
  const key = u.toString();
  const hit = memory.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.v;
  const [row] = await sql`SELECT data, fetched_at FROM link_previews WHERE url = ${key}`.catch(() => []);
  if (row && Date.now() - new Date(row.fetched_at).getTime() < TTL_MS) { const v = row.data?.none ? null : (row.data as LinkPreview); memory.set(key, { at: Date.now(), v }); return v; }
  let result: LinkPreview | null = null;
  try {
    for (let i = 0; i <= MAX_REDIRECTS; i++) {
      const r = await getOnce(u);
      if (r.status >= 300 && r.status < 400 && r.headers.location) { u = validatePublicUrl(new URL(String(r.headers.location), u).toString()); continue; }
      if (r.body) { const p = parseHtmlMeta(r.body, u.toString()); if (p.title || p.description || p.image) result = { ...p, url: key }; }
      break;
    }
  } catch { result = null; }
  memory.set(key, { at: Date.now(), v: result });
  if (memory.size > 500) memory.delete(memory.keys().next().value!);
  await sql`INSERT INTO link_previews (url, data, fetched_at) VALUES (${key}, ${sql.json((result ?? { none: true }) as any)}, now())
    ON CONFLICT (url) DO UPDATE SET data = EXCLUDED.data, fetched_at = now()`.catch(() => {});
  return result;
}
