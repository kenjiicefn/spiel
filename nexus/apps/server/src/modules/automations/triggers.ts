/**
 * Auslöser: Ereignis-Warteschlange (flow_events) abarbeiten, Zeitplan/Fälligkeiten/Terminbeginn jede Minute prüfen,
 * Nachrichten als Ereignisse aufnehmen. Doppeltes Auslösen verhindert die Tabelle flow_fired.
 */
import { sql } from "../../lib/db.js";
import { onMessage } from "../../lib/messages.js";
import { publicBase } from "../integrations/connections.js";
import { expandOccurrences, wallClock, safeTz } from "../calendar/logic.js";
import {
  matchesTrigger, parseChain, scheduleDueNow, localDateTime, eur, WEEKDAYS_DE, clipEvent, type Trigger,
} from "./logic.js";
import { executeAutomation, flowCtx } from "./engine.js";
import { isClaudeStep } from "./logic.js";
import { expireOld } from "./drafts.js";
import type { FlowRow } from "./service.js";

export interface NewEvent { guildId: string; type: string; payload: Record<string, unknown>; depth?: number; chain?: string[]; targetId?: string | null }

export async function emitFlowEvent(e: NewEvent) {
  await sql`INSERT INTO flow_events (guild_id, type, payload, depth, chain, target_id)
    VALUES (${e.guildId}, ${e.type}, ${sql.json(e.payload as any)}, ${e.depth ?? 0}, ${(e.chain ?? []).join(",")}, ${e.targetId ?? null})`;
}

/** true, wenn der Schlüssel neu ist (also noch nicht ausgelöst wurde). */
async function fire(automationId: string, key: string): Promise<boolean> {
  const r = await sql`INSERT INTO flow_fired (automation_id, key) VALUES (${automationId}, ${key.slice(0, 200)}) ON CONFLICT DO NOTHING RETURNING key`;
  return r.length > 0;
}

// ------------------------------------------------------------------ Anreicherung (lesbare Felder, Links)
const link = (gid: string, hub: string) => `${publicBase()}/#/${gid}/hub:${hub}`;

async function enrich(type: string, payload: Record<string, any>, gid: string): Promise<Record<string, any>> {
  const p = { ...payload };
  if (p.task) {
    const t = { ...p.task };
    const [c] = await sql`SELECT prefix FROM task_counters WHERE guild_id = ${gid}`;
    t.key = t.key ?? `${c?.prefix ?? "NX"}-${t.number}`;
    if (t.assignee_id && !t.assignee_name) { const [u] = await sql`SELECT display_name FROM users WHERE id = ${t.assignee_id}`; t.assignee_name = u?.display_name ?? ""; }
    t.assignee_name ??= "";
    t.assignee_id ??= "";
    if (Array.isArray(t.labels)) t.labels = t.labels.join(", ");
    t.link ??= link(gid, "tasks");
    p.task = t;
  }
  if (p.invoice) {
    const i = { ...p.invoice };
    i.customer ??= i.recipient_name ?? ""; i.email ??= i.recipient_email ?? "";
    if (i.gross === undefined && i.gross_cents !== undefined) i.gross = eur(Number(i.gross_cents), i.currency ?? "EUR");
    i.link ??= link(gid, "invoices");
    p.invoice = i;
  }
  if (p.deal) { const d = { ...p.deal }; d.value ??= eur(Number(d.value_cents ?? 0), d.currency ?? "EUR"); d.from_stage ??= ""; d.link ??= link(gid, "crm"); p.deal = d; }
  if (p.customer) p.customer = { ...p.customer, link: p.customer.link ?? link(gid, "crm") };
  return p;
}

// ------------------------------------------------------------------ Warteschlange
let draining = false;
const inflight = new Set<Promise<unknown>>();
const MAX_INFLIGHT = 6;
/** Wartet, bis alle laufenden Claude-Läufe fertig sind (für Tests und sauberes Beenden). */
export const waitForClaudeRuns = async () => { while (inflight.size) await Promise.allSettled([...inflight]); };
export async function processQueue(max = 100): Promise<number> {
  if (draining) return 0;
  draining = true;
  let n = 0;
  try {
    const rows = await sql`UPDATE flow_events SET processed_at = now() WHERE id IN
      (SELECT id FROM flow_events WHERE processed_at IS NULL ORDER BY id LIMIT ${max} FOR UPDATE SKIP LOCKED) RETURNING id, guild_id, type, payload, depth, chain, target_id`;
    rows.sort((a: any, b: any) => Number(a.id) - Number(b.id));
    for (const e of rows as any[]) {
      n++;
      try {
        const autos = await sql`SELECT * FROM flow_automations WHERE guild_id = ${e.guild_id} AND enabled AND trigger->>'type' = ${e.type}
          ${e.target_id ? sql`AND id = ${e.target_id}` : sql``}` as unknown as FlowRow[];
        if (!autos.length) continue;
        const payload = await enrich(e.type, e.payload, e.guild_id);
        for (const a of autos) {
          if (!matchesTrigger(a.trigger as Trigger, e.type, payload)) continue;
          const run = executeAutomation(a, { type: e.type, payload, depth: e.depth, chain: parseChain(e.chain) }).catch((err) => console.error("[automations]", a.id, (err as Error).message));
          // Läufe mit Claude-Schritten dauern (Minuten) – sie blockieren nicht die Warteschlange der anderen Automationen
          if ((a.actions as any[]).some((x) => isClaudeStep(x.type))) {
            if (inflight.size >= MAX_INFLIGHT) await Promise.race(inflight);
            const tracked = run.finally(() => inflight.delete(tracked)); inflight.add(tracked);
          } else await run;
        }
      } catch (err) { console.error("[automations] Ereignis", e.id, (err as Error).message); }
    }
  } finally { draining = false; }
  return n;
}

