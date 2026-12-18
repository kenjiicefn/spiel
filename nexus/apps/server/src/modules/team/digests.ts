/**
 * Team-Rückblicke (Tag/Woche) und Übergabe-Notizen.
 * Claude läuft nur über das Abo der Person, die den Rückblick auslöst (isolierter Lauf ohne Werkzeuge, wie die Schnellaktionen in modules/assist).
 * Das Ergebnis ist eine Vorschau, sichtbar nur für die auslösende Person. Gepostet wird erst nach ihrer ausdrücklichen Freigabe in einen Kanal,
 * in dem sie schreiben darf. In den Rückblick fließen nur Daten ein, die die Person sehen darf UND die ihre Urheber geteilt haben;
 * Mail-Betreffe und Wiki-Titel bleiben draußen (der Text kann in einen Kanal gepostet werden, dessen Mitglieder das nicht alle sehen dürfen).
 */
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { HttpError, bad, forbid, notFound, channelPerms, guildPerms } from "../../lib/access.js";
import { P, has } from "../../lib/perms.js";
import { enqueueAbo, runOwner, cancelRun } from "../../lib/claudeAbo.js";
import { createMessage } from "../../lib/messages.js";
import { notify } from "../../lib/notify.js";
import { makeLimiter } from "../meetings/logic.js";
import { canRead } from "../work/service.js";
import { availability } from "../assist/service.js";
import {
  type DigestKind, type FeedEvent, type Range, KIND_LABEL_DE, TZ, addDaysYmd, buildDigestPrompt, cleanLabel, handoverDraft, isDay, parseDigest, redact, resolveRange, ymdOf, zonedDayStart,
} from "./standLogic.js";
import * as stand from "./standService.js";

export const digestLimit = makeLimiter(12, 10 * 60_000);
export const handoverLimit = makeLimiter(30, 10 * 60_000);
export const MAX_RUNNING = 2;
const RUN_TIMEOUT_MS = 8 * 60_000;

const REASON = {
  no_permission: "Du darfst Claude auf diesem Server nicht nutzen",
  claude_disabled: "Claude ist auf diesem Server ausgeschaltet",
  no_abo: "Dafür brauchst du dein Claude-Abo: Einstellungen → Claude über mein Abo",
} as const;

const fmtRange = (r: { from: Date; to: Date }) => {
  const a = ymdOf(r.from), b = addDaysYmd(ymdOf(new Date(+r.to - 1)), 0);
  return a === b ? a : `${a} bis ${b}`;
};

let started = false;
/** Beim Start: Läufe, die ein Neustart abgebrochen hat, als Fehler markieren (die Überwachung lebt im Speicher). */
export async function startSweeper() {
  if (started) return;
  started = true;
  await sql`UPDATE team_digests SET state = 'error', error = 'Der Server wurde neu gestartet – bitte noch einmal erzeugen.', finished_at = now() WHERE state = 'running'`.catch(() => {});
  const t = setInterval(() => { void sql`UPDATE team_digests SET state = 'error', error = 'Zeitüberschreitung.', finished_at = now() WHERE state = 'running' AND created_at < now() - interval '15 minutes'`.catch(() => {}); }, 5 * 60_000);
  t.unref();
}

// ------------------------------------------------------------------ Daten für Claude
const eventLine = (e: FeedEvent & { actor?: string | null }, names: Map<string, string>) => {
  const day = ymdOf(new Date(e.at));
  let label = KIND_LABEL_DE[e.kind].replace(/^hat /, "");
  label = label.charAt(0).toUpperCase() + label.slice(1);
  const who = e.actorId ? names.get(e.actorId) ?? "?" : "System";
  const title = e.category === "wiki" ? "" : e.category === "mail" ? "" : e.kind === "claude.run" ? "" : e.title;
  const d = e.kind === "task.status" ? ` → ${stand.statusLabel(e.detail ?? "")}` : e.kind === "claude.run" ? ` (${String(e.detail ?? "").split("|")[0]} Aktionen)` : e.detail && e.category !== "mail" ? ` (${e.detail})` : "";
  return `- ${day} | ${cleanLabel(who, 40)} | ${label}${title ? `: ${title}` : ""}${d}`;
};

