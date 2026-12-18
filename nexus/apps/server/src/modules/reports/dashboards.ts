/** Gespeicherte Dashboards (privat oder je Rolle geteilt) und geplanter Versand. Gerechnet wird immer mit den Rechten der jeweiligen Person. */
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { bad, forbid, notFound, requireChannelPerm } from "../../lib/access.js";
import { P, has } from "../../lib/perms.js";
import { emitToGuild } from "../../lib/realtime.js";
import { notify } from "../../lib/notify.js";
import { createMessage } from "../../lib/messages.js";
import { CLAUDE_ID, ensureClaudeMember } from "../../lib/claudeUser.js";
import { METRIC_BY_ID, defaultPresetFor, describeResult, isPreset, nextRun, rangeText, resolveRange, validateTiles, type Preset, type Tile, type MetricResult } from "./logic.js";
import { makeCtx, runMetrics, type Ctx } from "./service.js";

export const changed = (gid: string) => emitToGuild(gid, "hub:update", { guildId: gid, module: "reports" });
const MAX_PER_USER = 30;

// ------------------------------------------------------------------ Dashboards
export const dashboardInput = z.object({
  name: z.string().trim().min(1, "Name fehlt").max(80),
  description: z.string().trim().max(300).optional(),
  tiles: z.array(z.any()).max(24),
  range_preset: z.string().max(20).optional(),
  visibility: z.enum(["private", "shared"]).optional(),
  shared_role_ids: z.array(z.string().max(60)).max(30).optional(),
});

async function myRoleIds(uid: string, gid: string): Promise<string[]> {
  return (await sql`SELECT role_id FROM member_roles WHERE guild_id = ${gid} AND user_id = ${uid}`).map((r) => r.role_id as string);
}
const serialize = (r: any, ctx: Ctx) => ({
  id: r.id, name: r.name, description: r.description, tiles: r.tiles as Tile[], range_preset: r.range_preset, visibility: r.visibility,
  shared_role_ids: r.shared_role_ids as string[], owner: r.owner_id ? { id: r.owner_id, name: r.owner_name ?? "" } : null,
  mine: r.owner_id === ctx.uid, editable: r.owner_id === ctx.uid || (r.visibility === "shared" && ctx.admin),
  updated_at: new Date(r.updated_at).toISOString(),
});
const COLS = sql`d.id, d.owner_id, d.name, d.description, d.tiles, d.range_preset, d.visibility, d.shared_role_ids, d.updated_at, u.display_name AS owner_name`;

export async function listDashboards(uid: string, gid: string) {
  const ctx = await makeCtx(uid, gid);
  const roles = await myRoleIds(uid, gid);
  const rows = await sql`SELECT ${COLS} FROM report_dashboards d LEFT JOIN users u ON u.id = d.owner_id
    WHERE d.guild_id = ${gid} AND (d.owner_id = ${uid} OR (d.visibility = 'shared' AND (${ctx.admin} OR cardinality(d.shared_role_ids) = 0 OR d.shared_role_ids && ${roles}::text[])))
    ORDER BY (d.owner_id = ${uid}) DESC, d.updated_at DESC LIMIT 200`;
  return rows.map((r) => serialize(r, ctx));
}
async function loadVisible(ctx: Ctx, did: string) {
  const [r] = await sql`SELECT ${COLS} FROM report_dashboards d LEFT JOIN users u ON u.id = d.owner_id WHERE d.id = ${did} AND d.guild_id = ${ctx.gid}`;
  if (!r) throw notFound("Dashboard nicht gefunden");
  if (r.owner_id !== ctx.uid) {
    if (r.visibility !== "shared") throw notFound("Dashboard nicht gefunden");
    const roles = await myRoleIds(ctx.uid, ctx.gid);
    const okRole = !r.shared_role_ids.length || r.shared_role_ids.some((x: string) => roles.includes(x));
    if (!ctx.admin && !okRole) throw notFound("Dashboard nicht gefunden");
  }
  return r;
}
export async function getDashboard(uid: string, gid: string, did: string) { const ctx = await makeCtx(uid, gid); return serialize(await loadVisible(ctx, did), ctx); }

