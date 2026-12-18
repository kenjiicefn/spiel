/**
 * Team-Stand: Freigaben je Person, Anwesenheit (opt-in), zuletzt geöffnete Objekte, Aktivitäts-Feed und Claude-Aktivität.
 * Jede Abfrage läuft mit den Rechten des Betrachters: Objekte, die er nicht sehen darf, erscheinen nie – und Ereignisse einer Person
 * nur, wenn diese die jeweilige Kategorie geteilt hat (Standard: nur Aufgabenstatus).
 */
import { sql } from "../../lib/db.js";
import { bad, guildPerms, channelPerms, notFound } from "../../lib/access.js";
import { P, has } from "../../lib/perms.js";
import { emitToGuild, isOnline, voiceStates } from "../../lib/realtime.js";
import { getPrefsRow } from "../../lib/notify.js";
import { canRead } from "../work/service.js";
import {
  type Category, type FeedEvent, type Prefs, type Range, type ClaudeItem, type RecentKind, CATEGORIES, DEFAULT_PREFS, MAX_RECENT, normalizePrefs, hiddenActors, mayShowEvent,
  cleanLabel, dedupeEvents, sortEvents, toolLabel, presenceState, isRecentKind,
} from "./standLogic.js";

export const standChanged = (gid: string, extra: Record<string, unknown> = {}) => emitToGuild(gid, "hub:update", { guildId: gid, module: "team", ...extra });

// ------------------------------------------------------------------ Mitglieder und Freigaben
export interface Member { id: string; name: string; avatar_url: string | null; accent_color: string | null }
export async function guildMembers(gid: string): Promise<Member[]> {
  return (await sql`SELECT u.id, u.display_name AS name, u.avatar_url, u.accent_color FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${gid} AND u.is_bot = false ORDER BY u.display_name`) as unknown as Member[];
}

export async function prefsMap(gid: string): Promise<(uid: string) => Prefs> {
  const rows = await sql`SELECT user_id, share_tasks, share_presence, share_recent, share_claude, share_activity FROM team_prefs WHERE guild_id = ${gid}`;
  const m = new Map(rows.map((r) => [r.user_id as string, normalizePrefs({ tasks: r.share_tasks, presence: r.share_presence, recent: r.share_recent, claude: r.share_claude, activity: r.share_activity })]));
  return (uid) => m.get(uid) ?? DEFAULT_PREFS;
}

export async function getMyPrefs(gid: string, uid: string): Promise<Prefs> {
  await canRead(uid, gid);
  return (await prefsMap(gid))(uid);
}

export async function setMyPrefs(gid: string, uid: string, patch: Partial<Prefs>): Promise<Prefs> {
  await canRead(uid, gid);
  const cur = (await prefsMap(gid))(uid);
  const n = { ...cur, ...patch };
  await sql`INSERT INTO team_prefs (guild_id, user_id, share_tasks, share_presence, share_recent, share_claude, share_activity, updated_at)
    VALUES (${gid}, ${uid}, ${n.tasks}, ${n.presence}, ${n.recent}, ${n.claude}, ${n.activity}, now())
    ON CONFLICT (guild_id, user_id) DO UPDATE SET share_tasks = EXCLUDED.share_tasks, share_presence = EXCLUDED.share_presence, share_recent = EXCLUDED.share_recent,
      share_claude = EXCLUDED.share_claude, share_activity = EXCLUDED.share_activity, updated_at = now()`;
  // Wer etwas nicht mehr teilt: gesammelte Daten sofort löschen (nichts auf Vorrat behalten)
  if (!n.recent) await sql`DELETE FROM team_recent WHERE guild_id = ${gid} AND user_id = ${uid}`;
  if (!n.presence) beats.delete(`${gid}:${uid}`);
  standChanged(gid, { prefs: uid });
  return n;
}

// ------------------------------------------------------------------ Anwesenheit (nur im Speicher, nur mit Freigabe)
const beats = new Map<string, { at: number; view: string | null }>();
const BEAT_FRESH_MS = 120_000;
const VIEW_RE = /^[a-z][a-z0-9:-]{1,30}$/;

export async function heartbeat(gid: string, uid: string, view?: string | null) {
  await canRead(uid, gid);
  if (!(await prefsMap(gid))(uid).presence) return { ok: true, shared: false };
  if (beats.size > 20_000) for (const [k, v] of beats) if (Date.now() - v.at > BEAT_FRESH_MS) beats.delete(k);
  beats.set(`${gid}:${uid}`, { at: Date.now(), view: view && VIEW_RE.test(view) ? view : null });
  return { ok: true, shared: true };
}

// ------------------------------------------------------------------ Zuletzt geöffnete Objekte
interface Resolved { title: string; link: { kind: string; id: string; hub?: string; channelId?: string } }

