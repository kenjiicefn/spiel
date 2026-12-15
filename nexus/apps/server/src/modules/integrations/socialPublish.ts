/**
 * Veröffentlichen aus dem Social-Planer: Lieferungen je Beitrag/Plattform, Planer-Worker mit Backoff, Protokoll, Routen.
 * Grundsatz: Es wird NUR veröffentlicht, wenn eine berechtigte Person es ausdrücklich ausgelöst hat
 * (Klick „Jetzt veröffentlichen“, Claude-Werkzeug mit Bestätigung) oder bei einem freigegebenen, geplanten Beitrag ausdrücklich
 * „Automatisch veröffentlichen“ aktiviert hat. Inhaltsänderungen nach der Freigabe heben das wieder auf.
 */
import fs from "node:fs/promises";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { decrypt } from "../../lib/crypto.js";
import { requireUser } from "../../lib/auth.js";
import { P, has } from "../../lib/perms.js";
import { requireGuildPerm, guildPerms, notFound, bad, audit } from "../../lib/access.js";
import { emitToGuild, emitToUser } from "../../lib/realtime.js";
import * as storage from "../../lib/storage.js";
import { findConnection, accessTokenFor, type ConnRow } from "./connections.js";
import { getApp } from "./connections.js";
import { providerById } from "./providers.js";
import {
  API_PLATFORMS, SPECS, PROVIDER_OF, SENDERS, MAX_ATTEMPTS, backoffMs, classifyNetwork, PublishError, checkForPlatform, isApiPlatform,
  type ApiPlatform, type Issue, type LoadedMedia, type MediaMeta,
} from "./publishers.js";

const notifyHub = (gid: string) => emitToGuild(gid, "hub:update", { guildId: gid, module: "social" });
const notifyConn = (gid: string) => emitToGuild(gid, "hub:update", { guildId: gid, module: "connectors" });

/** Plattformen, die Nexus nicht per API bedienen kann – mit ehrlicher Begründung. */
export const MANUAL_REASONS: Record<string, string> = {
  instagram: "Instagram verlangt eine geprüfte Meta-App (instagram_content_publish) und ein Business-Konto mit öffentlicher Bild-URL – bis dahin: „Kopieren & öffnen“.",
  facebook: "Seiten-Beiträge brauchen eine von Meta geprüfte App (pages_manage_posts) – bis dahin: „Kopieren & öffnen“.",
  tiktok: "Die TikTok Content Posting API setzt ein Audit der App durch TikTok voraus – bis dahin: „Kopieren & öffnen“.",
  youtube: "YouTube-Uploads brauchen eine verifizierte Google-App und Videodateien – bis dahin: „Kopieren & öffnen“.",
};

export async function log(gid: string, o: { postId?: string | null; deliveryId?: string; platform?: string; level?: "info" | "warn" | "error"; message: string }) {
  await sql`INSERT INTO social_publish_log (guild_id, post_id, delivery_id, platform, level, message) VALUES (${gid}, ${o.postId ?? null}, ${o.deliveryId ?? null}, ${o.platform ?? null}, ${o.level ?? "info"}, ${o.message.slice(0, 1000)})`;
}
async function connLog(gid: string, provider: string, kind: "publish" | "error", ok: boolean, message: string, ms?: number) {
  await sql`INSERT INTO integration_log (guild_id, provider, kind, ok, message, ms) VALUES (${gid}, ${provider}, ${kind}, ${ok}, ${message.slice(0, 500)}, ${ms ?? null})`;
}

export const textFor = (p: any, platform: string): string => (p.variants?.[platform]?.trim() ? p.variants[platform] : p.body) ?? "";

/** Aktive Server-Verbindung für eine Plattform (Konnektoren sind Server-weit). */
export async function connectionFor(gid: string, platform: ApiPlatform): Promise<ConnRow | undefined> {
  return findConnection(gid, PROVIDER_OF[platform], null);
}

