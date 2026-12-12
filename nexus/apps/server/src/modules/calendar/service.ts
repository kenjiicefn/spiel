/** Datenzugriff Kalender + Zeiterfassung – gemeinsam für REST-Routen und Claude-Werkzeuge. */
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { P, has } from "../../lib/perms.js";
import { bad, forbid, guildPerms, notFound } from "../../lib/access.js";
import { emitToGuild } from "../../lib/realtime.js";
import { expandOccurrences, parseDateInput, safeTz, summarizeTime, untilFromDate } from "./logic.js";

export const changed = (gid: string, extra: Record<string, unknown> = {}) => emitToGuild(gid, "hub:update", { guildId: gid, module: "calendar", ...extra });

export async function canRead(uid: string, gid: string) {
  const p = await guildPerms(uid, gid);
  if (!has(p, P.VIEW_CHANNEL)) throw forbid();
  return p;
}
export async function canWrite(uid: string, gid: string) {
  const p = await guildPerms(uid, gid);
  if (!has(p, P.VIEW_CHANNEL) || !has(p, P.MANAGE_DATA)) throw forbid("Du darfst hier keine Termine bearbeiten");
  return p;
}

// ------------------------------------------------------------------ Termine
const COLS = sql`id, guild_id, title, description, start_at, end_at, all_day, tz, location, video_channel_id, video_url, color, attendees,
  external_attendees, recurrence, recurrence_until, exdates, reminder_minutes, link_type, link_id, ical_uid, created_by, created_at, updated_at`;

export const baseId = (raw: string) => String(raw).split("~")[0];

/** Termin bzw. Vorkommen für die API (Vertrag: id, title, start, end, all_day, location, color, link_type, link_id + Extras). */
export function serialize(r: any, occ?: { start: Date; end: Date }) {
  const recurring = r.recurrence !== "none";
  const start = occ?.start ?? new Date(r.start_at), end = occ?.end ?? new Date(r.end_at);
  return {
    id: recurring ? `${r.id}~${start.getTime()}` : r.id,
    event_id: r.id,
    title: r.title,
    description: r.description,
    start: start.toISOString(),
    end: end.toISOString(),
    all_day: r.all_day,
    tz: r.tz,
    location: r.location || null,
    color: r.color ?? null,
    link_type: r.link_type ?? null,
    link_id: r.link_id ?? null,
    video_channel_id: r.video_channel_id ?? null,
    video_url: r.video_url ?? null,
    attendees: r.attendees ?? [],
    external_attendees: r.external_attendees ?? [],
    recurrence: r.recurrence,
    recurrence_until: r.recurrence_until ? new Date(r.recurrence_until).toISOString() : null,
    reminder_minutes: r.reminder_minutes ?? null,
    recurring,
    series_start: new Date(r.start_at).toISOString(),
    created_by: r.created_by,
  };
}

export async function rawEventsInRange(gid: string, from: Date, to: Date, userFilter?: string) {
  const who = userFilter ? sql`AND (created_by = ${userFilter} OR ${userFilter} = ANY(attendees))` : sql``;
  return sql`SELECT ${COLS} FROM calendar_events WHERE guild_id = ${gid} ${who} AND start_at < ${to}
    AND ((recurrence = 'none' AND end_at >= ${from}) OR (recurrence <> 'none' AND (recurrence_until IS NULL OR recurrence_until >= ${from})))
    ORDER BY start_at LIMIT 5000`;
}

export async function listEvents(gid: string, from: Date, to: Date, userFilter?: string) {
  if (!(to > from)) throw bad("„to“ muss nach „from“ liegen");
  if (to.getTime() - from.getTime() > 400 * 86_400_000) throw bad("Zeitraum zu groß (max. 400 Tage)");
  const rows = await rawEventsInRange(gid, from, to, userFilter);
  const out: ReturnType<typeof serialize>[] = [];
  for (const r of rows) {
    for (const o of expandOccurrences({ start: r.start_at, end: r.end_at, all_day: r.all_day, tz: r.tz, recurrence: r.recurrence, recurrence_until: r.recurrence_until, exdates: r.exdates }, from, to)) {
      out.push(serialize(r, o));
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start) || Number(b.all_day) - Number(a.all_day));
}