/** Titel eines Objekts – nur, wenn `uid` es sehen darf (sonst null). */
export async function resolveRef(uid: string, gid: string, kind: RecentKind, refId: string): Promise<Resolved | null> {
  const canSee = async (channelId: string) => { try { return has((await channelPerms(uid, channelId)).perms, P.VIEW_CHANNEL); } catch { return false; } };
  switch (kind) {
    case "task": {
      const [t] = await sql`SELECT t.number, t.title, coalesce(c.prefix, 'NX') AS prefix FROM tasks t LEFT JOIN task_counters c ON c.guild_id = t.guild_id WHERE t.id = ${refId} AND t.guild_id = ${gid}`;
      return t ? { title: cleanLabel(`${t.prefix}-${t.number} ${t.title}`), link: { kind: "task", id: refId, hub: "tasks" } } : null;
    }
    case "company": {
      const [c] = await sql`SELECT name FROM crm_companies WHERE id = ${refId} AND guild_id = ${gid}`;
      return c ? { title: cleanLabel(c.name), link: { kind: "company", id: refId, hub: "crm" } } : null;
    }
    case "contact": {
      const [c] = await sql`SELECT first_name, last_name FROM crm_contacts WHERE id = ${refId} AND guild_id = ${gid}`;
      return c ? { title: cleanLabel(`${c.first_name} ${c.last_name}`) || "Kontakt", link: { kind: "contact", id: refId, hub: "crm" } } : null;
    }
    case "deal": {
      const [d] = await sql`SELECT title FROM crm_deals WHERE id = ${refId} AND guild_id = ${gid}`;
      return d ? { title: cleanLabel(d.title), link: { kind: "deal", id: refId, hub: "crm" } } : null;
    }
    case "document": {
      const [d] = await sql`SELECT number, subject, kind FROM biz_documents WHERE id = ${refId} AND guild_id = ${gid}`;
      return d ? { title: cleanLabel(d.number || d.subject || "Entwurf"), link: { kind: "document", id: refId, hub: "invoices" } } : null;
    }
    case "wiki": {
      const [d] = await sql`SELECT d.title, d.channel_id FROM docs d JOIN channels c ON c.id = d.channel_id WHERE d.id = ${refId} AND c.guild_id = ${gid}`;
      return d && (await canSee(d.channel_id)) ? { title: cleanLabel(d.title), link: { kind: "wiki", id: refId, channelId: d.channel_id } } : null;
    }
    default: return null;
  }
}

export async function recordOpen(gid: string, uid: string, kind: unknown, refId: unknown) {
  await canRead(uid, gid);
  if (!isRecentKind(kind) || typeof refId !== "string" || !refId || refId.length > 64) throw bad("Ungültiges Objekt");
  if (!(await prefsMap(gid))(uid).recent) return { ok: true, shared: false };
  const r = await resolveRef(uid, gid, kind, refId);
  if (!r) return { ok: true, shared: true, stored: false };
  await sql`INSERT INTO team_recent (guild_id, user_id, kind, ref_id, at) VALUES (${gid}, ${uid}, ${kind}, ${refId}, now())
    ON CONFLICT (guild_id, user_id, kind, ref_id) DO UPDATE SET at = now()`;
  await sql`DELETE FROM team_recent WHERE guild_id = ${gid} AND user_id = ${uid} AND (kind, ref_id) NOT IN (SELECT kind, ref_id FROM team_recent WHERE guild_id = ${gid} AND user_id = ${uid} ORDER BY at DESC LIMIT ${MAX_RECENT})`;
  return { ok: true, shared: true, stored: true };
}

// ------------------------------------------------------------------ „Woran arbeitet X gerade“
export interface Board {
  people: {
    id: string; sharing: Prefs;
    presence: { state: string; call: { id: string; name: string | null } | null; focusUntil: string | null; lastSeenAt: string | null; view: string | null } | null;
    recent: { kind: string; id: string; title: string; at: string; link: Resolved["link"] }[] | null;
  }[];
  generatedAt: string;
}