// ------------------------------------------------------------------ Nachrichten
let messageHookInstalled = false;
function installMessageHook() {
  if (messageHookInstalled) return;
  messageHookInstalled = true;
  onMessage(async (msg, channel) => {
    const ctx = flowCtx.getStore();                      // synchron lesen: Tiefe/Kette der auslösenden Automation
    if (!channel.guild_id || msg.kind !== "default") return;
    try {
      const [x] = await sql`SELECT 1 FROM flow_automations WHERE guild_id = ${channel.guild_id} AND enabled AND trigger->>'type' = 'message' LIMIT 1`;
      if (!x) return;
      const [c] = await sql`SELECT name FROM channels WHERE id = ${channel.id}`;
      await emitFlowEvent({
        guildId: channel.guild_id, type: "message", depth: ctx?.depth ?? 0, chain: ctx?.chain ?? [],
        payload: { message: { id: msg.id, content: String(msg.content ?? "").slice(0, 2000), channel_id: channel.id, channel_name: c?.name ?? "", author_id: msg.author?.id ?? "", author_name: msg.author?.display_name ?? "", is_bot: !!msg.author?.is_bot, link: `${publicBase()}/#/${channel.guild_id}/${channel.id}` } },
      });
    } catch (e) { console.error("[automations] message", (e as Error).message); }
  });
}

// ------------------------------------------------------------------ Zeitbasierte Auslöser
const taskPayload = (r: any) => ({ id: r.id, number: r.number, title: r.title, description: String(r.description ?? "").slice(0, 500), status: r.status, priority: r.priority, assignee_id: r.assignee_id, project_id: r.project_id, created_by: r.created_by, due_date: r.due_date, labels: r.labels ?? [] });

async function autos(type: string): Promise<FlowRow[]> {
  return await sql`SELECT * FROM flow_automations WHERE enabled AND trigger->>'type' = ${type}` as unknown as FlowRow[];
}

async function scheduleTick(now: Date) {
  const minute = Math.floor(now.getTime() / 60_000);
  for (const a of await autos("schedule")) {
    const t = a.trigger as Extract<Trigger, { type: "schedule" }>;
    let due = false;
    if (t.mode === "interval") {
      const r = await sql`UPDATE flow_automations SET last_scheduled_at = ${now} WHERE id = ${a.id}
        AND (last_scheduled_at IS NULL OR last_scheduled_at <= ${new Date(now.getTime() - t.everyMinutes * 60_000)}) RETURNING id`;
      due = r.length > 0;
    } else if (scheduleDueNow(t, now) && await fire(a.id, `sched:${minute}`)) due = true;
    if (!due) continue;
    const { date, time } = localDateTime(now, t.tz);
    await emitFlowEvent({ guildId: a.guild_id, type: "schedule", targetId: a.id, payload: { schedule: { date, time, weekday: WEEKDAYS_DE[wallClock(now.getTime(), t.tz).wd] } } });
  }
}

async function dueTick(now: Date) {
  for (const a of await autos("task.due")) {
    const t = a.trigger as Extract<Trigger, { type: "task.due" }>;
    const local = localDateTime(now, t.tz);
    if (local.time < t.time) continue;
    const armed = localDateTime(new Date(a.armed_at), t.tz).date;
    const rows = await sql`SELECT id, number, title, description, status, priority, assignee_id, project_id, created_by, labels, to_char(due_date, 'YYYY-MM-DD') AS due_date
      FROM tasks WHERE guild_id = ${a.guild_id} AND due_date IS NOT NULL AND status NOT IN ('done', 'canceled')
        AND (due_date - ${t.daysBefore}::int) BETWEEN ${armed}::date AND ${local.date}::date ORDER BY due_date LIMIT 200`;
    for (const r of rows) if (await fire(a.id, `task.due:${r.id}:${r.due_date}:${t.daysBefore}`)) await emitFlowEvent({ guildId: a.guild_id, type: "task.due", targetId: a.id, payload: { task: taskPayload(r) } });
  }
  for (const a of await autos("invoice.overdue")) {
    const t = a.trigger as Extract<Trigger, { type: "invoice.overdue" }>;
    const local = localDateTime(now, t.tz);
    if (local.time < t.time) continue;
    const armed = localDateTime(new Date(a.armed_at), t.tz).date;
    const rows = await sql`SELECT id, number, subject, gross_cents, paid_cents, currency, contact_id, company_id, recipient->>'name' AS recipient_name, recipient->>'email' AS recipient_email,
        to_char(due_date, 'YYYY-MM-DD') AS due_date, (${local.date}::date - due_date) AS days_overdue
      FROM biz_documents WHERE guild_id = ${a.guild_id} AND kind = 'invoice' AND status IN ('sent', 'overdue') AND due_date IS NOT NULL
        AND (due_date + ${t.daysAfter}::int) BETWEEN ${armed}::date AND ${local.date}::date ORDER BY due_date LIMIT 200`;
    for (const r of rows) if (await fire(a.id, `invoice.overdue:${r.id}:${r.due_date}:${t.daysAfter}`)) await emitFlowEvent({ guildId: a.guild_id, type: "invoice.overdue", targetId: a.id, payload: { invoice: { ...r, days_overdue: Number(r.days_overdue) } } });
  }
}

