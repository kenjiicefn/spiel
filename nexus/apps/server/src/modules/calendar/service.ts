/** Datenzugriff Kalender + Zeiterfassung – gemeinsam für REST-Routen und Claude-Werkzeuge. */
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { P, has } from "../../lib/perms.js";
import { HttpError, bad, forbid, guildPerms, notFound } from "../../lib/access.js";
import { emitToGuild, emitToUser } from "../../lib/realtime.js";
import { notify } from "../../lib/notify.js";
import { expandOccurrences, occurrencesBefore, parseDateInput, safeTz, summarizeTime, untilFromDate, wallClock, weekBounds as weekBoundsOf } from "./logic.js";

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
export async function canManage(uid: string, gid: string) {
  const p = await guildPerms(uid, gid);
  if (!has(p, P.VIEW_CHANNEL) || !has(p, P.MANAGE_GUILD)) throw forbid("Dafür brauchst du das Recht „Server verwalten“");
  return p;
}

// ------------------------------------------------------------------ Termine
const COLS = sql`id, guild_id, title, description, start_at, end_at, all_day, tz, location, video_channel_id, video_url, color, attendees,
  external_attendees, recurrence, recurrence_until, exdates, reminder_minutes, link_type, link_id, ical_uid, created_by, created_at, updated_at,
  recurrence_interval, recurrence_byday, recurrence_nth, recurrence_count, parent_id, recurrence_id, resource_ids, booking_id`;

export const baseId = (raw: string) => String(raw).split("~")[0];

export const seriesOf = (r: any) => ({
  start: r.start_at, end: r.end_at, all_day: r.all_day, tz: r.tz, recurrence: r.recurrence, recurrence_until: r.recurrence_until, exdates: r.exdates,
  interval: r.recurrence_interval, byday: r.recurrence_byday, nth: r.recurrence_nth, count: r.recurrence_count,
});

export type RsvpMap = Record<string, "accepted" | "declined" | "tentative">;

/** Termin bzw. Vorkommen für die API (Vertrag: id, title, start, end, all_day, location, color, link_type, link_id + Extras). */
export function serialize(r: any, occ?: { start: Date; end: Date }, rsvp?: RsvpMap) {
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
    recurrence_interval: r.recurrence_interval ?? 1,
    recurrence_byday: r.recurrence_byday ?? [],
    recurrence_nth: r.recurrence_nth ?? null,
    recurrence_count: r.recurrence_count ?? null,
    reminder_minutes: r.reminder_minutes ?? null,
    recurring,
    series_start: new Date(r.start_at).toISOString(),
    created_by: r.created_by,
    resource_ids: r.resource_ids ?? [],
    exception: !!r.parent_id,
    booked: !!r.booking_id,
    rsvp: rsvp ?? {},
  };
}

async function rsvpFor(eventIds: string[]): Promise<Map<string, RsvpMap>> {
  const out = new Map<string, RsvpMap>();
  if (!eventIds.length) return out;
  const rows = await sql`SELECT event_id, user_id, status FROM calendar_rsvp WHERE event_id IN ${sql(eventIds)}`;
  for (const r of rows) { const m = out.get(r.event_id) ?? {}; m[r.user_id] = r.status; out.set(r.event_id, m); }
  return out;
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
  const rsvp = await rsvpFor(rows.map((r) => r.id));
  const out: ReturnType<typeof serialize>[] = [];
  for (const r of rows) {
    for (const o of expandOccurrences(seriesOf(r), from, to)) out.push(serialize(r, o, rsvp.get(r.id)));
  }
  return out.sort((a, b) => a.start.localeCompare(b.start) || Number(b.all_day) - Number(a.all_day));
}