export async function board(gid: string, uid: string): Promise<Board> {
  await canRead(uid, gid);
  const members = await guildMembers(gid);
  const prefsOf = await prefsMap(gid);
  // Calls: wer ist gerade in einem Sprachkanal dieses Servers?
  const inVoice = new Map<string, string>();
  for (const [ch, states] of Object.entries(voiceStates())) for (const s of states) inVoice.set(s.userId, ch);
  const voiceIds = [...new Set(inVoice.values())];
  const vch = voiceIds.length ? await sql`SELECT id, name FROM channels WHERE id IN ${sql(voiceIds)} AND guild_id = ${gid}` : [];
  const vname = new Map(vch.map((c) => [c.id as string, c.name as string]));
  const recentRows = await sql`SELECT user_id, kind, ref_id, at FROM team_recent WHERE guild_id = ${gid} ORDER BY at DESC`;
  const people: Board["people"] = [];
  for (const m of members) {
    const p = prefsOf(m.id);
    const self = m.id === uid;
    let presence: Board["people"][number]["presence"] = null;
    if (p.presence || self) {
      const online = isOnline(m.id);
      const [u] = await sql`SELECT status FROM users WHERE id = ${m.id}`;
      const call = inVoice.has(m.id) && vname.has(inVoice.get(m.id)!) ? inVoice.get(m.id)! : null;
      let callName: string | null = null;
      if (call) { try { callName = has((await channelPerms(uid, call)).perms, P.VIEW_CHANNEL) ? vname.get(call)! : null; } catch { callName = null; } }
      const fu = (await getPrefsRow(m.id).catch(() => null))?.focusUntil ?? null;
      const focus = !!fu && fu > new Date();
      const beat = p.presence ? beats.get(`${gid}:${m.id}`) : undefined;
      presence = {
        state: presenceState({ online, invisible: u?.status === "invisible", inCall: !!call, focus }),
        call: call ? { id: call, name: callName } : null,
        focusUntil: focus ? fu!.toISOString() : null,
        lastSeenAt: beat ? new Date(beat.at).toISOString() : null,
        view: beat && Date.now() - beat.at < BEAT_FRESH_MS ? beat.view : null,
      };
      if (self && !p.presence) presence = { ...presence, lastSeenAt: null, view: null };
    }
    let recent: Board["people"][number]["recent"] = null;
    if (p.recent || self) {
      recent = [];
      for (const r of recentRows.filter((x) => x.user_id === m.id).slice(0, MAX_RECENT)) {
        const res = await resolveRef(uid, gid, r.kind, r.ref_id).catch(() => null);   // mit den Rechten des Betrachters
        if (res) recent.push({ kind: r.kind, id: r.ref_id, title: res.title, at: new Date(r.at).toISOString(), link: res.link });
      }
    }
    people.push({ id: m.id, sharing: p, presence, recent });
  }
  return { people, generatedAt: new Date().toISOString() };
}

// ------------------------------------------------------------------ Feed
export interface FeedQuery { range: Range; person?: string | null; categories?: Category[]; before?: Date | null; limit: number }
interface FeedCtx {
  gid: string; viewer: string; from: Date; to: Date; person: string | null; limit: number; names: Map<string, string>; perms: number;
  hidden: (c: Category) => string[]; canSeeChannel: (cid: string) => Promise<boolean>; mailAccounts: () => Promise<string[]>;
}
const key = (r: any) => `${r.prefix ?? "NX"}-${r.number}`;
const iso = (d: any) => new Date(d).toISOString();
const nx = (hid: string[], col: ReturnType<typeof sql>) => (hid.length ? sql`AND ${col} NOT IN ${sql(hid)}` : sql``);

const STATUS_DE: Record<string, string> = { backlog: "Backlog", todo: "Zu tun", in_progress: "In Arbeit", review: "Prüfung", done: "Erledigt", canceled: "Abgebrochen" };

async function collectTasks(c: FeedCtx): Promise<FeedEvent[]> {
  const hid = c.hidden("tasks");
  const rows = await sql`SELECT a.id, a.created_at, a.actor_id, a.kind, a.field, a.new_value, t.id AS task_id, t.number, t.title, coalesce(k.prefix, 'NX') AS prefix
    FROM task_activity a JOIN tasks t ON t.id = a.task_id LEFT JOIN task_counters k ON k.guild_id = t.guild_id
    WHERE t.guild_id = ${c.gid} AND a.created_at >= ${c.from} AND a.created_at < ${c.to} AND a.actor_id IS NOT NULL
      AND (a.kind IN ('created', 'commented') OR (a.kind = 'changed' AND a.field IN ('status', 'assignee_id'))) ${nx(hid, sql`a.actor_id`)}
      ${c.person ? sql`AND a.actor_id = ${c.person}` : sql``}
    ORDER BY a.created_at DESC LIMIT ${c.limit}`;
  const out: FeedEvent[] = [];
  for (const r of rows) {
    const title = cleanLabel(`${key(r)} ${r.title}`);
    const link = { kind: "task", id: r.task_id, hub: "tasks" };
    const base = { id: `ta:${r.id}`, at: iso(r.created_at), actorId: r.actor_id, category: "tasks" as const, title, link };
    if (r.kind === "created") out.push({ ...base, kind: "task.created" });
    else if (r.kind === "commented") out.push({ ...base, kind: "task.comment" });
    else if (r.field === "status") { const s = String(r.new_value ?? ""); out.push(s === "done" ? { ...base, kind: "task.done" } : { ...base, kind: "task.status", detail: s }); }
    else if (r.field === "assignee_id" && r.new_value) out.push({ ...base, kind: "task.assigned", detail: c.names.get(String(r.new_value)) ?? "" });
  }
  return out;
}

