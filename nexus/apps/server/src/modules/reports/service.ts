/** Aggregierende Abfragen der Berichte. Jede Kennzahl wird mit den Rechten der anfragenden Person berechnet (Rechteprüfung in `makeCtx`/`allowed`). */
import { sql } from "../../lib/db.js";
import { guildCtx, forbid } from "../../lib/access.js";
import { computePermissions, P, has } from "../../lib/perms.js";
import { OPEN_STATUSES, STATUS_LABEL } from "../work/logic.js";
import { DEFAULT_STAGES } from "../crm/plus.js";
import { weightedCents } from "../crm/calc.js";
import {
  METRIC_BY_ID, TZ, bucketKeys, fillSeries, pctChange, spanInstants, todayIn,
  type Denied, type MetricResult, type Range, type Row, type Span,
} from "./logic.js";

export interface Ctx { uid: string; gid: string; perms: number; admin: boolean }
export async function makeCtx(uid: string, gid: string): Promise<Ctx> {
  const c = await guildCtx(uid, gid);
  const perms = computePermissions({ userId: uid, ownerId: c.guild.owner_id, everyoneRoleId: c.everyone.id, everyonePerms: c.everyone.permissions, memberRoles: c.roles, timedOut: false });
  if (!has(perms, P.VIEW_CHANNEL)) throw forbid();
  return { uid, gid, perms, admin: has(perms, P.MANAGE_GUILD) };
}

const LIMIT_ROWS = 50;

// ------------------------------------------------------------------ Hilfen
/** Kanäle des Servers, die diese Person sehen darf (Überschreibungen je Kanal, Threads erben vom Elternkanal). */
export async function visibleChannels(ctx: Ctx): Promise<string[]> {
  const c = await guildCtx(ctx.uid, ctx.gid);
  const chans = await sql`SELECT id, type, parent_id FROM channels WHERE guild_id = ${ctx.gid} AND type <> 'category'`;
  const ovs = await sql`SELECT o.channel_id, o.target_id, o.allow, o.deny FROM channel_overrides o JOIN channels ch ON ch.id = o.channel_id WHERE ch.guild_id = ${ctx.gid}`;
  const by = new Map<string, { target_id: string; allow: number; deny: number }[]>();
  for (const o of ovs) { const a = by.get(o.channel_id) ?? []; a.push({ target_id: o.target_id, allow: Number(o.allow), deny: Number(o.deny) }); by.set(o.channel_id, a); }
  const out: string[] = [];
  for (const ch of chans) {
    const src = ch.type === "thread" && ch.parent_id ? ch.parent_id : ch.id;
    const perms = computePermissions({
      userId: ctx.uid, ownerId: c.guild.owner_id, everyoneRoleId: c.everyone.id, everyonePerms: c.everyone.permissions,
      memberRoles: c.roles, overrides: by.get(src) ?? [], timedOut: c.timedOut,
    });
    if (has(perms, P.VIEW_CHANNEL)) out.push(ch.id);
  }
  return out;
}

type Bucket = { b: string; v: number };
type Win = { from: Date; to: Date };
const num = (x: unknown) => Number(x ?? 0);
const timeScope = (ctx: Ctx) => (ctx.admin ? sql`` : sql`AND t.user_id = ${ctx.uid}`);
const MIN = sql`extract(epoch FROM (coalesce(t.end_at, now()) - t.start_at)) / 60.0`;
const bucketOf = (grain: string, col: any) => sql`to_char(date_trunc(${grain}, ${col} AT TIME ZONE ${TZ}), 'YYYY-MM-DD')`;

