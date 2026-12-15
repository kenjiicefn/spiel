/**
 * Veröffentlichen über die Plattform-APIs. Reine Logik (Limits, Prüfungen, Backoff, Bluesky-Facetten) + je Plattform ein Sender.
 * Jeder Sender nutzt ausschließlich `safeRequest` (SSRF-Schutz). Basis-Adressen lassen sich NUR außerhalb von production per
 * `NEXUS_ENDPOINT_OVERRIDES='{"telegram":"http://127.0.0.1:4499"}'` auf eine simulierte Gegenstelle umlenken (Tests/E2E).
 */
import { safeRequest, multipart, endpointOverrides, type HttpRes } from "./safeHttp.js";

export const API_PLATFORMS = ["bluesky", "mastodon", "telegram", "discord", "linkedin", "x", "pinterest", "wordpress"] as const;
export type ApiPlatform = (typeof API_PLATFORMS)[number];
export const isApiPlatform = (p: string): p is ApiPlatform => (API_PLATFORMS as readonly string[]).includes(p);

/** Plattform → Konnektor-Anbieter (gleiche Namen). */
export const PROVIDER_OF: Record<ApiPlatform, string> = { bluesky: "bluesky", mastodon: "mastodon", telegram: "telegram", discord: "discord", linkedin: "linkedin", x: "x", pinterest: "pinterest", wordpress: "wordpress" };

export interface MediaRule { maxCount: number; mimes: string[]; maxBytes: number; required?: boolean; note?: string }
export interface PlatformSpec { limit: number; limitOf: "text" | "title"; media: MediaRule; review?: string }

const IMG = ["image/jpeg", "image/png", "image/gif", "image/webp"];
/** Grenzen und Hinweise je API-Plattform (Stand Ende 2026, bitte bei Änderungen der Anbieter prüfen). */
export const SPECS: Record<ApiPlatform, PlatformSpec> = {
  bluesky: { limit: 300, limitOf: "text", media: { maxCount: 4, mimes: ["image/jpeg", "image/png", "image/webp", "image/gif"], maxBytes: 950_000, note: "Bilder bis ca. 1 MB" } },
  mastodon: { limit: 500, limitOf: "text", media: { maxCount: 4, mimes: [...IMG, "video/mp4", "video/webm"], maxBytes: 16 * 1024 * 1024, note: "Instanzen können eigene Grenzen setzen" } },
  telegram: { limit: 4096, limitOf: "text", media: { maxCount: 10, mimes: ["image/jpeg", "image/png", "image/gif", "image/webp"], maxBytes: 10 * 1024 * 1024 } },
  discord: { limit: 2000, limitOf: "text", media: { maxCount: 10, mimes: [...IMG, "video/mp4", "video/webm"], maxBytes: 8 * 1024 * 1024, note: "Datei-Limit je nach Server-Boost" } },
  linkedin: { limit: 3000, limitOf: "text", media: { maxCount: 0, mimes: [], maxBytes: 0, note: "Nexus sendet bei LinkedIn aktuell nur Text" }, review: "„Share on LinkedIn“ ist für persönliche Profile freischaltbar; Unternehmensseiten brauchen die LinkedIn-Marketing-Developer-Prüfung." },
  x: { limit: 280, limitOf: "text", media: { maxCount: 0, mimes: [], maxBytes: 0, note: "Nexus sendet bei X aktuell nur Text" }, review: "Die X-API für das Posten ist kostenpflichtig (Developer-Tarif) und braucht eine freigegebene App." },
  pinterest: { limit: 500, limitOf: "text", media: { maxCount: 1, mimes: ["image/jpeg", "image/png", "image/webp"], maxBytes: 20 * 1024 * 1024, required: true, note: "Ein Bild ist Pflicht" }, review: "Pins schreiben setzt bei Pinterest die Freigabe der App (Standard Access) voraus." },
  wordpress: { limit: 60000, limitOf: "text", media: { maxCount: 1, mimes: IMG, maxBytes: 20 * 1024 * 1024, note: "Das erste Bild wird Beitragsbild" } },
};

export interface LoadedMedia { id: string; name: string; mime: string; size: number; data: Buffer }