async function collectInvoices(c: FeedCtx): Promise<FeedEvent[]> {
  const hid = c.hidden("invoices");
  const out: FeedEvent[] = [];
  const created = await sql`SELECT d.id, d.created_at, d.created_by, d.kind, d.number, d.subject, coalesce(co.name, d.recipient->>'name', '') AS customer
    FROM biz_documents d LEFT JOIN crm_companies co ON co.id = d.company_id
    WHERE d.guild_id = ${c.gid} AND d.created_at >= ${c.from} AND d.created_at < ${c.to} ${nx(hid, sql`d.created_by`)} ${c.person ? sql`AND d.created_by = ${c.person}` : sql``}
    ORDER BY d.created_at DESC LIMIT ${c.limit}`;
  for (const r of created) out.push({ id: `bd:${r.id}`, at: iso(r.created_at), actorId: r.created_by, category: "invoices", kind: r.kind === "quote" ? "quote.created" : r.kind === "credit_note" ? "credit.created" : "invoice.created",
    title: cleanLabel(r.number || r.subject || "Entwurf"), detail: cleanLabel(r.customer, 80) || undefined, link: { kind: "document", id: r.id, hub: "invoices" } });
  if (!c.person) {
    const sent = await sql`SELECT d.id, d.sent_at, d.number, d.subject, coalesce(co.name, d.recipient->>'name', '') AS customer FROM biz_documents d LEFT JOIN crm_companies co ON co.id = d.company_id
      WHERE d.guild_id = ${c.gid} AND d.sent_at >= ${c.from} AND d.sent_at < ${c.to} ORDER BY d.sent_at DESC LIMIT ${c.limit}`;
    for (const r of sent) out.push({ id: `bs:${r.id}`, at: iso(r.sent_at), actorId: null, category: "invoices", kind: "invoice.sent", title: cleanLabel(r.number || r.subject || "Dokument"), detail: cleanLabel(r.customer, 80) || undefined, link: { kind: "document", id: r.id, hub: "invoices" } });
  }
  const pay = await sql`SELECT p.id, p.created_at, p.created_by, d.id AS doc_id, d.number, d.subject, coalesce(co.name, d.recipient->>'name', '') AS customer
    FROM biz_payments p JOIN biz_documents d ON d.id = p.document_id LEFT JOIN crm_companies co ON co.id = d.company_id
    WHERE d.guild_id = ${c.gid} AND p.created_at >= ${c.from} AND p.created_at < ${c.to} ${nx(hid, sql`p.created_by`)} ${c.person ? sql`AND p.created_by = ${c.person}` : sql``}
    ORDER BY p.created_at DESC LIMIT ${c.limit}`;
  for (const r of pay) out.push({ id: `bp:${r.id}`, at: iso(r.created_at), actorId: r.created_by, category: "invoices", kind: "invoice.payment", title: cleanLabel(r.number || r.subject || "Dokument"), detail: cleanLabel(r.customer, 80) || undefined, link: { kind: "document", id: r.doc_id, hub: "invoices" } });
  return out;
}

async function collectCustomers(c: FeedCtx): Promise<FeedEvent[]> {
  const hid = c.hidden("customers");
  const who = (col: ReturnType<typeof sql>) => sql`${nx(hid, col)} ${c.person ? sql`AND ${col} = ${c.person}` : sql``}`;
  const out: FeedEvent[] = [];
  for (const r of await sql`SELECT id, created_at, created_by, name FROM crm_companies WHERE guild_id = ${c.gid} AND created_at >= ${c.from} AND created_at < ${c.to} ${who(sql`created_by`)} ORDER BY created_at DESC LIMIT ${c.limit}`)
    out.push({ id: `cc:${r.id}`, at: iso(r.created_at), actorId: r.created_by, category: "customers", kind: "company.created", title: cleanLabel(r.name), link: { kind: "company", id: r.id, hub: "crm" } });
  for (const r of await sql`SELECT id, created_at, created_by, first_name, last_name FROM crm_contacts WHERE guild_id = ${c.gid} AND created_at >= ${c.from} AND created_at < ${c.to} ${who(sql`created_by`)} ORDER BY created_at DESC LIMIT ${c.limit}`)
    out.push({ id: `ct:${r.id}`, at: iso(r.created_at), actorId: r.created_by, category: "customers", kind: "contact.created", title: cleanLabel(`${r.first_name} ${r.last_name}`) || "Kontakt", link: { kind: "contact", id: r.id, hub: "crm" } });
  for (const r of await sql`SELECT id, created_at, created_by, title FROM crm_deals WHERE guild_id = ${c.gid} AND created_at >= ${c.from} AND created_at < ${c.to} ${who(sql`created_by`)} ORDER BY created_at DESC LIMIT ${c.limit}`)
    out.push({ id: `cd:${r.id}`, at: iso(r.created_at), actorId: r.created_by, category: "customers", kind: "deal.created", title: cleanLabel(r.title), link: { kind: "deal", id: r.id, hub: "crm" } });
  for (const r of await sql`SELECT id, won_at, owner_id, title FROM crm_deals WHERE guild_id = ${c.gid} AND won_at >= ${c.from} AND won_at < ${c.to} ${who(sql`owner_id`)} ORDER BY won_at DESC LIMIT ${c.limit}`)
    out.push({ id: `cw:${r.id}`, at: iso(r.won_at), actorId: r.owner_id, category: "customers", kind: "deal.won", title: cleanLabel(r.title), link: { kind: "deal", id: r.id, hub: "crm" } });
  // Kundenverlauf: nur Art (Notiz, Anruf …) und Objekt – nie der Text
  for (const r of await sql`SELECT a.id, a.created_at, a.author_id, a.type, coalesce(co.name, nullif(trim(ct.first_name || ' ' || ct.last_name), ''), d.title, '') AS target, a.company_id, a.contact_id, a.deal_id
      FROM crm_activities a LEFT JOIN crm_companies co ON co.id = a.company_id LEFT JOIN crm_contacts ct ON ct.id = a.contact_id LEFT JOIN crm_deals d ON d.id = a.deal_id
      WHERE a.guild_id = ${c.gid} AND a.type <> 'system' AND a.created_at >= ${c.from} AND a.created_at < ${c.to} ${who(sql`a.author_id`)} ORDER BY a.created_at DESC LIMIT ${c.limit}`) {
    const link = r.company_id ? { kind: "company", id: r.company_id, hub: "crm" } : r.contact_id ? { kind: "contact", id: r.contact_id, hub: "crm" } : r.deal_id ? { kind: "deal", id: r.deal_id, hub: "crm" } : null;
    out.push({ id: `ca:${r.id}`, at: iso(r.created_at), actorId: r.author_id, category: "customers", kind: "crm.note", title: cleanLabel(r.target) || "Kundenverlauf", detail: r.type, link });
  }
  return out;
}