export async function getEvent(gid: string, rawId: string) {
  const [r] = await sql`SELECT ${COLS} FROM calendar_events WHERE id = ${baseId(rawId)} AND guild_id = ${gid}`;
  if (!r) throw notFound("Termin nicht gefunden");
  return r;
}

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Farbe als #RRGGBB");
export const eventFields = {
  title: z.string().trim().min(1, "Titel fehlt").max(300),
  description: z.string().max(20_000),
  start: z.string().min(8).max(40),
  end: z.string().min(8).max(40),
  all_day: z.boolean(),
  tz: z.string().max(64),
  location: z.string().max(500),
  video_channel_id: z.string().max(64).nullable(),
  video_url: z.string().max(2000).nullable(),
  color: color.nullable(),
  attendees: z.array(z.string().max(64)).max(200),
  external_attendees: z.array(z.string().trim().email("Ungültige E-Mail")).max(200),
  recurrence: z.enum(["none", "daily", "weekly", "monthly"]),
  recurrence_until: z.string().max(40).nullable(),
  reminder_minutes: z.number().int().min(0).max(40320).nullable(),
  link_type: z.enum(["deal", "contact", "task"]).nullable(),
  link_id: z.string().max(100).nullable(),
};
export const eventCreate = z.object(eventFields).partial().required({ title: true, start: true });
export const eventPatch = z.object(eventFields).partial().extend({ occurrence_start: z.string().max(40).optional() });
export type EventCreate = z.infer<typeof eventCreate>;
export type EventPatch = z.infer<typeof eventPatch>;

const HOUR = 3_600_000, DAY = 86_400_000;

function parseWhen(v: string, tz: string, allDay: boolean, label: string): Date {
  const p = parseDateInput(v, tz);
  if (!p) throw bad(`${label}: ungültiges Datum`);
  if (allDay) { const d = p.date; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); }
  return p.date;
}

async function cleanRefs(gid: string, v: { attendees?: string[]; video_channel_id?: string | null }) {
  const out: { attendees?: string[]; video_channel_id?: string | null } = {};
  if (v.attendees) {
    const uniq = [...new Set(v.attendees)];
    const ok = uniq.length ? await sql`SELECT user_id FROM members WHERE guild_id = ${gid} AND user_id IN ${sql(uniq)}` : [];
    const set = new Set(ok.map((r) => r.user_id));
    out.attendees = uniq.filter((u) => set.has(u));
  }
  if (v.video_channel_id !== undefined) {
    if (v.video_channel_id) {
      const [c] = await sql`SELECT id FROM channels WHERE id = ${v.video_channel_id} AND guild_id = ${gid} AND type IN ('voice', 'stage')`;
      if (!c) throw bad("Sprachkanal nicht gefunden");
    }
    out.video_channel_id = v.video_channel_id;
  }
  return out;
}

