/** Kalender plus: Ressourcen, Arbeitszeiten, Buchungsarten, Stundenzettel, Zeitberichte, ICS-Import. */
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { id, token } from "../../lib/ids.js";
import { P, has } from "../../lib/perms.js";
import { HttpError, bad, forbid, guildPerms, notFound } from "../../lib/access.js";
import { emitToUser } from "../../lib/realtime.js";
import {
  DEFAULT_HOURS, buildTimeReport, normalizeHours, parseIcs, safeTz, toCsv, weekBounds, weekStartOf, type ReportDim, type WorkHours,
} from "./logic.js";
import { canManage, canRead, canWrite, changed, listTime } from "./service.js";

// ------------------------------------------------------------------ Ressourcen
export const resourceInput = z.object({
  name: z.string().trim().min(1, "Name fehlt").max(80),
  kind: z.enum(["room", "device"]).default("room"),
  capacity: z.number().int().min(1).max(10_000).nullable().optional(),
  note: z.string().max(500).optional(),
  active: z.boolean().optional(),
});

export async function listResources(uid: string, gid: string) {
  await canRead(uid, gid);
  return sql`SELECT id, name, kind, capacity, note, active FROM calendar_resources WHERE guild_id = ${gid} ORDER BY active DESC, lower(name)`;
}
export async function createResource(uid: string, gid: string, i: z.infer<typeof resourceInput>) {
  await canWrite(uid, gid);
  const dupe = await sql`SELECT 1 FROM calendar_resources WHERE guild_id = ${gid} AND lower(name) = lower(${i.name})`;
  if (dupe.length) throw bad("Es gibt schon eine Ressource mit diesem Namen");
  const rid = id();
  await sql`INSERT INTO calendar_resources (id, guild_id, name, kind, capacity, note, active) VALUES (${rid}, ${gid}, ${i.name}, ${i.kind}, ${i.capacity ?? null}, ${i.note ?? ""}, ${i.active ?? true})`;
  changed(gid, { kind: "resources" });
  return (await sql`SELECT id, name, kind, capacity, note, active FROM calendar_resources WHERE id = ${rid}`)[0];
}
export async function updateResource(uid: string, gid: string, rid: string, i: Partial<z.infer<typeof resourceInput>>) {
  await canWrite(uid, gid);
  const [cur] = await sql`SELECT * FROM calendar_resources WHERE id = ${rid} AND guild_id = ${gid}`;
  if (!cur) throw notFound("Ressource nicht gefunden");
  if (i.name && i.name.toLowerCase() !== cur.name.toLowerCase()) {
    const dupe = await sql`SELECT 1 FROM calendar_resources WHERE guild_id = ${gid} AND lower(name) = lower(${i.name}) AND id <> ${rid}`;
    if (dupe.length) throw bad("Es gibt schon eine Ressource mit diesem Namen");
  }
  await sql`UPDATE calendar_resources SET name = ${i.name ?? cur.name}, kind = ${i.kind ?? cur.kind}, capacity = ${i.capacity !== undefined ? i.capacity : cur.capacity},
    note = ${i.note ?? cur.note}, active = ${i.active ?? cur.active} WHERE id = ${rid}`;
  changed(gid, { kind: "resources" });
  return (await sql`SELECT id, name, kind, capacity, note, active FROM calendar_resources WHERE id = ${rid}`)[0];
}
export async function deleteResource(uid: string, gid: string, rid: string) {
  await canWrite(uid, gid);
  const [cur] = await sql`SELECT id FROM calendar_resources WHERE id = ${rid} AND guild_id = ${gid}`;
  if (!cur) throw notFound("Ressource nicht gefunden");
  await sql`UPDATE calendar_events SET resource_ids = array_remove(resource_ids, ${rid}) WHERE guild_id = ${gid} AND ${rid} = ANY(resource_ids)`;
  await sql`DELETE FROM calendar_resources WHERE id = ${rid}`;
  changed(gid, { kind: "resources" });
  return { ok: true };
}