async function collectMail(c: FeedCtx): Promise<FeedEvent[]> {
  const ids = await c.mailAccounts();
  if (!ids.length) return [];
  const hid = c.hidden("mail");
  const rows = await sql`SELECT m.id, m.sent_at, m.subject, a.user_id, a.label, a.email FROM mail_messages m JOIN mail_accounts a ON a.id = m.account_id
    WHERE m.direction = 'out' AND m.account_id IN ${sql(ids)} AND m.sent_at >= ${c.from} AND m.sent_at < ${c.to} ${nx(hid, sql`a.user_id`)} ${c.person ? sql`AND a.user_id = ${c.person}` : sql``}
    ORDER BY m.sent_at DESC LIMIT ${c.limit}`;
  // Nur Metadaten: Betreff und Postfach, nie Text, Empfänger oder Anhänge
  return rows.map((r) => ({ id: `ml:${r.id}`, at: iso(r.sent_at), actorId: r.user_id, category: "mail" as const, kind: "mail.sent" as const, title: cleanLabel(r.subject, 100) || "(ohne Betreff)", detail: cleanLabel(r.label || r.email, 60), link: { kind: "mail", id: r.id, hub: "mail" } }));
}

async function collectWiki(c: FeedCtx): Promise<FeedEvent[]> {
  const hid = c.hidden("wiki");
  const rows = await sql`SELECT * FROM (SELECT DISTINCT ON (v.doc_id, v.by_user, date_trunc('hour', v.at)) v.id, v.at, v.by_user, d.id AS doc_id, d.title, d.channel_id
      FROM doc_versions v JOIN docs d ON d.id = v.doc_id JOIN channels ch ON ch.id = d.channel_id
      WHERE ch.guild_id = ${c.gid} AND v.at >= ${c.from} AND v.at < ${c.to} AND v.by_user IS NOT NULL ${nx(hid, sql`v.by_user`)} ${c.person ? sql`AND v.by_user = ${c.person}` : sql``}
      ORDER BY v.doc_id, v.by_user, date_trunc('hour', v.at), v.at DESC) x ORDER BY at DESC LIMIT ${c.limit * 2}`;
  const out: FeedEvent[] = [];
  for (const r of rows) {
    if (!(await c.canSeeChannel(r.channel_id))) continue;
    out.push({ id: `wk:${r.id}`, at: iso(r.at), actorId: r.by_user, category: "wiki", kind: "wiki.edited", title: cleanLabel(r.title), link: { kind: "wiki", id: r.doc_id, channelId: r.channel_id } });
    if (out.length >= c.limit) break;
  }
  return out;
}