export async function createEvent(uid: string, gid: string, input: EventCreate) {
  await canWrite(uid, gid);
  const allDay = !!input.all_day;
  const tz = safeTz(input.tz);
  const start = parseWhen(input.start, tz, allDay, "Beginn");
  let end = input.end ? parseWhen(input.end, tz, allDay, "Ende") : new Date(start.getTime() + (allDay ? DAY : HOUR));
  if (allDay && end <= start) end = new Date(start.getTime() + DAY);
  if (end < start) throw bad("Das Ende liegt vor dem Beginn");
  const refs = await cleanRefs(gid, { attendees: input.attendees ?? [uid], video_channel_id: input.video_channel_id ?? null });
  const rec = input.recurrence ?? "none";
  const until = rec === "none" ? null : untilFromDate(input.recurrence_until, tz, allDay);
  const eid = id();
  await sql`INSERT INTO calendar_events (id, guild_id, title, description, start_at, end_at, all_day, tz, location, video_channel_id, video_url, color,
      attendees, external_attendees, recurrence, recurrence_until, reminder_minutes, link_type, link_id, created_by)
    VALUES (${eid}, ${gid}, ${input.title}, ${input.description ?? ""}, ${start}, ${end}, ${allDay}, ${tz}, ${input.location ?? ""},
      ${refs.video_channel_id ?? null}, ${input.video_url || null}, ${input.color ?? null}, ${refs.attendees ?? []}, ${input.external_attendees ?? []},
      ${rec}, ${until}, ${input.reminder_minutes ?? null}, ${input.link_type ?? null}, ${input.link_type ? input.link_id ?? null : null}, ${uid})`;
  changed(gid);
  return serialize(await getEvent(gid, eid));
}

export async function updateEvent(uid: string, gid: string, rawId: string, patch: EventPatch) {
  await canWrite(uid, gid);
  const cur = await getEvent(gid, rawId);
  const allDay = patch.all_day ?? cur.all_day;
  const tz = safeTz(patch.tz ?? cur.tz);
  let start: Date = new Date(cur.start_at), end: Date = new Date(cur.end_at);
  const recurring = cur.recurrence !== "none";
  if (patch.start !== undefined || patch.end !== undefined || patch.all_day !== undefined) {
    const ns = patch.start !== undefined ? parseWhen(patch.start, tz, allDay, "Beginn") : allDay ? parseWhen(start.toISOString(), "UTC", true, "Beginn") : start;
    let ne = patch.end !== undefined ? parseWhen(patch.end, tz, allDay, "Ende") : new Date(ns.getTime() + (end.getTime() - start.getTime()));
    if (allDay && ne <= ns) ne = new Date(ns.getTime() + DAY);
    if (!allDay && cur.all_day && patch.end === undefined) ne = new Date(ns.getTime() + HOUR);
    if (ne < ns) throw bad("Das Ende liegt vor dem Beginn");
    if (recurring && patch.occurrence_start) {
      // Ein Vorkommen wurde verschoben → ganze Serie um dieselbe Differenz verschieben
      const occ = new Date(patch.occurrence_start);
      if (isNaN(occ.getTime())) throw bad("occurrence_start ungültig");
      const shift = ns.getTime() - occ.getTime();
      const dur = ne.getTime() - ns.getTime();
      start = new Date(start.getTime() + shift);
      end = new Date(start.getTime() + dur);
    } else { start = ns; end = ne; }
  }
  const refs = await cleanRefs(gid, { attendees: patch.attendees, video_channel_id: patch.video_channel_id });
  const rec = patch.recurrence ?? cur.recurrence;
  let until: Date | null = cur.recurrence_until;
  if (patch.recurrence_until !== undefined) until = untilFromDate(patch.recurrence_until, tz, allDay);
  if (rec === "none") until = null;
  const linkType = patch.link_type !== undefined ? patch.link_type : cur.link_type;
  const linkId = linkType ? (patch.link_id !== undefined ? patch.link_id : cur.link_id) : null;
  await sql`UPDATE calendar_events SET
      title = ${patch.title ?? cur.title}, description = ${patch.description ?? cur.description},
      start_at = ${start}, end_at = ${end}, all_day = ${allDay}, tz = ${tz}, location = ${patch.location ?? cur.location},
      video_channel_id = ${refs.video_channel_id !== undefined ? refs.video_channel_id : cur.video_channel_id},
      video_url = ${patch.video_url !== undefined ? patch.video_url || null : cur.video_url},
      color = ${patch.color !== undefined ? patch.color : cur.color},
      attendees = ${refs.attendees ?? cur.attendees}, external_attendees = ${patch.external_attendees ?? cur.external_attendees},
      recurrence = ${rec}, recurrence_until = ${until}, exdates = ${rec === "none" ? [] : cur.exdates},
      reminder_minutes = ${patch.reminder_minutes !== undefined ? patch.reminder_minutes : cur.reminder_minutes},
      link_type = ${linkType ?? null}, link_id = ${linkId ?? null}, updated_at = now()
    WHERE id = ${cur.id}`;
  changed(gid);
  return serialize(await getEvent(gid, cur.id));
}