// ------------------------------------------------------------------ Arbeitszeiten
export async function getAvailability(uid: string, gid: string) {
  await canRead(uid, gid);
  const [r] = await sql`SELECT tz, hours FROM calendar_availability WHERE guild_id = ${gid} AND user_id = ${uid}`;
  return { tz: r?.tz ?? "Europe/Berlin", hours: (r?.hours ?? DEFAULT_HOURS) as WorkHours, custom: !!r };
}
export async function setAvailability(uid: string, gid: string, input: { tz?: string; hours: unknown }) {
  await canRead(uid, gid);
  const hours = normalizeHours(input.hours);
  if (!hours) throw bad("Arbeitszeiten ungültig (Format HH:MM, Ende nach Beginn, keine Überschneidung)");
  const tz = safeTz(input.tz);
  await sql`INSERT INTO calendar_availability (guild_id, user_id, tz, hours) VALUES (${gid}, ${uid}, ${tz}, ${sql.json(hours as any)})
    ON CONFLICT (guild_id, user_id) DO UPDATE SET tz = excluded.tz, hours = excluded.hours, updated_at = now()`;
  return { tz, hours, custom: true };
}

// ------------------------------------------------------------------ Buchungsarten
export const slugRe = /^[a-z0-9][a-z0-9-]{2,39}$/;
export const bookingInput = z.object({
  title: z.string().trim().min(1, "Titel fehlt").max(120),
  description: z.string().max(2000).optional(),
  slug: z.string().trim().toLowerCase().regex(slugRe, "Link: 3–40 Zeichen, a–z, 0–9 und Bindestrich").optional(),
  duration_min: z.number().int().min(5).max(480).optional(),
  buffer_before_min: z.number().int().min(0).max(240).optional(),
  buffer_after_min: z.number().int().min(0).max(240).optional(),
  min_notice_min: z.number().int().min(0).max(43_200).optional(),
  max_days_ahead: z.number().int().min(1).max(365).optional(),
  step_min: z.number().int().min(5).max(240).optional(),
  max_per_day: z.number().int().min(1).max(50).nullable().optional(),
  location: z.string().max(300).optional(),
  video_channel_id: z.string().max(64).nullable().optional(),
  active: z.boolean().optional(),
});
const BT_COLS = sql`id, guild_id, owner_id, slug, title, description, duration_min, buffer_before_min, buffer_after_min, min_notice_min, max_days_ahead, step_min, max_per_day, location, video_channel_id, active`;
const RESERVED = new Set(["api", "admin", "login", "app", "book", "public", "static", "assets"]);