async function collectAutomation(c: FeedCtx): Promise<FeedEvent[]> {
  if (!has(c.perms, P.MANAGE_CONNECTORS)) return [];   // wie die Automations-Ansicht selbst
  const hid = c.hidden("automation");
  const out: FeedEvent[] = [];
  const runs = await sql`SELECT a.id AS aid, a.name, a.owner_id, r.status, date_trunc('hour', r.started_at) AS h, count(*)::int AS n, max(r.started_at) AS at
    FROM flow_runs r JOIN flow_automations a ON a.id = r.automation_id
    WHERE r.guild_id = ${c.gid} AND NOT r.test AND NOT r.dry AND r.status IN ('ok', 'error') AND r.started_at >= ${c.from} AND r.started_at < ${c.to} ${nx(hid, sql`a.owner_id`)} ${c.person ? sql`AND a.owner_id = ${c.person}` : sql``}
    GROUP BY a.id, a.name, a.owner_id, r.status, date_trunc('hour', r.started_at) ORDER BY max(r.started_at) DESC LIMIT ${c.limit}`;
  for (const r of runs) out.push({ id: `fr:${r.aid}:${r.status}:${new Date(r.h).getTime()}`, at: iso(r.at), actorId: r.owner_id, category: "automation", kind: r.status === "error" ? "automation.error" : "automation.run", title: cleanLabel(r.name), detail: r.n > 1 ? `${r.n}×` : undefined, link: { kind: "automation", id: r.aid, hub: "automations" } });
  const au = await sql`SELECT l.id, l.at, l.actor_id, l.action, l.target, a.name FROM audit_log l LEFT JOIN flow_automations a ON a.id = l.target
    WHERE l.guild_id = ${c.gid} AND l.action IN ('automation.create', 'automation.update', 'automation.enable', 'automation.disable', 'automation.delete') AND l.at >= ${c.from} AND l.at < ${c.to} AND l.actor_id IS NOT NULL
      ${nx(hid, sql`l.actor_id`)} ${c.person ? sql`AND l.actor_id = ${c.person}` : sql``} ORDER BY l.at DESC LIMIT ${c.limit}`;
  for (const r of au) out.push({ id: `al:${r.id}`, at: iso(r.at), actorId: r.actor_id, category: "automation", kind: "automation.changed", title: cleanLabel(r.name) || "Automation", detail: String(r.action).replace("automation.", ""), link: r.name ? { kind: "automation", id: r.target, hub: "automations" } : null });
  return out;
}

async function collectAgents(c: FeedCtx): Promise<FeedEvent[]> {
  const hid = c.hidden("agents");
  const rows = await sql`SELECT l.id, l.created_at, l.user_id, l.kind, g.name FROM agent_log l JOIN agents g ON g.id = l.agent_id
    WHERE g.guild_id = ${c.gid} AND l.kind IN ('run', 'approval') AND l.created_at >= ${c.from} AND l.created_at < ${c.to} ${nx(hid, sql`l.user_id`)} ${c.person ? sql`AND l.user_id = ${c.person}` : sql``}
    ORDER BY l.created_at DESC LIMIT ${c.limit}`;
  // Nur Agentenname und Art – keine Zusammenfassungen oder Eingaben aus dem Log
  return rows.map((r) => ({ id: `ag:${r.id}`, at: iso(r.created_at), actorId: r.user_id, category: "agents" as const, kind: r.kind === "approval" ? "agent.approval" as const : "agent.run" as const, title: cleanLabel(r.name, 60), link: { kind: "agent", id: "", hub: "agents" } }));
}

async function collectClaude(c: FeedCtx): Promise<FeedEvent[]> {
  const hid = c.hidden("claude");
  const rows = await sql`SELECT r.id, r.started_at, r.user_id, r.tool_calls, r.status, r.trigger FROM agent_runs r
    WHERE r.guild_id = ${c.gid} AND r.user_id IS NOT NULL AND r.status <> 'running' AND r.started_at >= ${c.from} AND r.started_at < ${c.to} ${nx(hid, sql`r.user_id`)} ${c.person ? sql`AND r.user_id = ${c.person}` : sql``}
    ORDER BY r.started_at DESC LIMIT ${c.limit}`;
  return rows.map((r) => ({ id: `cl:${r.id}`, at: iso(r.started_at), actorId: r.user_id, category: "claude" as const, kind: "claude.run" as const, title: r.trigger === "automation" ? "Automation" : "Claude", detail: `${r.tool_calls}${r.status === "ok" ? "" : `|${r.status}`}`, link: null }));
}

const COLLECTORS: Record<Category, (c: FeedCtx) => Promise<FeedEvent[]>> = {
  tasks: collectTasks, invoices: collectInvoices, customers: collectCustomers, mail: collectMail, wiki: collectWiki, automation: collectAutomation, agents: collectAgents, claude: collectClaude,
};

async function mailAccountIds(uid: string, gid: string): Promise<string[]> {
  return (await sql`SELECT id FROM mail_accounts WHERE guild_id = ${gid} AND (user_id = ${uid} OR share_mode = 'all'
    OR (share_mode = 'role' AND share_role_id IN (SELECT role_id FROM member_roles WHERE guild_id = ${gid} AND user_id = ${uid})))`).map((r) => r.id as string);
}