export async function getEvent(gid: string, rawId: string) {
  const [r] = await sql`SELECT ${COLS} FROM calendar_events WHERE id = ${baseId(rawId)} AND guild_id = ${gid}`;
  if (!r) throw notFound("Termin nicht gefunden");
  return r;
}
export async function getEventFull(gid: string, rawId: string) {
  const r = await getEvent(gid, rawId);
  return serialize(r, undefined, (await rsvpFor([r.id])).get(r.id));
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
  recurrence: z.enum(["none", "daily", "weekly", "monthly", "yearly"]),
  recurrence_until: z.string().max(40).nullable(),
  recurrence_interval: z.number().int().min(1).max(99),
  recurrence_byday: z.array(z.number().int().min(0).max(6)).max(7),
  recurrence_nth: z.number().int().refine((n) => [-1, 1, 2, 3, 4].includes(n), "n-ter Wochentag: 1–4 oder -1 (letzter)").nullable(),
  recurrence_count: z.number().int().min(1).max(1000).nullable(),
  reminder_minutes: z.number().int().min(0).max(40320).nullable(),
  link_type: z.enum(["deal", "contact", "task"]).nullable(),
  link_id: z.string().max(100).nullable(),
  resource_ids: z.array(z.string().max(64)).max(20),
};
export const eventCreate = z.object(eventFields).partial().required({ title: true, start: true });
export const eventPatch = z.object(eventFields).partial().extend({
  occurrence_start: z.string().max(40).optional(),
  /** Bei Serien: „this“ nur dieses Vorkommen, „following“ dieses und alle folgenden, „all“ (Standard) die ganze Serie */
  scope: z.enum(["this", "following", "all"]).optional(),
});
export type EventCreate = z.infer<typeof eventCreate>;
export type EventPatch = z.infer<typeof eventPatch>;

const HOUR = 3_600_000, DAY = 86_400_000;

function parseWhen(v: string, tz: string, allDay: boolean, label: string): Date {
  const p = parseDateInput(v, tz);
  if (!p) throw bad(`${label}: ungültiges Datum`);
  if (allDay) { const d = p.date; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); }
  return p.date;
}

async function cleanRefs(gid: string, v: { attendees?: string[]; video_channel_id?: string | null; resource_ids?: string[] }) {
  const out: { attendees?: string[]; video_channel_id?: string | null; resource_ids?: string[] } = {};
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
  if (v.resource_ids) {
    const uniq = [...new Set(v.resource_ids)];
    const ok = uniq.length ? await sql`SELECT id FROM calendar_resources WHERE guild_id = ${gid} AND active AND id IN ${sql(uniq)}` : [];
    if (ok.length !== uniq.length) throw bad("Ressource nicht gefunden oder deaktiviert");
    out.resource_ids = uniq;
  }
  return out;
}