/** Dateimetadaten der Medien eines Beitrags (nur Dateien dieses Servers). */
export async function mediaMeta(gid: string, media: { id: string; name?: string }[]): Promise<(MediaMeta & { key?: string; missing?: boolean })[]> {
  const ids = media.map((m) => m.id);
  if (!ids.length) return [];
  const rows = await sql`SELECT id, name, mime, size::float8 AS size, storage_key FROM files WHERE id IN ${sql(ids)} AND guild_id = ${gid} AND complete`;
  const by = new Map(rows.map((r) => [r.id as string, r]));
  return media.map((m) => { const r = by.get(m.id); return r ? { id: r.id, name: r.name, mime: r.mime, size: Number(r.size), key: r.storage_key } : { id: m.id, name: m.name ?? "Datei", missing: true }; });
}

export interface PlatformCheck { platform: string; mode: "api" | "manual"; connected: boolean; connStatus?: string; issues: Issue[]; reason?: string }

/** Prüfung eines Beitrags je Plattform: Verbindung, Zeichenlimit, Medien. */
export async function checkPost(post: any): Promise<PlatformCheck[]> {
  const media = await mediaMeta(post.guild_id, post.media ?? []);
  const out: PlatformCheck[] = [];
  for (const pl of post.platforms as string[]) {
    if (!isApiPlatform(pl)) { out.push({ platform: pl, mode: "manual", connected: false, issues: [], reason: MANUAL_REASONS[pl] }); continue; }
    const conn = await connectionFor(post.guild_id, pl);
    const issues = checkForPlatform(pl, textFor(post, pl), media.filter((m) => !m.missing), post.title ?? "");
    for (const m of media) if (m.missing) issues.push({ level: "error", message: `Datei „${m.name}“ wurde nicht gefunden (gelöscht oder nicht in diesem Server)` });
    if (!conn) issues.push({ level: "error", message: `${providerById.get(PROVIDER_OF[pl])?.name ?? pl} ist nicht verbunden (Konnektoren)` });
    else {
      const f = conn.kind === "apikey" ? JSON.parse(decrypt(conn.secrets)) : {};
      if (pl === "telegram" && !f.chatId) issues.push({ level: "error", message: "Bei der Telegram-Verbindung fehlt die Chat-/Kanal-ID" });
      if (pl === "discord" && !f.channelId) issues.push({ level: "error", message: "Bei der Discord-Verbindung fehlt die Kanal-ID" });
      if (conn.status === "error") issues.push({ level: "warn", message: `Verbindung meldet Fehler: ${conn.last_error ?? "unbekannt"}` });
    }
    out.push({ platform: pl, mode: "api", connected: !!conn, connStatus: conn?.status, issues, reason: SPECS[pl].review });
  }
  return out;
}

// ------------------------------------------------------------------ Lieferung ausführen
async function loadMedia(gid: string, media: { id: string; name?: string }[], platform: ApiPlatform): Promise<LoadedMedia[]> {
  const meta = await mediaMeta(gid, media);
  const rule = SPECS[platform].media;
  const out: LoadedMedia[] = [];
  for (const m of meta.slice(0, rule.maxCount)) {
    if (m.missing || !m.key) throw new PublishError(`Datei „${m.name}“ nicht gefunden`, false);
    if (m.mime && !rule.mimes.includes(m.mime)) throw new PublishError(`Format ${m.mime} wird von ${platform} nicht unterstützt`, false);
    if ((m.size ?? 0) > rule.maxBytes) throw new PublishError(`„${m.name}“ ist zu groß`, false);
    out.push({ id: m.id, name: m.name, mime: m.mime ?? "application/octet-stream", size: m.size ?? 0, data: await fs.readFile(storage.objectPath(m.key)) });
  }
  return out;
}

async function sendOnce(d: any, post: any, conn: ConnRow, platform: ApiPlatform, forceRefresh = false) {
  const def = providerById.get(conn.provider)!;
  const secrets = JSON.parse(decrypt(conn.secrets));
  const app = def.auth.type === "oauth2" ? await getApp(conn.guild_id, conn.provider) : null;
  const token = conn.kind === "oauth2" ? await accessTokenFor(conn, { force: forceRefresh }) : undefined;
  const media = await loadMedia(post.guild_id, post.media ?? [], platform);
  return SENDERS[platform]({
    text: textFor(post, platform).trim(), title: post.title ?? "", media, token,
    fields: conn.kind === "apikey" ? secrets : {}, settings: conn.settings ?? {}, account: conn.account ?? {}, params: app?.params ?? {}, key: d.id,
  });
}

