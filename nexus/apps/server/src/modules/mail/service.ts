/** Posteingang: Konten, Abruf (IMAP), Speichern/Threads/CRM-Zuordnung, Senden (SMTP), Entwürfe, Aufgabe/Kunde aus Mail. */
import crypto from "node:crypto";
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { seal, unseal } from "../../lib/crypto.js";
import { bad, forbid, notFound } from "../../lib/access.js";
import { emitToGuild, emitToUser } from "../../lib/realtime.js";
import { canRead, canWrite, likeQ } from "../crm/util.js";
import * as crm from "../crm/crmService.js";
import * as work from "../work/service.js";
import { pullInbox, ImapClient } from "./imap.js";
import { smtpCheck, smtpSend, validAddress, type OutAttachment } from "./smtp.js";
import { parseMail, type Addr, type ParsedMail } from "./mime.js";
import { sanitizeHtml } from "./sanitize.js";
import { assertMailTarget, type Security } from "./net.js";
import { forwardBody, forwardSubject, nameFromAddr, quoteReply, redact, replyRecipients, replySubject, rootThreadKey, snippetOf } from "./logic.js";

// ------------------------------------------------------------------ Konfiguration
const num = (v: string | undefined, d: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : d; };
export const mailCfg = () => ({
  maxMessageBytes: num(process.env.NEXUS_MAIL_MAX_BYTES, 15 * 1024 * 1024),
  maxNewPerRun: num(process.env.NEXUS_MAIL_MAX_PER_RUN, 100),
  initialLimit: num(process.env.NEXUS_MAIL_INITIAL, 200),
  intervalSec: num(process.env.NEXUS_MAIL_INTERVAL_SEC, 120),
  enabled: process.env.NEXUS_MAIL_SYNC !== "0",
});

const t = (n: number) => ({ timeoutMs: n });
const sec = z.enum(["tls", "starttls", "none"]);
const text = (n: number) => z.string().trim().max(n);
const addrSchema = z.string().trim().toLowerCase().max(254).refine(validAddress, "Ungültige E-Mail-Adresse");

const accountInput = z.object({
  label: text(80).optional(), email: addrSchema, from_name: text(120).optional(),
  imap_host: text(253).min(1, "IMAP-Server fehlt"), imap_port: z.number().int().min(1).max(65535), imap_security: sec,
  smtp_host: text(253).min(1, "SMTP-Server fehlt"), smtp_port: z.number().int().min(1).max(65535), smtp_security: sec,
  username: text(254).min(1, "Benutzername fehlt"), password: z.string().min(1, "Passwort fehlt").max(500).optional(),
  enabled: z.boolean().optional(), crm_link: z.boolean().optional(),
  share_mode: z.enum(["none", "all", "role"]).optional(), share_role_id: z.string().max(40).nullable().optional(), share_send: z.boolean().optional(),
});

export interface AccountRow {
  id: string; guild_id: string; user_id: string; label: string; email: string; from_name: string;
  imap_host: string; imap_port: number; imap_security: Security; smtp_host: string; smtp_port: number; smtp_security: Security;
  username: string; password_sealed: string; enabled: boolean; crm_link: boolean; share_mode: "none" | "all" | "role"; share_role_id: string | null; share_send: boolean;
  uid_validity: string | null; last_uid: string; last_sync_at: Date | null; last_status: string | null; last_error: string | null;
}

function checkTargets(b: { imap_host: string; imap_port: number; imap_security: Security; smtp_host: string; smtp_port: number; smtp_security: Security }) {
  try { assertMailTarget(b.imap_host, b.imap_port, b.imap_security); } catch (e: any) { throw bad(`IMAP: ${e.message}`); }
  try { assertMailTarget(b.smtp_host, b.smtp_port, b.smtp_security); } catch (e: any) { throw bad(`SMTP: ${e.message}`); }
}

// ------------------------------------------------------------------ Zugriff
async function sharedWith(uid: string, a: Pick<AccountRow, "guild_id" | "share_mode" | "share_role_id">): Promise<boolean> {
  if (a.share_mode === "all") return true;
  if (a.share_mode === "role" && a.share_role_id) {
    const [r] = await sql`SELECT 1 FROM member_roles WHERE guild_id = ${a.guild_id} AND user_id = ${uid} AND role_id = ${a.share_role_id}`;
    return !!r;
  }
  return false;
}
export async function accountAccess(uid: string, accountId: string, need: "read" | "send" | "owner" = "read") {
  const [a] = await sql<AccountRow[]>`SELECT * FROM mail_accounts WHERE id = ${accountId}`;
  if (!a) throw notFound("Postfach nicht gefunden");
  await canRead(uid, a.guild_id);
  const owner = a.user_id === uid;
  if (!owner && !(await sharedWith(uid, a))) throw notFound("Postfach nicht gefunden");
  if (need === "owner" && !owner) throw forbid("Nur die Besitzerin oder der Besitzer kann das ändern");
  if (need === "send" && !owner && !a.share_send) throw forbid("Senden über dieses Postfach ist für das Team nicht freigegeben");
  return { a, owner };
}
async function messageAccess(uid: string, mid: string, need: "read" | "send" = "read") {
  const [m] = await sql`SELECT * FROM mail_messages WHERE id = ${mid}`;
  if (!m) throw notFound("E-Mail nicht gefunden");
  const acc = await accountAccess(uid, m.account_id, need);
  return { m, ...acc };
}
const accessibleIds = async (uid: string, gid: string): Promise<string[]> => (await sql`SELECT id FROM mail_accounts WHERE guild_id = ${gid} AND (user_id = ${uid} OR share_mode = 'all'
  OR (share_mode = 'role' AND share_role_id IN (SELECT role_id FROM member_roles WHERE guild_id = ${gid} AND user_id = ${uid})))`).map((r) => r.id as string);