/** Löscht einen Termin; bei Serien mit `occurrence` nur dieses eine Vorkommen. */
export async function deleteEvent(uid: string, gid: string, rawId: string, occurrence?: string | null) {
  const perms = await canWrite(uid, gid);
  const cur = await getEvent(gid, rawId);
  if (cur.created_by && cur.created_by !== uid && !has(perms, P.MANAGE_GUILD) && !(cur.attendees ?? []).includes(uid)) {
    throw forbid("Nur Ersteller, Teilnehmer oder Admins können diesen Termin löschen");
  }
  const occ = occurrence ?? (String(rawId).includes("~") ? new Date(Number(String(rawId).split("~")[1])).toISOString() : null);
  if (cur.recurrence !== "none" && occ) {
    const d = new Date(occ);
    if (isNaN(d.getTime())) throw bad("Vorkommen ungültig");
    await sql`UPDATE calendar_events SET exdates = array_append(exdates, ${d}::timestamptz), updated_at = now() WHERE id = ${cur.id}`;
    changed(gid);
    return { ok: true, scope: "occurrence" as const };
  }
  await sql`DELETE FROM calendar_events WHERE id = ${cur.id}`;
  changed(gid);
  return { ok: true, scope: "series" as const };
}

/** Belegte Zeiten von Personen (Termine als Ersteller oder Teilnehmer, inkl. Serien). */
export async function busyFor(gid: string, userIds: string[], from: Date, to: Date) {
  const rows = await sql`SELECT ${COLS} FROM calendar_events WHERE guild_id = ${gid} AND start_at < ${to}
    AND (created_by IN ${sql(userIds)} OR attendees && ${userIds}::text[]) AND all_day = false
    AND ((recurrence = 'none' AND end_at >= ${from}) OR (recurrence <> 'none' AND (recurrence_until IS NULL OR recurrence_until >= ${from})))`;
  const busy: { start: Date; end: Date; title: string }[] = [];
  for (const r of rows) for (const o of expandOccurrences({ start: r.start_at, end: r.end_at, tz: r.tz, recurrence: r.recurrence, recurrence_until: r.recurrence_until, exdates: r.exdates }, from, to)) busy.push({ ...o, title: r.title });
  return busy;
}

/** Mitglieder anhand von Namen auflösen (Anzeigename, Nutzername, Spitzname; Teiltreffer erlaubt). */
export async function resolveMembers(gid: string, names: string[]) {
  const ms = await sql`SELECT u.id, u.username, u.display_name, m.nick FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${gid}`;
  const ids: string[] = [], unknown: string[] = [];
  for (const raw of names) {
    const n = String(raw).trim().toLowerCase().replace(/^@/, "");
    if (!n) continue;
    const exact = ms.find((m) => [m.id, m.username, m.display_name, m.nick].some((x) => x && String(x).toLowerCase() === n));
    const part = exact ?? ms.find((m) => [m.username, m.display_name, m.nick].some((x) => x && String(x).toLowerCase().includes(n)));
    if (part) ids.push(part.id); else unknown.push(raw);
  }
  return { ids: [...new Set(ids)], unknown };
}

// ------------------------------------------------------------------ Zeiterfassung
const TCOLS = sql`t.id, t.guild_id, t.user_id, t.description, t.project_label, t.task_id, t.start_at, t.end_at, t.billable, t.rate_cents, t.currency, t.created_at,
  u.display_name, u.username, u.avatar_url, u.accent_color`;

