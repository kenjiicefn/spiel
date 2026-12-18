/** Ziele & Meilensteine: Datenzugriff und Rechte – gemeinsam genutzt von REST-Routen und Claude-Werkzeugen. */
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { P, has } from "../../lib/perms.js";
import { guildPerms, forbid, notFound, bad } from "../../lib/access.js";
import { emitToGuild } from "../../lib/realtime.js";
import { findTask } from "../work/service.js";
import { makeCtx, runMetrics, type Ctx } from "../reports/service.js";
import { resolveRange, todayIn, type MetricResult } from "../reports/logic.js";
import { KR_METRICS, KR_METRIC_BY_ID, type KrMetric } from "./metrics.js";
import {
  MAX_KRS, TZ, addDays, addMonths, checkPeriod, checkWeek, cumulative, elapsedFraction, goalInput, goalPatch, goalProgress, isPeriodStart, krFraction, milestoneInput, milestonePatch, milestoneState,
  normalizeKr, paceOf, periodEnd, periodStart, revenueMath, revenueTargetInput, stepPeriod, weekOf, checkinInput, type KrInput, type RevKind,
} from "./logic.js";

// ------------------------------------------------------------------ Rechte
/** Lesen: jedes Mitglied. */
export async function canRead(uid: string, gid: string) {
  const p = await guildPerms(uid, gid);
  if (!has(p, P.VIEW_CHANNEL)) throw forbid();
  return p;
}
/** Schreiben (Ziele, Key Results, Meilensteine): wie Aufgaben/CRM – Recht „Daten bearbeiten“. */
export async function canWrite(uid: string, gid: string) {
  const p = await canRead(uid, gid);
  if (!has(p, P.MANAGE_DATA)) throw forbid("Dafür fehlt dir das Recht, Daten zu bearbeiten");
  return p;
}
/** Verwalten (Ziele löschen, Umsatzziele festlegen): Recht „Server verwalten“. */
export async function canManage(uid: string, gid: string) {
  const p = await canRead(uid, gid);
  if (!has(p, P.MANAGE_GUILD)) throw forbid("Dafür brauchst du das Recht, den Server zu verwalten");
  return p;
}
export const changed = (gid: string, extra: Record<string, unknown> = {}) => emitToGuild(gid, "hub:update", { guildId: gid, module: "goals", ...extra });
const today = () => todayIn(TZ);
const num = (x: unknown) => Number(x ?? 0);
const ymd = (col: ReturnType<typeof sql>) => sql`to_char(${col}, 'YYYY-MM-DD')`;

async function memberIds(gid: string, ids: string[]): Promise<void> {
  const uniq = [...new Set(ids)];
  if (!uniq.length) return;
  const rows = await sql`SELECT user_id FROM members WHERE guild_id = ${gid} AND user_id IN ${sql(uniq)}`;
  if (rows.length !== uniq.length) throw bad("Eine verantwortliche Person ist kein Mitglied dieses Servers");
}

// ------------------------------------------------------------------ Kennzahlen (Metrik-Katalog)
export function catalog() { return KR_METRICS.map((m) => ({ id: m.id, label: m.label, description: m.description, unit: m.unit, mode: m.mode, group: m.group })); }