async function openTasksData(gid: string, uid: string): Promise<string[]> {
  const prefsOf = await stand.prefsMap(gid);
  const today = ymdOf(new Date());
  const rows = await sql`SELECT t.number, t.title, t.status, to_char(t.due_date, 'YYYY-MM-DD') AS due, t.assignee_id, u.display_name AS who, coalesce(c.prefix, 'NX') AS prefix
    FROM tasks t JOIN users u ON u.id = t.assignee_id LEFT JOIN task_counters c ON c.guild_id = t.guild_id
    WHERE t.guild_id = ${gid} AND t.assignee_id IS NOT NULL AND t.status IN ('backlog', 'todo', 'in_progress', 'review') AND t.parent_id IS NULL ORDER BY t.due_date NULLS LAST, t.number LIMIT 200`;
  const by = new Map<string, string[]>();
  for (const r of rows) {
    if (r.assignee_id !== uid && !prefsOf(r.assignee_id).tasks) continue;
    const over = r.due && r.due < today;
    const l = `${r.prefix}-${r.number} ${cleanLabel(r.title, 80)} [${stand.statusLabel(r.status)}${r.due ? `, fällig ${r.due}${over ? ", ÜBERFÄLLIG" : ""}` : ""}]`;
    by.set(r.who, [...(by.get(r.who) ?? []), l]);
  }
  return [...by.entries()].flatMap(([who, ls]) => [`${cleanLabel(who, 40)}: ${ls.length} offen`, ...ls.slice(0, 8).map((l) => `  - ${l}`)]);
}

export async function digestData(gid: string, uid: string, kind: DigestKind, range: Range): Promise<{ data: string; sources: string[] }> {
  if (kind === "handover") {
    const d = await handoverFor(gid, uid, ymdOf(new Date()));
    return { data: d.text, sources: ["Aufgaben", "Aktivität", "Claude"] };
  }
  const cats = ["tasks", "invoices", "customers", "wiki", "automation", "agents", "claude"] as const;   // ohne Mail
  const { events, members } = await stand.collectVisibleEvents(gid, uid, range, { categories: [...cats], limit: 120 });
  const names = new Map(members.map((m) => [m.id, m.name]));
  const lines = events.slice(0, 220).map((e) => eventLine(e, names));
  const open = await openTasksData(gid, uid);
  const counts = new Map<string, number>();
  for (const e of events) counts.set(e.category, (counts.get(e.category) ?? 0) + 1);
  const sources = [...counts.keys()];
  if (open.length) sources.push("openTasks");
  const data = [`ZEITRAUM: ${fmtRange(range)}`, `TEAM: ${members.map((m) => cleanLabel(m.name, 40)).join(", ")}`, ``, `EREIGNISSE (nur was die Personen teilen; Datum | Person | Tätigkeit):`, ...(lines.length ? lines : ["(keine)"]), ``, `OFFENE AUFGABEN:`, ...(open.length ? open : ["(keine)"])].join("\n");
  return { data, sources };
}

// ------------------------------------------------------------------ Lauf
export interface DigestRow { id: string; guild_id: string; created_by: string; kind: DigestKind; period_from: Date; period_to: Date; state: string; text: string; sources: string[]; error: string | null; run_id: string | null; channel_id: string | null; created_at: Date; finished_at: Date | null; posted_at: Date | null }
const view = (r: DigestRow) => ({
  id: r.id, kind: r.kind, state: r.state, text: r.text, sources: r.sources ?? [], error: r.error, channelId: r.channel_id,
  from: new Date(r.period_from).toISOString(), to: new Date(r.period_to).toISOString(), createdAt: new Date(r.created_at).toISOString(), postedAt: r.posted_at ? new Date(r.posted_at).toISOString() : null,
});

async function own(uid: string, did: string): Promise<DigestRow> {
  const [r] = await sql<DigestRow[]>`SELECT * FROM team_digests WHERE id = ${did}`;
  if (!r || r.created_by !== uid) throw notFound("Dieser Rückblick existiert nicht (mehr)");
  await canRead(uid, r.guild_id);
  return r;
}