export function serializeTime(r: any) {
  return {
    id: r.id, guild_id: r.guild_id, user_id: r.user_id, description: r.description, project: r.project_label, project_label: r.project_label,
    task_id: r.task_id, start: new Date(r.start_at).toISOString(), end: r.end_at ? new Date(r.end_at).toISOString() : null,
    billable: r.billable, rate_cents: r.rate_cents, currency: r.currency, running: !r.end_at,
    user: r.display_name !== undefined ? { id: r.user_id, display_name: r.display_name, username: r.username, avatar_url: r.avatar_url, accent_color: r.accent_color } : undefined,
  };
}

export const timeFields = {
  description: z.string().max(1000),
  project: z.string().max(120),
  task_id: z.string().max(64).nullable(),
  start: z.string().min(8).max(40),
  end: z.string().min(8).max(40).nullable(),
  billable: z.boolean(),
  rate_cents: z.number().int().min(0).max(10_000_000).nullable(),
};
export const timeCreate = z.object(timeFields).partial().required({ start: true, end: true });
export const timePatch = z.object(timeFields).partial();
export const timerStart = z.object({ description: timeFields.description, project: timeFields.project, task_id: timeFields.task_id, billable: timeFields.billable, rate_cents: timeFields.rate_cents }).partial();

export async function listTime(gid: string, from: Date, to: Date, userId?: string) {
  const who = userId ? sql`AND t.user_id = ${userId}` : sql``;
  const rows = await sql`SELECT ${TCOLS} FROM time_entries t JOIN users u ON u.id = t.user_id
    WHERE t.guild_id = ${gid} ${who} AND t.start_at < ${to} AND coalesce(t.end_at, now()) > ${from} ORDER BY t.start_at DESC LIMIT 5000`;
  return rows.map(serializeTime);
}

async function getTime(gid: string, tid: string) {
  const [r] = await sql`SELECT ${TCOLS} FROM time_entries t JOIN users u ON u.id = t.user_id WHERE t.id = ${tid} AND t.guild_id = ${gid}`;
  if (!r) throw notFound("Eintrag nicht gefunden");
  return r;
}

export async function currentTimer(uid: string, gid: string) {
  const [r] = await sql`SELECT ${TCOLS} FROM time_entries t JOIN users u ON u.id = t.user_id WHERE t.user_id = ${uid} AND t.guild_id = ${gid} AND t.end_at IS NULL`;
  return r ? serializeTime(r) : null;
}

/** Startet einen Timer. Läuft bereits einer (auch in einem anderen Server), wird er vorher gestoppt. */
export async function startTimer(uid: string, gid: string, i: z.infer<typeof timerStart>) {
  await canRead(uid, gid);
  const tid = id();
  const stopped = await sql.begin(async (tx) => {
    const s = await tx`UPDATE time_entries SET end_at = greatest(now(), start_at) WHERE user_id = ${uid} AND end_at IS NULL RETURNING id, guild_id`;
    await tx`INSERT INTO time_entries (id, guild_id, user_id, description, project_label, task_id, start_at, billable, rate_cents)
      VALUES (${tid}, ${gid}, ${uid}, ${i.description ?? ""}, ${(i.project ?? "").trim()}, ${i.task_id ?? null}, now(), ${i.billable ?? true}, ${i.rate_cents ?? null})`;
    return s;
  });
  for (const s of stopped) if (s.guild_id !== gid) changed(s.guild_id, { kind: "time" });
  changed(gid, { kind: "time" });
  return { entry: serializeTime(await getTime(gid, tid)), stopped: stopped.map((s) => s.id) };
}

export async function stopTimer(uid: string, gid: string) {
  await canRead(uid, gid);
  const [r] = await sql`UPDATE time_entries SET end_at = greatest(now(), start_at) WHERE user_id = ${uid} AND guild_id = ${gid} AND end_at IS NULL RETURNING id`;
  if (!r) return null;
  changed(gid, { kind: "time" });
  return serializeTime(await getTime(gid, r.id));
}

function parseTs(v: string, tz: string, label: string) {
  const p = parseDateInput(v, tz);
  if (!p) throw bad(`${label}: ungültiges Datum`);
  return p.date;
}