function ping(a: Pick<AccountRow, "guild_id" | "user_id" | "share_mode">) {
  if (a.share_mode === "none") emitToUser(a.user_id, "hub:update", { guildId: a.guild_id, module: "mail" });
  else emitToGuild(a.guild_id, "hub:update", { guildId: a.guild_id, module: "mail" });
}

// ------------------------------------------------------------------ Konten
function serializeAccount(a: AccountRow, uid: string, extra: Record<string, unknown> = {}) {
  const mine = a.user_id === uid;
  return {
    id: a.id, guild_id: a.guild_id, label: a.label, email: a.email, from_name: a.from_name, mine,
    imap_host: mine ? a.imap_host : undefined, imap_port: mine ? a.imap_port : undefined, imap_security: mine ? a.imap_security : undefined,
    smtp_host: mine ? a.smtp_host : undefined, smtp_port: mine ? a.smtp_port : undefined, smtp_security: mine ? a.smtp_security : undefined,
    username: mine ? a.username : undefined, has_password: true,
    enabled: a.enabled, crm_link: a.crm_link, share_mode: a.share_mode, share_role_id: a.share_role_id, share_send: a.share_send,
    can_send: mine || a.share_send, last_sync_at: a.last_sync_at, last_status: a.last_status, last_error: mine ? a.last_error : undefined, ...extra,
  };
}

export async function listAccounts(uid: string, gid: string) {
  await canRead(uid, gid);
  const ids = await accessibleIds(uid, gid);
  if (!ids.length) return [];
  const rows = await sql<AccountRow[]>`SELECT a.*, u.display_name AS owner_name FROM mail_accounts a JOIN users u ON u.id = a.user_id WHERE a.id = ANY(${ids}) ORDER BY (a.user_id = ${uid}) DESC, a.created_at`;
  const unread = await sql`SELECT account_id, count(*)::int AS n FROM mail_messages WHERE account_id = ANY(${ids}) AND direction = 'in' AND NOT is_read GROUP BY account_id`;
  const un = new Map(unread.map((r) => [r.account_id as string, r.n as number]));
  return rows.map((a: any) => serializeAccount(a, uid, { unread: un.get(a.id) ?? 0, owner_name: a.owner_name }));
}