interface Resolved { value: number | null; error?: string }
/** Wert einer Kennzahl für einen Zeitraum – ausschließlich über die Berichte (gleiche Rechte, gleiche Rundung wie dort). */
async function metricValues(ctx: Ctx, wants: { metric: KrMetric; from: string; to: string }[]): Promise<Map<string, Resolved>> {
  const out = new Map<string, Resolved>();
  const key = (m: KrMetric, from: string, to: string) => `${m.id}|${m.mode === "period" ? from : ""}|${m.mode === "period" ? to : ""}`;
  const groups = new Map<string, { from: string; to: string; ids: Set<string> }>();
  for (const w of wants) {
    if (w.metric.report == null) continue;
    const g = w.metric.mode === "period" ? `${w.from}|${w.to}` : "snap";
    const e = groups.get(g) ?? { from: w.from, to: w.to, ids: new Set<string>() };
    e.ids.add(w.metric.report); groups.set(g, e);
  }
  const byReport = new Map<string, Record<string, MetricResult | any>>();
  for (const [g, e] of groups) {
    try {
      const range = g === "snap" ? resolveRange("30d") : resolveRange("custom", { from: e.from, to: e.to });
      byReport.set(g, await runMetrics(ctx, [...e.ids], range));
    } catch (err) { byReport.set(g, Object.fromEntries([...e.ids].map((r) => [r, { error: (err as Error).message }]))); }
  }
  let customers: number | null = null;
  for (const w of wants) {
    const k = key(w.metric, w.from, w.to);
    if (out.has(k)) continue;
    if (w.metric.report == null) {
      // Kundenzahl: gibt es in den Berichten nicht – einfache Zählung der CRM-Firmen
      customers ??= num((await sql`SELECT count(*)::int AS n FROM crm_companies WHERE guild_id = ${ctx.gid}`)[0].n);
      out.set(k, { value: customers }); continue;
    }
    const r = byReport.get(w.metric.mode === "period" ? `${w.from}|${w.to}` : "snap")?.[w.metric.report];
    out.set(k, r && "total" in r ? { value: r.total } : { value: null, error: (r && "error" in r ? r.error : null) ?? "Konnte nicht berechnet werden" });
  }
  return out;
}

// ------------------------------------------------------------------ Ziele
interface KrRow { id: string; goal_id: string; title: string; unit: string; unit_label: string; start_value: number; target_value: number; current_value: number; source: string | null; position: number; updated_at: Date }
interface GoalRow { id: string; guild_id: string; title: string; description: string; period_start: string; period_end: string; status: string; position: number; created_by: string | null; created_at: Date; updated_at: Date }

async function loadGoals(uid: string, gid: string, where: ReturnType<typeof sql>) {
  const goals = await sql<GoalRow[]>`SELECT id, guild_id, title, description, ${ymd(sql`period_start`)} AS period_start, ${ymd(sql`period_end`)} AS period_end, status, position, created_by, created_at, updated_at
    FROM goals WHERE guild_id = ${gid} ${where} ORDER BY (status = 'active') DESC, period_end, position, created_at LIMIT 300`;
  if (!goals.length) return [];
  const ids = goals.map((g) => g.id);
  const owners = await sql`SELECT o.goal_id, u.id, u.display_name AS name, u.avatar_url FROM goal_owners o JOIN users u ON u.id = o.user_id WHERE o.goal_id IN ${sql(ids)} ORDER BY u.display_name`;
  const krs = await sql<KrRow[]>`SELECT id, goal_id, title, unit, unit_label, start_value, target_value, current_value, source, position, updated_at FROM goal_key_results WHERE goal_id IN ${sql(ids)} ORDER BY position, created_at`;
  const miles = await sql`SELECT goal_id, count(*)::int AS total, count(*) FILTER (WHERE status = 'done')::int AS done FROM goal_milestones WHERE goal_id IN ${sql(ids)} GROUP BY goal_id`;

  const ctx = await makeCtx(uid, gid);
  const goalById = new Map(goals.map((g) => [g.id, g]));
  const vals = await metricValues(ctx, krs.filter((k) => k.source && KR_METRIC_BY_ID.has(k.source)).map((k) => ({ metric: KR_METRIC_BY_ID.get(k.source!)!, from: goalById.get(k.goal_id)!.period_start, to: goalById.get(k.goal_id)!.period_end })));
  const t = today();
  return goals.map((g) => {
    const list = krs.filter((k) => k.goal_id === g.id).map((k) => {
      const m = k.source ? KR_METRIC_BY_ID.get(k.source) : null;
      let value = Number(k.current_value), error: string | undefined;
      if (m) { const r = vals.get(`${m.id}|${m.mode === "period" ? g.period_start : ""}|${m.mode === "period" ? g.period_end : ""}`); if (r?.value != null) value = r.value; else { error = r?.error ?? "Konnte nicht berechnet werden"; } }
      const fraction = krFraction(Number(k.start_value), Number(k.target_value), value);
      return {
        id: k.id, title: k.title, unit: k.unit, unit_label: k.unit_label, start_value: Number(k.start_value), target_value: Number(k.target_value), value, source: k.source,
        auto: !!m, mode: m?.mode ?? null, source_label: m?.label ?? null, fraction, error, updated_at: k.updated_at,
      };
    });
    const progress = goalProgress(list.filter((k) => !k.error).map((k) => k.fraction));
    const ms = miles.find((x) => x.goal_id === g.id);
    return {
      id: g.id, title: g.title, description: g.description, period_start: g.period_start, period_end: g.period_end, status: g.status,
      owners: owners.filter((o) => o.goal_id === g.id).map((o) => ({ id: o.id, name: o.name, avatar_url: o.avatar_url })),
      key_results: list, progress, elapsed: elapsedFraction(g.period_start, g.period_end, t),
      pace: g.status === "achieved" ? "achieved" : g.status === "dropped" ? "dropped" : paceOf(progress, g.period_start, g.period_end, t),
      milestones: { total: ms?.total ?? 0, done: ms?.done ?? 0 }, created_at: g.created_at, updated_at: g.updated_at,
    };
  });
}

