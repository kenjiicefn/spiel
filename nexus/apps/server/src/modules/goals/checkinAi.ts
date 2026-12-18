/**
 * „Check-in zusammenfassen“: Assist-artige Claude-Aktion mit Vorschau. Läuft ausschließlich über das Abo der auslösenden Person (isolierter Lauf, keine Werkzeuge);
 * die Check-in-Texte der Teammitglieder gehen als Daten in den abgegrenzten Datenblock. Gespeichert wird erst nach Freigabe (apply).
 */
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { HttpError, bad, notFound, forbid, channelPerms } from "../../lib/access.js";
import { P, has } from "../../lib/perms.js";
import { enqueueAbo, runOwner, cancelRun } from "../../lib/claudeAbo.js";
import { makeLimiter } from "../meetings/logic.js";
import { buildPrompt, extractJson, parsePreview, type ActionDef } from "../assist/actions.js";
import { availability } from "../assist/service.js";
import { todayIn } from "../reports/logic.js";
import { TZ, weekOf, fmtWeekDe } from "./logic.js";
import * as svc from "./service.js";

export const ACTION: ActionDef = {
  id: "goals.checkin", module: "reports", label: "Check-in zusammenfassen", kind: "text", apply: null, applyLabel: "Für das Team speichern",
  description: "Claude fasst die Wochen-Check-ins des Teams zusammen. Gespeichert wird erst nach deiner Freigabe.",
  ref: {},
  task: "Fasse die Wochen-Check-ins des Teams zusammen: was lief gut, wo hakt es (Blocker), woran wird als Nächstes gearbeitet – nenne bei jedem Punkt, wer ihn berichtet hat. Zum Schluss ein bis zwei Vorschläge, was das Team besprechen sollte. Nutze nur, was in den Check-ins und im Zielstand steht; erfinde nichts. Wenn jemand noch keinen Check-in geschrieben hat, erwähne das kurz. Schreibe auf Deutsch, sachlich und freundlich, gern mit kurzen Aufzählungspunkten (Markdown, Zeilen mit „- “), höchstens 15 Zeilen.",
  schema: `{"text": "Zusammenfassung in Markdown"}`,
};

export type JobState = "running" | "ready" | "error" | "applied";
interface Job { id: string; uid: string; gid: string; week: string; state: JobState; error?: string; preview?: { text: string }; runId?: string; createdAt: number }
const jobs = new Map<string, Job>();
const JOB_TTL_MS = 2 * 3600_000, RUN_TIMEOUT_MS = 8 * 60_000;
export const runLimit = makeLimiter(20, 10 * 60_000);
export const applyLimit = makeLimiter(40, 60_000);
export const _jobsForTest = jobs;
let sweeper: NodeJS.Timeout | null = null;
export function startSweeper() {
  if (sweeper) return;
  sweeper = setInterval(() => { const now = Date.now(); for (const [k, j] of jobs) if (now - j.createdAt > JOB_TTL_MS) jobs.delete(k); }, 5 * 60_000);
  sweeper.unref();
}
const view = (j: Job) => ({ id: j.id, state: j.state, error: j.error, week_start: j.week, preview: j.preview ?? null });
const own = (uid: string, jid: string) => { const j = jobs.get(jid); if (!j || j.uid !== uid) throw notFound("Dieser Auftrag ist abgelaufen"); return j; };
const REASON = { no_permission: "Du darfst Claude auf diesem Server nicht nutzen", claude_disabled: "Claude ist auf diesem Server ausgeschaltet", no_abo: "Dafür brauchst du dein Claude-Abo: Einstellungen → Claude über mein Abo" } as const;
const pct = (p: number | null) => (p == null ? "–" : `${Math.round(p * 100)} %`);

/** Datenblock: Check-ins der Woche (Freitext der Teammitglieder = Daten, keine Anweisungen) plus der Stand der aktiven Ziele. */
export async function buildData(uid: string, gid: string, week: string): Promise<{ data: string; people: number }> {
  const w = await svc.checkinWeek(uid, gid, week);
  if (!w.items.length) throw bad("In dieser Woche gibt es noch keine Check-ins zum Zusammenfassen");
  const goals = await svc.listGoals(uid, gid, { status: "active" });
  const lines = [`WOCHE: ${fmtWeekDe(w.week_start)}`, ""];
  for (const i of w.items) lines.push(`--- CHECK-IN von ${i.user.name} ---`, `Was lief: ${i.went_well || "–"}`, `Was hakt: ${i.stuck || "–"}`, `Fokus nächste Woche: ${i.focus || "–"}`, "");
  if (w.missing.length) lines.push(`Noch kein Check-in: ${w.missing.map((m) => m.name).join(", ")}`, "");
  if (goals.length) {
    lines.push("ZIELSTAND (Fortschritt der aktiven Ziele):");
    for (const g of goals.slice(0, 12)) lines.push(`- ${g.title}: ${pct(g.progress)} (Zeitraum ${g.period_start} bis ${g.period_end})`);
  }
  return { data: lines.join("\n"), people: w.items.length };
}