async function makeCtx(gid: string, viewer: string, from: Date, to: Date, person: string | null, limit: number): Promise<{ ctx: FeedCtx; prefsOf: (u: string) => Prefs; members: Member[] }> {
  const [members, prefsOf, perms] = await Promise.all([guildMembers(gid), prefsMap(gid), guildPerms(viewer, gid)]);
  const ids = members.map((m) => m.id);
  const chCache = new Map<string, boolean>();
  let mails: string[] | null = null;
  const ctx: FeedCtx = {
    gid, viewer, from, to, person, limit, perms, names: new Map(members.map((m) => [m.id, m.name])),
    hidden: (cat) => hiddenActors(viewer, cat, ids, prefsOf),
    canSeeChannel: async (cid) => { if (!chCache.has(cid)) { try { chCache.set(cid, has((await channelPerms(viewer, cid)).perms, P.VIEW_CHANNEL)); } catch { chCache.set(cid, false); } } return chCache.get(cid)!; },
    mailAccounts: async () => (mails ??= await mailAccountIds(viewer, gid)),
  };
  return { ctx, prefsOf, members };
}

export async function feed(gid: string, uid: string, q: FeedQuery) {
  await canRead(uid, gid);
  if (q.person) { const [m] = await sql`SELECT 1 FROM members WHERE guild_id = ${gid} AND user_id = ${q.person}`; if (!m) throw notFound("Person nicht gefunden"); }
  const cats = (q.categories?.length ? q.categories : [...CATEGORIES]).filter((c) => CATEGORIES.includes(c));
  const upper = q.before && q.before < q.range.to ? q.before : q.range.to;
  const { ctx, prefsOf, members } = await makeCtx(gid, uid, q.range.from, upper, q.person ?? null, q.limit + 1);
  const lists = await Promise.all(cats.map((c) => COLLECTORS[c](ctx).catch(() => [] as FeedEvent[])));
  let all = lists.flat().filter((e) => mayShowEvent(uid, e.actorId, e.category, prefsOf));
  all = dedupeEvents(sortEvents(all));
  const hasMore = all.length > q.limit;
  const events = all.slice(0, q.limit);
  const counts: Partial<Record<Category, number>> = {};
  for (const e of all) counts[e.category] = (counts[e.category] ?? 0) + 1;
  const hiddenPeople = members.filter((m) => m.id !== uid && cats.some((c) => !prefsOf(m.id)[c === "tasks" ? "tasks" : c === "claude" ? "claude" : "activity"])).length;
  return {
    events: events.map((e) => ({ ...e, actor: e.actorId ? (ctx.names.get(e.actorId) ?? null) : null })),
    hasMore, next: hasMore && events.length ? events[events.length - 1].at : null,
    counts, range: { id: q.range.id, from: q.range.from.toISOString(), to: q.range.to.toISOString() }, hiddenPeople,
    people: members.map((m) => ({ id: m.id, name: m.name, avatar_url: m.avatar_url, accent_color: m.accent_color, isMe: m.id === uid })),
  };
}

/** Rohdaten für Rückblick/Übergabe: alle sichtbaren Ereignisse im Zeitraum (ohne Seitenbegrenzung der Oberfläche). */
export async function collectVisibleEvents(gid: string, uid: string, range: { from: Date; to: Date }, o: { person?: string | null; categories?: Category[]; limit?: number } = {}): Promise<{ events: (FeedEvent & { actor: string | null })[]; members: Member[]; prefsOf: (u: string) => Prefs }> {
  const cats = o.categories ?? [...CATEGORIES];
  const { ctx, prefsOf, members } = await makeCtx(gid, uid, range.from, range.to, o.person ?? null, o.limit ?? 150);
  const lists = await Promise.all(cats.map((c) => COLLECTORS[c](ctx).catch(() => [] as FeedEvent[])));
  const events = dedupeEvents(sortEvents(lists.flat().filter((e) => mayShowEvent(uid, e.actorId, e.category, prefsOf))));
  return { events: events.map((e) => ({ ...e, actor: e.actorId ? (ctx.names.get(e.actorId) ?? null) : null })), members, prefsOf };
}

export const statusLabel = (s: string) => STATUS_DE[s] ?? s;

// ------------------------------------------------------------------ Claude-Aktivität
/**
 * Was haben die Claude-Läufe einer Person (und ihrer Agenten) zuletzt getan? Nur Art, Anzahl, Ergebnis, Agentenname und – wenn der
 * Betrachter den Kanal sehen darf – der Kanalname. Nie Prompts, Antworttexte, Werkzeug-Eingaben oder Geheimnisse.
 */