export async function listGoals(uid: string, gid: string, o: { status?: string } = {}) {
  await canRead(uid, gid);
  return loadGoals(uid, gid, o.status && ["active", "achieved", "dropped"].includes(o.status) ? sql`AND status = ${o.status}` : sql``);
}
export async function getGoal(uid: string, gid: string, goalId: string) {
  await canRead(uid, gid);
  const [g] = await loadGoals(uid, gid, sql`AND id = ${goalId}`);
  if (!g) throw notFound("Ziel nicht gefunden");
  return g;
}

const KR_COLS = (gid: string, goalId: string, k: ReturnType<typeof normalizeKr>, pos: number, kid: string) => ({
  id: kid, goal_id: goalId, guild_id: gid, title: k.title, unit: k.unit, unit_label: k.unit_label, start_value: k.start_value, target_value: k.target_value,
  current_value: k.current_value ?? 0, source: k.source, position: pos,
});

/** Key Results eines Ziels abgleichen: mit id → ändern, ohne id → neu, fehlende → löschen. Manuelle Werte bleiben, wenn nicht mitgeschickt. */
async function syncKrs(tx: any, gid: string, goalId: string, list: KrInput[]) {
  if (list.length > MAX_KRS) throw bad(`Höchstens ${MAX_KRS} Key Results je Ziel`);
  const norm = list.map((k) => { try { return normalizeKr(k); } catch (e) { throw bad((e as Error).message); } });
  const existing = await tx`SELECT id FROM goal_key_results WHERE goal_id = ${goalId}`;
  const have = new Set<string>(existing.map((r: any) => r.id as string));
  const keep = new Set(norm.filter((k) => k.id && have.has(k.id)).map((k) => k.id!));
  const drop = [...have].filter((x) => !keep.has(x));
  if (drop.length) await tx`DELETE FROM goal_key_results WHERE goal_id = ${goalId} AND id IN ${tx(drop)}`;
  for (const [i, k] of norm.entries()) {
    if (k.id && have.has(k.id)) {
      await tx`UPDATE goal_key_results SET title = ${k.title}, unit = ${k.unit}, unit_label = ${k.unit_label}, start_value = ${k.start_value}, target_value = ${k.target_value},
        current_value = ${k.current_value ?? tx`current_value`}, source = ${k.source}, position = ${i}, updated_at = now() WHERE id = ${k.id} AND goal_id = ${goalId}`;
    } else {
      await tx`INSERT INTO goal_key_results ${tx(KR_COLS(gid, goalId, k, i, id()))}`;
    }
  }
}

