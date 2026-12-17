/** Assist: Aufträge (Jobs) im Speicher, Claude über das Abo der Person (isolierter Lauf), Vorschau, Freigabe/Übernahme. */
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { HttpError, bad, forbid, notFound, guildPerms, channelPerms } from "../../lib/access.js";
import { P, has } from "../../lib/perms.js";
import { hasAbo, enqueueAbo, runOwner, cancelRun } from "../../lib/claudeAbo.js";
import { todayIn } from "../work/logic.js";
import { makeLimiter } from "../meetings/logic.js";
import * as mail from "../mail/service.js";
import { ACTIONS, ACTION_BY_ID, SCHEMAS, buildPrompt, checkRef, extractJson, parsePreview, type ActionDef, type PreviewKind } from "./actions.js";
import * as ctx from "./context.js";
import { applyResult, type ApplyResult } from "./apply.js";

export type JobState = "running" | "ready" | "error" | "applied" | "discarded";
export interface Job {
  id: string; uid: string; gid: string; action: string; ref: Record<string, string>; params: Record<string, string>;
  state: JobState; error?: string; title: string; sources: string[]; defaults: Record<string, any>;
  preview?: any; result?: ApplyResult; runId?: string; createdAt: number; finishedAt?: number; applying?: boolean;
}

const jobs = new Map<string, Job>();
const JOB_TTL_MS = 2 * 3600_000;
const RUN_TIMEOUT_MS = 8 * 60_000;
export const runLimit = makeLimiter(30, 10 * 60_000);
export const applyLimit = makeLimiter(40, 60_000);
export const MAX_RUNNING = 3;

let sweeper: NodeJS.Timeout | null = null;
export function startSweeper() {
  if (sweeper) return;
  sweeper = setInterval(() => { const now = Date.now(); for (const [k, j] of jobs) if (now - j.createdAt > JOB_TTL_MS) jobs.delete(k); }, 5 * 60_000);
  sweeper.unref();
}
export const _jobsForTest = jobs;

const throttle = (ok: boolean, msg = "Zu viele Assist-Aufträge – bitte warte einen Moment.") => { if (!ok) throw new HttpError(429, msg); };

/** Darf diese Person hier Claude-Schnellaktionen nutzen? (Recht, Server-Schalter, Abo) */
export async function availability(uid: string, gid: string): Promise<{ ok: boolean; reason?: "no_permission" | "claude_disabled" | "no_abo" }> {
  const perms = await guildPerms(uid, gid);
  if (!has(perms, P.VIEW_CHANNEL)) throw notFound("Server nicht gefunden");
  if (!has(perms, P.USE_CLAUDE)) return { ok: false, reason: "no_permission" };
  const [g] = await sql`SELECT claude_enabled FROM guilds WHERE id = ${gid}`;
  if (!g?.claude_enabled) return { ok: false, reason: "claude_disabled" };
  if (!(await hasAbo(uid))) return { ok: false, reason: "no_abo" };
  return { ok: true };
}
const REASON_TEXT = {
  no_permission: "Du darfst Claude auf diesem Server nicht nutzen",
  claude_disabled: "Claude ist auf diesem Server ausgeschaltet",
  no_abo: "Dafür brauchst du dein Claude-Abo: Einstellungen → Claude über mein Abo",
} as const;

async function load(uid: string, def: ActionDef, ref: Record<string, string>, params: Record<string, string>): Promise<ctx.Loaded> {
  switch (def.id) {
    case "crm.invoice_draft": case "crm.summary": return ctx.loadCrm(uid, def.id, ref, params);
    case "crm.dunning_text": return ctx.loadDunning(uid, ref);
    case "mail.reply": case "mail.summary": case "mail.to_task": return ctx.loadMail(uid, def.id, ref, params);
    case "meeting.tasks": return ctx.loadMeeting(uid, ref);
    case "task.refine": case "task.subtasks": return ctx.loadTask(uid, def.id, ref);
    case "task.weekplan": return ctx.loadWeekplan(uid, ref, params);
    case "chat.thread_summary": return ctx.loadChat(uid, ref);
    case "report.weekly": return ctx.loadReport(uid, params);
    default: throw bad("Unbekannte Aktion");
  }
}