type SeriesFn = (ctx: Ctx, w: Win, grain: string) => Promise<Bucket[]>;
const rowsToBuckets = (rows: readonly any[]): Bucket[] => rows.map((r) => ({ b: r.b as string, v: num(r.v) }));
const SERIES: Record<string, SeriesFn> = {
  revenue: async (c, w, g) => rowsToBuckets(await sql`SELECT ${bucketOf(g, sql`d.paid_at`)} AS b, coalesce(sum(d.net_cents), 0) AS v FROM biz_documents d
    WHERE d.guild_id = ${c.gid} AND d.kind = 'invoice' AND d.status = 'paid' AND d.paid_at >= ${w.from} AND d.paid_at < ${w.to} GROUP BY 1`),
  deals_won_value: async (c, w, g) => rowsToBuckets(await sql`SELECT ${bucketOf(g, sql`d.won_at`)} AS b, coalesce(sum(d.value_cents), 0) AS v FROM crm_deals d
    WHERE d.guild_id = ${c.gid} AND d.stage = 'gewonnen' AND d.won_at >= ${w.from} AND d.won_at < ${w.to} GROUP BY 1`),
  deals_won: async (c, w, g) => rowsToBuckets(await sql`SELECT ${bucketOf(g, sql`d.won_at`)} AS b, count(*) AS v FROM crm_deals d
    WHERE d.guild_id = ${c.gid} AND d.stage = 'gewonnen' AND d.won_at >= ${w.from} AND d.won_at < ${w.to} GROUP BY 1`),
  tasks_done: async (c, w, g) => rowsToBuckets(await sql`SELECT ${bucketOf(g, sql`t.completed_at`)} AS b, count(*) AS v FROM tasks t
    WHERE t.guild_id = ${c.gid} AND t.status = 'done' AND t.completed_at >= ${w.from} AND t.completed_at < ${w.to} GROUP BY 1`),
  tasks_created: async (c, w, g) => rowsToBuckets(await sql`SELECT ${bucketOf(g, sql`t.created_at`)} AS b, count(*) AS v FROM tasks t
    WHERE t.guild_id = ${c.gid} AND t.created_at >= ${w.from} AND t.created_at < ${w.to} GROUP BY 1`),
  time_minutes: async (c, w, g) => rowsToBuckets(await sql`SELECT ${bucketOf(g, sql`t.start_at`)} AS b, coalesce(sum(${MIN}), 0) AS v FROM time_entries t
    WHERE t.guild_id = ${c.gid} ${timeScope(c)} AND t.start_at >= ${w.from} AND t.start_at < ${w.to} GROUP BY 1`),
  social_published: async (c, w, g) => rowsToBuckets(await sql`SELECT ${bucketOf(g, sql`p.published_at`)} AS b, count(*) AS v FROM social_posts p
    WHERE p.guild_id = ${c.gid} AND p.published_at >= ${w.from} AND p.published_at < ${w.to} GROUP BY 1`),
  chat_messages: async (c, w, g) => {
    const ch = await visibleChannels(c);
    if (!ch.length) return [];
    return rowsToBuckets(await sql`SELECT ${bucketOf(g, sql`m.created_at`)} AS b, count(*) AS v FROM messages m
      WHERE m.channel_id IN ${sql(ch)} AND m.created_at >= ${w.from} AND m.created_at < ${w.to} AND m.author_id <> 'claude' GROUP BY 1`);
  },
};