export async function createGoal(uid: string, gid: string, body: unknown) {
  await canWrite(uid, gid);
  const b = goalInput.parse(body);
  try { checkPeriod(b.period_start, b.period_end); } catch (e) { throw bad((e as Error).message); }
  const owners = b.owner_ids.length ? b.owner_ids : [uid];
  await memberIds(gid, owners);
  const gidNew = id();
  await sql.begin(async (tx: any) => {
    const [{ n }] = await tx`SELECT coalesce(max(position), -1) + 1 AS n FROM goals WHERE guild_id = ${gid}`;
    await tx`INSERT INTO goals (id, guild_id, title, description, period_start, period_end, status, position, created_by)
      VALUES (${gidNew}, ${gid}, ${b.title}, ${b.description}, ${b.period_start}::date, ${b.period_end}::date, ${b.status}, ${n}, ${uid})`;
    for (const o of new Set(owners)) await tx`INSERT INTO goal_owners (goal_id, user_id) VALUES (${gidNew}, ${o})`;
    if (b.key_results?.length) await syncKrs(tx, gid, gidNew, b.key_results);
  });
  changed(gid);
  return getGoal(uid, gid, gidNew);
}

export async function updateGoal(uid: string, gid: string, goalId: string, body: unknown) {
  await canWrite(uid, gid);
  const b = goalPatch.parse(body);
  const [g] = await sql`SELECT id, ${ymd(sql`period_start`)} AS ps, ${ymd(sql`period_end`)} AS pe FROM goals WHERE id = ${goalId} AND guild_id = ${gid}`;
  if (!g) throw notFound("Ziel nicht gefunden");
  const ps = b.period_start ?? g.ps, pe = b.period_end ?? g.pe;
  try { checkPeriod(ps, pe); } catch (e) { throw bad((e as Error).message); }
  if (b.owner_ids) { if (!b.owner_ids.length) throw bad("Mindestens eine verantwortliche Person"); await memberIds(gid, b.owner_ids); }
  await sql.begin(async (tx: any) => {
    await tx`UPDATE goals SET title = coalesce(${b.title ?? null}, title), description = coalesce(${b.description ?? null}, description), period_start = ${ps}::date, period_end = ${pe}::date,
      status = coalesce(${b.status ?? null}, status), updated_at = now() WHERE id = ${goalId}`;
    if (b.owner_ids) {
      await tx`DELETE FROM goal_owners WHERE goal_id = ${goalId}`;
      for (const o of new Set(b.owner_ids)) await tx`INSERT INTO goal_owners (goal_id, user_id) VALUES (${goalId}, ${o})`;
    }
    if (b.key_results) await syncKrs(tx, gid, goalId, b.key_results);
  });
  changed(gid);
  return getGoal(uid, gid, goalId);
}

export async function deleteGoal(uid: string, gid: string, goalId: string) {
  await canManage(uid, gid);
  const r = await sql`DELETE FROM goals WHERE id = ${goalId} AND guild_id = ${gid} RETURNING id`;
  if (!r.length) throw notFound("Ziel nicht gefunden");
  changed(gid);
  return { ok: true };
}

/** Manuellen Wert eines Key Results setzen (mit Verlauf). Automatische Key Results haben keinen manuellen Wert. */
export async function setKrValue(uid: string, gid: string, krId: string, body: { value: number; note?: string }) {
  await canWrite(uid, gid);
  const value = Number(body.value);
  if (!Number.isFinite(value) || Math.abs(value) > 1e12) throw bad("Ungültiger Wert");
  const [k] = await sql`SELECT id, source, goal_id FROM goal_key_results WHERE id = ${krId} AND guild_id = ${gid}`;
  if (!k) throw notFound("Key Result nicht gefunden");
  if (k.source) throw bad("Dieses Key Result wird automatisch berechnet");
  await sql.begin(async (tx: any) => {
    await tx`UPDATE goal_key_results SET current_value = ${value}, updated_at = now() WHERE id = ${krId}`;
    await tx`INSERT INTO goal_kr_updates (id, kr_id, value, note, by_user) VALUES (${id()}, ${krId}, ${value}, ${String(body.note ?? "").slice(0, 300)}, ${uid})`;
    await tx`UPDATE goals SET updated_at = now() WHERE id = ${k.goal_id}`;
  });
  changed(gid);
  return getGoal(uid, gid, k.goal_id);
}
export async function krHistory(uid: string, gid: string, krId: string) {
  await canRead(uid, gid);
  const [k] = await sql`SELECT id FROM goal_key_results WHERE id = ${krId} AND guild_id = ${gid}`;
  if (!k) throw notFound("Key Result nicht gefunden");
  return sql`SELECT u.id, u.value, u.note, u.at, us.display_name AS by_name FROM goal_kr_updates u LEFT JOIN users us ON us.id = u.by_user WHERE u.kr_id = ${krId} ORDER BY u.at DESC LIMIT 50`;
}