export async function start(uid: string, gid: string, body: { action: string; ref?: Record<string, unknown>; params?: Record<string, unknown> }) {
  const def = ACTION_BY_ID.get(body.action);
  if (!def) throw bad("Unbekannte Aktion");
  let ref: Record<string, string>;
  try { ref = checkRef(def, body.ref ?? {}); } catch (e) { throw bad((e as Error).message); }
  const params: Record<string, string> = {};
  for (const [k, v] of Object.entries(body.params ?? {})) if (typeof v === "string") params[k] = v.slice(0, 300);
  params.guild_id = gid;
  throttle(runLimit(`run:${uid}`));
  const av = await availability(uid, gid);
  if (!av.ok) throw bad(REASON_TEXT[av.reason!]);
  if ([...jobs.values()].filter((j) => j.uid === uid && j.state === "running").length >= MAX_RUNNING) throw new HttpError(429, "Es laufen schon mehrere Claude-Aktionen von dir – warte, bis eine fertig ist.");

  // Quelle lesen = Rechte-Check auf das Quellobjekt (Services prüfen Mitgliedschaft/Leserechte) – vor jedem Claude-Aufruf
  const loaded = await load(uid, def, ref, params);
  if (loaded.guildId !== gid) throw notFound("Das Objekt gehört zu einem anderen Server");
  if (def.apply === "mail_to_task" || def.apply === "create_tasks" || def.apply === "create_subtasks" || def.apply === "update_task" || def.apply === "plan_dates" || def.apply === "create_document" || def.apply === "crm_note") {
    // früh scheitern, wenn die Person das Ergebnis gar nicht übernehmen dürfte
    const perms = await guildPerms(uid, gid);
    if (!has(perms, P.MANAGE_DATA)) throw forbid("Dafür fehlt dir das Recht, Daten zu bearbeiten");
  }
  const [ch] = await sql`SELECT id FROM channels WHERE guild_id = ${gid} AND type = 'claude' ORDER BY position, created_at LIMIT 1`;
  const [fallback] = ch ? [ch] : await sql`SELECT id FROM channels WHERE guild_id = ${gid} AND type <> 'category' ORDER BY position, created_at LIMIT 1`;
  const channelId = fallback?.id as string | undefined;
  if (!channelId) throw bad("Auf diesem Server gibt es keinen Kanal");
  if (!has((await channelPerms(uid, channelId)).perms, P.VIEW_CHANNEL)) throw forbid();

  const job: Job = { id: id(), uid, gid, action: def.id, ref, params, state: "running", title: loaded.title, sources: loaded.sources, defaults: loaded.defaults ?? {}, createdAt: Date.now() };
  jobs.set(job.id, job);
  try {
    const prompt = buildPrompt({ action: def, data: loaded.data, today: todayIn("Europe/Berlin"), vars: { ...loaded.vars, ...(def.id === "mail.reply" ? {} : {}) } });
    job.runId = await enqueueAbo({ channelId, userId: uid, guildId: gid, instruction: prompt, isolated: true });
  } catch (e) { jobs.delete(job.id); throw e; }
  watch(job, def);
  return view(job);
}

function watch(job: Job, def: ActionDef) {
  const t0 = Date.now();
  const tick = setInterval(() => {
    if (job.state !== "running") return clearInterval(tick);
    const r = job.runId ? runOwner(job.runId) : null;
    const settle = (fn: () => void) => { clearInterval(tick); try { fn(); } catch (e) { fail(job, e instanceof Error ? e.message : "Fehler"); } job.finishedAt = Date.now(); };
    if (!r) return settle(() => fail(job, "Claude hat kein Ergebnis geliefert. Versuch es noch einmal."));
    if (r.state === "queued" || r.state === "running") {
      if (Date.now() - t0 > RUN_TIMEOUT_MS) { cancelRun(r.id, job.uid, true).catch(() => {}); settle(() => fail(job, "Zeitüberschreitung – Claude hat zu lange gebraucht.")); }
      return;
    }
    if (r.state === "cancelled") return settle(() => fail(job, "Abgebrochen."));
    if (r.state === "error") return settle(() => fail(job, r.error || "Claude konnte die Aktion nicht ausführen."));
    clearInterval(tick);
    (async () => {
      try {
        const raw = extractJson(r.text);
        const data = parsePreview(def.kind, raw);
        if (def.kind === "plan") await enrichPlan(job, data);
        job.preview = { kind: def.kind, data };
        job.state = "ready";
      } catch (e) { fail(job, e instanceof Error ? e.message : "Fehler"); }
      job.finishedAt = Date.now();
    })();
  }, 600);
  tick.unref();
}
/** Wochenplan: Titel/Kürzel/bisherige Frist ergänzen (nur eigene, offene Aufgaben dieses Servers; Unbekanntes fliegt raus). */
async function enrichPlan(job: Job, data: any) {
  const ids = [...new Set<string>(data.items.map((i: any) => i.task_id))];
  const rows = ids.length ? await sql`SELECT t.id, t.title, t.number, to_char(t.due_date, 'YYYY-MM-DD') AS due, (SELECT prefix FROM task_counters c WHERE c.guild_id = t.guild_id) AS prefix
    FROM tasks t WHERE t.id IN ${sql(ids)} AND t.guild_id = ${job.gid} AND t.assignee_id = ${job.uid} AND t.status NOT IN ('done', 'canceled')` : [];
  const by = new Map(rows.map((r) => [r.id as string, r]));
  data.items = data.items.filter((i: any) => by.has(i.task_id)).map((i: any) => { const r: any = by.get(i.task_id); return { ...i, title: r.title, key: `${r.prefix ?? "NX"}-${r.number}`, old_due: r.due }; });
  if (!data.items.length) throw new Error("Claude hat keine passenden Aufgaben eingeplant. Versuch es noch einmal.");
}
function fail(job: Job, msg: string) { job.state = "error"; job.error = msg; }