// ---- Ressourcen-Doppelbuchung
const fmtWhen = (d: Date, tz: string, allDay: boolean) => allDay
  ? d.toLocaleDateString("de-DE", { timeZone: "UTC", day: "2-digit", month: "2-digit" })
  : d.toLocaleString("de-DE", { timeZone: tz, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Wirft 409, wenn eine der Ressourcen im Zeitraum der (Serien-)Termine schon belegt ist. Prüft bis zu 12 Monate voraus. */
export async function assertResourcesFree(gid: string, resourceIds: string[], series: ReturnType<typeof seriesOf>, excludeIds: string[]) {
  if (!resourceIds.length) return;
  const s0 = new Date(series.start).getTime();
  const horizon = s0 + 366 * DAY;
  const to = new Date(Math.min(horizon, series.recurrence_until ? new Date(series.recurrence_until).getTime() + 1 : horizon, Number.MAX_SAFE_INTEGER));
  const from = new Date(s0);
  const mine = expandOccurrences(series, from, new Date(Math.max(to.getTime(), s0 + 1)), 400);
  if (!mine.length) return;
  const others = await sql`SELECT ${COLS} FROM calendar_events WHERE guild_id = ${gid} AND resource_ids && ${resourceIds}::text[] AND NOT (id = ANY(${excludeIds}::text[]))
    AND start_at < ${to} AND ((recurrence = 'none' AND end_at > ${from}) OR (recurrence <> 'none' AND (recurrence_until IS NULL OR recurrence_until >= ${from}))) LIMIT 2000`;
  const names = new Map((await sql`SELECT id, name FROM calendar_resources WHERE id IN ${sql(resourceIds)}`).map((r) => [r.id, r.name as string]));
  const hits: string[] = [];
  for (const o of others) {
    const shared = (o.resource_ids as string[]).filter((x) => resourceIds.includes(x));
    for (const oc of expandOccurrences(seriesOf(o), from, to, 400)) {
      const a = oc.start.getTime(), b = Math.max(oc.end.getTime(), a + 1);
      const hit = mine.find((m) => { const ms0 = m.start.getTime(), me = Math.max(m.end.getTime(), ms0 + 1); return ms0 < b && me > a; });
      if (hit) { hits.push(`${names.get(shared[0]) ?? "Ressource"} ist am ${fmtWhen(hit.start, series.tz ?? "Europe/Berlin", !!series.all_day)} schon durch „${o.title}“ belegt`); break; }
    }
    if (hits.length >= 3) break;
  }
  if (hits.length) throw new HttpError(409, `Doppelbuchung: ${hits.join("; ")}`);
}

// ---- Einladungen
async function notifyInvites(gid: string, ev: any, userIds: string[], by: string) {
  const targets = [...new Set(userIds)].filter((u) => u !== by);
  if (!targets.length) return;
  const [u] = await sql`SELECT display_name FROM users WHERE id = ${by}`;
  for (const t of targets) emitToUser(t, "calendar:invite", { guildId: gid, eventId: ev.id, title: ev.title, start: new Date(ev.start_at).toISOString(), all_day: ev.all_day, by: u?.display_name ?? "Jemand" });
  for (const t of targets) void notify(t, "invite", { title: `${u?.display_name ?? "Jemand"} hat dich zu „${ev.title}“ eingeladen`, body: new Date(ev.start_at).toLocaleString("de-DE", { timeZone: "Europe/Berlin", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }), guildId: gid, actorId: by, link: { guildId: gid, hub: "calendar", eventId: ev.id }, dedupeKey: `invite:${ev.id}:${new Date(ev.start_at).getTime()}`, toast: false });
}

type Next = {
  title: string; description: string; start: Date; end: Date; all_day: boolean; tz: string; location: string;
  video_channel_id: string | null; video_url: string | null; color: string | null; attendees: string[]; external_attendees: string[];
  recurrence: string; until: Date | null; interval: number; byday: number[]; nth: number | null; count: number | null;
  reminder_minutes: number | null; link_type: string | null; link_id: string | null; resource_ids: string[];
};

/** Rechnet Eingabe (Anlegen) bzw. Änderung (Patch) gegen den aktuellen Stand zu den endgültigen Spaltenwerten. */
async function computeNext(gid: string, uid: string, cur: any | null, patch: EventPatch & Partial<EventCreate>, shiftFrom?: Date): Promise<Next> {
  const allDay = patch.all_day ?? cur?.all_day ?? false;
  const tz = safeTz(patch.tz ?? cur?.tz);
  let start: Date, end: Date;
  if (!cur) {
    start = parseWhen(patch.start!, tz, allDay, "Beginn");
    end = patch.end ? parseWhen(patch.end, tz, allDay, "Ende") : new Date(start.getTime() + (allDay ? DAY : HOUR));
    if (allDay && end <= start) end = new Date(start.getTime() + DAY);
    if (end < start) throw bad("Das Ende liegt vor dem Beginn");
  } else {
    start = new Date(cur.start_at); end = new Date(cur.end_at);
    if (patch.start !== undefined || patch.end !== undefined || patch.all_day !== undefined) {
      const ns = patch.start !== undefined ? parseWhen(patch.start, tz, allDay, "Beginn") : allDay ? parseWhen(start.toISOString(), "UTC", true, "Beginn") : start;
      let ne = patch.end !== undefined ? parseWhen(patch.end, tz, allDay, "Ende") : new Date(ns.getTime() + (end.getTime() - start.getTime()));
      if (allDay && ne <= ns) ne = new Date(ns.getTime() + DAY);
      if (!allDay && cur.all_day && patch.end === undefined) ne = new Date(ns.getTime() + HOUR);
      if (ne < ns) throw bad("Das Ende liegt vor dem Beginn");
      if (shiftFrom) {
        // Ein Vorkommen wurde verschoben → ganze Serie um dieselbe Differenz verschieben
        const shift = ns.getTime() - shiftFrom.getTime();
        const dur = ne.getTime() - ns.getTime();
        start = new Date(start.getTime() + shift);
        end = new Date(start.getTime() + dur);
      } else { start = ns; end = ne; }
    }
  }
  const refs = await cleanRefs(gid, { attendees: patch.attendees, video_channel_id: patch.video_channel_id, resource_ids: patch.resource_ids });
  const rec = patch.recurrence ?? cur?.recurrence ?? "none";
  let until: Date | null = cur?.recurrence_until ? new Date(cur.recurrence_until) : null;
  if (patch.recurrence_until !== undefined) until = untilFromDate(patch.recurrence_until, tz, allDay);
  let interval = patch.recurrence_interval ?? cur?.recurrence_interval ?? 1;
  let byday: number[] = patch.recurrence_byday ?? cur?.recurrence_byday ?? [];
  let nth: number | null = patch.recurrence_nth !== undefined ? patch.recurrence_nth : cur?.recurrence_nth ?? null;
  let count: number | null = patch.recurrence_count !== undefined ? patch.recurrence_count : cur?.recurrence_count ?? null;
  if (shiftFrom && cur && patch.recurrence_byday === undefined && byday.length) {
    // Verschiebung um ganze Wochentage → Wochentage der Serie mitziehen
    const tzW = allDay ? "UTC" : tz;
    const dd = (wallClock(start.getTime(), tzW).wd - wallClock(new Date(cur.start_at).getTime(), tzW).wd + 7) % 7;
    byday = byday.map((d: number) => (d + dd) % 7);
  }
  if (rec === "none") { until = null; interval = 1; byday = []; nth = null; count = null; }
  else {
    if (rec !== "weekly" && !(rec === "monthly" && nth)) byday = [];
    if (rec === "monthly" && nth && !byday.length) byday = [wallClock(start.getTime(), allDay ? "UTC" : tz).wd];
    if (rec !== "monthly") nth = null;
    if (count) until = null;
    if (until && until < start) throw bad("Das Serienende liegt vor dem Beginn");
  }
  const linkType = patch.link_type !== undefined ? patch.link_type : cur?.link_type ?? null;
  const linkId = linkType ? (patch.link_id !== undefined ? patch.link_id : cur?.link_id ?? null) : null;
  return {
    title: patch.title ?? cur?.title, description: patch.description ?? cur?.description ?? "", start, end, all_day: allDay, tz,
    location: patch.location ?? cur?.location ?? "",
    video_channel_id: refs.video_channel_id !== undefined ? refs.video_channel_id : cur?.video_channel_id ?? null,
    video_url: patch.video_url !== undefined ? patch.video_url || null : cur?.video_url ?? null,
    color: patch.color !== undefined ? patch.color : cur?.color ?? null,
    attendees: refs.attendees ?? cur?.attendees ?? [uid], external_attendees: patch.external_attendees ?? cur?.external_attendees ?? [],
    recurrence: rec, until, interval, byday, nth, count,
    reminder_minutes: patch.reminder_minutes !== undefined ? patch.reminder_minutes : cur?.reminder_minutes ?? null,
    link_type: linkType, link_id: linkId, resource_ids: refs.resource_ids ?? cur?.resource_ids ?? [],
  };
}

const nextSeries = (n: Next, exdates: Date[] = []) => ({
  start: n.start, end: n.end, all_day: n.all_day, tz: n.tz, recurrence: n.recurrence, recurrence_until: n.until, exdates,
  interval: n.interval, byday: n.byday, nth: n.nth, count: n.count,
});

async function insertEvent(tx: any, eid: string, gid: string, n: Next, extra: { created_by: string | null; parent_id?: string | null; recurrence_id?: Date | null; booking_id?: string | null; exdates?: Date[]; ical_uid?: string | null }) {
  await tx`INSERT INTO calendar_events (id, guild_id, title, description, start_at, end_at, all_day, tz, location, video_channel_id, video_url, color,
      attendees, external_attendees, recurrence, recurrence_until, exdates, reminder_minutes, link_type, link_id, created_by,
      recurrence_interval, recurrence_byday, recurrence_nth, recurrence_count, parent_id, recurrence_id, resource_ids, booking_id, ical_uid)
    VALUES (${eid}, ${gid}, ${n.title}, ${n.description}, ${n.start}, ${n.end}, ${n.all_day}, ${n.tz}, ${n.location},
      ${n.video_channel_id}, ${n.video_url}, ${n.color}, ${n.attendees}, ${n.external_attendees},
      ${n.recurrence}, ${n.until}, ${(extra.exdates ?? []).map((d) => d.toISOString())}::timestamptz[], ${n.reminder_minutes}, ${n.link_type}, ${n.link_id}, ${extra.created_by},
      ${n.interval}, ${n.byday}, ${n.nth}, ${n.count}, ${extra.parent_id ?? null}, ${extra.recurrence_id ?? null}, ${n.resource_ids}, ${extra.booking_id ?? null}, ${extra.ical_uid ?? null})`;
}

export async function createEvent(uid: string, gid: string, input: EventCreate, opts: { skipPerm?: boolean; booking_id?: string; created_by?: string } = {}) {
  if (!opts.skipPerm) await canWrite(uid, gid);
  const n = await computeNext(gid, uid, null, { ...input, attendees: input.attendees ?? [uid] } as any);
  if (n.resource_ids.length) await assertResourcesFree(gid, n.resource_ids, nextSeries(n), []);
  const eid = id();
  await insertEvent(sql, eid, gid, n, { created_by: opts.created_by ?? uid, booking_id: opts.booking_id });
  const row = await getEvent(gid, eid);
  await notifyInvites(gid, row, n.attendees, uid);
  changed(gid);
  return serialize(row);
}

export async function updateEvent(uid: string, gid: string, rawId: string, patch: EventPatch) {
  await canWrite(uid, gid);
  const cur = await getEvent(gid, rawId);
  const recurring = cur.recurrence !== "none";
  const occRaw = patch.occurrence_start ?? (String(rawId).includes("~") ? new Date(Number(String(rawId).split("~")[1])).toISOString() : undefined);
  const occ = occRaw ? new Date(occRaw) : null;
  if (occ && isNaN(occ.getTime())) throw bad("occurrence_start ungültig");
  const scope = recurring ? patch.scope ?? "all" : "all";
  const dur = new Date(cur.end_at).getTime() - new Date(cur.start_at).getTime();

  if (recurring && scope !== "all" && !occ) throw bad("Für „nur dieser“ bzw. „dieser und folgende“ fehlt das Vorkommen (occurrence_start)");
  const isFirst = !!occ && Math.abs(occ.getTime() - new Date(cur.start_at).getTime()) < 1000;

  // ---- nur dieses Vorkommen → Ausnahme-Termin
  if (recurring && scope === "this" && occ) {
    const base = { ...cur, start_at: occ, end_at: new Date(occ.getTime() + dur) };
    const { scope: _s, occurrence_start: _o, recurrence: _r, ...rest } = patch;
    const n = await computeNext(gid, uid, base, { ...rest, recurrence: "none" });
    n.until = null; n.interval = 1; n.byday = []; n.nth = null; n.count = null;
    if (n.resource_ids.length) await assertResourcesFree(gid, n.resource_ids, nextSeries(n), [cur.id]);
    const eid = id();
    await sql.begin(async (tx) => {
      await tx`UPDATE calendar_events SET exdates = array_append(exdates, ${occ}::timestamptz), updated_at = now() WHERE id = ${cur.id}`;
      await insertEvent(tx, eid, gid, n, { created_by: cur.created_by, parent_id: cur.id, recurrence_id: occ });
      await tx`INSERT INTO calendar_rsvp (event_id, user_id, status) SELECT ${eid}, user_id, status FROM calendar_rsvp WHERE event_id = ${cur.id}`;
    });
    const row = await getEvent(gid, eid);
    await notifyInvites(gid, row, n.attendees.filter((a) => !(cur.attendees ?? []).includes(a)), uid);
    changed(gid);
    return serialize(row, undefined, (await rsvpFor([eid])).get(eid));
  }

  // ---- dieses und alle folgenden → Serie teilen
  if (recurring && scope === "following" && occ && !isFirst) {
    const idxBefore = occurrencesBefore(seriesOf(cur), occ);
    const base = { ...cur, start_at: occ, end_at: new Date(occ.getTime() + dur), recurrence_count: cur.recurrence_count ? Math.max(1, cur.recurrence_count - idxBefore) : null };
    const { scope: _s, occurrence_start: _o, ...rest } = patch;
    const n = await computeNext(gid, uid, base, rest);
    const keepEx = (cur.exdates as Date[]).filter((d) => new Date(d) >= occ);
    if (n.resource_ids.length) await assertResourcesFree(gid, n.resource_ids, nextSeries(n, keepEx), [cur.id]);
    const eid = id();
    await sql.begin(async (tx) => {
      await tx`UPDATE calendar_events SET recurrence_until = ${new Date(occ.getTime() - 1)}, recurrence_count = NULL,
        exdates = ARRAY(SELECT d FROM unnest(exdates) d WHERE d < ${occ}), updated_at = now() WHERE id = ${cur.id}`;
      await insertEvent(tx, eid, gid, n, { created_by: cur.created_by, exdates: keepEx });
      await tx`UPDATE calendar_events SET parent_id = ${eid} WHERE parent_id = ${cur.id} AND recurrence_id >= ${occ}`;
      await tx`INSERT INTO calendar_rsvp (event_id, user_id, status) SELECT ${eid}, user_id, status FROM calendar_rsvp WHERE event_id = ${cur.id}`;
    });
    const row = await getEvent(gid, eid);
    await notifyInvites(gid, row, n.attendees.filter((a) => !(cur.attendees ?? []).includes(a)), uid);
    changed(gid);
    return serialize(row, undefined, (await rsvpFor([eid])).get(eid));
  }

  // ---- ganze Serie / einzelner Termin
  const shiftFrom = recurring && occ && (patch.start !== undefined) ? occ : undefined;
  const { scope: _s, occurrence_start: _o, ...rest } = patch;
  const n = await computeNext(gid, uid, cur, rest, shiftFrom);
  if (n.resource_ids.length) await assertResourcesFree(gid, n.resource_ids, nextSeries(n, n.recurrence === "none" ? [] : cur.exdates), [cur.id]);
  await sql`UPDATE calendar_events SET
      title = ${n.title}, description = ${n.description}, start_at = ${n.start}, end_at = ${n.end}, all_day = ${n.all_day}, tz = ${n.tz}, location = ${n.location},
      video_channel_id = ${n.video_channel_id}, video_url = ${n.video_url}, color = ${n.color}, attendees = ${n.attendees}, external_attendees = ${n.external_attendees},
      recurrence = ${n.recurrence}, recurrence_until = ${n.until}, recurrence_interval = ${n.interval}, recurrence_byday = ${n.byday}, recurrence_nth = ${n.nth}, recurrence_count = ${n.count},
      exdates = ${n.recurrence === "none" ? [] : cur.exdates}, reminder_minutes = ${n.reminder_minutes}, link_type = ${n.link_type}, link_id = ${n.link_id},
      resource_ids = ${n.resource_ids}, updated_at = now()
    WHERE id = ${cur.id}`;
  if (patch.attendees) await sql`DELETE FROM calendar_rsvp WHERE event_id = ${cur.id} AND NOT (user_id = ANY(${n.attendees}::text[]))`;
  const row = await getEvent(gid, cur.id);
  await notifyInvites(gid, row, n.attendees.filter((a) => !(cur.attendees ?? []).includes(a)), uid);
  changed(gid);
  return serialize(row, undefined, (await rsvpFor([cur.id])).get(cur.id));
}

/** Löscht einen Termin; bei Serien: nur ein Vorkommen („occurrence“), dieses und alle folgenden („following“) oder die ganze Serie. */
export async function deleteEvent(uid: string, gid: string, rawId: string, occurrence?: string | null, scope?: "series" | "occurrence" | "following") {
  const perms = await canWrite(uid, gid);
  const cur = await getEvent(gid, rawId);
  if (cur.created_by && cur.created_by !== uid && !has(perms, P.MANAGE_GUILD) && !(cur.attendees ?? []).includes(uid)) {
    throw forbid("Nur Ersteller, Teilnehmer oder Admins können diesen Termin löschen");
  }
  const occ = occurrence ?? (String(rawId).includes("~") ? new Date(Number(String(rawId).split("~")[1])).toISOString() : null);
  if (cur.recurrence !== "none" && occ && scope !== "series") {
    const d = new Date(occ);
    if (isNaN(d.getTime())) throw bad("Vorkommen ungültig");
    if (scope === "following") {
      if (Math.abs(d.getTime() - new Date(cur.start_at).getTime()) < 1000) {
        await sql`DELETE FROM calendar_events WHERE id = ${cur.id}`;
        changed(gid);
        return { ok: true, scope: "series" as const };
      }
      await sql.begin(async (tx) => {
        await tx`UPDATE calendar_events SET recurrence_until = ${new Date(d.getTime() - 1)}, recurrence_count = NULL,
          exdates = ARRAY(SELECT x FROM unnest(exdates) x WHERE x < ${d}), updated_at = now() WHERE id = ${cur.id}`;
        await tx`DELETE FROM calendar_events WHERE parent_id = ${cur.id} AND recurrence_id >= ${d}`;
      });
      changed(gid);
      return { ok: true, scope: "following" as const };
    }
    await sql`UPDATE calendar_events SET exdates = array_append(exdates, ${d}::timestamptz), updated_at = now() WHERE id = ${cur.id}`;
    changed(gid);
    return { ok: true, scope: "occurrence" as const };
  }
  await sql`DELETE FROM calendar_events WHERE id = ${cur.id}`;
  changed(gid);
  return { ok: true, scope: "series" as const };
}

/** Belegte Zeiten von Personen (Termine als Ersteller oder Teilnehmer, inkl. Serien). Abgesagte Termine blockieren nicht. */
export async function busyFor(gid: string, userIds: string[], from: Date, to: Date) {
  if (!userIds.length) return [];
  const rows = await sql`SELECT ${COLS} FROM calendar_events WHERE guild_id = ${gid} AND start_at < ${to} AND all_day = false
    AND EXISTS (SELECT 1 FROM unnest(${userIds}::text[]) AS u(uid) WHERE (calendar_events.created_by = u.uid OR u.uid = ANY(calendar_events.attendees))
      AND NOT EXISTS (SELECT 1 FROM calendar_rsvp r WHERE r.event_id = calendar_events.id AND r.user_id = u.uid AND r.status = 'declined'))
    AND ((recurrence = 'none' AND end_at >= ${from}) OR (recurrence <> 'none' AND (recurrence_until IS NULL OR recurrence_until >= ${from}))) LIMIT 5000`;
  const busy: { start: Date; end: Date; title: string }[] = [];
  for (const r of rows) for (const o of expandOccurrences(seriesOf(r), from, to)) busy.push({ ...o, title: r.title });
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

// ------------------------------------------------------------------ Zu-/Absagen
export const RSVP_STATUS = ["accepted", "declined", "tentative", "needs-action"] as const;
export async function setRsvp(uid: string, gid: string, rawId: string, status: (typeof RSVP_STATUS)[number]) {
  await canRead(uid, gid);
  const cur = await getEvent(gid, rawId);
  if (cur.created_by !== uid && !(cur.attendees ?? []).includes(uid)) throw forbid("Du bist zu diesem Termin nicht eingeladen");
  if (status === "needs-action") await sql`DELETE FROM calendar_rsvp WHERE event_id = ${cur.id} AND user_id = ${uid}`;
  else await sql`INSERT INTO calendar_rsvp (event_id, user_id, status) VALUES (${cur.id}, ${uid}, ${status})
    ON CONFLICT (event_id, user_id) DO UPDATE SET status = excluded.status, updated_at = now()`;
  if (cur.created_by && cur.created_by !== uid) {
    const [u] = await sql`SELECT display_name FROM users WHERE id = ${uid}`;
    emitToUser(cur.created_by, "calendar:rsvp", { guildId: gid, eventId: cur.id, title: cur.title, start: new Date(cur.start_at).toISOString(), userId: uid, name: u?.display_name ?? "Jemand", status });
    if (status !== "needs-action") void notify(cur.created_by, "rsvp", { title: `${u?.display_name ?? "Jemand"} ${status === "accepted" ? "hat zugesagt" : status === "declined" ? "hat abgesagt" : "hat mit „Vielleicht“ geantwortet"}`, body: cur.title, guildId: gid, actorId: uid, link: { guildId: gid, hub: "calendar", eventId: cur.id }, toast: false });
  }
  changed(gid);
  return getEventFull(gid, cur.id);
}

// ------------------------------------------------------------------ Zeiterfassung
const TCOLS = sql`t.id, t.guild_id, t.user_id, t.description, t.project_label, t.task_id, t.start_at, t.end_at, t.billable, t.rate_cents, t.currency, t.created_at, t.company_id,
  (SELECT c.name FROM crm_companies c WHERE c.id = t.company_id) AS company_name,
  u.display_name, u.username, u.avatar_url, u.accent_color`;

export function serializeTime(r: any) {
  return {
    id: r.id, guild_id: r.guild_id, user_id: r.user_id, description: r.description, project: r.project_label, project_label: r.project_label,
    task_id: r.task_id, company_id: r.company_id ?? null, company_name: r.company_name ?? null, start: new Date(r.start_at).toISOString(), end: r.end_at ? new Date(r.end_at).toISOString() : null,
    billable: r.billable, rate_cents: r.rate_cents, currency: r.currency, running: !r.end_at,
    user: r.display_name !== undefined ? { id: r.user_id, display_name: r.display_name, username: r.username, avatar_url: r.avatar_url, accent_color: r.accent_color } : undefined,
  };
}

export const timeFields = {
  description: z.string().max(1000),
  project: z.string().max(120),
  task_id: z.string().max(64).nullable(),
  company_id: z.string().max(64).nullable(),
  start: z.string().min(8).max(40),
  end: z.string().min(8).max(40).nullable(),
  billable: z.boolean(),
  rate_cents: z.number().int().min(0).max(10_000_000).nullable(),
};
export const timeCreate = z.object(timeFields).partial().required({ start: true, end: true });
export const timePatch = z.object(timeFields).partial();
export const timerStart = z.object({ description: timeFields.description, project: timeFields.project, task_id: timeFields.task_id, company_id: timeFields.company_id, billable: timeFields.billable, rate_cents: timeFields.rate_cents }).partial();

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
  await assertTimeUnlocked(uid, gid, new Date());
  const company = await cleanCompany(gid, i.company_id);
  const tid = id();
  const stopped = await sql.begin(async (tx) => {
    const s = await tx`UPDATE time_entries SET end_at = greatest(now(), start_at) WHERE user_id = ${uid} AND end_at IS NULL RETURNING id, guild_id`;
    await tx`INSERT INTO time_entries (id, guild_id, user_id, description, project_label, task_id, start_at, billable, rate_cents, company_id)
      VALUES (${tid}, ${gid}, ${uid}, ${i.description ?? ""}, ${(i.project ?? "").trim()}, ${i.task_id ?? null}, now(), ${i.billable ?? true}, ${i.rate_cents ?? null}, ${company})`;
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
  await assertTimeUnlocked(uid, gid, start, end);
  const company = await cleanCompany(gid, i.company_id);
  const tid = id();
  await sql`INSERT INTO time_entries (id, guild_id, user_id, description, project_label, task_id, start_at, end_at, billable, rate_cents, company_id)
    VALUES (${tid}, ${gid}, ${uid}, ${i.description ?? ""}, ${(i.project ?? "").trim()}, ${i.task_id ?? null}, ${start}, ${end}, ${i.billable ?? true}, ${i.rate_cents ?? null}, ${company})`;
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
  await assertTimeUnlocked(cur.user_id, gid, new Date(cur.start_at), cur.end_at ? new Date(cur.end_at) : undefined);
  await assertTimeUnlocked(cur.user_id, gid, start, end ?? undefined);
  const company = i.company_id === undefined ? cur.company_id : await cleanCompany(gid, i.company_id);
  await sql`UPDATE time_entries SET company_id = ${company}, description = ${i.description ?? cur.description}, project_label = ${i.project !== undefined ? i.project.trim() : cur.project_label},
    task_id = ${i.task_id !== undefined ? i.task_id : cur.task_id}, start_at = ${start}, end_at = ${end}, billable = ${i.billable ?? cur.billable},
    rate_cents = ${i.rate_cents !== undefined ? i.rate_cents : cur.rate_cents} WHERE id = ${tid}`;
  changed(gid, { kind: "time" });
  return serializeTime(await getTime(gid, tid));
}

export async function deleteTime(uid: string, gid: string, tid: string) {
  const cur = await getTime(gid, tid);
  await mayEditTime(uid, gid, cur);
  await assertTimeUnlocked(cur.user_id, gid, new Date(cur.start_at), cur.end_at ? new Date(cur.end_at) : undefined);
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

// ---- Kunde + Sperre durch Stundenzettel
async function cleanCompany(gid: string, companyId: string | null | undefined): Promise<string | null> {
  if (!companyId) return null;
  const [c] = await sql`SELECT id FROM crm_companies WHERE id = ${companyId} AND guild_id = ${gid}`;
  if (!c) throw bad("Kunde nicht gefunden");
  return c.id;
}

/** Zeiten in eingereichten oder freigegebenen Wochen sind gesperrt (bis zur Ablehnung bzw. Wiedereröffnung). */
export async function assertTimeUnlocked(userId: string, gid: string, start: Date, end?: Date) {
  const lo = new Date(start.getTime() - 9 * DAY), hi = new Date((end ?? start).getTime() + DAY);
  const rows = await sql`SELECT week_start::text AS week_start, tz, status FROM timesheets WHERE guild_id = ${gid} AND user_id = ${userId}
    AND status IN ('submitted', 'approved') AND week_start BETWEEN ${lo.toISOString().slice(0, 10)}::date AND ${hi.toISOString().slice(0, 10)}::date`;
  const a = start.getTime(), b = Math.max((end ?? start).getTime(), a);
  for (const r of rows) {
    const bounds = weekBoundsOf(r.week_start, r.tz);
    if (bounds && a < bounds.to.getTime() && b >= bounds.from.getTime()) {
      throw new HttpError(423, r.status === "approved" ? "Diese Woche ist als Stundenzettel freigegeben – Zeiten sind gesperrt" : "Diese Woche ist als Stundenzettel eingereicht – ziehe sie zurück, um Zeiten zu ändern");
    }
  }
}