export async function createTime(uid: string, gid: string, i: z.infer<typeof timeCreate>, tz = "Europe/Berlin") {
  await canRead(uid, gid);
  const start = parseTs(i.start, tz, "Beginn");
  const end = i.end ? parseTs(i.end, tz, "Ende") : null;
  if (!end) throw bad("Ende fehlt – zum Mitstoppen den Timer verwenden");
  if (end < start) throw bad("Das Ende liegt vor dem Beginn");
  if (end.getTime() - start.getTime() > 7 * DAY) throw bad("Ein Eintrag darf höchstens 7 Tage lang sein");
  const tid = id();
  await sql`INSERT INTO time_entries (id, guild_id, user_id, description, project_label, task_id, start_at, end_at, billable, rate_cents)
    VALUES (${tid}, ${gid}, ${uid}, ${i.description ?? ""}, ${(i.project ?? "").trim()}, ${i.task_id ?? null}, ${start}, ${end}, ${i.billable ?? true}, ${i.rate_cents ?? null})`;
  changed(gid, { kind: "time" });
  return serializeTime(await getTime(gid, tid));
}

async function mayEditTime(uid: string, gid: string, row: any) {
  const p = await canRead(uid, gid);
  if (row.user_id !== uid && !has(p, P.MANAGE_GUILD)) throw forbid("Du kannst nur deine eigenen Zeiten bearbeiten");
}

export async function updateTime(uid: string, gid: string, tid: string, i: z.infer<typeof timePatch>, tz = "Europe/Berlin") {
  const cur = await getTime(gid, tid);
  await mayEditTime(uid, gid, cur);
  const start = i.start ? parseTs(i.start, tz, "Beginn") : new Date(cur.start_at);
  const end = i.end === undefined ? (cur.end_at ? new Date(cur.end_at) : null) : i.end === null ? null : parseTs(i.end, tz, "Ende");
  if (end && end < start) throw bad("Das Ende liegt vor dem Beginn");
  if (!end && cur.end_at) throw bad("Ein abgeschlossener Eintrag kann nicht wieder gestartet werden");
  await sql`UPDATE time_entries SET description = ${i.description ?? cur.description}, project_label = ${i.project !== undefined ? i.project.trim() : cur.project_label},
    task_id = ${i.task_id !== undefined ? i.task_id : cur.task_id}, start_at = ${start}, end_at = ${end}, billable = ${i.billable ?? cur.billable},
    rate_cents = ${i.rate_cents !== undefined ? i.rate_cents : cur.rate_cents} WHERE id = ${tid}`;
  changed(gid, { kind: "time" });
  return serializeTime(await getTime(gid, tid));
}

export async function deleteTime(uid: string, gid: string, tid: string) {
  const cur = await getTime(gid, tid);
  await mayEditTime(uid, gid, cur);
  await sql`DELETE FROM time_entries WHERE id = ${tid}`;
  changed(gid, { kind: "time" });
  return { ok: true };
}

export async function timeSummary(gid: string, from: Date, to: Date, tz: string, userId?: string) {
  const entries = await listTime(gid, from, to, userId);
  return summarizeTime(entries.map((e) => ({ ...e, project_label: e.project })), from, to, new Date(), tz);
}

/** Standard-Zeitraum: aktuelle Woche (Mo–So) in `tz`. */
export function weekRange(tz: string, now = new Date()) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" });
  const parts = Object.fromEntries(f.formatToParts(now).map((p) => [p.type, p.value]));
  const wd = ({ Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 } as Record<string, number>)[parts.weekday] ?? 0;
  const d = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day - wd));
  const s = parseDateInput(`${d.toISOString().slice(0, 10)}T00:00`, tz)!.date;
  const e = parseDateInput(`${new Date(d.getTime() + 7 * DAY).toISOString().slice(0, 10)}T00:00`, tz)!.date;
  return { from: s, to: e };
}