async function checkChannel(gid: string, cid: string | null | undefined) {
  if (!cid) return null;
  const [c] = await sql`SELECT id FROM channels WHERE id = ${cid} AND guild_id = ${gid} AND type IN ('voice', 'stage')`;
  if (!c) throw bad("Sprachkanal nicht gefunden");
  return c.id as string;
}
export async function listBookingTypes(uid: string, gid: string) {
  await canRead(uid, gid);
  const rows = await sql`SELECT ${BT_COLS}, (SELECT count(*)::int FROM calendar_bookings b WHERE b.type_id = calendar_booking_types.id AND b.status = 'booked' AND b.start_at > now()) AS upcoming
    FROM calendar_booking_types WHERE guild_id = ${gid} AND owner_id = ${uid} ORDER BY created_at`;
  return rows;
}
export async function createBookingType(uid: string, gid: string, i: z.infer<typeof bookingInput>) {
  await canWrite(uid, gid);
  const slug = i.slug ?? token(7).toLowerCase().replace(/[^a-z0-9]/g, "x").slice(0, 10);
  if (RESERVED.has(slug)) throw bad("Dieser Link ist reserviert");
  const dupe = await sql`SELECT 1 FROM calendar_booking_types WHERE slug = ${slug}`;
  if (dupe.length) throw bad("Dieser Link ist schon vergeben");
  const [n] = await sql`SELECT count(*)::int AS n FROM calendar_booking_types WHERE guild_id = ${gid} AND owner_id = ${uid}`;
  if (n.n >= 20) throw bad("Du kannst höchstens 20 Terminarten anlegen");
  const cid = await checkChannel(gid, i.video_channel_id);
  const bid = id();
  await sql`INSERT INTO calendar_booking_types (id, guild_id, owner_id, slug, title, description, duration_min, buffer_before_min, buffer_after_min, min_notice_min, max_days_ahead, step_min, max_per_day, location, video_channel_id, active)
    VALUES (${bid}, ${gid}, ${uid}, ${slug}, ${i.title}, ${i.description ?? ""}, ${i.duration_min ?? 30}, ${i.buffer_before_min ?? 0}, ${i.buffer_after_min ?? 0}, ${i.min_notice_min ?? 120},
      ${i.max_days_ahead ?? 30}, ${i.step_min ?? 30}, ${i.max_per_day ?? null}, ${i.location ?? ""}, ${cid}, ${i.active ?? true})`;
  return (await sql`SELECT ${BT_COLS} FROM calendar_booking_types WHERE id = ${bid}`)[0];
}
export async function updateBookingType(uid: string, gid: string, bid: string, i: Partial<z.infer<typeof bookingInput>>) {
  await canWrite(uid, gid);
  const [cur] = await sql`SELECT * FROM calendar_booking_types WHERE id = ${bid} AND guild_id = ${gid} AND owner_id = ${uid}`;
  if (!cur) throw notFound("Terminart nicht gefunden");
  if (i.slug && i.slug !== cur.slug) {
    if (RESERVED.has(i.slug)) throw bad("Dieser Link ist reserviert");
    const dupe = await sql`SELECT 1 FROM calendar_booking_types WHERE slug = ${i.slug} AND id <> ${bid}`;
    if (dupe.length) throw bad("Dieser Link ist schon vergeben");
  }
  const cid = i.video_channel_id !== undefined ? await checkChannel(gid, i.video_channel_id) : cur.video_channel_id;
  await sql`UPDATE calendar_booking_types SET slug = ${i.slug ?? cur.slug}, title = ${i.title ?? cur.title}, description = ${i.description ?? cur.description},
    duration_min = ${i.duration_min ?? cur.duration_min}, buffer_before_min = ${i.buffer_before_min ?? cur.buffer_before_min}, buffer_after_min = ${i.buffer_after_min ?? cur.buffer_after_min},
    min_notice_min = ${i.min_notice_min ?? cur.min_notice_min}, max_days_ahead = ${i.max_days_ahead ?? cur.max_days_ahead}, step_min = ${i.step_min ?? cur.step_min},
    max_per_day = ${i.max_per_day !== undefined ? i.max_per_day : cur.max_per_day}, location = ${i.location ?? cur.location}, video_channel_id = ${cid},
    active = ${i.active ?? cur.active}, updated_at = now() WHERE id = ${bid}`;
  return (await sql`SELECT ${BT_COLS} FROM calendar_booking_types WHERE id = ${bid}`)[0];
}
export async function deleteBookingType(uid: string, gid: string, bid: string) {
  await canWrite(uid, gid);
  const r = await sql`DELETE FROM calendar_booking_types WHERE id = ${bid} AND guild_id = ${gid} AND owner_id = ${uid} RETURNING id`;
  if (!r.length) throw notFound("Terminart nicht gefunden");
  return { ok: true };
}
export async function listBookings(uid: string, gid: string) {
  await canRead(uid, gid);
  return sql`SELECT b.id, b.type_id, t.title AS type_title, b.guest_name, b.guest_email, b.note, b.start_at, b.end_at, b.status, b.created_at
    FROM calendar_bookings b JOIN calendar_booking_types t ON t.id = b.type_id
    WHERE t.guild_id = ${gid} AND t.owner_id = ${uid} AND b.end_at > now() - interval '1 day' ORDER BY b.start_at LIMIT 200`;
}