/** Zustand des Beitrags nach einer erfolgreichen Lieferung nachziehen. */
async function afterSent(postId: string, platform: string, url: string | undefined) {
  const [p] = await sql`SELECT * FROM social_posts WHERE id = ${postId}`;
  if (!p) return;
  const urls = { ...(p.published_urls ?? {}), [platform]: url ?? "" };
  const allDone = (p.platforms as string[]).every((pl) => pl in urls);
  await sql`UPDATE social_posts SET published_urls = ${sql.json(urls as any)}, status = ${allDone ? "veroeffentlicht" : p.status},
    published_at = ${allDone ? sql`coalesce(published_at, now())` : sql`published_at`}, auto_publish = ${allDone ? false : p.auto_publish}, updated_at = now() WHERE id = ${postId}`;
}

export async function runDelivery(d: any): Promise<"sent" | "retry" | "failed"> {
  const t0 = Date.now();
  const platform = d.platform as ApiPlatform;
  const [post] = await sql`SELECT * FROM social_posts WHERE id = ${d.post_id}`;
  const fail = async (e: PublishError, conn?: ConnRow) => {
    const attempts = Number(d.attempts);
    const willRetry = e.retryable && attempts < MAX_ATTEMPTS;
    const wait = backoffMs(attempts, e.retryAfterSec);
    await sql`UPDATE social_deliveries SET status = ${willRetry ? "queued" : "failed"}, last_error = ${e.message.slice(0, 500)},
      next_attempt_at = ${willRetry ? new Date(Date.now() + wait) : sql`next_attempt_at`}, updated_at = now() WHERE id = ${d.id}`;
    await log(d.guild_id, { postId: d.post_id, deliveryId: d.id, platform, level: willRetry ? "warn" : "error",
      message: willRetry ? `Versuch ${attempts}/${MAX_ATTEMPTS} fehlgeschlagen (${e.message}) – nächster Versuch in ${Math.round(wait / 60000)} Min.` : `Fehlgeschlagen nach ${attempts} Versuch(en): ${e.message}` });
    await connLog(d.guild_id, PROVIDER_OF[platform], "error", false, e.message, Date.now() - t0);
    if (conn && e.status === 401) await sql`UPDATE integration_connections SET status = 'error', last_error = ${e.message.slice(0, 500)}, updated_at = now() WHERE id = ${conn.id}`;
    if (!willRetry && d.requested_by) emitToUser(d.requested_by, "social:notify", { kind: "publish_failed", guildId: d.guild_id, postId: d.post_id, title: (post?.title || post?.body || "Beitrag").slice(0, 60), platforms: [platform], note: e.message.slice(0, 120) });
    notifyHub(d.guild_id); notifyConn(d.guild_id);
    return willRetry ? "retry" as const : "failed" as const;
  };
  if (!post) { await sql`UPDATE social_deliveries SET status = 'canceled', updated_at = now() WHERE id = ${d.id}`; return "failed"; }
  const conn = await connectionFor(d.guild_id, platform);
  if (!conn) return fail(new PublishError(`${providerById.get(PROVIDER_OF[platform])?.name ?? platform} ist nicht verbunden`, false));
  // Vor dem Senden erneut prüfen (Text/Medien könnten sich seit dem Einreihen geändert haben)
  const media = await mediaMeta(post.guild_id, post.media ?? []);
  const errs = checkForPlatform(platform, textFor(post, platform), media.filter((m) => !m.missing), post.title ?? "").filter((i) => i.level === "error");
  if (errs.length) return fail(new PublishError(`Prüfung fehlgeschlagen: ${errs.map((e) => e.message).join("; ")}`, false));
  try {
    let r;
    try { r = await sendOnce(d, post, conn, platform); }
    catch (e) {
      // abgelaufenes Token trotz Gültigkeitsangabe → einmal erzwungen erneuern
      if (conn.kind === "oauth2" && classifyNetwork(e).status === 401) r = await sendOnce(d, post, conn, platform, true); else throw e;
    }
    await sql`UPDATE social_deliveries SET status = 'sent', remote_id = ${r.id}, remote_url = ${r.url ?? null}, last_error = NULL, sent_at = now(), updated_at = now() WHERE id = ${d.id}`;
    await afterSent(d.post_id, platform, r.url);
    await log(d.guild_id, { postId: d.post_id, deliveryId: d.id, platform, message: `Veröffentlicht${r.url ? `: ${r.url}` : ""}` });
    await connLog(d.guild_id, PROVIDER_OF[platform], "publish", true, `Beitrag veröffentlicht${r.url ? ` (${r.url})` : ""}`, Date.now() - t0);
    await sql`UPDATE integration_connections SET status = 'active', last_error = NULL, last_ok_at = now() WHERE id = ${conn.id} AND status = 'error'`;
    if (d.requested_by) emitToUser(d.requested_by, "social:notify", { kind: "published", guildId: d.guild_id, postId: d.post_id, title: (post.title || post.body || "Beitrag").slice(0, 60), platforms: [platform] });
    notifyHub(d.guild_id);
    return "sent";
  } catch (e) {
    return fail(classifyNetwork(e), conn);
  }
}