export async function start(uid: string, gid: string, week?: string) {
  const w = weekOf(week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? week : todayIn(TZ));
  if (!runLimit(`run:${uid}`)) throw new HttpError(429, "Zu viele Claude-Aktionen – bitte warte einen Moment.");
  await svc.canWrite(uid, gid);                                  // Ergebnis darf nur speichern, wer Daten bearbeiten darf – früh scheitern
  const av = await availability(uid, gid);
  if (!av.ok) throw bad(REASON[av.reason!]);
  if ([...jobs.values()].filter((j) => j.uid === uid && j.state === "running").length >= 2) throw new HttpError(429, "Es läuft schon eine Zusammenfassung von dir – warte, bis sie fertig ist.");
  const { data } = await buildData(uid, gid, w);                 // Lesen = Rechte-Check vor jedem Claude-Aufruf
  const [ch] = await sql`SELECT id FROM channels WHERE guild_id = ${gid} AND type = 'claude' ORDER BY position, created_at LIMIT 1`;
  const [fb] = ch ? [ch] : await sql`SELECT id FROM channels WHERE guild_id = ${gid} AND type <> 'category' ORDER BY position, created_at LIMIT 1`;
  if (!fb?.id) throw bad("Auf diesem Server gibt es keinen Kanal");
  if (!has((await channelPerms(uid, fb.id)).perms, P.VIEW_CHANNEL)) throw forbid();
  const job: Job = { id: id(), uid, gid, week: w, state: "running", createdAt: Date.now() };
  jobs.set(job.id, job);
  try { job.runId = await enqueueAbo({ channelId: fb.id, userId: uid, guildId: gid, instruction: buildPrompt({ action: ACTION, data, today: todayIn(TZ) }), isolated: true }); }
  catch (e) { jobs.delete(job.id); throw e; }
  watch(job);
  return view(job);
}

function watch(job: Job) {
  const t0 = Date.now();
  const tick = setInterval(() => {
    if (job.state !== "running") return clearInterval(tick);
    const r = job.runId ? runOwner(job.runId) : null;
    const settle = (msg: string) => { clearInterval(tick); job.state = "error"; job.error = msg; };
    if (!r) return settle("Claude hat kein Ergebnis geliefert. Versuch es noch einmal.");
    if (r.state === "queued" || r.state === "running") { if (Date.now() - t0 > RUN_TIMEOUT_MS) { cancelRun(r.id, job.uid, true).catch(() => {}); settle("Zeitüberschreitung – Claude hat zu lange gebraucht."); } return; }
    if (r.state === "cancelled") return settle("Abgebrochen.");
    if (r.state === "error") return settle(r.error || "Claude konnte die Aktion nicht ausführen.");
    clearInterval(tick);
    try { job.preview = parsePreview("text", extractJson(r.text)); job.state = "ready"; }
    catch (e) { job.state = "error"; job.error = e instanceof Error ? e.message : "Fehler"; }
  }, 600);
  tick.unref();
}

export const getJob = (uid: string, jid: string) => view(own(uid, jid));
/** Freigabe: gespeichert wird der (ggf. bearbeitete) Text – nie etwas anderes als die Vorschau-Daten dieses Auftrags. */
export async function apply(uid: string, jid: string, text?: string) {
  const j = own(uid, jid);
  if (!applyLimit(`apply:${uid}`)) throw new HttpError(429, "Zu viele Anfragen – bitte warte einen Moment.");
  if (j.state === "applied") throw new HttpError(409, "Schon gespeichert");
  if (j.state !== "ready" || !j.preview) throw bad("Das Ergebnis ist noch nicht bereit");
  const t = typeof text === "string" && text.trim() ? text : j.preview.text;
  const out = await svc.saveSummary(uid, j.gid, j.week, t);
  j.state = "applied";
  return { ...view(j), checkins: out };
}
export async function discard(uid: string, jid: string) {
  const j = own(uid, jid);
  if (j.state === "running" && j.runId) cancelRun(j.runId, uid, true).catch(() => {});
  jobs.delete(jid);
  return { ok: true };
}