// ------------------------------------------------------------------ Stundenzettel
const TS_COLS = sql`user_id, week_start::text AS week_start, tz, status, total_minutes, note, submitted_at, decided_by, decided_at`;
const monday = (week: string, tz: string) => {
  const b = weekBounds(week, tz);
  if (!b) throw bad("Woche muss ein Datum JJJJ-MM-TT sein");
  if (weekStartOf(b.from, tz) !== week) throw bad("Die Woche muss mit einem Montag beginnen");
  return b;
};

async function weekMinutes(gid: string, uid: string, b: { from: Date; to: Date }) {
  const list = await listTime(gid, b.from, b.to, uid);
  let min = 0, running = false;
  for (const e of list) {
    if (e.running) running = true;
    const s = Math.max(new Date(e.start).getTime(), b.from.getTime()), en = Math.min(e.end ? new Date(e.end).getTime() : Date.now(), b.to.getTime());
    if (en > s) min += (en - s) / 60_000;
  }
  return { minutes: Math.round(min), running };
}

/** Stundenzettel einer Woche: eigener Status + (mit „Server verwalten“) alle eingereichten. */
export async function listTimesheets(uid: string, gid: string, week: string, tz: string) {
  const perms = await canRead(uid, gid);
  const b = monday(week, tz);
  const manager = has(perms, P.MANAGE_GUILD);
  const rows = await sql`SELECT ${TS_COLS} FROM timesheets WHERE guild_id = ${gid} AND week_start = ${week}::date ${manager ? sql`` : sql`AND user_id = ${uid}`} ORDER BY submitted_at`;
  const mine = rows.find((r) => r.user_id === uid) ?? null;
  const { minutes, running } = await weekMinutes(gid, uid, b);
  return { week, manager, mine, myMinutes: minutes, myRunning: running, sheets: rows };
}

export async function submitTimesheet(uid: string, gid: string, week: string, tz: string, note = "") {
  await canRead(uid, gid);
  const z = safeTz(tz);
  const b = monday(week, z);
  const [cur] = await sql`SELECT status FROM timesheets WHERE guild_id = ${gid} AND user_id = ${uid} AND week_start = ${week}::date`;
  if (cur?.status === "approved") throw bad("Diese Woche ist schon freigegeben");
  if (cur?.status === "submitted") throw bad("Diese Woche ist schon eingereicht");
  const { minutes, running } = await weekMinutes(gid, uid, b);
  if (running) throw bad("Stoppe zuerst den laufenden Timer");
  if (minutes <= 0) throw bad("In dieser Woche sind keine Zeiten erfasst");
  await sql`INSERT INTO timesheets (guild_id, user_id, week_start, tz, status, total_minutes, note, submitted_at, decided_by, decided_at)
    VALUES (${gid}, ${uid}, ${week}::date, ${z}, 'submitted', ${minutes}, ${note.slice(0, 500)}, now(), NULL, NULL)
    ON CONFLICT (guild_id, user_id, week_start) DO UPDATE SET status = 'submitted', tz = excluded.tz, total_minutes = excluded.total_minutes, note = excluded.note, submitted_at = now(), decided_by = NULL, decided_at = NULL`;
  const [g] = await sql`SELECT owner_id FROM guilds WHERE id = ${gid}`;
  const [u] = await sql`SELECT display_name FROM users WHERE id = ${uid}`;
  const recipients = new Set<string>(g?.owner_id ? [g.owner_id] : []);
  for (const m of await sql`SELECT user_id FROM members WHERE guild_id = ${gid} LIMIT 60`) {
    if (m.user_id !== uid && !recipients.has(m.user_id) && has(await guildPerms(m.user_id, gid).catch(() => 0), P.MANAGE_GUILD)) recipients.add(m.user_id);
  }
  for (const r of recipients) if (r !== uid) emitToUser(r, "calendar:timesheet", { guildId: gid, week, status: "submitted", name: u?.display_name ?? "Jemand", minutes });
  changed(gid, { kind: "time" });
  return (await sql`SELECT ${TS_COLS} FROM timesheets WHERE guild_id = ${gid} AND user_id = ${uid} AND week_start = ${week}::date`)[0];
}