// ------------------------------------------------------------------ Meilensteine
async function milestoneRows(gid: string, where: ReturnType<typeof sql>) {
  const rows = await sql`SELECT m.id, m.goal_id, m.title, m.description, ${ymd(sql`m.due_date`)} AS due_date, m.status, m.completed_at, m.created_at, g.title AS goal_title
    FROM goal_milestones m LEFT JOIN goals g ON g.id = m.goal_id WHERE m.guild_id = ${gid} ${where} ORDER BY m.due_date, m.created_at LIMIT 500`;
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const tasks = await sql`SELECT mt.milestone_id, t.id, t.number, t.title, t.status, ${ymd(sql`t.due_date`)} AS due_date, t.assignee_id, u.display_name AS assignee_name,
      (SELECT prefix FROM task_counters c WHERE c.guild_id = t.guild_id) AS prefix
    FROM goal_milestone_tasks mt JOIN tasks t ON t.id = mt.task_id LEFT JOIN users u ON u.id = t.assignee_id WHERE mt.milestone_id IN ${sql(ids)} ORDER BY t.number`;
  const t0 = today();
  return rows.map((r) => {
    const ts = tasks.filter((t) => t.milestone_id === r.id).map((t) => ({ id: t.id, key: `${t.prefix ?? "NX"}-${t.number}`, title: t.title, status: t.status, due_date: t.due_date, assignee_id: t.assignee_id, assignee_name: t.assignee_name }));
    return {
      id: r.id, goal_id: r.goal_id, goal_title: r.goal_title, title: r.title, description: r.description, due_date: r.due_date, status: r.status, completed_at: r.completed_at,
      state: milestoneState(r.status, r.due_date, t0), tasks: ts, tasks_done: ts.filter((t) => t.status === "done").length,
    };
  });
}
export async function listMilestones(uid: string, gid: string, o: { goal_id?: string } = {}) {
  await canRead(uid, gid);
  return milestoneRows(gid, o.goal_id ? sql`AND m.goal_id = ${o.goal_id}` : sql``);
}
async function getMilestone(gid: string, mid: string) {
  const [m] = await milestoneRows(gid, sql`AND m.id = ${mid}`);
  if (!m) throw notFound("Meilenstein nicht gefunden");
  return m;
}
async function checkGoalLink(gid: string, goalId: string | null | undefined) {
  if (!goalId) return;
  const [g] = await sql`SELECT 1 FROM goals WHERE id = ${goalId} AND guild_id = ${gid}`;
  if (!g) throw bad("Das verknüpfte Ziel gehört nicht zu diesem Server");
}
async function resolveTaskIds(gid: string, refs: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const r of [...new Set(refs)]) { try { out.push((await findTask(gid, r)).id); } catch { throw bad(`Aufgabe „${r}“ nicht gefunden`); } }
  return out;
}
export async function createMilestone(uid: string, gid: string, body: unknown) {
  await canWrite(uid, gid);
  const b = milestoneInput.parse(body);
  await checkGoalLink(gid, b.goal_id);
  const tasks = b.task_ids?.length ? await resolveTaskIds(gid, b.task_ids) : [];
  const mid = id();
  await sql.begin(async (tx: any) => {
    await tx`INSERT INTO goal_milestones (id, guild_id, goal_id, title, description, due_date, status, completed_at, created_by)
      VALUES (${mid}, ${gid}, ${b.goal_id ?? null}, ${b.title}, ${b.description}, ${b.due_date}::date, ${b.status}, ${b.status === "done" ? new Date() : null}, ${uid})`;
    for (const t of tasks) await tx`INSERT INTO goal_milestone_tasks (milestone_id, task_id) VALUES (${mid}, ${t})`;
  });
  changed(gid);
  return getMilestone(gid, mid);
}
export async function updateMilestone(uid: string, gid: string, mid: string, body: unknown) {
  await canWrite(uid, gid);
  const b = milestonePatch.parse(body);
  const [cur] = await sql`SELECT status FROM goal_milestones WHERE id = ${mid} AND guild_id = ${gid}`;
  if (!cur) throw notFound("Meilenstein nicht gefunden");
  if (b.goal_id !== undefined) await checkGoalLink(gid, b.goal_id);
  const tasks = b.task_ids ? await resolveTaskIds(gid, b.task_ids) : null;
  await sql.begin(async (tx: any) => {
    await tx`UPDATE goal_milestones SET title = coalesce(${b.title ?? null}, title), description = coalesce(${b.description ?? null}, description),
      due_date = coalesce(${b.due_date ?? null}::date, due_date), status = coalesce(${b.status ?? null}, status),
      goal_id = ${b.goal_id === undefined ? tx`goal_id` : b.goal_id}, updated_at = now(),
      completed_at = CASE WHEN ${b.status ?? cur.status} = 'done' THEN coalesce(completed_at, now()) ELSE NULL END WHERE id = ${mid}`;
    if (tasks) {
      await tx`DELETE FROM goal_milestone_tasks WHERE milestone_id = ${mid}`;
      for (const t of tasks) await tx`INSERT INTO goal_milestone_tasks (milestone_id, task_id) VALUES (${mid}, ${t})`;
    }
  });
  changed(gid);
  return getMilestone(gid, mid);
}
export async function deleteMilestone(uid: string, gid: string, mid: string) {
  await canWrite(uid, gid);
  const r = await sql`DELETE FROM goal_milestones WHERE id = ${mid} AND guild_id = ${gid} RETURNING id`;
  if (!r.length) throw notFound("Meilenstein nicht gefunden");
  changed(gid);
  return { ok: true };
}

