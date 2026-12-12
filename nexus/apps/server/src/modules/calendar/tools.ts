/** Claude-Werkzeuge: Termine und Zeiterfassung. Laufen mit den Rechten von ctx.userId. */
import type { ToolCtx, ToolDef } from "../../lib/tools.js";
import { bad } from "../../lib/access.js";
import { sql } from "../../lib/db.js";
import { findFreeSlot, parseDateInput, safeTz } from "./logic.js";
import * as svc from "./service.js";

const str = (description: string) => ({ type: "string", description });
const num = (description: string) => ({ type: "number", description });
const TZ_DESC = "Zeitzone (IANA, Standard Europe/Berlin) für Zeitangaben ohne Offset";
const gidOf = (ctx: ToolCtx, i: any) => {
  const g = i.guild_id ?? ctx.guildId;
  if (!g) throw bad("guild_id fehlt");
  return g as string;
};
const when = (v: unknown, tz: string, label: string) => {
  const p = parseDateInput(String(v ?? ""), tz);
  if (!p) throw bad(`${label}: ungültiges Datum (z. B. 2026-12-14T10:00)`);
  return p;
};
const fmtLocal = (iso: string, tz: string, allDay = false) =>
  allDay ? new Date(iso).toLocaleDateString("de-DE", { timeZone: "UTC", weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" })
    : new Date(iso).toLocaleString("de-DE", { timeZone: tz, weekday: "short", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

const REC = { type: "string", enum: ["none", "daily", "weekly", "monthly"], description: "Wiederholung" };

async function eventInput(ctx: ToolCtx, gid: string, i: any, tz: string, partial: boolean) {
  const out: any = {};
  for (const k of ["title", "description", "location", "recurrence", "recurrence_until", "color", "link_type", "link_id"]) if (i[k] !== undefined) out[k] = i[k];
  if (i.reminder_minutes !== undefined) out.reminder_minutes = i.reminder_minutes === null ? null : Math.round(Number(i.reminder_minutes));
  if (i.all_day !== undefined) out.all_day = !!i.all_day;
  if (i.start !== undefined) {
    const s = when(i.start, tz, "Beginn");
    if (s.dateOnly && i.all_day === undefined) out.all_day = true;
    out.start = s.dateOnly ? String(i.start) : s.date.toISOString();
    if (i.end === undefined && i.duration_minutes) out.end = new Date(s.date.getTime() + Number(i.duration_minutes) * 60000).toISOString();
  }
  if (i.end !== undefined) { const e = when(i.end, tz, "Ende"); out.end = e.dateOnly ? String(i.end) : e.date.toISOString(); }
  const unknown: string[] = [];
  if (Array.isArray(i.attendees)) {
    const r = await svc.resolveMembers(gid, i.attendees);
    out.attendees = partial ? r.ids : [...new Set([ctx.userId, ...r.ids])];
    unknown.push(...r.unknown);
  }
  if (Array.isArray(i.external_attendees)) out.external_attendees = i.external_attendees;
  if (i.video_channel !== undefined) {
    if (!i.video_channel) out.video_channel_id = null;
    else {
      const n = String(i.video_channel).replace(/^#/, "").toLowerCase();
      const [c] = await sql`SELECT id FROM channels WHERE guild_id = ${gid} AND type IN ('voice','stage') AND (id = ${i.video_channel} OR lower(name) = ${n}) LIMIT 1`;
      if (!c) throw bad(`Sprachkanal „${i.video_channel}“ nicht gefunden`);
      out.video_channel_id = c.id;
    }
  }
  out.tz = tz;
  return { input: out, unknown };
}

const brief = (e: any, tz: string) => ({
  id: e.id, event_id: e.event_id, title: e.title, start: e.start, end: e.end, all_day: e.all_day,
  wann: `${fmtLocal(e.start, tz, e.all_day)}${e.all_day ? "" : ` – ${new Date(e.end).toLocaleTimeString("de-DE", { timeZone: tz, hour: "2-digit", minute: "2-digit" })}`}`,
  location: e.location, recurrence: e.recurrence, attendees: e.attendees, video_channel_id: e.video_channel_id, link_type: e.link_type, link_id: e.link_id,
});

export const tools: ToolDef[] = [
  {
    name: "list_events",
    description: "Listet Kalendertermine eines Zeitraums (Serien sind zu einzelnen Vorkommen expandiert). Ohne Angabe: heute bis in 7 Tagen.",
    input_schema: { type: "object", properties: { from: str("Beginn des Zeitraums (ISO oder JJJJ-MM-TT)"), to: str("Ende des Zeitraums (exklusiv)"), only_mine: { type: "boolean", description: "nur Termine, an denen der Nutzer teilnimmt" }, tz: str(TZ_DESC), guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i); const tz = safeTz(i.tz);
      await svc.canRead(ctx.userId, gid);
      const from = i.from ? when(i.from, tz, "from").date : new Date(new Date().setHours(0, 0, 0, 0));
      const to = i.to ? when(i.to, tz, "to").date : new Date(from.getTime() + 7 * 86_400_000);
      const list = await svc.listEvents(gid, from, to, i.only_mine ? ctx.userId : undefined);
      return list.slice(0, 200).map((e) => brief(e, tz));
    },
  },
  {
    name: "create_event",
    description: "Legt einen Kalendertermin an. Teilnehmer per Name (Anzeige-/Nutzername). Ende oder Dauer angeben (Standard 60 min). Für ganztägig nur das Datum (JJJJ-MM-TT) übergeben.",
    input_schema: {
      type: "object",
      properties: {
        title: str("Titel"), start: str("Beginn, z. B. 2026-12-14T10:00 (Ortszeit) oder 2026-12-14 (ganztägig)"), end: str("Ende (optional)"),
        duration_minutes: num("Dauer in Minuten (wenn kein Ende)"), all_day: { type: "boolean" },
        attendees: { type: "array", items: { type: "string" }, description: "Namen der Teilnehmer aus dem Server" },
        external_attendees: { type: "array", items: { type: "string" }, description: "E-Mail-Adressen externer Gäste" },
        location: str("Ort"), description: str("Beschreibung"), video_channel: str("Name des Nexus-Sprachkanals für den Videocall"),
        recurrence: REC, recurrence_until: str("Wiederholen bis einschließlich (JJJJ-MM-TT)"),
        reminder_minutes: num("Erinnerung so viele Minuten vorher"), link_type: { type: "string", enum: ["deal", "contact", "task"] }, link_id: str("ID des verknüpften Datensatzes"),
        tz: str(TZ_DESC), guild_id: str("Server-ID (optional)"),
      },
      required: ["title", "start"],
    },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i); const tz = safeTz(i.tz);
      const { input, unknown } = await eventInput(ctx, gid, i, tz, false);
      if (!input.attendees) input.attendees = [ctx.userId];
      const e = await svc.createEvent(ctx.userId, gid, svc.eventCreate.parse(input));
      return { ...brief(e, tz), ...(unknown.length ? { hinweis: `Nicht gefunden: ${unknown.join(", ")}` } : {}) };
    },
  },
  {
    name: "update_event",
    description: "Ändert einen Termin (nur angegebene Felder). Bei Serien wirkt die Änderung auf die ganze Serie. Teilnehmer ersetzen die bisherige Liste.",
    input_schema: {
      type: "object",
      properties: {
        event_id: str("Termin-ID (aus list_events)"), title: str("Titel"), start: str("neuer Beginn"), end: str("neues Ende"), duration_minutes: num("neue Dauer"),
        all_day: { type: "boolean" }, attendees: { type: "array", items: { type: "string" } }, location: str("Ort"), description: str("Beschreibung"),
        video_channel: str("Sprachkanal (leer = entfernen)"), recurrence: REC, recurrence_until: str("bis (JJJJ-MM-TT)"), reminder_minutes: num("Erinnerung (Minuten vorher)"),
        tz: str(TZ_DESC), guild_id: str("Server-ID (optional)"),
      },
      required: ["event_id"],
    },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i); const tz = safeTz(i.tz);
      const { input, unknown } = await eventInput(ctx, gid, i, tz, true);
      if (i.duration_minutes && i.start === undefined && i.end === undefined) {
        const cur = await svc.getEvent(gid, i.event_id);
        input.end = new Date(new Date(cur.start_at).getTime() + Number(i.duration_minutes) * 60000).toISOString();
      }
      const e = await svc.updateEvent(ctx.userId, gid, i.event_id, svc.eventPatch.parse(input));
      return { ...brief(e, tz), ...(unknown.length ? { hinweis: `Nicht gefunden: ${unknown.join(", ")}` } : {}) };
    },
  },
  {
    name: "delete_event",
    description: "Löscht einen Termin. Bei einer Vorkommen-ID einer Serie (enthält „~“) nur dieses Vorkommen, mit whole_series=true die ganze Serie.",
    needsApproval: true,
    input_schema: { type: "object", properties: { event_id: str("Termin-ID"), whole_series: { type: "boolean" }, guild_id: str("Server-ID (optional)") }, required: ["event_id"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      return svc.deleteEvent(ctx.userId, gid, i.whole_series ? svc.baseId(i.event_id) : i.event_id);
    },
  },
  {
    name: "find_free_slot",
    description: "Findet den ersten freien gemeinsamen Termin (Werktags 9–18 Uhr, 15-Minuten-Raster) für Teilnehmer und Dauer im Zeitraum.",
    input_schema: {
      type: "object",
      properties: {
        attendees: { type: "array", items: { type: "string" }, description: "Namen der Teilnehmer (der Nutzer selbst ist immer dabei)" },
        duration_minutes: num("Dauer in Minuten"), from: str("frühester Beginn (Standard: jetzt)"), to: str("spätestes Ende (Standard: in 14 Tagen)"),
        tz: str(TZ_DESC), guild_id: str("Server-ID (optional)"),
      },
      required: ["duration_minutes"],
    },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i); const tz = safeTz(i.tz);
      await svc.canRead(ctx.userId, gid);
      const r = await svc.resolveMembers(gid, Array.isArray(i.attendees) ? i.attendees : []);
      const users = [...new Set([ctx.userId, ...r.ids])];
      const from = i.from ? when(i.from, tz, "from").date : new Date();
      const to = i.to ? when(i.to, tz, "to").date : new Date(from.getTime() + 14 * 86_400_000);
      const busy = await svc.busyFor(gid, users, from, to);
      const slot = findFreeSlot(busy, { from, to, durationMinutes: Number(i.duration_minutes), tz });
      if (!slot) return { frei: null, hinweis: "Kein freier Slot im Zeitraum gefunden", ...(r.unknown.length ? { nicht_gefunden: r.unknown } : {}) };
      return { start: slot.start.toISOString(), end: slot.end.toISOString(), wann: fmtLocal(slot.start.toISOString(), tz), teilnehmer: users, ...(r.unknown.length ? { nicht_gefunden: r.unknown } : {}) };
    },
  },
  {
    name: "start_timer",
    description: "Startet die Zeiterfassung für den Nutzer. Ein bereits laufender Timer wird dabei gestoppt.",
    input_schema: { type: "object", properties: { description: str("Woran wird gearbeitet"), project: str("Projekt/Kunde (Freitext)"), billable: { type: "boolean", description: "abrechenbar (Standard ja)" }, task_id: str("Aufgaben-ID (optional)"), guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const r = await svc.startTimer(ctx.userId, gid, svc.timerStart.parse({ description: i.description, project: i.project, billable: i.billable, task_id: i.task_id }));
      return { gestartet: r.entry.start, beschreibung: r.entry.description, projekt: r.entry.project, vorher_gestoppt: r.stopped.length };
    },
  },
  {
    name: "stop_timer",
    description: "Stoppt den laufenden Timer des Nutzers und gibt die erfasste Dauer zurück.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => {
      const e = await svc.stopTimer(ctx.userId, gidOf(ctx, i));
      if (!e) return { hinweis: "Es läuft gerade kein Timer." };
      const min = Math.round((new Date(e.end!).getTime() - new Date(e.start).getTime()) / 60000);
      return { gestoppt: e.end, minuten: min, beschreibung: e.description, projekt: e.project };
    },
  },
  {
    name: "time_summary",
    description: "Auswertung der Zeiterfassung: Gesamt- und abrechenbare Minuten, je Person und je Projekt. Ohne Zeitraum: aktuelle Woche.",
    input_schema: { type: "object", properties: { from: str("Beginn (ISO oder JJJJ-MM-TT)"), to: str("Ende (exklusiv)"), person: str("nur diese Person (Name)"), tz: str(TZ_DESC), guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i); const tz = safeTz(i.tz);
      await svc.canRead(ctx.userId, gid);
      const def = svc.weekRange(tz);
      const from = i.from ? when(i.from, tz, "from").date : def.from;
      const to = i.to ? when(i.to, tz, "to").date : def.to;
      let user: string | undefined;
      if (i.person) { const r = await svc.resolveMembers(gid, [i.person]); if (!r.ids.length) throw bad(`Person „${i.person}“ nicht gefunden`); user = r.ids[0]; }
      const s = await svc.timeSummary(gid, from, to, tz, user);
      const names = new Map((s.byUser.length ? await sql`SELECT id, display_name FROM users WHERE id IN ${sql(s.byUser.map((u) => u.user_id))}` : []).map((u) => [u.id, u.display_name]));
      return { from: from.toISOString(), to: to.toISOString(), ...s, byUser: s.byUser.map((u) => ({ ...u, name: names.get(u.user_id) })) };
    },
  },
];