export async function claudeActivity(gid: string, viewer: string, personId: string, range: { from: Date; to: Date }) {
  await canRead(viewer, gid);
  const [m] = await sql`SELECT u.display_name AS name FROM members mm JOIN users u ON u.id = mm.user_id WHERE mm.guild_id = ${gid} AND mm.user_id = ${personId}`;
  if (!m) throw notFound("Person nicht gefunden");
  const p = (await prefsMap(gid))(personId);
  const self = viewer === personId;
  if (!p.claude && !self) return { person: { id: personId, name: m.name as string }, shared: false, items: [] as ClaudeItem[], summary: null };
  const chCache = new Map<string, string | null>();
  const chName = async (cid: string | null) => {
    if (!cid) return null;
    if (!chCache.has(cid)) { try { const r = await channelPerms(viewer, cid); chCache.set(cid, has(r.perms, P.VIEW_CHANNEL) ? (r.channel.name as string) : null); } catch { chCache.set(cid, null); } }
    return chCache.get(cid) ?? null;
  };
  const items: ClaudeItem[] = [];
  const runs = await sql`SELECT id, started_at, finished_at, trigger, tool_calls, status, channel_id FROM agent_runs WHERE guild_id = ${gid} AND user_id = ${personId} AND status <> 'running' AND started_at >= ${range.from} AND started_at < ${range.to} ORDER BY started_at DESC LIMIT 60`;
  for (const r of runs) items.push({ id: `run:${r.id}`, at: iso(r.started_at), kind: "run", label: r.trigger === "automation" ? "automation" : "chat", detail: (await chName(r.channel_id)) ?? undefined, ok: r.status === "ok", count: r.tool_calls });
  const logs = await sql`SELECT l.id, l.created_at, l.kind, l.tool, l.ok, l.run_id, a.name FROM agent_log l JOIN agents a ON a.id = l.agent_id
    WHERE a.guild_id = ${gid} AND l.user_id = ${personId} AND l.created_at >= ${range.from} AND l.created_at < ${range.to} AND l.kind IN ('run', 'tool', 'approval', 'blocked') ORDER BY l.created_at DESC LIMIT 200`;
  const grouped = new Map<string, ClaudeItem>();
  for (const l of logs) {
    if (l.kind === "tool") {
      const label = toolLabel(l.tool), k = `${l.run_id ?? l.id}|${label}|${l.ok}|${l.name}`;
      const g = grouped.get(k);
      if (g) g.count = (g.count ?? 1) + 1; else grouped.set(k, { id: `tool:${l.id}`, at: iso(l.created_at), kind: "agent_tool", label, ok: l.ok, count: 1, agent: l.name });
    } else if (l.kind === "run") items.push({ id: `arun:${l.id}`, at: iso(l.created_at), kind: "agent_run", label: "agent", ok: l.ok, agent: l.name });
    else if (l.kind === "approval") items.push({ id: `apr:${l.id}`, at: iso(l.created_at), kind: "approval", label: toolLabel(l.tool), ok: true, agent: l.name });
    else items.push({ id: `blk:${l.id}`, at: iso(l.created_at), kind: "blocked", label: toolLabel(l.tool), ok: false, agent: l.name });
  }
  items.push(...grouped.values());
  const work = await sql`SELECT w.task_id, w.state, w.updated_at, t.number, t.title, coalesce(c.prefix, 'NX') AS prefix FROM task_work w JOIN tasks t ON t.id = w.task_id LEFT JOIN task_counters c ON c.guild_id = t.guild_id
    WHERE w.guild_id = ${gid} AND w.user_id = ${personId} AND w.updated_at >= ${range.from} AND w.updated_at < ${range.to} ORDER BY w.updated_at DESC LIMIT 20`;
  for (const w of work) items.push({ id: `work:${w.task_id}`, at: iso(w.updated_at), kind: "handover", label: w.state, detail: cleanLabel(`${w.prefix}-${w.number} ${w.title}`, 100), ok: w.state !== "released" });
  const sorted = items.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 80);
  const summary = {
    runs: runs.length, toolCalls: runs.reduce((s, r) => s + (r.tool_calls ?? 0), 0), failed: runs.filter((r) => r.status !== "ok").length + logs.filter((l) => !l.ok).length,
    agentActions: logs.filter((l) => l.kind === "tool").length, last: sorted[0]?.at ?? null,
  };
  return { person: { id: personId, name: m.name as string }, shared: true, items: sorted, summary };
}

/** Übersicht aller Personen (für den Claude-Reiter): geteilt ja/nein plus Kennzahlen. */
export async function claudeOverview(gid: string, viewer: string, range: { from: Date; to: Date }) {
  await canRead(viewer, gid);
  const members = await guildMembers(gid);
  const prefsOf = await prefsMap(gid);
  const out = [];
  for (const m of members) {
    const r = await claudeActivity(gid, viewer, m.id, range);
    out.push({ ...m, isMe: m.id === viewer, shared: r.shared, sharedByPerson: prefsOf(m.id).claude, summary: r.summary, items: r.items.slice(0, 12) });
  }
  return { people: out, range: { from: range.from.toISOString(), to: range.to.toISOString() } };
}

