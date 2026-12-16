/**
 * Benachrichtigungszentrale: einheitlicher Einstiegspunkt `notify(userId, type, payload)` für alle Module.
 * Speichert im Posteingang, sendet Echtzeit-Events und (je nach Einstellungen, Ruhezeiten, Fokus) Web-Push.
 * `notify` wirft nie – ein Fehler hier darf das auslösende Ereignis (Aufgabe zuweisen, Termin anlegen …) nicht stören.
 */
import { sql } from "./db.js";
import { id } from "./ids.js";
import { emitToUser, isOnline } from "./realtime.js";
import {
  CATEGORIES, categoryOf, clip, cleanLink, decideDelivery, defaultPrefs, digestDue, digestText, isCategory, isType, localParts, normalizePrefs, pushPayload,
  type Category, type NotificationType, type Prefs,
} from "./notifyLogic.js";
import { sendPush } from "./notifyPush.js";
import { invalidateQuietCache } from "./notifyQuiet.js";

export interface NotifyPayload {
  title: string;
  body?: string;
  guildId?: string | null;
  actorId?: string | null;
  /** Sprungziel: { guildId, channelId | hub, taskId … } */
  link?: Record<string, string>;
  data?: Record<string, unknown>;
  /** Gleicher Schlüssel (je Person) = nur eine Benachrichtigung (verhindert Doppelte bei Wiederholungen). */
  dedupeKey?: string;
  /** false = das Modul zeigt selbst schon einen Hinweis; die Zentrale ergänzt nur Glocke und Posteingang. */
  toast?: boolean;
}

export interface NotificationItem {
  id: string; type: string; category: Category; title: string; body: string; guildId: string | null; link: Record<string, string>;
  data: Record<string, any>; silent: boolean; createdAt: string; readAt: string | null;
  actor: { id: string; display_name: string; avatar_url: string | null } | null;
}

const COLS = sql`n.id, n.type, n.category, n.title, n.body, n.guild_id, n.link, n.data, n.silent, n.created_at, n.read_at, n.actor_id,
  u.display_name AS actor_name, u.avatar_url AS actor_avatar`;
const serialize = (r: any): NotificationItem => ({
  id: r.id, type: r.type, category: r.category, title: r.title, body: r.body, guildId: r.guild_id, link: r.link ?? {}, data: r.data ?? {}, silent: r.silent,
  createdAt: new Date(r.created_at).toISOString(), readAt: r.read_at ? new Date(r.read_at).toISOString() : null,
  actor: r.actor_id && r.actor_name ? { id: r.actor_id, display_name: r.actor_name, avatar_url: r.actor_avatar ?? null } : null,
});

// ---------------------------------------------------------------- Einstellungen
export async function getPrefsRow(userId: string): Promise<{ prefs: Prefs; focusUntil: Date | null; lastDigestOn: string | null }> {
  const [r] = await sql`SELECT data, focus_until, to_char(last_digest_on, 'YYYY-MM-DD') AS last_digest_on FROM notification_prefs WHERE user_id = ${userId}`;
  return { prefs: normalizePrefs(r?.data), focusUntil: r?.focus_until ? new Date(r.focus_until) : null, lastDigestOn: r?.last_digest_on ?? null };
}
export async function getPrefs(userId: string) {
  const r = await getPrefsRow(userId);
  return { prefs: r.prefs, focusUntil: r.focusUntil && r.focusUntil > new Date() ? r.focusUntil.toISOString() : null };
}
export async function setPrefs(userId: string, raw: unknown): Promise<Prefs> {
  const prefs = normalizePrefs(raw);
  await sql`INSERT INTO notification_prefs (user_id, data) VALUES (${userId}, ${sql.json(prefs as any)})
    ON CONFLICT (user_id) DO UPDATE SET data = excluded.data, updated_at = now()`;
  invalidateQuietCache(userId);
  return prefs;
}
/** Fokus-Modus: minutes>0 setzt das Ende, null/0 beendet ihn. */
export async function setFocus(userId: string, minutes: number | null): Promise<string | null> {
  const until = minutes && minutes > 0 ? new Date(Date.now() + Math.min(minutes, 24 * 60) * 60_000) : null;
  await sql`INSERT INTO notification_prefs (user_id, focus_until) VALUES (${userId}, ${until})
    ON CONFLICT (user_id) DO UPDATE SET focus_until = excluded.focus_until, updated_at = now()`;
  invalidateQuietCache(userId);
  emitToUser(userId, "notification:sync", { focusUntil: until?.toISOString() ?? null });
  return until?.toISOString() ?? null;
}