// ------------------------------------------------------------------ Prüfungen (rein)
export interface Issue { level: "error" | "warn"; message: string }
export interface MediaMeta { id: string; name: string; mime?: string; size?: number }

/** Zeichen wie die Plattformen zählen: Grapheme, X zählt Links als 23. */
export function countChars(text: string, platform: string): number {
  const seg = typeof Intl !== "undefined" && (Intl as any).Segmenter ? [...new (Intl as any).Segmenter("de", { granularity: "grapheme" }).segment(text)].length : [...text].length;
  if (platform !== "x") return seg;
  let n = seg;
  for (const m of text.matchAll(/https?:\/\/\S+/g)) n += 23 - [...m[0]].length;
  return n;
}

/** Plattform-Prüfung für Text und Medien. Fehler blockieren das Veröffentlichen, Warnungen nicht. */
export function checkForPlatform(platform: ApiPlatform, text: string, media: MediaMeta[], title = ""): Issue[] {
  const s = SPECS[platform]; const out: Issue[] = [];
  const body = text.trim();
  if (!body && !media.length) out.push({ level: "error", message: "Kein Text und keine Medien" });
  const n = countChars(body, platform);
  if (n > s.limit) out.push({ level: "error", message: `Text zu lang: ${n}/${s.limit} Zeichen` });
  else if (n > s.limit * 0.95) out.push({ level: "warn", message: `Fast am Limit: ${n}/${s.limit} Zeichen` });
  const r = s.media;
  if (r.maxCount === 0) { if (media.length) out.push({ level: "warn", message: `${media.length} Medium/Medien werden nicht mitgesendet – ${r.note ?? "nur Text"}` }); }
  else {
    if (r.required && !media.length) out.push({ level: "error", message: r.note ?? "Ein Bild ist Pflicht" });
    if (media.length > r.maxCount) out.push({ level: "error", message: `Höchstens ${r.maxCount} Medien erlaubt (${media.length} gewählt)` });
    for (const m of media.slice(0, Math.max(r.maxCount, 0))) {
      if (m.mime && !r.mimes.includes(m.mime)) out.push({ level: "error", message: `„${m.name}“: Format ${m.mime} wird nicht unterstützt (erlaubt: ${r.mimes.map((x) => x.split("/")[1]).join(", ")})` });
      else if (m.size && m.size > r.maxBytes) out.push({ level: "error", message: `„${m.name}“ ist zu groß: ${(m.size / 1048576).toFixed(1)} MB (max. ${(r.maxBytes / 1048576).toFixed(r.maxBytes < 1048576 * 2 ? 1 : 0)} MB)` });
    }
  }
  if (platform === "wordpress" && !title.trim()) out.push({ level: "warn", message: "Ohne Titel wird der Anfang des Textes als Titel genutzt" });
  return out;
}

// ------------------------------------------------------------------ Wiederholung mit Backoff
export const MAX_ATTEMPTS = 5;
const BACKOFF_S = [60, 300, 900, 3600, 14400];
/** Wartezeit nach dem n-ten fehlgeschlagenen Versuch (1-basiert) in ms; Retry-After des Anbieters hat Vorrang (max. 6 h). */
export function backoffMs(attempt: number, retryAfterSec?: number): number {
  const base = BACKOFF_S[Math.min(Math.max(attempt, 1), BACKOFF_S.length) - 1] * 1000;
  if (retryAfterSec && retryAfterSec > 0) return Math.min(Math.max(retryAfterSec * 1000, base), 6 * 3600_000);
  return base;
}
export class PublishError extends Error {
  constructor(message: string, public retryable: boolean, public retryAfterSec?: number, public status?: number) { super(message); }
}
/** HTTP-Fehler → retrybar (Netzwerk, 408, 425, 429, 5xx) oder endgültig (übrige 4xx). */
export function classifyHttp(status: number, text: string, retryAfter?: string | null): PublishError {
  let detail = text.slice(0, 300);
  try { const j = JSON.parse(text); detail = j.error_description ?? j.error?.message ?? j.message ?? j.detail ?? (typeof j.error === "string" ? j.error : detail); } catch { /* Text */ }
  const ra = retryAfter ? Number(retryAfter) : undefined;
  const retryable = status === 408 || status === 425 || status === 429 || status >= 500;
  return new PublishError(`Antwort ${status}: ${String(detail).slice(0, 240)}`, retryable, Number.isFinite(ra) ? ra : undefined, status);
}
export function classifyNetwork(e: unknown): PublishError {
  if (e instanceof PublishError) return e;
  const m = (e as Error)?.message ?? String(e);
  // SSRF-Sperre und ungültige Adressen sind dauerhaft, alles andere (Timeout, Verbindung) ist vorübergehend
  return new PublishError(m, !/nicht erlaubt|Ungültige Adresse|Interne Adresse/.test(m));
}