export async function createAccount(uid: string, gid: string, body: unknown) {
  await canRead(uid, gid);
  const b = accountInput.parse(body);
  if (!b.password) throw bad("Passwort fehlt");
  checkTargets(b as any);
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM mail_accounts WHERE user_id = ${uid} AND guild_id = ${gid}`;
  if (n >= 5) throw bad("Maximal 5 Postfächer pro Person und Server");
  await validateShare(gid, b.share_mode ?? "none", b.share_role_id ?? null);
  const aid = id();
  await sql`INSERT INTO mail_accounts (id, guild_id, user_id, label, email, from_name, imap_host, imap_port, imap_security, smtp_host, smtp_port, smtp_security, username, password_sealed, enabled, crm_link, share_mode, share_role_id, share_send)
    VALUES (${aid}, ${gid}, ${uid}, ${b.label || b.email}, ${b.email}, ${b.from_name ?? ""}, ${b.imap_host.trim()}, ${b.imap_port}, ${b.imap_security}, ${b.smtp_host.trim()}, ${b.smtp_port}, ${b.smtp_security}, ${b.username}, ${seal(b.password)},
      ${b.enabled ?? true}, ${b.crm_link ?? true}, ${b.share_mode ?? "none"}, ${b.share_mode === "role" ? b.share_role_id ?? null : null}, ${b.share_send ?? false})`;
  const [a] = await sql<AccountRow[]>`SELECT * FROM mail_accounts WHERE id = ${aid}`;
  ping(a);
  setTimeout(() => { syncAccount(aid).catch(() => undefined); }, 50).unref();
  return serializeAccount(a, uid, { unread: 0 });
}

async function validateShare(gid: string, mode: string, roleId: string | null) {
  if (mode !== "role") return;
  if (!roleId) throw bad("Rolle für die Freigabe wählen");
  const [r] = await sql`SELECT 1 FROM roles WHERE id = ${roleId} AND guild_id = ${gid}`;
  if (!r) throw bad("Rolle nicht gefunden");
}

export async function updateAccount(uid: string, accountId: string, body: unknown) {
  const { a } = await accountAccess(uid, accountId, "owner");
  const b = accountInput.partial().parse(body);
  const merged = { imap_host: a.imap_host, imap_port: a.imap_port, imap_security: a.imap_security, smtp_host: a.smtp_host, smtp_port: a.smtp_port, smtp_security: a.smtp_security, ...Object.fromEntries(Object.entries(b).filter(([, v]) => v !== undefined)) } as any;
  checkTargets(merged);
  const mode = b.share_mode ?? a.share_mode;
  await validateShare(a.guild_id, mode, b.share_role_id ?? a.share_role_id);
  const patch: Record<string, unknown> = {};
  for (const k of ["label", "email", "from_name", "imap_host", "imap_port", "imap_security", "smtp_host", "smtp_port", "smtp_security", "username", "enabled", "crm_link", "share_mode", "share_send"] as const)
    if ((b as any)[k] !== undefined) patch[k] = typeof (b as any)[k] === "string" ? (b as any)[k].trim() : (b as any)[k];
  if (b.password) patch.password_sealed = seal(b.password);
  if (b.share_role_id !== undefined || b.share_mode !== undefined) patch.share_role_id = mode === "role" ? b.share_role_id ?? a.share_role_id : null;
  // Zugangsdaten/Server geändert → von vorn abgleichen
  if (["imap_host", "imap_port", "username"].some((k) => patch[k] !== undefined && patch[k] !== (a as any)[k])) { patch.uid_validity = null; patch.last_uid = 0; }
  if (Object.keys(patch).length) await sql`UPDATE mail_accounts SET ${sql(patch)}, updated_at = now() WHERE id = ${accountId}`;
  const [n] = await sql<AccountRow[]>`SELECT * FROM mail_accounts WHERE id = ${accountId}`;
  ping(n); if (a.share_mode !== n.share_mode) ping(a);
  return serializeAccount(n, uid);
}

export async function deleteAccount(uid: string, accountId: string) {
  const { a } = await accountAccess(uid, accountId, "owner");
  await sql`DELETE FROM mail_accounts WHERE id = ${accountId}`;
  ping(a);
  return { ok: true };
}

// ------------------------------------------------------------------ Verbindungstest
const testHits = new Map<string, number[]>();
export function rateLimit(map: Map<string, number[]>, key: string, max: number, windowMs: number) {
  const now = Date.now(); const arr = (map.get(key) ?? []).filter((x) => now - x < windowMs);
  if (arr.length >= max) throw Object.assign(bad("Zu viele Versuche – bitte kurz warten"), { status: 429 });
  arr.push(now); map.set(key, arr);
}

export async function testAccount(uid: string, gid: string, body: unknown) {
  await canRead(uid, gid);
  rateLimit(testHits, uid, 12, 60_000);
  const raw = z.object({ account_id: z.string().max(40).optional() }).passthrough().parse(body);
  const b = accountInput.partial({ email: true, label: true }).parse(body);
  let pass = b.password; let base: Partial<AccountRow> = {};
  if (raw.account_id) {
    const { a } = await accountAccess(uid, raw.account_id, "owner");
    base = a; if (!pass) pass = unseal(a.password_sealed);
  }
  if (!pass) throw bad("Passwort fehlt");
  const c = { imap_host: b.imap_host ?? base.imap_host, imap_port: b.imap_port ?? base.imap_port, imap_security: b.imap_security ?? base.imap_security, smtp_host: b.smtp_host ?? base.smtp_host, smtp_port: b.smtp_port ?? base.smtp_port, smtp_security: b.smtp_security ?? base.smtp_security, username: b.username ?? base.username } as any;
  if (Object.values(c).some((v) => v === undefined || v === "")) throw bad("Angaben unvollständig");
  checkTargets(c);
  const run = async (fn: () => Promise<string | void>) => { try { return { ok: true, detail: (await fn()) || undefined }; } catch (e: any) { return { ok: false, error: redact(e?.message ?? "Fehler", pass!, c.username) }; } };
  const [imap, smtp] = await Promise.all([
    run(async () => {
      const cl = new ImapClient({ host: c.imap_host, port: c.imap_port, security: c.imap_security, user: c.username, pass: pass!, ...t(12_000) });
      try { await cl.connect(); await cl.login(); const i = await cl.examine("INBOX"); return `${i.exists} Nachrichten im Posteingang`; } finally { await cl.logout(); }
    }),
    run(async () => { await smtpCheck({ host: c.smtp_host, port: c.smtp_port, security: c.smtp_security, user: c.username, pass: pass!, ...t(12_000) }); }),
  ]);
  return { ok: imap.ok && smtp.ok, imap, smtp };
}

// ------------------------------------------------------------------ CRM-Zuordnung
async function matchCustomer(gid: string, addrs: string[]): Promise<{ contact_id: string | null; company_id: string | null } | null> {
  const list = [...new Set(addrs.map((a) => a.toLowerCase()).filter(Boolean))].slice(0, 10);
  if (!list.length) return null;
  const [c] = await sql`SELECT id, company_id FROM crm_contacts WHERE guild_id = ${gid} AND lower(email) = ANY(${list}) ORDER BY updated_at DESC LIMIT 1`;
  if (c) return { contact_id: c.id, company_id: c.company_id };
  const [co] = await sql`SELECT id FROM crm_companies WHERE guild_id = ${gid} AND lower(email) = ANY(${list}) LIMIT 1`;
  return co ? { contact_id: null, company_id: co.id } : null;
}

/** Ordnet eine gespeicherte Mail einem Kunden zu und legt (einmalig) die Aktivität im Kundenverlauf an. */
async function linkMessage(m: any, acc: Pick<AccountRow, "user_id" | "crm_link" | "guild_id" | "email">): Promise<boolean> {
  if (!acc.crm_link || m.activity_id) return false;
  const others = m.direction === "in" ? [m.from_addr] : [...(m.to_addrs ?? []), ...(m.cc_addrs ?? [])].map((a: Addr) => a.address);
  const hit = await matchCustomer(acc.guild_id, others.filter((a: string) => a.toLowerCase() !== acc.email.toLowerCase()));
  if (!hit) return false;
  const aid = id();
  const who = m.direction === "in" ? `von ${m.from_name ? `${m.from_name} <${m.from_addr}>` : m.from_addr}` : `an ${(m.to_addrs ?? []).map((a: Addr) => a.address).join(", ")}`;
  const body = `✉ E-Mail ${who}\n${m.subject || "(ohne Betreff)"}\n\n${m.snippet}`.slice(0, 10000);
  await sql.begin(async (tx) => {
    await tx`INSERT INTO crm_activities (id, guild_id, type, subject, body, contact_id, company_id, author_id, at, done)
      VALUES (${aid}, ${acc.guild_id}, 'email', ${(m.subject || "(ohne Betreff)").slice(0, 200)}, ${body}, ${hit.contact_id}, ${hit.company_id}, ${acc.user_id}, ${m.sent_at}, true)`;
    await tx`UPDATE mail_messages SET contact_id = ${hit.contact_id}, company_id = ${hit.company_id}, activity_id = ${aid} WHERE id = ${m.id}`;
  });
  emitToGuild(acc.guild_id, "hub:update", { guildId: acc.guild_id, module: "crm" });
  return true;
}

/** Nachträgliche Zuordnung (z. B. nachdem der Kunde angelegt wurde). */
export async function linkPending(accountId: string, limit = 150) {
  const [acc] = await sql<AccountRow[]>`SELECT * FROM mail_accounts WHERE id = ${accountId}`;
  if (!acc?.crm_link) return 0;
  const rows = await sql`SELECT * FROM mail_messages WHERE account_id = ${accountId} AND activity_id IS NULL AND sent_at > now() - interval '90 days' ORDER BY sent_at DESC LIMIT ${limit}`;
  let n = 0; for (const m of rows) if (await linkMessage(m, acc)) n++;
  return n;
}

// ------------------------------------------------------------------ Speichern
async function resolveThread(accountId: string, p: { messageId: string | null; inReplyTo: string | null; references: string[]; subject: string }): Promise<string> {
  const cand = [p.inReplyTo, ...[...p.references].reverse()].filter(Boolean) as string[];
  if (cand.length) {
    const [r] = await sql`SELECT thread_id FROM mail_messages WHERE account_id = ${accountId} AND message_id = ANY(${cand}) ORDER BY sent_at DESC LIMIT 1`;
    if (r) return r.thread_id;
  }
  if (p.messageId) {
    const [r] = await sql`SELECT thread_id FROM mail_messages WHERE account_id = ${accountId} AND (in_reply_to = ${p.messageId} OR ${p.messageId} = ANY(refs)) LIMIT 1`;
    if (r) return r.thread_id;
  }
  return rootThreadKey({ ...p, accountId });
}

const clampDate = (d: Date | null) => (!d || d.getTime() > Date.now() + 86_400_000 || d.getTime() < 315_532_800_000 ? new Date() : d);

async function storeMessage(acc: AccountRow, o: { direction: "in" | "out"; uid: number | null; parsed: ParsedMail; size: number; truncated: boolean; read: boolean; at?: Date }) {
  const p = o.parsed; const mid = id();
  const sanitized = p.html ? sanitizeHtml(p.html) : null;
  const bodyText = (o.truncated && !p.text ? "(Diese Nachricht ist zu groß und wurde nicht vollständig geladen.)" : p.text).slice(0, 300_000);
  const thread = await resolveThread(acc.id, p);
  const from = p.from ?? { name: "", address: "" };
  const rows = await sql`INSERT INTO mail_messages (id, account_id, guild_id, direction, uid, message_id, in_reply_to, refs, thread_id, subject, from_addr, from_name, to_addrs, cc_addrs, sent_at, snippet, body_text, body_html, remote_images, size_bytes, truncated, is_read, attachment_count)
    VALUES (${mid}, ${acc.id}, ${acc.guild_id}, ${o.direction}, ${o.uid}, ${p.messageId}, ${p.inReplyTo}, ${p.references.slice(0, 50)}, ${thread}, ${p.subject.slice(0, 500)}, ${from.address.slice(0, 254)}, ${from.name.slice(0, 200)},
      ${sql.json(p.to.slice(0, 100) as any)}, ${sql.json(p.cc.slice(0, 100) as any)}, ${o.at ?? clampDate(p.date)}, ${snippetOf(bodyText)}, ${bodyText}, ${sanitized?.html.slice(0, 600_000) ?? null}, ${sanitized?.remoteImages ?? 0}, ${o.size}, ${o.truncated}, ${o.read}, ${p.attachments.length})
    ON CONFLICT DO NOTHING RETURNING *`;
  const m = rows[0]; if (!m) return null;
  for (const a of p.attachments) {
    await sql`INSERT INTO mail_attachments (id, message_id, filename, mime, size_bytes, content_id, inline, data, skipped) VALUES (${id()}, ${mid}, ${a.filename}, ${a.mime}, ${a.size}, ${a.contentId}, ${a.inline}, ${a.data}, ${a.skipped})`;
  }
  await linkMessage(m, acc).catch(() => false);
  return m;
}

// ------------------------------------------------------------------ Abruf
const running = new Map<string, Promise<{ fetched: number; error?: string }>>();
/** Läuft für das Konto schon ein Abruf, wird dessen Ergebnis geteilt (kein Doppelabruf). */
export function syncAccount(accountId: string): Promise<{ fetched: number; error?: string }> {
  const cur = running.get(accountId); if (cur) return cur;
  const p = syncAccountOnce(accountId).finally(() => running.delete(accountId));
  running.set(accountId, p); return p;
}
async function syncAccountOnce(accountId: string): Promise<{ fetched: number; error?: string }> {
  let acc: AccountRow | undefined; let pass = "";
  try {
    [acc] = await sql<AccountRow[]>`SELECT * FROM mail_accounts WHERE id = ${accountId}`;
    if (!acc) return { fetched: 0 };
    pass = unseal(acc.password_sealed);
    const cfg = mailCfg(); let fetched = 0;
    const res = await pullInbox({ host: acc.imap_host, port: acc.imap_port, security: acc.imap_security, user: acc.username, pass },
      { lastUid: Number(acc.last_uid), uidValidity: acc.uid_validity == null ? null : Number(acc.uid_validity), maxBytes: cfg.maxMessageBytes, maxNew: cfg.maxNewPerRun, initialLimit: cfg.initialLimit,
        onSelect: async (v) => { if (v.reset) await sql`UPDATE mail_accounts SET last_uid = 0 WHERE id = ${accountId}`; if (v.uidValidity != null) await sql`UPDATE mail_accounts SET uid_validity = ${v.uidValidity} WHERE id = ${accountId}`; } },
      async (m) => {
        if (m.raw && m.raw.length) {
          const parsed = parseMail(m.raw);
          const r = await storeMessage(acc!, { direction: "in", uid: m.uid, parsed, size: m.size || m.raw.length, truncated: m.headerOnly, read: m.flags.some((f) => f.toLowerCase() === "\\seen") });
          if (r) fetched++;
        }
        await sql`UPDATE mail_accounts SET last_uid = ${m.uid} WHERE id = ${accountId}`;
      });
    await sql`UPDATE mail_accounts SET last_sync_at = now(), last_status = 'ok', last_error = NULL, uid_validity = ${res.uidValidity} WHERE id = ${accountId}`;
    await linkPending(accountId).catch(() => 0);
    if (fetched) ping(acc);
    return { fetched };
  } catch (e: any) {
    const msg = redact(e?.message ?? "Fehler beim Abruf", pass, acc?.username ?? "");
    if (acc) { await sql`UPDATE mail_accounts SET last_sync_at = now(), last_status = 'error', last_error = ${msg} WHERE id = ${accountId}`.catch(() => undefined); ping(acc); }
    return { fetched: 0, error: msg };
  }
}

export async function syncNow(uid: string, accountId: string) {
  await accountAccess(uid, accountId, "owner");
  return syncAccount(accountId);
}

let ticking = false;
export async function syncDue() {
  if (ticking) return; ticking = true;
  try {
    const cfg = mailCfg();
    const rows = await sql`SELECT id FROM mail_accounts WHERE enabled AND (last_sync_at IS NULL OR last_sync_at < now() - make_interval(secs => ${cfg.intervalSec} * (CASE WHEN last_status = 'error' THEN 4 ELSE 1 END))) ORDER BY last_sync_at NULLS FIRST LIMIT 20`;
    for (const r of rows) await syncAccount(r.id);
  } finally { ticking = false; }
}

// ------------------------------------------------------------------ Lesen
const FILTERS = ["all", "unread", "customer", "sent"] as const;
export async function listThreads(uid: string, gid: string, q: { account_id?: string; filter?: string; q?: string; before?: string; limit?: number }) {
  await canRead(uid, gid);
  let ids = await accessibleIds(uid, gid);
  if (q.account_id) ids = ids.filter((x) => x === q.account_id);
  if (!ids.length) return { items: [], hasMore: false };
  const filter = (FILTERS as readonly string[]).includes(q.filter ?? "") ? q.filter! : "all";
  const limit = Math.min(Math.max(q.limit ?? 40, 1), 100);
  const term = q.q?.trim() ? likeQ(q.q.trim().slice(0, 100)) : null;
  const before = q.before && !isNaN(Date.parse(q.before)) ? new Date(q.before) : null;
  const rows = await sql`
    SELECT g.*, m.id AS message_id, m.subject, m.from_addr, m.from_name, m.snippet, m.direction, m.to_addrs, m.attachment_count, m.contact_id, m.sent_at AS last_at_msg, a.label AS account_label, a.email AS account_email,
      trim(coalesce(c.first_name,'') || ' ' || coalesce(c.last_name,'')) AS contact_name, co.name AS company_name
    FROM (
      SELECT account_id, thread_id, max(sent_at) AS last_at, count(*)::int AS n, (count(*) FILTER (WHERE NOT is_read AND direction = 'in'))::int AS unread, bool_or(contact_id IS NOT NULL) AS has_contact
      FROM mail_messages
      WHERE account_id = ANY(${ids})
        ${filter === "sent" ? sql`AND direction = 'out'` : sql``}
        ${filter === "customer" ? sql`AND contact_id IS NOT NULL` : sql``}
        ${term ? sql`AND (subject ILIKE ${term} OR from_addr ILIKE ${term} OR from_name ILIKE ${term} OR body_text ILIKE ${term})` : sql``}
      GROUP BY account_id, thread_id
      HAVING true ${filter === "unread" ? sql`AND count(*) FILTER (WHERE NOT is_read AND direction = 'in') > 0` : sql``} ${before ? sql`AND max(sent_at) < ${before}` : sql``}
      ORDER BY max(sent_at) DESC LIMIT ${limit + 1}
    ) g
    JOIN LATERAL (SELECT * FROM mail_messages x WHERE x.account_id = g.account_id AND x.thread_id = g.thread_id ORDER BY sent_at DESC LIMIT 1) m ON true
    JOIN mail_accounts a ON a.id = g.account_id
    LEFT JOIN crm_contacts c ON c.id = m.contact_id LEFT JOIN crm_companies co ON co.id = m.company_id
    ORDER BY g.last_at DESC`;
  const hasMore = rows.length > limit;
  return { items: rows.slice(0, limit).map((r) => ({ ...r, contact_name: r.contact_name || null })), hasMore };
}

const metaOf = (r: any) => ({ id: r.id, filename: r.filename, mime: r.mime, size_bytes: r.size_bytes, inline: r.inline, skipped: r.skipped, content_id: r.content_id });

/** cid:-Bilder werden als data:-URI eingebettet (im Sandbox-Frame ohne Cookies/Origin sonst nicht ladbar). */
function inlineCids(html: string, atts: any[]): string {
  let budget = 3 * 1024 * 1024;
  return html.replace(/src="cid:([^"]+)"/gi, (m, cid: string) => {
    const a = atts.find((x) => x.content_id && x.content_id.toLowerCase() === decodeURIComponent(cid.replace(/&amp;/g, "&")).toLowerCase() && x.data && /^image\/(png|jpe?g|gif|webp|bmp)$/i.test(x.mime));
    if (!a || a.data.length > budget) return "";
    budget -= a.data.length;
    return `src="data:${a.mime};base64,${Buffer.from(a.data).toString("base64")}"`;
  });
}

export async function getThread(uid: string, accountId: string, threadId: string) {
  const { a, owner } = await accountAccess(uid, accountId);
  const rows = await sql`SELECT m.*, trim(coalesce(c.first_name,'') || ' ' || coalesce(c.last_name,'')) AS contact_name, co.name AS company_name FROM mail_messages m
    LEFT JOIN crm_contacts c ON c.id = m.contact_id LEFT JOIN crm_companies co ON co.id = m.company_id
    WHERE m.account_id = ${accountId} AND m.thread_id = ${threadId} ORDER BY m.sent_at, m.created_at LIMIT 60`;
  if (!rows.length) throw notFound("Konversation nicht gefunden");
  const mids = rows.map((r) => r.id);
  const atts = await sql`SELECT id, message_id, filename, mime, size_bytes, content_id, inline, skipped, CASE WHEN inline AND size_bytes < 1500000 THEN data ELSE NULL END AS data FROM mail_attachments WHERE message_id = ANY(${mids}) ORDER BY filename`;
  const drafts = await sql`SELECT id, reply_to_id, to_addrs, cc_addrs, subject, body, by_claude, updated_at FROM mail_drafts WHERE account_id = ${accountId} AND user_id = ${uid} AND reply_to_id = ANY(${mids}) ORDER BY updated_at DESC`;
  return {
    account: { id: a.id, label: a.label, email: a.email, mine: owner, can_send: owner || a.share_send },
    messages: rows.map((r) => {
      const mine = atts.filter((x) => x.message_id === r.id);
      return { ...r, contact_name: r.contact_name || null, body_html: r.body_html ? inlineCids(r.body_html, mine) : null, attachments: mine.map(metaOf) };
    }),
    drafts,
  };
}

export async function setRead(uid: string, o: { message_id?: string; account_id?: string; thread_id?: string; read: boolean }) {
  if (o.message_id) {
    const { m, a } = await messageAccess(uid, o.message_id);
    await sql`UPDATE mail_messages SET is_read = ${o.read} WHERE id = ${m.id}`; ping(a); return { ok: true };
  }
  if (o.account_id && o.thread_id) {
    const { a } = await accountAccess(uid, o.account_id);
    await sql`UPDATE mail_messages SET is_read = ${o.read} WHERE account_id = ${o.account_id} AND thread_id = ${o.thread_id} AND direction = 'in'`; ping(a); return { ok: true };
  }
  throw bad("Nachricht oder Konversation angeben");
}

export async function getAttachment(uid: string, mid: string, aid: string) {
  const { m } = await messageAccess(uid, mid);
  const [a] = await sql`SELECT * FROM mail_attachments WHERE id = ${aid} AND message_id = ${m.id}`;
  if (!a) throw notFound("Anhang nicht gefunden");
  if (!a.data) throw bad("Dieser Anhang war zu groß und wurde nicht gespeichert");
  return a as { filename: string; mime: string; data: Buffer };
}

export async function unreadCount(uid: string, gid: string) {
  await canRead(uid, gid);
  const ids = await accessibleIds(uid, gid);
  if (!ids.length) return { unread: 0 };
  const [r] = await sql`SELECT count(*)::int AS n FROM mail_messages WHERE account_id = ANY(${ids}) AND direction = 'in' AND NOT is_read`;
  return { unread: r.n as number };
}

// ------------------------------------------------------------------ Aufgabe / Kunde aus Mail
export async function toTask(uid: string, mid: string, body: unknown) {
  const { m } = await messageAccess(uid, mid);
  await canWrite(uid, m.guild_id);
  const b = z.object({ title: text(300).optional(), description: z.string().max(10000).optional(), due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(), assignee_id: z.string().max(40).nullable().optional() }).parse(body ?? {});
  const who = m.from_name ? `${m.from_name} <${m.from_addr}>` : m.from_addr;
  const desc = b.description ?? `Aus E-Mail von ${who} (${new Date(m.sent_at).toLocaleDateString("de-DE")}):\n\n${(m.body_text as string).trim().slice(0, 1500)}`;
  const task = await work.createTask(m.guild_id, uid, { title: b.title || m.subject || `E-Mail von ${who}`, description: desc, due_date: b.due_date ?? null, assignee_id: b.assignee_id ?? uid, link_type: "mail", link_id: m.id } as any);
  await sql`UPDATE mail_messages SET task_id = ${(task as any).id} WHERE id = ${m.id}`;
  return task;
}

export async function toCustomer(uid: string, mid: string, body: unknown) {
  const { m } = await messageAccess(uid, mid);
  await canWrite(uid, m.guild_id);
  const b = z.object({ first_name: text(120).optional(), last_name: text(120).optional(), email: addrSchema.optional(), company_name: text(200).optional() }).parse(body ?? {});
  const email = b.email ?? (m.direction === "out" ? m.to_addrs?.[0]?.address : m.from_addr);
  if (!email) throw bad("Keine Absenderadresse vorhanden");
  const [ex] = await sql`SELECT id FROM crm_contacts WHERE guild_id = ${m.guild_id} AND lower(email) = ${email.toLowerCase()} LIMIT 1`;
  if (ex) throw bad("Zu dieser Adresse gibt es schon einen Kontakt");
  const guess = nameFromAddr(m.direction === "out" ? m.to_addrs?.[0]?.name ?? "" : m.from_name, email);
  let companyId: string | undefined;
  if (b.company_name) { const co = await crm.createCompany(uid, m.guild_id, { name: b.company_name }); companyId = (co as any).id; }
  const contact = await crm.createContact(uid, m.guild_id, { first_name: b.first_name ?? guess.first_name, last_name: b.last_name ?? guess.last_name, email, company_id: companyId, source: "E-Mail" });
  const accs = await sql<AccountRow[]>`SELECT * FROM mail_accounts WHERE guild_id = ${m.guild_id} AND crm_link`;
  let linked = 0; for (const a of accs) linked += await linkPending(a.id);
  return { contact, linked };
}

// ------------------------------------------------------------------ Entwürfe
const draftInput = z.object({
  account_id: z.string().max(40), reply_to_id: z.string().max(40).nullable().optional(), to: z.array(addrSchema).max(50).default([]), cc: z.array(addrSchema).max(50).default([]),
  subject: text(500).default(""), body: z.string().max(100_000).default(""), by_claude: z.boolean().optional(),
});
export async function createDraft(uid: string, body: unknown, byClaude = false) {
  const b = draftInput.parse(body);
  const { a } = await accountAccess(uid, b.account_id, "send");
  if (b.reply_to_id) { const [r] = await sql`SELECT 1 FROM mail_messages WHERE id = ${b.reply_to_id} AND account_id = ${a.id}`; if (!r) throw bad("Ursprüngliche Nachricht nicht gefunden"); }
  const did = id();
  await sql`INSERT INTO mail_drafts (id, account_id, guild_id, user_id, reply_to_id, to_addrs, cc_addrs, subject, body, by_claude)
    VALUES (${did}, ${a.id}, ${a.guild_id}, ${uid}, ${b.reply_to_id ?? null}, ${sql.json(b.to as any)}, ${sql.json(b.cc as any)}, ${b.subject}, ${b.body}, ${byClaude})`;
  ping(a);
  const [d] = await sql`SELECT * FROM mail_drafts WHERE id = ${did}`; return d;
}
export async function updateDraft(uid: string, did: string, body: unknown) {
  const [d] = await sql`SELECT * FROM mail_drafts WHERE id = ${did} AND user_id = ${uid}`;
  if (!d) throw notFound("Entwurf nicht gefunden");
  const b = draftInput.partial().parse(body);
  const patch: Record<string, unknown> = {};
  if (b.to) patch.to_addrs = sql.json(b.to as any); if (b.cc) patch.cc_addrs = sql.json(b.cc as any);
  if (b.subject !== undefined) patch.subject = b.subject; if (b.body !== undefined) patch.body = b.body;
  if (Object.keys(patch).length) await sql`UPDATE mail_drafts SET ${sql(patch)}, updated_at = now(), by_claude = false WHERE id = ${did}`;
  const [n] = await sql`SELECT * FROM mail_drafts WHERE id = ${did}`; return n;
}
export async function deleteDraft(uid: string, did: string) { await sql`DELETE FROM mail_drafts WHERE id = ${did} AND user_id = ${uid}`; return { ok: true }; }
export async function listDrafts(uid: string, gid: string) {
  await canRead(uid, gid);
  return sql`SELECT d.*, a.email AS account_email FROM mail_drafts d JOIN mail_accounts a ON a.id = d.account_id WHERE d.user_id = ${uid} AND d.guild_id = ${gid} ORDER BY d.updated_at DESC LIMIT 50`;
}

/** Antwort/Weiterleitung vorbereiten (Empfänger, Betreff, zitierter Text) – für Oberfläche und Claude. */
export async function prepareCompose(uid: string, mid: string, kind: "reply" | "reply_all" | "forward") {
  const { m, a } = await messageAccess(uid, mid);
  if (kind === "forward") return { account_id: a.id, to: [] as string[], cc: [] as string[], subject: forwardSubject(m.subject), body: forwardBody(m as any), reply_to_id: null, forward_of: m.id };
  const r = replyRecipients(m as any, a.email, kind === "reply_all");
  return { account_id: a.id, ...r, subject: replySubject(m.subject), body: quoteReply(m as any), reply_to_id: m.id, forward_of: null };
}

// ------------------------------------------------------------------ Senden
const sendHits = new Map<string, number[]>();
const sendInput = z.object({
  account_id: z.string().max(40), to: z.array(addrSchema).min(1, "Empfänger fehlt").max(50), cc: z.array(addrSchema).max(50).default([]),
  subject: text(500).default(""), body: z.string().min(1, "Text fehlt").max(100_000),
  reply_to_id: z.string().max(40).nullable().optional(), forward_of: z.string().max(40).nullable().optional(), draft_id: z.string().max(40).nullable().optional(),
});
export async function sendMail(uid: string, body: unknown) {
  const b = sendInput.parse(body);
  const { a } = await accountAccess(uid, b.account_id, "send");
  rateLimit(sendHits, uid, 40, 3600_000);
  let inReplyTo: string | null = null; let refs: string[] = []; let thread: string | undefined;
  if (b.reply_to_id) {
    const [r] = await sql`SELECT message_id, refs, thread_id FROM mail_messages WHERE id = ${b.reply_to_id} AND account_id = ${a.id}`;
    if (!r) throw bad("Ursprüngliche Nachricht nicht gefunden");
    inReplyTo = r.message_id; refs = [...(r.refs ?? []), ...(r.message_id ? [r.message_id] : [])]; thread = r.thread_id;
  }
  const attachments: OutAttachment[] = [];
  if (b.forward_of) {
    const { m } = await messageAccess(uid, b.forward_of);
    const rows = await sql`SELECT filename, mime, data FROM mail_attachments WHERE message_id = ${m.id} AND data IS NOT NULL AND NOT inline`;
    let total = 0; for (const r of rows) { total += r.data.length; if (total > 15 * 1024 * 1024) break; attachments.push({ filename: r.filename, mime: r.mime, data: r.data }); }
  }
  const domain = a.email.split("@")[1] ?? "nexus.local";
  const messageId = `${crypto.randomBytes(12).toString("hex")}.${Date.now().toString(36)}@${domain}`;
  const subject = b.subject.replace(/[\r\n]+/g, " ").trim() || "(ohne Betreff)";
  const pass = unseal(a.password_sealed);
  try {
    await smtpSend({ host: a.smtp_host, port: a.smtp_port, security: a.smtp_security, user: a.username, pass },
      { from: { name: a.from_name, address: a.email }, to: b.to, cc: b.cc, subject, text: b.body, inReplyTo, references: refs, messageId, attachments });
  } catch (e: any) { throw bad(`Senden fehlgeschlagen: ${redact(e?.message ?? "Fehler", pass, a.username)}`); }
  // Kopie im Verlauf (Gesendet) – ein „Gesendet“-Ordner auf dem Server wird nicht beschrieben
  const parsed: ParsedMail = { subject, from: { name: a.from_name, address: a.email }, to: b.to.map((x) => ({ name: "", address: x })), cc: b.cc.map((x) => ({ name: "", address: x })), date: new Date(), messageId, inReplyTo, references: refs, text: b.body, html: null, attachments: [] };
  const m = await storeMessage(a, { direction: "out", uid: null, parsed, size: Buffer.byteLength(b.body), truncated: false, read: true, at: new Date() });
  if (m && thread && m.thread_id !== thread) await sql`UPDATE mail_messages SET thread_id = ${thread} WHERE id = ${m.id}`;
  if (m && attachments.length) await sql`UPDATE mail_messages SET attachment_count = ${attachments.length} WHERE id = ${m.id}`;
  if (b.draft_id) await sql`DELETE FROM mail_drafts WHERE id = ${b.draft_id} AND user_id = ${uid}`;
  ping(a);
  return { id: m?.id ?? null, message_id: messageId, thread_id: thread ?? m?.thread_id ?? null, account_id: a.id };
}