// ------------------------------------------------------------------ Umsatz-Tracker
export async function revenueTargets(gid: string) {
  return (await sql`SELECT kind, ${ymd(sql`period_start`)} AS start, target_cents FROM goal_revenue_targets WHERE guild_id = ${gid}`).map((r) => ({ kind: r.kind as RevKind, start: r.start as string, target_cents: num(r.target_cents) }));
}
export async function setRevenueTarget(uid: string, gid: string, body: unknown) {
  await canManage(uid, gid);
  const b = revenueTargetInput.parse(body);
  if (!isPeriodStart(b.kind, b.start)) throw bad(b.kind === "month" ? "Der Monat muss mit dem 1. beginnen" : "Das Quartal muss am 1. Januar, April, Juli oder Oktober beginnen");
  if (b.target_cents == null) await sql`DELETE FROM goal_revenue_targets WHERE guild_id = ${gid} AND kind = ${b.kind} AND period_start = ${b.start}::date`;
  else await sql`INSERT INTO goal_revenue_targets (guild_id, kind, period_start, target_cents, updated_by) VALUES (${gid}, ${b.kind}, ${b.start}::date, ${b.target_cents}, ${uid})
    ON CONFLICT (guild_id, kind, period_start) DO UPDATE SET target_cents = EXCLUDED.target_cents, updated_by = EXCLUDED.updated_by, updated_at = now()`;
  changed(gid);
  return revenue(uid, gid, { kind: b.kind, start: b.start });
}