const company = sql`coalesce(c.name, nullif(d.recipient->>'name', ''), 'Ohne Kunde')`;
type BreakFn = (ctx: Ctx, w: Win) => Promise<Row[]>;
const toRows = (rows: readonly any[]): Row[] => rows.map((r) => ({ key: String(r.k ?? r.label), label: String(r.label), value: num(r.v), ...(r.x != null ? { extra: num(r.x) } : {}) }));
const BREAK: Record<string, BreakFn> = {
  revenue_by_customer: async (c, w) => toRows(await sql`SELECT coalesce(d.company_id, 'none') AS k, ${company} AS label, sum(d.net_cents) AS v FROM biz_documents d LEFT JOIN crm_companies c ON c.id = d.company_id
    WHERE d.guild_id = ${c.gid} AND d.kind = 'invoice' AND d.status = 'paid' AND d.paid_at >= ${w.from} AND d.paid_at < ${w.to} GROUP BY 1, 2 HAVING sum(d.net_cents) <> 0 ORDER BY v DESC LIMIT 500`),
  outstanding_by_customer: async (c) => toRows(await sql`SELECT coalesce(d.company_id, 'none') AS k, ${company} AS label, sum(d.gross_cents - d.paid_cents) AS v,
      coalesce(sum(d.gross_cents - d.paid_cents) FILTER (WHERE d.due_date < ${todayIn()}::date), 0) AS x
    FROM biz_documents d LEFT JOIN crm_companies c ON c.id = d.company_id
    WHERE d.guild_id = ${c.gid} AND d.kind = 'invoice' AND d.status IN ('sent', 'overdue') GROUP BY 1, 2 HAVING sum(d.gross_cents - d.paid_cents) > 0 ORDER BY v DESC LIMIT 500`),
  overdue_by_customer: async (c) => toRows(await sql`SELECT coalesce(d.company_id, 'none') AS k, ${company} AS label, sum(d.gross_cents - d.paid_cents) AS v
    FROM biz_documents d LEFT JOIN crm_companies c ON c.id = d.company_id
    WHERE d.guild_id = ${c.gid} AND d.kind = 'invoice' AND d.status IN ('sent', 'overdue') AND d.due_date < ${todayIn()}::date
    GROUP BY 1, 2 HAVING sum(d.gross_cents - d.paid_cents) > 0 ORDER BY v DESC LIMIT 500`),
  pipeline_by_stage: async (c) => {
    const pls = await sql`SELECT stages FROM crm_pipelines WHERE guild_id = ${c.gid}`;
    const label = new Map<string, string>(DEFAULT_STAGES.map((s) => [s.key, s.label]));
    for (const p of pls) for (const s of (p.stages as any[]) ?? []) label.set(s.key, s.label);
    const rows = await sql`SELECT d.stage AS k, sum(d.value_cents) AS v, count(*) AS x FROM crm_deals d
      WHERE d.guild_id = ${c.gid} AND d.stage NOT IN ('gewonnen', 'verloren') GROUP BY 1 ORDER BY v DESC LIMIT 100`;
    return rows.map((r) => ({ key: r.k, label: label.get(r.k) ?? r.k, value: num(r.v), extra: num(r.x) }));
  },
  tasks_done_by_assignee: async (c, w) => toRows(await sql`SELECT coalesce(t.assignee_id, 'none') AS k, coalesce(u.display_name, 'Nicht zugewiesen') AS label, count(*) AS v
    FROM tasks t LEFT JOIN users u ON u.id = t.assignee_id WHERE t.guild_id = ${c.gid} AND t.status = 'done' AND t.completed_at >= ${w.from} AND t.completed_at < ${w.to}
    GROUP BY 1, 2 ORDER BY v DESC LIMIT 500`),
  tasks_open_by_status: async (c) => {
    const rows = await sql`SELECT t.status AS k, count(*) AS v FROM tasks t WHERE t.guild_id = ${c.gid} AND t.status IN ${sql(OPEN_STATUSES)} GROUP BY 1`;
    return OPEN_STATUSES.map((s) => ({ key: s, label: (STATUS_LABEL as any)[s] ?? s, value: num(rows.find((r) => r.k === s)?.v) }));
  },
  tasks_overdue_by_assignee: async (c) => toRows(await sql`SELECT coalesce(t.assignee_id, 'none') AS k, coalesce(u.display_name, 'Nicht zugewiesen') AS label, count(*) AS v
    FROM tasks t LEFT JOIN users u ON u.id = t.assignee_id WHERE t.guild_id = ${c.gid} AND t.status IN ${sql(OPEN_STATUSES)} AND t.due_date < ${todayIn()}::date
    GROUP BY 1, 2 ORDER BY v DESC LIMIT 500`),
  time_by_customer: async (c, w) => toRows(await sql`SELECT coalesce(t.company_id, 'none') AS k, coalesce(co.name, 'Ohne Kunde') AS label, sum(${MIN}) AS v
    FROM time_entries t LEFT JOIN crm_companies co ON co.id = t.company_id WHERE t.guild_id = ${c.gid} ${timeScope(c)} AND t.start_at >= ${w.from} AND t.start_at < ${w.to}
    GROUP BY 1, 2 ORDER BY v DESC LIMIT 500`),
  time_by_project: async (c, w) => toRows(await sql`SELECT coalesce(nullif(t.project_label, ''), 'none') AS k, coalesce(nullif(t.project_label, ''), 'Ohne Projekt') AS label, sum(${MIN}) AS v
    FROM time_entries t WHERE t.guild_id = ${c.gid} ${timeScope(c)} AND t.start_at >= ${w.from} AND t.start_at < ${w.to} GROUP BY 1, 2 ORDER BY v DESC LIMIT 500`),
  time_by_user: async (c, w) => toRows(await sql`SELECT t.user_id AS k, u.display_name AS label, sum(${MIN}) AS v
    FROM time_entries t JOIN users u ON u.id = t.user_id WHERE t.guild_id = ${c.gid} ${timeScope(c)} AND t.start_at >= ${w.from} AND t.start_at < ${w.to} GROUP BY 1, 2 ORDER BY v DESC LIMIT 500`),
  social_by_platform: async (c, w) => toRows(await sql`SELECT s.platform AS k, s.platform AS label, count(*) AS v FROM social_deliveries s
    WHERE s.guild_id = ${c.gid} AND s.status = 'sent' AND s.sent_at >= ${w.from} AND s.sent_at < ${w.to} GROUP BY 1 ORDER BY v DESC LIMIT 100`),
  chat_by_channel: async (c, w) => {
    const ch = await visibleChannels(c);
    if (!ch.length) return [];
    return toRows(await sql`SELECT m.channel_id AS k, ch.name AS label, count(*) AS v FROM messages m JOIN channels ch ON ch.id = m.channel_id
      WHERE m.channel_id IN ${sql(ch)} AND m.created_at >= ${w.from} AND m.created_at < ${w.to} AND m.author_id <> 'claude' GROUP BY 1, 2 ORDER BY v DESC LIMIT 500`);
  },
};