// ------------------------------------------------------------------ Einreihen
export interface QueueResult { platform: string; status: string; skipped?: string }
/** Lieferungen anlegen/zurücksetzen. Rechte und Prüfungen macht der Aufrufer (queuePost). */
async function enqueue(post: any, platform: ApiPlatform, by: string | null, trigger: "manual" | "schedule" | "tool"): Promise<QueueResult> {
  const [ex] = await sql`SELECT * FROM social_deliveries WHERE post_id = ${post.id} AND platform = ${platform}`;
  if (ex?.status === "sent") return { platform, status: "sent", skipped: "Schon veröffentlicht" };
  if (ex && (ex.status === "queued" || ex.status === "sending")) return { platform, status: ex.status, skipped: "Läuft bereits" };
  if (ex) {
    await sql`UPDATE social_deliveries SET status = 'queued', attempts = 0, next_attempt_at = now(), last_error = NULL, requested_by = ${by}, trigger = ${trigger}, updated_at = now() WHERE id = ${ex.id}`;
    await log(post.guild_id, { postId: post.id, deliveryId: ex.id, platform, message: "Erneut eingereiht" });
  } else {
    const did = id();
    await sql`INSERT INTO social_deliveries (id, post_id, guild_id, platform, trigger, requested_by) VALUES (${did}, ${post.id}, ${post.guild_id}, ${platform}, ${trigger}, ${by})`;
    await log(post.guild_id, { postId: post.id, deliveryId: did, platform, message: trigger === "schedule" ? "Zum Planzeitpunkt automatisch eingereiht" : "Zum Veröffentlichen eingereiht" });
  }
  return { platform, status: "queued" };
}

/** „Jetzt veröffentlichen“ – ausdrückliche Aktion einer Person mit Recht „Daten verwalten“. */
export async function queuePost(uid: string, postId: string, only?: string[], trigger: "manual" | "tool" = "manual") {
  const [post] = await sql`SELECT * FROM social_posts WHERE id = ${postId}`;
  if (!post) throw notFound("Beitrag nicht gefunden");
  await requireGuildPerm(uid, post.guild_id, P.MANAGE_DATA);
  const wanted = (only?.length ? only : post.platforms).filter((p: string) => (post.platforms as string[]).includes(p));
  const targets = wanted.filter(isApiPlatform) as ApiPlatform[];
  if (!targets.length) throw bad(wanted.length ? "Für diese Plattform gibt es kein direktes Veröffentlichen – nutze „Kopieren & öffnen“" : "Keine Plattform ausgewählt");
  const checks = (await checkPost(post)).filter((c) => targets.includes(c.platform as ApiPlatform));
  const blocking = checks.flatMap((c) => c.issues.filter((i) => i.level === "error").map((i) => `${c.platform}: ${i.message}`));
  if (blocking.length) throw bad(`Noch nicht veröffentlichbar – ${blocking.join(" · ")}`);
  const res: QueueResult[] = [];
  for (const pl of targets) res.push(await enqueue(post, pl, uid, trigger));
  await audit(post.guild_id, uid, "social.publish", postId, { platforms: targets, trigger });
  notifyHub(post.guild_id);
  kick();
  return res;
}

export async function listDeliveries(postId: string) {
  return sql`SELECT id, platform, status, trigger, attempts, next_attempt_at, last_error, remote_url, requested_by, sent_at, updated_at FROM social_deliveries WHERE post_id = ${postId} ORDER BY created_at`;
}