export async function withdrawTimesheet(uid: string, gid: string, week: string) {
  await canRead(uid, gid);
  const r = await sql`DELETE FROM timesheets WHERE guild_id = ${gid} AND user_id = ${uid} AND week_start = ${week}::date AND status IN ('submitted', 'rejected') RETURNING user_id`;
  if (!r.length) throw bad("Nur eingereichte oder abgelehnte Stundenzettel kannst du zurückziehen");
  changed(gid, { kind: "time" });
  return { ok: true };
}

export async function decideTimesheet(uid: string, gid: string, target: string, week: string, decision: "approve" | "reject" | "reopen", note = "") {
  await canManage(uid, gid);
  const [g] = await sql`SELECT owner_id FROM guilds WHERE id = ${gid}`;
  if (target === uid && g?.owner_id !== uid) throw forbid("Du kannst deinen eigenen Stundenzettel nicht selbst freigeben");
  const [cur] = await sql`SELECT status FROM timesheets WHERE guild_id = ${gid} AND user_id = ${target} AND week_start = ${week}::date`;
  if (!cur) throw notFound("Stundenzettel nicht gefunden");
  if (decision === "reopen") {
    if (cur.status !== "approved") throw bad("Nur freigegebene Stundenzettel kannst du wieder öffnen");
    await sql`DELETE FROM timesheets WHERE guild_id = ${gid} AND user_id = ${target} AND week_start = ${week}::date`;
  } else {
    if (cur.status !== "submitted") throw bad("Dieser Stundenzettel wartet nicht auf eine Entscheidung");
    await sql`UPDATE timesheets SET status = ${decision === "approve" ? "approved" : "rejected"}, decided_by = ${uid}, decided_at = now(), note = ${note ? note.slice(0, 500) : sql`note`} WHERE guild_id = ${gid} AND user_id = ${target} AND week_start = ${week}::date`;
  }
  const [u] = await sql`SELECT display_name FROM users WHERE id = ${uid}`;
  if (target !== uid) emitToUser(target, "calendar:timesheet", { guildId: gid, week, status: decision === "approve" ? "approved" : decision === "reject" ? "rejected" : "reopened", name: u?.display_name ?? "Jemand", note });
  changed(gid, { kind: "time" });
  return (await sql`SELECT ${TS_COLS} FROM timesheets WHERE guild_id = ${gid} AND user_id = ${target} AND week_start = ${week}::date`)[0] ?? { ok: true };
}

// ------------------------------------------------------------------ Berichte
export interface ReportQuery { from: Date; to: Date; group: ReportDim; then: ReportDim | null; user?: string; billable?: boolean; company?: string }
export async function timeReport(uid: string, gid: string, q: ReportQuery) {
  await canRead(uid, gid);
  if (q.to.getTime() - q.from.getTime() > 400 * 86_400_000) throw bad("Zeitraum zu groß (max. 400 Tage)");
  const entries = await listTime(gid, q.from, q.to, q.user);
  const filtered = entries.filter((e) => (q.billable === undefined || e.billable === q.billable) && (!q.company || e.company_id === q.company));
  const rep = buildTimeReport(filtered.map((e) => ({
    user_id: e.user_id, user_name: e.user?.display_name, project: e.project, company_id: e.company_id, company_name: e.company_name, start: e.start, end: e.end, billable: e.billable, rate_cents: e.rate_cents,
  })), q.from, q.to, q.group, q.then);
  return { from: q.from.toISOString(), to: q.to.toISOString(), group: q.group, then: q.then, ...rep };
}