// ------------------------------------------------------------------ Bluesky: Facetten (Byte-Offsets in UTF-8)
export function blueskyFacets(text: string): any[] {
  const enc = new TextEncoder(); const facets: any[] = [];
  const byteIdx = (charIdx: number) => enc.encode(text.slice(0, charIdx)).length;
  for (const m of text.matchAll(/https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"]/g)) {
    const s = m.index!; facets.push({ index: { byteStart: byteIdx(s), byteEnd: byteIdx(s + m[0].length) }, features: [{ $type: "app.bsky.richtext.facet#link", uri: m[0] }] });
  }
  for (const m of text.matchAll(/(^|[^\p{L}\p{N}_&/])(#[\p{L}\p{N}_]{1,63})/gu)) {
    const s = m.index! + m[1].length;
    facets.push({ index: { byteStart: byteIdx(s), byteEnd: byteIdx(s + m[2].length) }, features: [{ $type: "app.bsky.richtext.facet#tag", tag: m[2].slice(1) }] });
  }
  return facets.sort((a, b) => a.index.byteStart - b.index.byteStart);
}

/** Einfaches, sicheres HTML für WordPress: Absätze, Zeilenumbrüche, Links (alles andere maskiert). */
export function textToHtml(text: string): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  return text.trim().split(/\n{2,}/).map((p) => "<p>" + esc(p).replace(/\n/g, "<br>").replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" rel="noopener">$1</a>') + "</p>").join("\n");
}

// ------------------------------------------------------------------ Sender
export interface SendCtx {
  text: string; title: string; media: LoadedMedia[];
  /** OAuth-Token (OAuth-Anbieter) */
  token?: string;
  /** API-Schlüssel-Felder (Bluesky, Telegram, Discord, WordPress) */
  fields: Record<string, string>;
  /** Verbindungs-Einstellungen/Konto (z. B. pinterest.boardId, Konto-ID) */
  settings: Record<string, any>;
  account: Record<string, any>;
  /** App-Parameter (Mastodon: instance) */
  params: Record<string, string>;
  /** stabiler Schlüssel je Lieferung (Idempotenz) */
  key: string;
}
export interface SendResult { id: string; url?: string }

export const base = (provider: string, fallback: string) => (endpointOverrides()[provider] ?? fallback).replace(/\/+$/, "");

async function call(url: string, init: { method?: string; headers?: Record<string, string>; body?: string | Buffer; json?: unknown }): Promise<{ res: HttpRes; json: any }> {
  const headers: Record<string, string> = { Accept: "application/json", ...(init.headers ?? {}) };
  let body = init.body;
  if (init.json !== undefined) { body = JSON.stringify(init.json); headers["Content-Type"] = "application/json"; }
  let res: HttpRes;
  try { res = await safeRequest(url, { method: init.method ?? "POST", headers, body, timeoutMs: 20_000 }); } catch (e) { throw classifyNetwork(e); }
  if (!res.ok) throw classifyHttp(res.status, await res.text(), res.headers.get("retry-after"));
  let json: any = {};
  try { json = JSON.parse(await res.text()); } catch { /* leere Antwort */ }
  return { res, json };
}
const need = (v: string | undefined, label: string) => { if (!v) throw new PublishError(`${label} fehlt in der Verbindung`, false); return v; };

export const SENDERS: Record<ApiPlatform, (c: SendCtx) => Promise<SendResult>> = {
  async bluesky(c) {
    const service = (c.fields.service || "https://bsky.social").replace(/\/+$/, "");
    const svc = base("bluesky", service);
    const { json: s } = await call(`${svc}/xrpc/com.atproto.server.createSession`, { json: { identifier: need(c.fields.handle, "Handle"), password: need(c.fields.appPassword, "App-Passwort") } });
    const auth = { Authorization: `Bearer ${s.accessJwt}` };
    const images: any[] = [];
    for (const m of c.media.slice(0, 4)) {
      const { json } = await call(`${svc}/xrpc/com.atproto.repo.uploadBlob`, { headers: { ...auth, "Content-Type": m.mime }, body: m.data });
      images.push({ alt: m.name.replace(/\.[^.]+$/, ""), image: json.blob });
    }
    const record: any = { $type: "app.bsky.feed.post", text: c.text, createdAt: new Date().toISOString(), langs: ["de"] };
    const facets = blueskyFacets(c.text); if (facets.length) record.facets = facets;
    if (images.length) record.embed = { $type: "app.bsky.embed.images", images };
    const { json } = await call(`${svc}/xrpc/com.atproto.repo.createRecord`, { headers: auth, json: { repo: s.did, collection: "app.bsky.feed.post", record } });
    const rkey = String(json.uri ?? "").split("/").pop();
    return { id: String(json.uri ?? ""), url: rkey ? `https://bsky.app/profile/${s.handle ?? c.fields.handle}/post/${rkey}` : undefined };
  },

  async mastodon(c) {
    const inst = need(c.params.instance, "Instanz");
    const root = base("mastodon", `https://${inst}`);
    const auth = { Authorization: `Bearer ${need(c.token, "Zugriffstoken")}` };
    const ids: string[] = [];
    for (const m of c.media.slice(0, 4)) {
      const mp = multipart([{ name: "file", file: { filename: m.name, mime: m.mime, data: m.data } }, { name: "description", value: m.name.replace(/\.[^.]+$/, "") }]);
      const { json } = await call(`${root}/api/v2/media`, { headers: { ...auth, "Content-Type": mp.contentType }, body: mp.body });
      ids.push(String(json.id));
    }
    const { json } = await call(`${root}/api/v1/statuses`, { headers: { ...auth, "Idempotency-Key": c.key }, json: { status: c.text, visibility: "public", ...(ids.length ? { media_ids: ids } : {}) } });
    return { id: String(json.id), url: json.url ?? json.uri };
  },

  async telegram(c) {
    const token = need(c.fields.apiKey, "Bot-Token");
    const chat = need(c.fields.chatId, "Chat-/Kanal-ID");
    const root = `${base("telegram", "https://api.telegram.org")}/bot${encodeURIComponent(token)}`;
    let last: any;
    const photos = c.media.filter((m) => m.mime.startsWith("image/")).slice(0, 10);
    // Bildunterschrift max. 1024 Zeichen – längere Texte folgen als eigene Nachricht
    const captionFits = photos.length === 1 && [...c.text].length <= 1024;
    for (const [i, m] of photos.entries()) {
      const mp = multipart([{ name: "chat_id", value: chat }, ...(captionFits && i === 0 ? [{ name: "caption", value: c.text }] : []), { name: "photo", file: { filename: m.name, mime: m.mime, data: m.data } }]);
      last = (await call(`${root}/sendPhoto`, { headers: { "Content-Type": mp.contentType }, body: mp.body })).json;
    }
    if (!captionFits && c.text.trim()) last = (await call(`${root}/sendMessage`, { json: { chat_id: chat, text: c.text, disable_web_page_preview: false } })).json;
    const r = last?.result ?? {};
    const user = String(c.fields.chatId).startsWith("@") ? String(c.fields.chatId).slice(1) : r.chat?.username;
    return { id: String(r.message_id ?? ""), url: user && r.message_id ? `https://t.me/${user}/${r.message_id}` : undefined };
  },

  async discord(c) {
    const token = need(c.fields.apiKey, "Bot-Token");
    const ch = need(c.fields.channelId, "Kanal-ID");
    const url = `${base("discord", "https://discord.com/api/v10")}/channels/${encodeURIComponent(ch)}/messages`;
    const headers = { Authorization: `Bot ${token}` };
    let json: any;
    if (c.media.length) {
      const mp = multipart([{ name: "payload_json", value: JSON.stringify({ content: c.text, attachments: c.media.slice(0, 10).map((m, i) => ({ id: i, filename: m.name })) }) },
        ...c.media.slice(0, 10).map((m, i) => ({ name: `files[${i}]`, file: { filename: m.name, mime: m.mime, data: m.data } }))]);
      json = (await call(url, { headers: { ...headers, "Content-Type": mp.contentType }, body: mp.body })).json;
    } else json = (await call(url, { headers, json: { content: c.text } })).json;
    const g = json.guild_id; // Bot-Nachrichten enthalten oft keine guild_id → Link nur, wenn bekannt
    return { id: String(json.id ?? ""), url: json.id ? `https://discord.com/channels/${g ?? "@me"}/${ch}/${json.id}` : undefined };
  },

  async linkedin(c) {
    const sub = need(String(c.account.id ?? ""), "Konto-ID");
    const { res, json } = await call(`${base("linkedin", "https://api.linkedin.com")}/v2/ugcPosts`, {
      headers: { Authorization: `Bearer ${need(c.token, "Zugriffstoken")}`, "X-Restli-Protocol-Version": "2.0.0" },
      json: { author: `urn:li:person:${sub}`, lifecycleState: "PUBLISHED", specificContent: { "com.linkedin.ugc.ShareContent": { shareCommentary: { text: c.text }, shareMediaCategory: "NONE" } }, visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" } },
    });
    const urn = String(json.id ?? res.headers.get("x-restli-id") ?? "");
    return { id: urn, url: urn ? `https://www.linkedin.com/feed/update/${urn}` : undefined };
  },

  async x(c) {
    const { json } = await call(`${base("x", "https://api.x.com")}/2/tweets`, { headers: { Authorization: `Bearer ${need(c.token, "Zugriffstoken")}` }, json: { text: c.text } });
    const tid = String(json.data?.id ?? "");
    const user = c.account.name ? String(c.account.name).replace(/^@/, "") : "i";
    return { id: tid, url: tid ? `https://x.com/${user}/status/${tid}` : undefined };
  },

  async pinterest(c) {
    const root = base("pinterest", "https://api.pinterest.com");
    const auth = { Authorization: `Bearer ${need(c.token, "Zugriffstoken")}` };
    const img = c.media.find((m) => m.mime.startsWith("image/"));
    if (!img) throw new PublishError("Pinterest braucht ein Bild", false);
    let board = String(c.settings.boardId ?? "");
    if (!board) {
      const { json } = await call(`${root}/v5/boards?page_size=1`, { method: "GET", headers: auth });
      board = String(json.items?.[0]?.id ?? "");
      if (!board) throw new PublishError("Kein Pinterest-Board gefunden – lege zuerst ein Board an", false);
    }
    const lines = c.text.split("\n");
    const { json } = await call(`${root}/v5/pins`, { headers: auth, json: {
      board_id: board, title: (c.title || lines[0] || "").slice(0, 100), description: c.text.slice(0, 800),
      media_source: { source_type: "image_base64", content_type: img.mime, data: img.data.toString("base64") },
    } });
    return { id: String(json.id ?? ""), url: json.id ? `https://www.pinterest.com/pin/${json.id}/` : undefined };
  },

  async wordpress(c) {
    const site = need(c.fields.siteUrl, "Website-Adresse").replace(/\/+$/, "");
    const root = base("wordpress", /^https?:\/\//i.test(site) ? site : `https://${site}`);
    const auth = { Authorization: "Basic " + Buffer.from(`${need(c.fields.username, "Benutzername")}:${need(c.fields.appPassword, "Anwendungspasswort")}`).toString("base64") };
    let featured: number | undefined;
    const img = c.media.find((m) => m.mime.startsWith("image/"));
    if (img) {
      const { json } = await call(`${root}/wp-json/wp/v2/media`, { headers: { ...auth, "Content-Type": img.mime, "Content-Disposition": `attachment; filename="${img.name.replace(/[^\w.\- ]/g, "_")}"` }, body: img.data });
      featured = Number(json.id);
    }
    const title = c.title.trim() || c.text.trim().split("\n")[0].slice(0, 80);
    const { json } = await call(`${root}/wp-json/wp/v2/posts`, { headers: auth, json: { title, content: textToHtml(c.text), status: "publish", ...(featured ? { featured_media: featured } : {}) } });
    return { id: String(json.id ?? ""), url: json.link };
  },
};