export async function startDigest(uid: string, gid: string, body: { kind: DigestKind; range?: string; from?: string; to?: string }) {
  await canRead(uid, gid);
  if (!digestLimit(`d:${uid}`)) throw new HttpError(429, "Zu viele Rückblicke – bitte warte einen Moment.");
  const av = await availability(uid, gid);
  if (!av.ok) throw bad(REASON[av.reason!]);
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM team_digests WHERE created_by = ${uid} AND state = 'running'`;
  if (n >= MAX_RUNNING) throw new HttpError(429, "Es laufen schon mehrere Rückblicke von dir – warte, bis einer fertig ist.");
  const kind = body.kind;
  const range = kind === "week" ? resolveRange((body.range as any) === "last_week" ? "last_week" : "week")
    : kind === "handover" ? resolveRange("today") : resolveRange((body.range as any) === "yesterday" ? "yesterday" : (body.range as any) === "custom" ? "custom" : "today", new Date(), { from: body.from, to: body.to });
  const { data, sources } = await digestData(gid, uid, kind, range);
  const [ch] = await sql`SELECT id FROM channels WHERE guild_id = ${gid} AND type = 'claude' ORDER BY position, created_at LIMIT 1`;
  const [fb] = ch ? [ch] : await sql`SELECT id FROM channels WHERE guild_id = ${gid} AND type <> 'category' ORDER BY position, created_at LIMIT 1`;
  const channelId = fb?.id as string | undefined;
  if (!channelId) throw bad("Auf diesem Server gibt es keinen Kanal");
  if (!has((await channelPerms(uid, channelId)).perms, P.VIEW_CHANNEL)) throw forbid();
  const did = id();
  await sql`INSERT INTO team_digests (id, guild_id, created_by, kind, period_from, period_to, state, sources) VALUES (${did}, ${gid}, ${uid}, ${kind}, ${range.from}, ${range.to}, 'running', ${sql.json(sources as any)})`;
  try {
    const prompt = buildDigestPrompt({ kind, today: ymdOf(new Date()), rangeText: fmtRange(range), data });
    const runId = await enqueueAbo({ channelId, userId: uid, guildId: gid, instruction: prompt, isolated: true });
    await sql`UPDATE team_digests SET run_id = ${runId} WHERE id = ${did}`;
    watch(did, runId, uid);
  } catch (e) { await sql`DELETE FROM team_digests WHERE id = ${did}`; throw e; }
  stand.standChanged(gid, { digest: did });
  return view((await sql<DigestRow[]>`SELECT * FROM team_digests WHERE id = ${did}`)[0]);
}

function watch(did: string, runId: string, uid: string) {
  const t0 = Date.now();
  const tick = setInterval(() => {
    void (async () => {
      const r = runOwner(runId);
      const finish = async (state: "ready" | "error", p: { text?: string; error?: string }) => {
        clearInterval(tick);
        const [row] = await sql`UPDATE team_digests SET state = ${state}, text = ${p.text ?? ""}, error = ${p.error ?? null}, finished_at = now() WHERE id = ${did} AND state = 'running' RETURNING guild_id`;
        if (row) stand.standChanged(row.guild_id, { digest: did });
      };
      if (!r) return finish("error", { error: "Claude hat kein Ergebnis geliefert. Versuch es noch einmal." });
      if (r.state === "queued" || r.state === "running") {
        if (Date.now() - t0 > RUN_TIMEOUT_MS) { cancelRun(r.id, uid, true).catch(() => {}); await finish("error", { error: "Zeitüberschreitung – Claude hat zu lange gebraucht." }); }
        return;
      }
      if (r.state === "cancelled") return finish("error", { error: "Abgebrochen." });
      if (r.state === "error") return finish("error", { error: r.error || "Claude konnte den Rückblick nicht erstellen." });
      try { await finish("ready", { text: parseDigest(r.text).text }); } catch (e) { await finish("error", { error: e instanceof Error ? e.message : "Fehler" }); }
    })().catch(() => clearInterval(tick));
  }, 600);
  tick.unref();
}

export async function listDigests(uid: string, gid: string) {
  await canRead(uid, gid);
  const rows = await sql<DigestRow[]>`SELECT * FROM team_digests WHERE guild_id = ${gid} AND created_by = ${uid} AND state <> 'discarded' ORDER BY created_at DESC LIMIT 20`;
  return rows.map(view);
}
export const getDigest = async (uid: string, did: string) => view(await own(uid, did));

export async function editDigest(uid: string, did: string, text: string) {
  const r = await own(uid, did);
  if (r.state !== "ready") throw bad("Dieser Rückblick lässt sich nicht mehr bearbeiten");
  await sql`UPDATE team_digests SET text = ${redact(text).slice(0, 8000)} WHERE id = ${did}`;
  return getDigest(uid, did);
}

export async function discardDigest(uid: string, did: string) {
  const r = await own(uid, did);
  if (r.state === "running" && r.run_id) await cancelRun(r.run_id, uid, true).catch(() => {});
  await sql`UPDATE team_digests SET state = 'discarded', text = '', finished_at = coalesce(finished_at, now()) WHERE id = ${did}`;
  return { ok: true };
}

/** Außenwirkung: erst nach ausdrücklicher Freigabe der Person, nur in einen Kanal, in dem sie schreiben darf. */
export async function postDigest(uid: string, did: string, channelId: string) {
  const r = await own(uid, did);
  if (r.state !== "ready") throw bad(r.state === "posted" ? "Schon gepostet" : "Der Rückblick ist noch nicht bereit");
  if (r.kind === "handover") throw bad("Übergabe-Notizen werden als Notiz gespeichert");
  const c = await channelPerms(uid, channelId);
  if (c.channel.guild_id !== r.guild_id || !has(c.perms, P.VIEW_CHANNEL) || !has(c.perms, P.SEND_MESSAGES)) throw forbid("Du darfst in diesem Kanal nicht schreiben");
  if (!["text", "claude", "forum"].includes(c.channel.type)) throw bad("In diesen Kanal kann nicht gepostet werden");
  const [me] = await sql`SELECT display_name FROM users WHERE id = ${uid}`;
  const head = r.kind === "week" ? "Wochenrückblick" : "Tagesrückblick";
  const content = `**${head} ${fmtRange({ from: r.period_from, to: r.period_to })}**\n\n${r.text}\n\n_Mit Claude erstellt, von ${me?.display_name ?? "?"} geprüft und freigegeben._`;
  await createMessage({ channelId, authorId: uid, content, data: { teamDigest: { id: did } } });
  await sql`UPDATE team_digests SET state = 'posted', channel_id = ${channelId}, posted_at = now() WHERE id = ${did}`;
  stand.standChanged(r.guild_id, { digest: did });
  return getDigest(uid, did);
}

// ------------------------------------------------------------------ Übergabe-Notiz
export async function handoverFor(gid: string, uid: string, day: string, lang: "de" | "en" = "de") {
  await canRead(uid, gid);
  if (!isDay(day)) throw bad("Ungültiger Tag");
  const range = { from: zonedDayStart(day), to: zonedDayStart(addDaysYmd(day, 1)) };
  const [me] = await sql`SELECT display_name FROM users WHERE id = ${uid}`;
  const { events } = await stand.collectVisibleEvents(gid, uid, range, { person: uid, limit: 200 });
  const done = events.filter((e) => e.kind === "task.done").map((e) => ({ title: e.title, kind: "" }));
  const other = events.filter((e) => !["task.done", "claude.run"].includes(e.kind) && e.category !== "tasks" || ["task.created"].includes(e.kind)).map((e) => {
    let l = KIND_LABEL_DE[e.kind].replace(/^hat /, ""); l = l.charAt(0).toUpperCase() + l.slice(1);
    return `${l}: ${e.title}`;
  });
  const tasks = await sql`SELECT t.number, t.title, t.status, to_char(t.due_date, 'YYYY-MM-DD') AS due, coalesce(c.prefix, 'NX') AS prefix FROM tasks t LEFT JOIN task_counters c ON c.guild_id = t.guild_id
    WHERE t.guild_id = ${gid} AND t.assignee_id = ${uid} AND t.status IN ('backlog', 'todo', 'in_progress', 'review') AND t.parent_id IS NULL ORDER BY t.due_date NULLS LAST, t.number LIMIT 60`;
  const today = ymdOf(new Date());
  const cl = await stand.claudeActivity(gid, uid, uid, range);
  const claude = [
    ...(cl.summary && cl.summary.runs ? [`${cl.summary.runs} Claude-Läufe mit ${cl.summary.toolCalls} Aktionen`] : []),
    ...cl.items.filter((i) => i.kind === "handover").map((i) => `${i.detail} (${i.label === "finished" ? "abgeschlossen" : i.label === "released" ? "zurückgegeben" : "bearbeitet"})`),
  ];
  const text = handoverDraft({
    name: me?.display_name ?? "?", day, lang,
    done, other,
    inProgress: tasks.filter((t) => t.status === "in_progress" || t.status === "review").map((t) => ({ key: `${t.prefix}-${t.number}`, title: t.title, status: stand.statusLabel(t.status), due: t.due, overdue: !!t.due && t.due < today })),
    open: tasks.filter((t) => t.status === "backlog" || t.status === "todo").map((t) => ({ key: `${t.prefix}-${t.number}`, title: t.title, due: t.due, overdue: !!t.due && t.due < today })),
    claude,
  });
  return { day, text, facts: { done: done.length, other: other.length, inProgress: tasks.filter((t) => t.status === "in_progress" || t.status === "review").length, open: tasks.length, claudeRuns: cl.summary?.runs ?? 0 } };
}

const saveLimit = makeLimiter(20, 10 * 60_000);
export async function saveHandover(uid: string, gid: string, b: { text: string; recipientId?: string | null; channelId?: string | null; day?: string }) {
  await canRead(uid, gid);
  if (!saveLimit(`h:${uid}`)) throw new HttpError(429, "Zu viele Übergabe-Notizen – bitte warte einen Moment.");
  const text = redact(b.text).trim();
  if (!text) throw bad("Die Notiz ist leer");
  if (b.recipientId) { const [m] = await sql`SELECT 1 FROM members WHERE guild_id = ${gid} AND user_id = ${b.recipientId}`; if (!m) throw bad("Die Person ist kein Mitglied dieses Servers"); if (b.recipientId === uid) throw bad("Wähle eine andere Person oder das ganze Team"); }
  let channel: Awaited<ReturnType<typeof channelPerms>> | null = null;
  if (b.channelId) {
    channel = await channelPerms(uid, b.channelId);
    if (channel.channel.guild_id !== gid || !has(channel.perms, P.VIEW_CHANNEL) || !has(channel.perms, P.SEND_MESSAGES)) throw forbid("Du darfst in diesem Kanal nicht schreiben");
  }
  const day = b.day && isDay(b.day) ? b.day : ymdOf(new Date());
  const hid = id();
  const [me] = await sql`SELECT display_name FROM users WHERE id = ${uid}`;
  await sql`INSERT INTO team_handovers (id, guild_id, author_id, recipient_id, day, text) VALUES (${hid}, ${gid}, ${uid}, ${b.recipientId ?? null}, ${day}, ${text.slice(0, 6000)})`;
  // Bestehende Benachrichtigungszentrale nutzen (nichts Neues bauen)
  if (b.recipientId) await notify(b.recipientId, "system", { title: `Übergabe von ${me?.display_name ?? "?"}`, body: text.slice(0, 280), guildId: gid, actorId: uid, link: { guildId: gid, hub: "team" }, dedupeKey: `handover:${hid}` });
  if (channel) await createMessage({ channelId: b.channelId!, authorId: uid, content: text.slice(0, 3500), data: { teamHandover: { id: hid } } });
  stand.standChanged(gid, { handover: hid });
  return { id: hid };
}

export async function listHandovers(uid: string, gid: string) {
  await canRead(uid, gid);
  const rows = await sql`SELECT h.id, h.author_id, h.recipient_id, h.day, h.text, h.created_at, a.display_name AS author, r.display_name AS recipient FROM team_handovers h
    JOIN users a ON a.id = h.author_id LEFT JOIN users r ON r.id = h.recipient_id
    WHERE h.guild_id = ${gid} AND (h.recipient_id IS NULL OR h.author_id = ${uid} OR h.recipient_id = ${uid}) ORDER BY h.created_at DESC LIMIT 30`;
  return rows.map((h) => ({ id: h.id, author: { id: h.author_id, name: h.author }, recipient: h.recipient_id ? { id: h.recipient_id, name: h.recipient } : null, day: typeof h.day === "string" ? h.day : ymdOf(new Date(h.day)), text: h.text, createdAt: new Date(h.created_at).toISOString(), mine: h.author_id === uid }));
}

export async function deleteHandover(uid: string, hid: string) {
  const [h] = await sql`SELECT guild_id, author_id FROM team_handovers WHERE id = ${hid}`;
  if (!h) throw notFound("Notiz nicht gefunden");
  await canRead(uid, h.guild_id);
  if (h.author_id !== uid && !has(await guildPerms(uid, h.guild_id), P.MANAGE_GUILD)) throw forbid("Nur die Autorin oder der Autor kann das löschen");
  await sql`DELETE FROM team_handovers WHERE id = ${hid}`;
  stand.standChanged(h.guild_id, { handover: hid });
  return { ok: true };
}