// ------------------------------------------------------------------ Worker
let running = false;
let timer: NodeJS.Timeout | null = null;
export const kick = () => { if (process.env.VITEST || process.env.NODE_ENV === "test") return; setTimeout(() => { runPublisher().catch((e) => console.error("[social] Worker", e)); }, 50).unref(); };

/** Auto-Veröffentlichen: freigegebene Beiträge, deren Planzeit erreicht ist. Nur wenn ausdrücklich aktiviert. */
async function materializeScheduled(): Promise<number> {
  const due = await sql`SELECT * FROM social_posts WHERE auto_publish AND status = 'geplant' AND approved_by IS NOT NULL AND scheduled_at <= now()`;
  let n = 0;
  for (const p of due) {
    // Zu spät (Server war lange aus)? Dann nicht blind nachholen.
    if (new Date(p.scheduled_at).getTime() < Date.now() - 12 * 3600_000) {
      await sql`UPDATE social_posts SET auto_publish = false, updated_at = now() WHERE id = ${p.id}`;
      await log(p.guild_id, { postId: p.id, level: "warn", message: "Planzeit liegt mehr als 12 Stunden zurück – nicht automatisch veröffentlicht. Bitte manuell prüfen." });
      if (p.auto_publish_by) emitToUser(p.auto_publish_by, "social:notify", { kind: "due", guildId: p.guild_id, postId: p.id, title: p.title || p.body.slice(0, 60) || "Beitrag", status: p.status, platforms: p.platforms });
      notifyHub(p.guild_id); continue;
    }
    const by = p.auto_publish_by as string | null;
    let ok = !!by;
    if (by) { try { ok = has(await guildPerms(by, p.guild_id), P.MANAGE_DATA); } catch { ok = false; } }
    await sql`UPDATE social_posts SET auto_publish = false, updated_at = now() WHERE id = ${p.id}`; // einmalig
    if (!ok) { await log(p.guild_id, { postId: p.id, level: "error", message: "Automatisches Veröffentlichen abgebrochen: Die freigebende Person hat keine Berechtigung mehr." }); notifyHub(p.guild_id); continue; }
    const checks = await checkPost(p);
    for (const c of checks) {
      if (c.mode !== "api") { await log(p.guild_id, { postId: p.id, platform: c.platform, level: "info", message: "Manuelle Plattform – bitte selbst veröffentlichen (Kopieren & öffnen)" }); continue; }
      const errs = c.issues.filter((i) => i.level === "error");
      if (errs.length) { await log(p.guild_id, { postId: p.id, platform: c.platform, level: "error", message: `Nicht automatisch veröffentlicht: ${errs.map((e) => e.message).join("; ")}` }); if (by) emitToUser(by, "social:notify", { kind: "publish_failed", guildId: p.guild_id, postId: p.id, title: (p.title || p.body || "Beitrag").slice(0, 60), platforms: [c.platform], note: errs[0].message.slice(0, 120) }); continue; }
      await enqueue(p, c.platform as ApiPlatform, by, "schedule"); n++;
    }
    notifyHub(p.guild_id);
  }
  return n;
}

export async function runPublisher(): Promise<{ queued: number; processed: number }> {
  if (running) return { queued: 0, processed: 0 };
  running = true;
  try {
    // Hängende Lieferungen (Prozess beendet mitten im Senden): Ausgang unklar → NICHT blind wiederholen
    const stuck = await sql`UPDATE social_deliveries SET status = 'failed', last_error = 'Ausgang unklar (Server wurde währenddessen beendet) – bitte prüfen, ob der Beitrag erschienen ist, bevor du es erneut versuchst', updated_at = now()
      WHERE status = 'sending' AND updated_at < now() - interval '10 minutes' RETURNING id, guild_id, post_id, platform`;
    for (const s of stuck) await log(s.guild_id, { postId: s.post_id, deliveryId: s.id, platform: s.platform, level: "error", message: "Ausgang unklar – nicht automatisch wiederholt" });
    const queued = await materializeScheduled();
    const claimed = await sql`UPDATE social_deliveries SET status = 'sending', attempts = attempts + 1, updated_at = now()
      WHERE id IN (SELECT id FROM social_deliveries WHERE status = 'queued' AND next_attempt_at <= now() ORDER BY next_attempt_at LIMIT 6 FOR UPDATE SKIP LOCKED) RETURNING *`;
    await Promise.all(claimed.map((d) => runDelivery(d).catch((e) => console.error("[social] Lieferung", e))));
    return { queued, processed: claimed.length };
  } finally { running = false; }
}
export function startPublisher() {
  if (timer || process.env.VITEST || process.env.NODE_ENV === "test") return;
  const tick = () => runPublisher().catch((e) => console.error("[social] Worker", e));
  timer = setInterval(tick, 15_000); timer.unref();
  setTimeout(tick, 4_000).unref();
}