async function cleanShare(ctx: Ctx, b: z.infer<typeof dashboardInput>, cur?: any) {
  const visibility = b.visibility ?? cur?.visibility ?? "private";
  let roles = b.shared_role_ids ?? cur?.shared_role_ids ?? [];
  if (visibility === "shared" && !has(ctx.perms, P.MANAGE_DATA)) throw forbid("Zum Teilen brauchst du das Recht „Daten verwalten“");
  if (visibility === "private") roles = [];
  if (roles.length) {
    const ok = await sql`SELECT id FROM roles WHERE guild_id = ${ctx.gid} AND id IN ${sql(roles)} AND NOT is_everyone`;
    if (ok.length !== new Set(roles).size) throw bad("Unbekannte Rolle");
  }
  return { visibility: visibility as "private" | "shared", roles: [...new Set<string>(roles)] };
}
const presetOf = (p: unknown): Preset => (isPreset(p) && p !== "custom" ? p : "30d");

export async function createDashboard(uid: string, gid: string, body: unknown) {
  const ctx = await makeCtx(uid, gid);
  const b = dashboardInput.parse(body);
  const v = validateTiles(b.tiles); if (!v.ok) throw bad(v.error);
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM report_dashboards WHERE guild_id = ${gid} AND owner_id = ${uid}`;
  if (n >= MAX_PER_USER) throw bad(`Höchstens ${MAX_PER_USER} eigene Dashboards`);
  const sh = await cleanShare(ctx, b);
  const did = id();
  await sql`INSERT INTO report_dashboards (id, guild_id, owner_id, name, description, tiles, range_preset, visibility, shared_role_ids)
    VALUES (${did}, ${gid}, ${uid}, ${b.name}, ${b.description ?? ""}, ${sql.json(v.tiles as any)}, ${presetOf(b.range_preset)}, ${sh.visibility}, ${sh.roles}::text[])`;
  changed(gid);
  return getDashboard(uid, gid, did);
}
export async function updateDashboard(uid: string, gid: string, did: string, body: unknown) {
  const ctx = await makeCtx(uid, gid);
  const cur = await loadVisible(ctx, did);
  if (!serialize(cur, ctx).editable) throw forbid("Dieses Dashboard gehört jemand anderem");
  const b = dashboardInput.partial().parse(body);
  const patch: Record<string, unknown> = { updated_at: new Date() };
  if (b.name !== undefined) patch.name = b.name;
  if (b.description !== undefined) patch.description = b.description;
  if (b.tiles !== undefined) { const v = validateTiles(b.tiles); if (!v.ok) throw bad(v.error); patch.tiles = sql.json(v.tiles as any); }
  if (b.range_preset !== undefined) patch.range_preset = presetOf(b.range_preset);
  if (b.visibility !== undefined || b.shared_role_ids !== undefined) {
    const sh = await cleanShare(ctx, b as any, cur);
    patch.visibility = sh.visibility; patch.shared_role_ids = sh.roles;
  }
  await sql`UPDATE report_dashboards SET ${sql(patch)} WHERE id = ${did}`;
  changed(gid);
  return getDashboard(uid, gid, did);
}
export async function deleteDashboard(uid: string, gid: string, did: string) {
  const ctx = await makeCtx(uid, gid);
  const cur = await loadVisible(ctx, did);
  if (!serialize(cur, ctx).editable) throw forbid("Dieses Dashboard gehört jemand anderem");
  await sql`DELETE FROM report_dashboards WHERE id = ${did}`;
  changed(gid);
  return { ok: true };
}
export async function duplicateDashboard(uid: string, gid: string, did: string) {
  const ctx = await makeCtx(uid, gid);
  const cur = await loadVisible(ctx, did);
  return createDashboard(uid, gid, { name: `${cur.name} (Kopie)`.slice(0, 80), description: cur.description, tiles: cur.tiles, range_preset: cur.range_preset });
}

// ------------------------------------------------------------------ Geplanter Versand
export const scheduleInput = z.object({
  dashboard_id: z.string().max(60),
  frequency: z.enum(["weekly", "monthly"]),
  weekday: z.number().int().min(0).max(6).optional(),
  day_of_month: z.number().int().min(1).max(28).optional(),
  hour: z.number().int().min(0).max(23).optional(),
  range_preset: z.string().max(20).optional(),
  target: z.enum(["notification", "channel"]).default("notification"),
  channel_id: z.string().max(60).optional(),
  active: z.boolean().optional(),
});
const serSched = (r: any) => ({
  id: r.id, dashboard_id: r.dashboard_id, dashboard_name: r.dashboard_name, frequency: r.frequency, weekday: r.weekday, day_of_month: r.day_of_month, hour: r.hour,
  range_preset: r.range_preset, target: r.target, channel_id: r.channel_id, channel_name: r.channel_name ?? null, active: r.active,
  next_run_at: new Date(r.next_run_at).toISOString(), last_run_at: r.last_run_at ? new Date(r.last_run_at).toISOString() : null, last_error: r.last_error, created_by: r.created_by,
});
const SCOLS = sql`s.*, d.name AS dashboard_name, c.name AS channel_name`;

export async function listSchedules(uid: string, gid: string) {
  const ctx = await makeCtx(uid, gid);
  const rows = await sql`SELECT ${SCOLS} FROM report_schedules s JOIN report_dashboards d ON d.id = s.dashboard_id LEFT JOIN channels c ON c.id = s.channel_id
    WHERE s.guild_id = ${gid} AND (s.created_by = ${uid} OR ${ctx.admin}) ORDER BY s.created_at DESC LIMIT 100`;
  return rows.map(serSched);
}
export async function createSchedule(uid: string, gid: string, body: unknown) {
  const ctx = await makeCtx(uid, gid);
  const b = scheduleInput.parse(body);
  await loadVisible(ctx, b.dashboard_id);
  if (b.target === "channel") {
    if (!b.channel_id) throw bad("Kanal fehlt");
    if (!has(ctx.perms, P.MANAGE_DATA)) throw forbid("Für den Versand in einen Kanal brauchst du das Recht „Daten verwalten“");
    const { channel } = await requireChannelPerm(uid, b.channel_id, P.SEND_MESSAGES);
    if (channel.guild_id !== gid) throw bad("Kanal gehört zu einem anderen Server");
  }
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM report_schedules WHERE guild_id = ${gid} AND created_by = ${uid}`;
  if (n >= 20) throw bad("Höchstens 20 Versandpläne");
  const preset = isPreset(b.range_preset) && b.range_preset !== "custom" ? b.range_preset : defaultPresetFor(b.frequency);
  const plan = { frequency: b.frequency, weekday: b.weekday ?? 1, day_of_month: b.day_of_month ?? 1, hour: b.hour ?? 8 };
  const sid = id();
  await sql`INSERT INTO report_schedules (id, guild_id, dashboard_id, created_by, frequency, weekday, day_of_month, hour, range_preset, target, channel_id, active, next_run_at)
    VALUES (${sid}, ${gid}, ${b.dashboard_id}, ${uid}, ${plan.frequency}, ${plan.weekday}, ${plan.day_of_month}, ${plan.hour}, ${preset}, ${b.target}, ${b.target === "channel" ? b.channel_id! : null}, ${b.active ?? true}, ${nextRun(plan)})`;
  changed(gid);
  return (await listSchedules(uid, gid)).find((x) => x.id === sid)!;
}
async function ownSchedule(ctx: Ctx, sid: string) {
  const [r] = await sql`SELECT * FROM report_schedules WHERE id = ${sid} AND guild_id = ${ctx.gid}`;
  if (!r || (r.created_by !== ctx.uid && !ctx.admin)) throw notFound("Versandplan nicht gefunden");
  return r;
}
export async function updateSchedule(uid: string, gid: string, sid: string, body: unknown) {
  const ctx = await makeCtx(uid, gid);
  const cur = await ownSchedule(ctx, sid);
  const b = scheduleInput.omit({ dashboard_id: true, target: true, channel_id: true }).partial().parse(body);
  const plan = { frequency: b.frequency ?? cur.frequency, weekday: b.weekday ?? cur.weekday, day_of_month: b.day_of_month ?? cur.day_of_month, hour: b.hour ?? cur.hour };
  const preset = isPreset(b.range_preset) && b.range_preset !== "custom" ? b.range_preset : b.frequency && b.frequency !== cur.frequency ? defaultPresetFor(b.frequency) : cur.range_preset;
  await sql`UPDATE report_schedules SET frequency = ${plan.frequency}, weekday = ${plan.weekday}, day_of_month = ${plan.day_of_month}, hour = ${plan.hour}, range_preset = ${preset},
    active = ${b.active ?? cur.active}, next_run_at = ${nextRun(plan)}, last_error = ${b.active === true ? null : cur.last_error} WHERE id = ${sid}`;
  changed(gid);
  return (await listSchedules(uid, gid)).find((x) => x.id === sid) ?? (await listSchedules(cur.created_by, gid)).find((x) => x.id === sid)!;
}
export async function deleteSchedule(uid: string, gid: string, sid: string) {
  const ctx = await makeCtx(uid, gid);
  await ownSchedule(ctx, sid);
  await sql`DELETE FROM report_schedules WHERE id = ${sid}`;
  changed(gid);
  return { ok: true };
}