// ---------------------------------------------------------------- Zählen
export async function unreadCounts(userId: string): Promise<{ total: number; byCategory: Record<Category, number> }> {
  const rows = await sql`SELECT category, count(*)::int AS n FROM notifications WHERE user_id = ${userId} AND read_at IS NULL GROUP BY category`;
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
  let total = 0;
  for (const r of rows) { if (isCategory(r.category)) byCategory[r.category] = r.n; total += r.n; }
  return { total, byCategory };
}
const syncUnread = async (userId: string) => emitToUser(userId, "notification:sync", { unread: await unreadCounts(userId) });

// ---------------------------------------------------------------- Senden
export async function notify(userId: string, type: NotificationType, payload: NotifyPayload): Promise<NotificationItem | null> {
  try {
    if (!userId || !isType(type)) return null;
    const title = clip(payload.title, 200);
    if (!title) return null;
    if (payload.actorId && payload.actorId === userId) return null; // eigene Aktionen melden wir nicht
    const [u] = await sql`SELECT is_bot FROM users WHERE id = ${userId}`;
    if (!u || u.is_bot) return null;
    const { prefs, focusUntil } = await getPrefsRow(userId);
    const now = new Date();
    const d = decideDelivery(prefs, type, now, focusUntil);
    if (!d.inApp) return null;
    const nid = id();
    const data = { ...(payload.data ?? {}), ...(payload.toast === false ? { toast: false } : {}) };
    const rows = await sql`INSERT INTO notifications (id, user_id, type, category, title, body, guild_id, actor_id, link, data, dedupe_key, silent)
      VALUES (${nid}, ${userId}, ${type}, ${categoryOf(type)}, ${title}, ${clip(payload.body, 600)}, ${payload.guildId ?? null}, ${payload.actorId ?? null},
        ${sql.json(cleanLink(payload.link) as any)}, ${sql.json(JSON.parse(JSON.stringify(data)))}, ${payload.dedupeKey ? clip(payload.dedupeKey, 200) : null}, ${!!d.silentReason})
      ON CONFLICT (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING RETURNING id`;
    if (!rows.length) return null;
    const [row] = await sql`SELECT ${COLS} FROM notifications n LEFT JOIN users u ON u.id = n.actor_id WHERE n.id = ${nid}`;
    const item = serialize(row);
    emitToUser(userId, "notification:new", { item, unread: await unreadCounts(userId), sound: d.sound, silent: !!d.silentReason });
    if (d.push && !isOnline(userId)) void deliverPush(userId, item).catch((e) => console.error("[notify] Push", e));
    return item;
  } catch (e) {
    console.error("[notify]", e);
    return null;
  }
}

/** Mehrere Personen auf einmal (jede mit eigener Einstellung). */
export async function notifyMany(userIds: Iterable<string>, type: NotificationType, payload: NotifyPayload) {
  const out: NotificationItem[] = [];
  for (const u of new Set(userIds)) { const n = await notify(u, type, payload); if (n) out.push(n); }
  return out;
}