/** Tageswerte des bezahlten Umsatzes (netto) über die Berichte: je Monat eine Abfrage, damit die Auflösung „Tag“ bleibt. */
async function revenueDays(ctx: Ctx, start: string, end: string): Promise<{ day: string; cents: number }[]> {
  const out: { day: string; cents: number }[] = [];
  for (let ms = start.slice(0, 8) + "01"; ms <= end; ms = stepPeriod("month", ms, 1)) {
    const from = ms < start ? start : ms, mEnd = periodEnd("month", ms), to = mEnd > end ? end : mEnd;
    const r = (await runMetrics(ctx, ["revenue"], resolveRange("custom", { from, to })))["revenue"] as MetricResult | { error: string };
    if (!r || !("series" in r) || !r.series) throw bad("Der Umsatz konnte nicht berechnet werden");
    for (const p of r.series) out.push({ day: p.key, cents: p.value });
  }
  return out;
}

/** Umsatz-Tracker für einen Monat oder ein Quartal: Ist, Ziel, laufende Summe, lineare Hochrechnung. */
export async function revenue(uid: string, gid: string, o: { kind?: string; start?: string } = {}) {
  await canRead(uid, gid);
  const ctx = await makeCtx(uid, gid);
  const t = today();
  const kind: RevKind = o.kind === "month" ? "month" : "quarter";
  const start = o.start && isPeriodStart(kind, o.start) ? o.start : periodStart(kind, t);
  const end = periodEnd(kind, start);
  const targets = await revenueTargets(gid);
  const tgt = (k: RevKind, s: string) => targets.find((x) => x.kind === k && x.start === s)?.target_cents ?? null;
  const days = await revenueDays(ctx, start, end);
  const actual = days.reduce((a, d) => a + d.cents, 0);
  // Monate des Zeitraums (bei Quartal: drei) mit Ziel und Ist
  const monthStarts = kind === "month" ? [start] : [0, 1, 2].map((i) => addMonths(start, i));
  const months = monthStarts.map((ms) => {
    const me = periodEnd("month", ms);
    const cents = days.filter((d) => d.day >= ms && d.day <= me).reduce((a, d) => a + d.cents, 0);
    const mt = tgt("month", ms);
    return { start: ms, end: me, target_cents: mt, actual_cents: cents, math: revenueMath({ start: ms, end: me, today: t, actualCents: cents, targetCents: mt }) };
  });
  const explicit = tgt(kind, start);
  const monthSum = kind === "quarter" && months.some((m) => m.target_cents != null) ? months.reduce((a, m) => a + (m.target_cents ?? 0), 0) : null;
  const target = explicit ?? monthSum;
  const math = revenueMath({ start, end, today: t, actualCents: actual, targetCents: target });
  return {
    kind, start, end, today: t, prev_start: stepPeriod(kind, start, -1), next_start: stepPeriod(kind, start, 1), current_start: periodStart(kind, t),
    target_cents: target, target_source: explicit != null ? "own" : monthSum != null ? "months" : null, actual_cents: actual, math,
    daily: cumulative(days, t < end ? t : end), months,
    method: "Ist = bezahlte Rechnungen (netto) nach Zahlungsdatum. Hochrechnung = Ist ÷ vergangene Tage × Tage des Zeitraums; sie setzt das bisherige Tempo fort und ist keine Prognose.",
  };
}