const DIM_LABEL: Record<ReportDim, string> = { customer: "Kunde", project: "Projekt", person: "Person" };
const hm = (min: number) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, "0")}`;
const eur = (c: number) => (c / 100).toFixed(2).replace(".", ",");
export function reportCsv(rep: Awaited<ReturnType<typeof timeReport>>) {
  const head = [DIM_LABEL[rep.group], ...(rep.then ? [DIM_LABEL[rep.then]] : []), "Dauer (h:mm)", "Stunden", "Abrechenbar (h:mm)", "Betrag (EUR)"];
  const rows: (string | number)[][] = [head];
  const line = (a: string, b: string | null, r: { minutes: number; billableMinutes: number; cents: number }) =>
    [a, ...(rep.then ? [b ?? ""] : []), hm(r.minutes), (r.minutes / 60).toFixed(2).replace(".", ","), hm(r.billableMinutes), eur(r.cents)];
  for (const r of rep.rows) {
    if (rep.then && r.children?.length) for (const c of r.children) rows.push(line(r.label, c.label, c));
    else rows.push(line(r.label, rep.then ? "" : null, r));
  }
  rows.push(line("Summe", rep.then ? "" : null, rep.total));
  return toCsv(rows);
}

// ------------------------------------------------------------------ ICS-Import
export async function importIcs(uid: string, gid: string, ics: string, tz: string, dryRun = false) {
  await canWrite(uid, gid);
  if (!/BEGIN:VCALENDAR/i.test(ics)) throw bad("Das ist keine gültige .ics-Datei");
  const parsed = parseIcs(ics, safeTz(tz)).slice(0, 3000);
  const result = { total: parsed.length, imported: 0, skipped: 0, series: parsed.filter((e) => e.recurrence !== "none").length, lossy: parsed.filter((e) => e.lossy).length, failed: [] as { title: string; reason: string }[], preview: parsed.slice(0, 8).map((e) => ({ title: e.title, start: e.start.toISOString(), all_day: e.all_day, recurrence: e.recurrence })) };
  if (dryRun) return result;
  const masters = parsed.filter((e) => !e.recurrence_id);
  const exceptions = parsed.filter((e) => e.recurrence_id);
  const insert = async (e: (typeof parsed)[number], uidKey: string | null, parent: string | null) => {
    const r = await sql`INSERT INTO calendar_events (id, guild_id, title, description, start_at, end_at, all_day, tz, location, attendees, external_attendees,
        recurrence, recurrence_until, recurrence_interval, recurrence_byday, recurrence_nth, recurrence_count, exdates, reminder_minutes, ical_uid, created_by, parent_id, recurrence_id)
      VALUES (${id()}, ${gid}, ${e.title.slice(0, 300)}, ${e.description.slice(0, 20_000)}, ${e.start}, ${e.end}, ${e.all_day}, ${e.tz}, ${e.location.slice(0, 500)}, ${[uid]}, ${e.attendees},
        ${e.recurrence}, ${e.recurrence_until}, ${e.interval}, ${e.byday}, ${e.nth}, ${e.count}, ${e.exdates.map((d) => d.toISOString())}::timestamptz[], ${e.reminder_minutes}, ${uidKey}, ${uid}, ${parent}, ${parent ? e.recurrence_id : null})
      ON CONFLICT (guild_id, ical_uid) WHERE ical_uid IS NOT NULL DO NOTHING RETURNING id`;
    return r[0]?.id as string | undefined;
  };
  for (const e of masters) {
    try { if (await insert(e, e.uid, null)) result.imported++; else result.skipped++; }
    catch (err: any) { result.failed.push({ title: e.title, reason: String(err?.message ?? err).slice(0, 120) }); }
  }
  for (const e of exceptions) {
    try {
      const [m] = e.uid ? await sql`SELECT id FROM calendar_events WHERE guild_id = ${gid} AND ical_uid = ${e.uid}` : [];
      const key = e.uid ? `${e.uid}#${e.recurrence_id!.getTime()}` : null;
      const newId = await insert(e, key, m?.id ?? null);
      if (!newId) { result.skipped++; continue; }
      if (m) await sql`UPDATE calendar_events SET exdates = array_append(exdates, ${e.recurrence_id!}::timestamptz) WHERE id = ${m.id} AND NOT (${e.recurrence_id!}::timestamptz = ANY(exdates))`;
      result.imported++;
    } catch (err: any) { result.failed.push({ title: e.title, reason: String(err?.message ?? err).slice(0, 120) }); }
  }
  if (result.imported) changed(gid);
  return result;
}