// ---------------------------------------------------------------- Web-Push
/** Sendet an alle Geräte der Person. Abos, die der Push-Dienst als beendet meldet (404/410), werden entfernt. */
export async function deliverPush(userId: string, n: { id: string; type: string; title: string }, sendFn: typeof sendPush = sendPush): Promise<{ sent: number; removed: number; failed: number }> {
  const subs = await sql`SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ${userId}`;
  const out = { sent: 0, removed: 0, failed: 0 };
  const payload = pushPayload(n);
  await Promise.all(subs.map(async (s) => {
    const r = await sendFn({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, payload);
    if (r.ok) { out.sent++; await sql`UPDATE push_subscriptions SET last_used_at = now(), failures = 0 WHERE id = ${s.id}`; return; }
    if (r.gone) { out.removed++; await sql`DELETE FROM push_subscriptions WHERE id = ${s.id}`; return; }
    out.failed++;
    // dauerhaft fehlschlagende Abos nach 8 Versuchen entfernen
    await sql`UPDATE push_subscriptions SET failures = failures + 1 WHERE id = ${s.id}`;
    await sql`DELETE FROM push_subscriptions WHERE id = ${s.id} AND failures >= 8`;
  }));
  return out;
}

export async function saveSubscription(userId: string, s: { endpoint: string; p256dh: string; auth: string }, label: string, userAgent: string) {
  const sid = id();
  const [row] = await sql`INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, label, user_agent)
    VALUES (${sid}, ${userId}, ${s.endpoint}, ${s.p256dh}, ${s.auth}, ${clip(label, 80)}, ${clip(userAgent, 200)})
    ON CONFLICT (endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, label = excluded.label,
      user_agent = excluded.user_agent, failures = 0
    RETURNING id, label, user_agent, created_at, last_used_at`;
  return { id: row.id, label: row.label, userAgent: row.user_agent, createdAt: row.created_at, lastUsedAt: row.last_used_at };
}
export async function listSubscriptions(userId: string) {
  const rows = await sql`SELECT id, endpoint, label, user_agent, created_at, last_used_at FROM push_subscriptions WHERE user_id = ${userId} ORDER BY created_at DESC`;
  return rows.map((r) => ({ id: r.id, label: r.label, userAgent: r.user_agent, host: safeHost(r.endpoint), createdAt: r.created_at, lastUsedAt: r.last_used_at }));
}
const safeHost = (e: string) => { try { return new URL(e).host; } catch { return ""; } };

// ---------------------------------------------------------------- Posteingang
export async function list(userId: string, o: { category?: string; unread?: boolean; before?: string; limit?: number } = {}) {
  const limit = Math.max(1, Math.min(o.limit ?? 30, 100));
  const cat = isCategory(o.category) ? o.category : null;
  const rows = await sql`SELECT ${COLS} FROM notifications n LEFT JOIN users u ON u.id = n.actor_id
    WHERE n.user_id = ${userId} ${cat ? sql`AND n.category = ${cat}` : sql``} ${o.unread ? sql`AND n.read_at IS NULL` : sql``}
      ${o.before ? sql`AND n.id < ${o.before}` : sql``}
    ORDER BY n.id DESC LIMIT ${limit + 1}`;
  return { items: rows.slice(0, limit).map(serialize), hasMore: rows.length > limit, unread: await unreadCounts(userId) };
}
export async function markRead(userId: string, ids: string[]) {
  if (!ids.length) return unreadCounts(userId);
  await sql`UPDATE notifications SET read_at = now() WHERE user_id = ${userId} AND read_at IS NULL AND id IN ${sql(ids.slice(0, 500))}`;
  await syncUnread(userId);
  return unreadCounts(userId);
}
export async function markAllRead(userId: string, category?: string) {
  const cat = isCategory(category) ? category : null;
  const r = await sql`UPDATE notifications SET read_at = now() WHERE user_id = ${userId} AND read_at IS NULL ${cat ? sql`AND category = ${cat}` : sql``}`;
  await syncUnread(userId);
  return { changed: r.count, unread: await unreadCounts(userId) };
}
export async function markUnread(userId: string, nid: string) {
  await sql`UPDATE notifications SET read_at = NULL WHERE user_id = ${userId} AND id = ${nid}`;
  await syncUnread(userId);
  return unreadCounts(userId);
}
export async function remove(userId: string, ids: string[]) {
  if (ids.length) await sql`DELETE FROM notifications WHERE user_id = ${userId} AND id IN ${sql(ids.slice(0, 500))}`;
  await syncUnread(userId);
  return unreadCounts(userId);
}
export async function clearRead(userId: string) {
  const r = await sql`DELETE FROM notifications WHERE user_id = ${userId} AND read_at IS NOT NULL`;
  await syncUnread(userId);
  return { deleted: r.count };
}

// ---------------------------------------------------------------- Hintergrundläufe
/** Tageszusammenfassung für alle Personen, die sie eingeschaltet haben und deren Uhrzeit erreicht ist. */
export async function runDigests(now = new Date()): Promise<number> {
  const rows = await sql`SELECT p.user_id, p.data, to_char(p.last_digest_on, 'YYYY-MM-DD') AS last_on FROM notification_prefs p
    WHERE p.data->'digest'->>'enabled' = 'true' LIMIT 5000`;
  let n = 0;
  for (const r of rows) {
    const prefs = normalizePrefs(r.data);
    if (!digestDue(prefs, now, r.last_on)) continue;
    const today = localParts(now, prefs.tz).date;
    const claimed = await sql`UPDATE notification_prefs SET last_digest_on = ${today}::date WHERE user_id = ${r.user_id} AND (last_digest_on IS NULL OR last_digest_on < ${today}::date) RETURNING user_id`;
    if (!claimed.length) continue;
    const unread = (await unreadCounts(r.user_id)).byCategory;
    let dueToday = 0, overdue = 0;
    try {
      const [t] = await sql`SELECT count(*) FILTER (WHERE due_date = ${today}::date)::int AS due_today, count(*) FILTER (WHERE due_date < ${today}::date)::int AS overdue
        FROM tasks WHERE assignee_id = ${r.user_id} AND status IN ('backlog','todo','in_progress','review') AND due_date <= ${today}::date`;
      dueToday = t?.due_today ?? 0; overdue = t?.overdue ?? 0;
    } catch { /* Aufgaben-Modul fehlt */ }
    const text = digestText({ unread, dueToday, overdue });
    if (!text) continue;
    if (await notify(r.user_id, "digest", { ...text, dedupeKey: `digest:${today}`, link: { hub: "today" } })) n++;
  }
  return n;
}

/** Überfällige Rechnungen → Hinweis an die Ersteller (einmal je Mahnstufe). */
export async function runInvoiceScan(): Promise<number> {
  let n = 0;
  const rows = await sql`SELECT d.id, d.guild_id, d.number, d.subject, d.recipient, d.dunning_level, d.created_by, d.gross_cents - d.paid_cents AS open_cents, d.currency,
      to_char(d.due_date, 'DD.MM.YYYY') AS due, g.owner_id,
      EXISTS (SELECT 1 FROM members m WHERE m.guild_id = d.guild_id AND m.user_id = d.created_by) AS creator_member
    FROM biz_documents d JOIN guilds g ON g.id = d.guild_id
    WHERE d.kind = 'invoice' AND d.status IN ('sent','overdue') AND d.due_date < current_date AND d.gross_cents > d.paid_cents LIMIT 500`.catch(() => []);
  for (const d of rows) {
    const to = d.created_by && d.creator_member ? d.created_by : d.owner_id;
    if (!to) continue;
    const name = clip(d.recipient?.name ?? d.recipient?.company ?? "", 80);
    const euro = (Number(d.open_cents) / 100).toLocaleString("de-DE", { style: "currency", currency: d.currency || "EUR" });
    const level = Number(d.dunning_level ?? 0);
    const res = await notify(to, "invoice", {
      title: level ? `Rechnung ${d.number ?? ""} ist überfällig (Mahnstufe ${level})` : `Rechnung ${d.number ?? ""} ist überfällig`,
      body: [name, `${euro} offen seit ${d.due}`].filter(Boolean).join(" · "), guildId: d.guild_id,
      link: { guildId: d.guild_id, hub: "invoices", documentId: d.id }, dedupeKey: `invoice-overdue:${d.id}:${level}`,
    });
    if (res) n++;
  }
  return n;
}

let timers: NodeJS.Timeout[] = [];
export function startNotifyJobs() {
  if (timers.length || process.env.VITEST || process.env.NODE_ENV === "test") return;
  const run = (name: string, fn: () => Promise<unknown>, every: number, first: number) => {
    const tick = () => fn().catch((e) => console.error(`[notify] ${name}`, e));
    const a = setTimeout(tick, first), b = setInterval(tick, every);
    a.unref(); b.unref(); timers.push(a, b);
  };
  run("Tageszusammenfassung", () => runDigests(), 60_000, 15_000);
  run("Rechnungen", () => runInvoiceScan(), 30 * 60_000, 40_000);
  run("Aufräumen", () => sql`DELETE FROM notifications WHERE created_at < now() - interval '180 days'`, 24 * 3600_000, 120_000);
}
export function stopNotifyJobs() { for (const t of timers) { clearTimeout(t); clearInterval(t); } timers = []; }

export { defaultPrefs };