// ------------------------------------------------------------------ Routen
async function loadPostFor(uid: string, pid: string, bit: number) {
  const [p] = await sql`SELECT * FROM social_posts WHERE id = ${pid}`;
  if (!p) throw notFound("Beitrag nicht gefunden");
  await requireGuildPerm(uid, p.guild_id, bit);
  return p;
}

export async function setAutoPublish(uid: string, pid: string, enabled: boolean) {
  const p = await loadPostFor(uid, pid, P.MANAGE_DATA);
  if (!enabled) {
    await sql`UPDATE social_posts SET auto_publish = false, updated_at = now() WHERE id = ${p.id}`;
    await log(p.guild_id, { postId: p.id, message: "Automatisches Veröffentlichen ausgeschaltet" });
  } else {
    if (!p.approved_by || !["freigegeben", "geplant"].includes(p.status)) throw bad("Automatisch veröffentlicht wird nur ein freigegebener Beitrag – bitte zuerst die Freigabe einholen");
    if (!p.scheduled_at || new Date(p.scheduled_at).getTime() < Date.now() + 30_000) throw bad("Wähle einen Planzeitpunkt in der Zukunft");
    const checks = await checkPost(p);
    const apiChecks = checks.filter((c) => c.mode === "api");
    if (!apiChecks.length) throw bad("Keine der gewählten Plattformen unterstützt direktes Veröffentlichen");
    const blocking = apiChecks.flatMap((c) => c.issues.filter((i) => i.level === "error").map((i) => `${c.platform}: ${i.message}`));
    if (blocking.length) throw bad(`Noch nicht veröffentlichbar – ${blocking.join(" · ")}`);
    await sql`UPDATE social_posts SET auto_publish = true, auto_publish_by = ${uid}, auto_publish_at = now(), status = 'geplant', updated_at = now() WHERE id = ${p.id}`;
    await log(p.guild_id, { postId: p.id, message: `Automatisches Veröffentlichen zum ${new Date(p.scheduled_at).toLocaleString("de-DE")} aktiviert` });
    await audit(p.guild_id, uid, "social.autopublish.enable", p.id);
  }
  notifyHub(p.guild_id);
  const [fresh] = await sql`SELECT id, auto_publish, auto_publish_by, auto_publish_at, status FROM social_posts WHERE id = ${p.id}`;
  return fresh;
}