async function scalar(ctx: Ctx, id: string): Promise<number> {
  if (id === "pipeline_weighted") {
    // gleiche Rundung wie /deals/summary (je Deal gewichtet)
    const rows = await sql`SELECT d.value_cents, d.probability FROM crm_deals d WHERE d.guild_id = ${ctx.gid} AND d.stage NOT IN ('gewonnen', 'verloren') LIMIT 50000`;
    return rows.reduce((a, d) => a + weightedCents(num(d.value_cents), d.probability), 0);
  }
  throw new Error("Unbekannte Kennzahl");
}

const sum = (rows: { value: number }[]) => rows.reduce((a, r) => a + r.value, 0);
const scopeOf = (id: string, ctx: Ctx): MetricResult["scope"] => (id.startsWith("time_") ? (ctx.admin ? "all" : "own") : id.startsWith("chat_") ? "visible" : "all");

/** Eine Kennzahl für einen Zeitraum (mit Vorperiode, falls sinnvoll). */
export async function runMetric(ctx: Ctx, id: string, range: Range): Promise<MetricResult> {
  const def = METRIC_BY_ID.get(id);
  if (!def) throw new Error("Unbekannte Kennzahl");
  const win = spanInstants(range), pwin = spanInstants(range.prev);
  const base = { metric: id, unit: def.unit, shape: def.shape, snapshot: !!def.snapshot, scope: scopeOf(id, ctx) };
  if (def.shape === "series") {
    const fn = SERIES[id];
    const [cur, prev] = await Promise.all([fn(ctx, win, range.grain), fn(ctx, pwin, range.grain)]);
    const series = fillSeries(bucketKeys(range, range.grain), new Map(cur.map((x) => [x.b, x.v])));
    const previousSeries = fillSeries(bucketKeys(range.prev, range.grain), new Map(prev.map((x) => [x.b, x.v])));
    const total = sum(series), previous = sum(previousSeries);
    return { ...base, total, previous, change: pctChange(total, previous), series, previousSeries };
  }
  if (def.shape === "breakdown") {
    const fn = BREAK[id];
    const all = await fn(ctx, win);
    const total = sum(all);
    let previous: number | null = null;
    if (!def.snapshot) previous = sum(await fn(ctx, pwin));
    return { ...base, total, previous, change: previous == null ? null : pctChange(total, previous), rows: all.slice(0, LIMIT_ROWS), truncated: all.length > LIMIT_ROWS };
  }
  const total = await scalar(ctx, id);
  return { ...base, total, previous: null, change: null };
}

const cache = new Map<string, { at: number; value: MetricResult }>();
const TTL = 3_000;
/** Mehrere Kennzahlen parallel; nicht erlaubte oder fehlerhafte werden einzeln gemeldet statt alles scheitern zu lassen. */
export async function runMetrics(ctx: Ctx, ids: string[], range: Range): Promise<Record<string, MetricResult | Denied | { metric: string; error: string }>> {
  const uniq = [...new Set(ids)].slice(0, 30);
  const out: Record<string, any> = {};
  const now = Date.now();
  for (const [k, v] of cache) if (now - v.at > TTL * 3) cache.delete(k);
  await Promise.all(uniq.map(async (id) => {
    if (!METRIC_BY_ID.has(id)) { out[id] = { metric: id, error: "Unbekannte Kennzahl" }; return; }
    const key = `${ctx.uid}|${ctx.gid}|${id}|${range.from}|${range.to}`;
    const hit = cache.get(key);
    if (hit && now - hit.at < TTL) { out[id] = hit.value; return; }
    try { const v = await runMetric(ctx, id, range); cache.set(key, { at: Date.now(), value: v }); out[id] = v; }
    catch (e) { console.error("[reports]", id, (e as Error).message); out[id] = { metric: id, error: "Konnte nicht berechnet werden" }; }
  }));
  return out;
}
export type { Span };