/** Baut den Text eines Berichts mit den Rechten von `ctx`. */
export async function buildReportText(ctx: Ctx, dash: { name: string; tiles: Tile[] }, preset: Preset): Promise<{ text: string; range: ReturnType<typeof resolveRange> }> {
  const range = resolveRange(preset);
  const ids = [...new Set(dash.tiles.map((t) => t.metric))];
  const res = await runMetrics(ctx, ids, range);
  const parts = ids.map((m) => {
    const r = res[m] as MetricResult;
    const def = METRIC_BY_ID.get(m)!;
    return r && "total" in r ? describeResult(def, r, 3) : `**${def.label}:** nicht verfügbar`;
  });
  return { text: `📊 **${dash.name}** · ${rangeText(range)}\n\n${parts.join("\n\n")}`, range };
}

export async function deliverSchedule(sid: string): Promise<{ ok: boolean; error?: string }> {
  const [s] = await sql`SELECT * FROM report_schedules WHERE id = ${sid}`;
  if (!s) return { ok: false, error: "Versandplan nicht gefunden" };
  try {
    const ctx = await makeCtx(s.created_by, s.guild_id);       // verliert die Person ihre Rechte → Fehler statt Datenleck
    const dash = await loadVisible(ctx, s.dashboard_id);
    const { text } = await buildReportText(ctx, { name: dash.name, tiles: dash.tiles }, s.range_preset);
    if (s.target === "channel") {
      await requireChannelPerm(s.created_by, s.channel_id, P.SEND_MESSAGES);
      if (!has(ctx.perms, P.MANAGE_DATA)) throw forbid("Recht „Daten verwalten“ fehlt");
      await ensureClaudeMember(s.guild_id);
      await createMessage({ channelId: s.channel_id, authorId: CLAUDE_ID, content: text.slice(0, 3800) });
    } else {
      await notify(s.created_by, "digest", { title: `Bericht: ${dash.name}`, body: text.replace(/[*_]/g, "").replace(/^📊 /, ""), guildId: s.guild_id, link: { guildId: s.guild_id, hub: "reports" }, dedupeKey: `report:${sid}:${Date.now()}` });
    }
    await sql`UPDATE report_schedules SET last_run_at = now(), last_error = null WHERE id = ${sid}`;
    changed(s.guild_id);
    return { ok: true };
  } catch (e) {
    const msg = (e as Error).message?.slice(0, 300) || "Fehler";
    await sql`UPDATE report_schedules SET last_run_at = now(), last_error = ${msg} WHERE id = ${sid}`;
    return { ok: false, error: msg };
  }
}

/** Fällige Pläne atomar „beanspruchen“ (nur ein Prozess führt aus) und ausführen. */
export async function runDueSchedules(now = new Date()): Promise<number> {
  const due = await sql`SELECT id, frequency, weekday, day_of_month, hour, tz, next_run_at FROM report_schedules WHERE active AND next_run_at <= ${now} ORDER BY next_run_at LIMIT 25`;
  let n = 0;
  for (const s of due) {
    const nxt = nextRun({ frequency: s.frequency, weekday: s.weekday, day_of_month: s.day_of_month, hour: s.hour, tz: s.tz }, now);
    const claimed = await sql`UPDATE report_schedules SET next_run_at = ${nxt} WHERE id = ${s.id} AND active AND next_run_at <= ${now} RETURNING id`;
    if (!claimed.length) continue;
    await deliverSchedule(s.id); n++;
  }
  return n;
}
let timer: NodeJS.Timeout | null = null;
export function startScheduler() {
  if (timer) return;
  timer = setInterval(() => { runDueSchedules().catch((e) => console.error("[reports] Versand", e)); }, 60_000);
  timer.unref();
}