// ------------------------------------------------------------------ Wochen-Check-ins
export const currentWeek = () => weekOf(today());
export async function checkinWeek(uid: string, gid: string, week?: string) {
  await canRead(uid, gid);
  const t = today(), cur = weekOf(t);
  const w = week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? weekOf(week) : cur;
  const items = await sql`SELECT c.id, c.user_id, c.went_well, c.stuck, c.focus, c.updated_at, u.display_name AS name, u.avatar_url
    FROM goal_checkins c JOIN users u ON u.id = c.user_id WHERE c.guild_id = ${gid} AND c.week_start = ${w}::date ORDER BY c.updated_at`;
  const members = await sql`SELECT u.id, u.display_name AS name, u.avatar_url FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${gid} AND NOT u.is_bot ORDER BY u.display_name`;
  const done = new Set(items.map((i) => i.user_id));
  const [sum] = await sql`SELECT s.text, s.created_at, u.display_name AS by_name FROM goal_checkin_summaries s LEFT JOIN users u ON u.id = s.created_by WHERE s.guild_id = ${gid} AND s.week_start = ${w}::date`;
  return {
    week_start: w, week_end: addDays(w, 6), prev_week: addDays(w, -7), next_week: w < cur ? addDays(w, 7) : null, is_current: w === cur, current_week: cur,
    items: items.map((i) => ({ id: i.id, user: { id: i.user_id, name: i.name, avatar_url: i.avatar_url }, went_well: i.went_well, stuck: i.stuck, focus: i.focus, updated_at: i.updated_at, mine: i.user_id === uid })),
    missing: members.filter((m) => !done.has(m.id)).map((m) => ({ id: m.id, name: m.name, avatar_url: m.avatar_url })),
    summary: sum ? { text: sum.text as string, at: sum.created_at, by: sum.by_name as string | null } : null,
  };
}
/** Eigener Check-in (jedes Mitglied darf für sich schreiben; fremde Check-ins ändert niemand). */
export async function saveCheckin(uid: string, gid: string, body: unknown) {
  await canRead(uid, gid);
  const b = checkinInput.parse(body);
  const w = b.week_start ?? currentWeek();
  try { checkWeek(w, today()); } catch (e) { throw bad((e as Error).message); }
  await sql`INSERT INTO goal_checkins (id, guild_id, user_id, week_start, went_well, stuck, focus) VALUES (${id()}, ${gid}, ${uid}, ${w}::date, ${b.went_well}, ${b.stuck}, ${b.focus})
    ON CONFLICT (guild_id, user_id, week_start) DO UPDATE SET went_well = EXCLUDED.went_well, stuck = EXCLUDED.stuck, focus = EXCLUDED.focus, updated_at = now()`;
  changed(gid, { kind: "checkin" });
  return checkinWeek(uid, gid, w);
}
export async function deleteCheckin(uid: string, gid: string, week: string) {
  await canRead(uid, gid);
  await sql`DELETE FROM goal_checkins WHERE guild_id = ${gid} AND user_id = ${uid} AND week_start = ${weekOf(week)}::date`;
  changed(gid, { kind: "checkin" });
  return checkinWeek(uid, gid, week);
}
export async function saveSummary(uid: string, gid: string, week: string, text: string) {
  await canWrite(uid, gid);
  const w = weekOf(week), tx = String(text ?? "").trim().slice(0, 12000);
  if (!tx) throw bad("Leerer Text");
  await sql`INSERT INTO goal_checkin_summaries (guild_id, week_start, text, created_by) VALUES (${gid}, ${w}::date, ${tx}, ${uid})
    ON CONFLICT (guild_id, week_start) DO UPDATE SET text = EXCLUDED.text, created_by = EXCLUDED.created_by, created_at = now()`;
  changed(gid, { kind: "checkin" });
  return checkinWeek(uid, gid, w);
}

// ------------------------------------------------------------------ Überblick (Claude-Werkzeug „goals_overview“)
export async function overview(uid: string, gid: string) {
  const goals = await listGoals(uid, gid, { status: "active" });
  const miles = (await listMilestones(uid, gid)).filter((m) => m.status !== "done");
  const progress = goalProgress(goals.map((g) => g.progress).filter((p): p is number => p != null));
  return { active_goals: goals.length, average_progress: progress, behind: goals.filter((g) => g.pace === "behind").map((g) => g.title), open_milestones: miles.length, overdue_milestones: miles.filter((m) => m.state === "overdue").map((m) => m.title), next_milestone: miles[0] ? { title: miles[0].title, due_date: miles[0].due_date } : null };
}