export async function publishRoutes(app: FastifyInstance) {
  app.get("/api/social/posts/:pid/check", async (req) => {
    const uid = await requireUser(req);
    const p = await loadPostFor(uid, (req.params as any).pid, P.VIEW_CHANNEL);
    return checkPost(p);
  });
  app.get("/api/social/posts/:pid/deliveries", async (req) => {
    const uid = await requireUser(req);
    const p = await loadPostFor(uid, (req.params as any).pid, P.VIEW_CHANNEL);
    const logRows = await sql`SELECT id::text, platform, level, message, at FROM social_publish_log WHERE post_id = ${p.id} ORDER BY id DESC LIMIT 40`;
    return { deliveries: await listDeliveries(p.id), log: logRows, autoPublish: { enabled: p.auto_publish, by: p.auto_publish_by, at: p.auto_publish_at } };
  });
  app.post("/api/social/posts/:pid/publish", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ platforms: z.array(z.string().max(30)).max(20).optional() }).parse(req.body ?? {});
    return { results: await queuePost(uid, (req.params as any).pid, b.platforms), deliveries: await listDeliveries((req.params as any).pid) };
  });
  app.put("/api/social/posts/:pid/auto-publish", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ enabled: z.boolean() }).parse(req.body ?? {});
    return setAutoPublish(uid, (req.params as any).pid, b.enabled);
  });
  app.post("/api/social/deliveries/:did/retry", async (req) => {
    const uid = await requireUser(req);
    const [d] = await sql`SELECT * FROM social_deliveries WHERE id = ${(req.params as any).did}`;
    if (!d) throw notFound("Lieferung nicht gefunden");
    await requireGuildPerm(uid, d.guild_id, P.MANAGE_DATA);
    if (d.status !== "failed" && d.status !== "canceled") throw bad("Nur fehlgeschlagene Lieferungen lassen sich erneut versuchen");
    await sql`UPDATE social_deliveries SET status = 'queued', attempts = 0, next_attempt_at = now(), last_error = NULL, requested_by = ${uid}, trigger = 'manual', updated_at = now() WHERE id = ${d.id}`;
    await log(d.guild_id, { postId: d.post_id, deliveryId: d.id, platform: d.platform, message: "Erneuter Versuch angestoßen" });
    await audit(d.guild_id, uid, "social.publish.retry", d.post_id, { platform: d.platform });
    notifyHub(d.guild_id); kick();
    return { ok: true };
  });
  app.post("/api/social/deliveries/:did/cancel", async (req) => {
    const uid = await requireUser(req);
    const [d] = await sql`SELECT * FROM social_deliveries WHERE id = ${(req.params as any).did}`;
    if (!d) throw notFound("Lieferung nicht gefunden");
    await requireGuildPerm(uid, d.guild_id, P.MANAGE_DATA);
    const r = await sql`UPDATE social_deliveries SET status = 'canceled', updated_at = now() WHERE id = ${d.id} AND status IN ('queued', 'failed') RETURNING id`;
    if (!r.length) throw bad("Diese Lieferung lässt sich nicht mehr abbrechen");
    await log(d.guild_id, { postId: d.post_id, deliveryId: d.id, platform: d.platform, level: "warn", message: "Abgebrochen" });
    notifyHub(d.guild_id);
    return { ok: true };
  });
  /** Plattformen mit Fähigkeiten, Limits und Verbindungsstatus für die Oberfläche. */
  app.get("/api/guilds/:gid/social/platforms", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.VIEW_CHANNEL);
    const conns = await sql`SELECT provider, status, last_error, account->>'name' AS account_name, last_checked_at FROM integration_connections WHERE guild_id = ${gid} AND user_id IS NULL`;
    const by = new Map(conns.map((c) => [c.provider as string, c]));
    const out: Record<string, any> = {};
    for (const pl of API_PLATFORMS) {
      const c = by.get(PROVIDER_OF[pl]);
      out[pl] = { mode: "api", connected: !!c, status: c?.status ?? null, error: c?.last_error ?? null, account: c?.account_name ?? null, checkedAt: c?.last_checked_at ?? null, limit: SPECS[pl].limit, media: SPECS[pl].media, review: SPECS[pl].review ?? null };
    }
    for (const [pl, reason] of Object.entries(MANUAL_REASONS)) out[pl] = { mode: "manual", reason };
    return out;
  });
  app.get("/api/guilds/:gid/social/log", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.VIEW_CHANNEL);
    const q = z.object({ level: z.enum(["info", "warn", "error"]).optional(), limit: z.coerce.number().int().min(1).max(300).default(100) }).parse(req.query);
    return sql`SELECT l.id::text, l.post_id, l.platform, l.level, l.message, l.at, p.title FROM social_publish_log l LEFT JOIN social_posts p ON p.id = l.post_id
      WHERE l.guild_id = ${gid} ${q.level ? sql`AND l.level = ${q.level}` : sql``} ORDER BY l.id DESC LIMIT ${q.limit}`;
  });
  app.get("/api/guilds/:gid/social/deliveries", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.VIEW_CHANNEL);
    return sql`SELECT d.id, d.post_id, d.platform, d.status, d.attempts, d.next_attempt_at, d.last_error, d.remote_url, d.sent_at, d.updated_at, p.title
      FROM social_deliveries d JOIN social_posts p ON p.id = d.post_id WHERE d.guild_id = ${gid} ORDER BY d.updated_at DESC LIMIT 100`;
  });
}