const GRACE = 5 * 60_000;
async function eventStartTick(now: Date) {
  const t0 = now.getTime();
  for (const a of await autos("event.start")) {
    const t = a.trigger as Extract<Trigger, { type: "event.start" }>;
    const lead = t.offsetMinutes * 60_000;
    const from = new Date(t0 + lead - GRACE), to = new Date(t0 + lead);
    const cols = sql`id, title, location, start_at, end_at, all_day, tz, recurrence, recurrence_until, exdates, recurrence_interval, recurrence_byday, recurrence_nth, recurrence_count`;
    const single = await sql`SELECT ${cols} FROM calendar_events WHERE guild_id = ${a.guild_id} AND recurrence = 'none' AND start_at > ${from} AND start_at <= ${to} LIMIT 100`;
    const series = await sql`SELECT ${cols} FROM calendar_events WHERE guild_id = ${a.guild_id} AND recurrence <> 'none' AND start_at <= ${to} AND (recurrence_until IS NULL OR recurrence_until > ${from}) LIMIT 300`;
    const hits: { e: any; start: Date }[] = single.map((e: any) => ({ e, start: new Date(e.start_at) }));
    for (const e of series as any[]) {
      const occs = expandOccurrences({ start: e.start_at, end: e.end_at, all_day: e.all_day, tz: e.tz, recurrence: e.recurrence, recurrence_until: e.recurrence_until, exdates: e.exdates,
        interval: e.recurrence_interval, byday: e.recurrence_byday, nth: e.recurrence_nth, count: e.recurrence_count }, from, new Date(to.getTime() + 60_000), 10);
      for (const o of occs) if (o.start > from && o.start <= to) hits.push({ e, start: o.start });
    }
    for (const { e, start } of hits) {
      if (!(await fire(a.id, `event.start:${e.id}:${start.getTime()}:${t.offsetMinutes}`))) continue;
      const zone = safeTz(e.tz), w = wallClock(start.getTime(), zone), p2 = (n: number) => String(n).padStart(2, "0");
      const date = `${w.y}-${p2(w.m)}-${p2(w.d)}`, time = e.all_day ? "ganztägig" : `${p2(w.h)}:${p2(w.mi)}`;
      await emitFlowEvent({ guildId: a.guild_id, type: "event.start", targetId: a.id,
        payload: { event: { id: e.id, title: e.title, location: e.location ?? "", start: `${date} ${time}`, date, time, all_day: !!e.all_day, link: link(a.guild_id, "calendar") } } });
    }
  }
}

let lastCleanup = 0;
async function cleanup(now: Date) {
  if (now.getTime() - lastCleanup < 3_600_000) return;
  lastCleanup = now.getTime();
  await sql`DELETE FROM flow_events WHERE processed_at IS NOT NULL AND processed_at < now() - interval '2 days'`;
  await sql`DELETE FROM flow_fired WHERE at < now() - interval '120 days'`;
  await expireOld();
  await sql`DELETE FROM flow_claude_calls WHERE at < now() - interval '3 days'`;
}

/** Einmal pro Tick: zeitbasierte Auslöser prüfen und die Warteschlange abarbeiten. Fehler brechen nie den Takt. */
let ticking = false;
export async function tick(now = new Date()) {
  if (ticking) return;
  ticking = true;
  try {
    for (const f of [scheduleTick, dueTick, eventStartTick]) await f(now).catch((e) => console.error("[automations]", f.name, (e as Error).message));
    await cleanup(now).catch(() => {});
  } finally { ticking = false; }
  await processQueue();
}

let timers: NodeJS.Timeout[] = [];
export function startAutomations() {
  installMessageHook();
  if (timers.length || process.env.VITEST) return () => {};
  timers.push(setInterval(() => { processQueue().catch(() => {}); }, 2_000), setInterval(() => { tick().catch(() => {}); }, 20_000));
  for (const t of timers) t.unref?.();
  setTimeout(() => tick().catch(() => {}), 3_000).unref?.();
  return () => { for (const t of timers) clearInterval(t); timers = []; };
}