export function view(j: Job) {
  const def = ACTION_BY_ID.get(j.action)!;
  return {
    id: j.id, action: j.action, state: j.state, error: j.error, title: j.title, sources: j.sources, createdAt: j.createdAt,
    kind: def.kind, preview: j.preview?.data, apply: def.apply ? { label: def.applyLabel, needs: def.needs ?? null } : null,
    defaults: { to: j.defaults.to ?? [], account_id: j.defaults.account_id ?? null, channel_id: j.defaults.channel_id ?? null, task_title: j.defaults.task_title, doc_kind: j.defaults.kind },
    result: j.result,
  };
}

function own(uid: string, jid: string): Job {
  const j = jobs.get(jid);
  if (!j || j.uid !== uid) throw notFound("Dieser Assist-Auftrag ist abgelaufen");
  return j;
}
export function getJob(uid: string, jid: string) { return view(own(uid, jid)); }

/** Auswahlmöglichkeiten für die Übernahme (Postfächer zum Senden/Speichern, Kanäle zum Posten). */
export async function applyOptions(uid: string, jid: string) {
  const j = own(uid, jid);
  const def = ACTION_BY_ID.get(j.action)!;
  const out: { accounts?: any[]; channels?: any[] } = {};
  if (def.needs === "mail_account") {
    out.accounts = (await mail.listAccounts(uid, j.gid) as any[]).filter((a) => a.can_send && a.enabled !== false).map((a) => ({ id: a.id, label: a.label || a.email, email: a.email }));
    if (j.ref.message_id) { const [m] = await sql`SELECT account_id FROM mail_messages WHERE id = ${j.ref.message_id}`; if (m) out.accounts = out.accounts.filter((a) => a.id === m.account_id); }
  }
  if (def.needs === "channel") {
    const chans = await sql`SELECT id, name, type FROM channels WHERE guild_id = ${j.gid} AND type = 'text' ORDER BY position, created_at LIMIT 60`;
    out.channels = [];
    for (const c of chans) { try { if (has((await channelPerms(uid, c.id)).perms, P.SEND_MESSAGES)) out.channels.push({ id: c.id, name: c.name }); } catch { /* nicht sichtbar */ } }
    if (j.defaults.channel_id && !out.channels.some((c) => c.id === j.defaults.channel_id)) {
      try { const { channel, perms } = await channelPerms(uid, j.defaults.channel_id); if (has(perms, P.SEND_MESSAGES)) out.channels.unshift({ id: channel.id, name: channel.name }); } catch { /* egal */ }
    }
  }
  return out;
}

export async function apply(uid: string, jid: string, body: { data?: unknown; options?: { account_id?: string; channel_id?: string } }) {
  const j = own(uid, jid);
  throttle(applyLimit(`apply:${uid}`));
  const def = ACTION_BY_ID.get(j.action)!;
  if (!def.apply) throw bad("Diese Aktion hat keine Übernahme");
  if (j.state === "applied") throw new HttpError(409, "Schon übernommen");
  if (j.state !== "ready" || j.applying) throw bad("Das Ergebnis ist noch nicht bereit");
  const av = await availability(uid, j.gid); // Mitgliedschaft/Recht erneut prüfen
  void av;
  let data: any;
  try { data = SCHEMAS[def.kind].parse(body.data ?? j.preview.data); } catch { throw bad("Die bearbeitete Vorschau ist ungültig – prüfe die Eingaben"); }
  j.applying = true;
  try {
    j.result = await applyResult({ uid, gid: j.gid, def, ref: j.ref, data, options: body.options ?? {}, defaults: j.defaults });
    j.state = "applied";
  } finally { j.applying = false; }
  return view(j);
}

export async function discard(uid: string, jid: string) {
  const j = own(uid, jid);
  if (j.state === "running" && j.runId) cancelRun(j.runId, uid, true).catch(() => {});
  if (j.state !== "applied") { j.state = "discarded"; }
  jobs.delete(jid);
  return { ok: true };
}

export async function catalog(uid: string, gid: string) {
  const av = await availability(uid, gid);
  return { available: av.ok, reason: av.reason ?? null, reasonText: av.ok ? null : REASON_TEXT[av.reason!], actions: ACTIONS.map((a) => ({ id: a.id, module: a.module, label: a.label, description: a.description, kind: a.kind as PreviewKind, apply: !!a.apply, applyLabel: a.applyLabel, ref: a.ref })) };
}
