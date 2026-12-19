/** Claude-Werkzeuge: Termine und Zeiterfassung. Laufen mit den Rechten von ctx.userId. */
import type { ToolCtx, ToolDef } from "../../lib/tools.js";
import { bad } from "../../lib/access.js";
import { sql } from "../../lib/db.js";
import { findFreeSlot, parseDateInput, safeTz, weekStartOf } from "./logic.js";
import * as svc from "./service.js";
import * as plus from "./plus.js";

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

const REC = { type: "string", enum: ["none", "daily", "weekly", "monthly", "yearly"], description: "Wiederholung" };
const SERIES_PROPS = {
  recurrence_interval: num("alle n Tage/Wochen/Monate/Jahre (Standard 1; 2 = „alle zwei Wochen“)"),
  recurrence_byday: { type: "array", items: { type: "string" }, description: "Wochentage der Wiederholung, z. B. [\"mo\",\"mi\"] (wöchentlich) oder [\"fr\"] mit recurrence_nth (monatlich)" },
  recurrence_nth: num("monatlich: n-ter Wochentag (1–4) oder -1 für den letzten, zusammen mit recurrence_byday"),
  recurrence_count: num("Serie endet nach so vielen Terminen"),
  resources: { type: "array", items: { type: "string" }, description: "Namen von Räumen/Geräten (list_resources); Doppelbuchungen werden abgelehnt" },
};
const WD: Record<string, number> = { so: 0, su: 0, sonntag: 0, mo: 1, montag: 1, di: 2, tu: 2, dienstag: 2, mi: 3, we: 3, mittwoch: 3, do: 4, th: 4, donnerstag: 4, fr: 5, freitag: 5, sa: 6, samstag: 6 };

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
  if (i.recurrence_interval !== undefined) out.recurrence_interval = Math.round(Number(i.recurrence_interval));
  if (i.recurrence_nth !== undefined) out.recurrence_nth = i.recurrence_nth === null ? null : Math.round(Number(i.recurrence_nth));
  if (i.recurrence_count !== undefined) out.recurrence_count = i.recurrence_count === null ? null : Math.round(Number(i.recurrence_count));
  if (Array.isArray(i.recurrence_byday)) {
    const days = i.recurrence_byday.map((d: unknown) => WD[String(d).trim().toLowerCase()]);
    if (days.some((d: number | undefined) => d === undefined)) throw bad("recurrence_byday: Wochentage als mo, di, mi, do, fr, sa, so");
    out.recurrence_byday = [...new Set(days)];
  }
  if (Array.isArray(i.resources)) {
    const all = await sql`SELECT id, name FROM calendar_resources WHERE guild_id = ${gid} AND active`;
    const ids: string[] = [];
    for (const raw of i.resources) {
      const n = String(raw).trim().toLowerCase();
      const hit = all.find((r) => r.id === raw || r.name.toLowerCase() === n) ?? all.find((r) => r.name.toLowerCase().includes(n));
      if (!hit) throw bad(`Ressource „${raw}“ nicht gefunden (siehe list_resources)`);
      ids.push(hit.id);
    }
    out.resource_ids = [...new Set(ids)];
  }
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
  location: e.location, recurrence: e.recurrence, attendees: e.attendees, zusagen: e.rsvp, ressourcen: e.resource_ids, video_channel_id: e.video_channel_id, link_type: e.link_type, link_id: e.link_id,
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
        recurrence: REC, recurrence_until: str("Wiederholen bis einschließlich (JJJJ-MM-TT)"), ...SERIES_PROPS,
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
    description: "Ändert einen Termin (nur angegebene Felder). Bei Serien: mit scope „this“ nur ein Vorkommen (event_id aus list_events mit „~…“), „following“ dieses und alle folgenden, „all“ (Standard) die ganze Serie. Teilnehmer ersetzen die bisherige Liste.",
    input_schema: {
      type: "object",
      properties: {
        event_id: str("Termin-ID (aus list_events)"), title: str("Titel"), start: str("neuer Beginn"), end: str("neues Ende"), duration_minutes: num("neue Dauer"),
        all_day: { type: "boolean" }, attendees: { type: "array", items: { type: "string" } }, location: str("Ort"), description: str("Beschreibung"),
        video_channel: str("Sprachkanal (leer = entfernen)"), recurrence: REC, recurrence_until: str("bis (JJJJ-MM-TT)"), reminder_minutes: num("Erinnerung (Minuten vorher)"), ...SERIES_PROPS,
        scope: { type: "string", enum: ["this", "following", "all"], description: "Bei Serien: nur dieses Vorkommen / dieses und alle folgenden / ganze Serie" },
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
      const e = await svc.updateEvent(ctx.userId, gid, i.event_id, svc.eventPatch.parse({ ...input, ...(i.scope ? { scope: i.scope } : {}) }));
      return { ...brief(e, tz), ...(unknown.length ? { hinweis: `Nicht gefunden: ${unknown.join(", ")}` } : {}) };
    },
  },
  {
    name: "delete_event",
    description: "Löscht einen Termin. Bei einer Vorkommen-ID einer Serie (enthält „~“) nur dieses Vorkommen; mit following=true dieses und alle folgenden, mit whole_series=true die ganze Serie.",
    needsApproval: true,
    input_schema: { type: "object", properties: { event_id: str("Termin-ID"), whole_series: { type: "boolean" }, following: { type: "boolean", description: "dieses und alle folgenden Vorkommen" }, guild_id: str("Server-ID (optional)") }, required: ["event_id"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      if (i.following && !i.whole_series) return svc.deleteEvent(ctx.userId, gid, i.event_id, null, "following");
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
    input_schema: { type: "object", properties: { description: str("Woran wird gearbeitet"), project: str("Projekt/Kunde (Freitext)"), billable: { type: "boolean", description: "abrechenbar (Standard ja)" }, task_id: str("Aufgaben-ID (optional)"), company_id: str("Kunden-ID aus dem CRM (optional)"), guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const r = await svc.startTimer(ctx.userId, gid, svc.timerStart.parse({ description: i.description, project: i.project, billable: i.billable, task_id: i.task_id, company_id: i.company_id }));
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
  {
    name: "rsvp_event",
    description: "Zu- oder Absage des Nutzers zu einem Termin, zu dem er eingeladen ist (accepted, declined, tentative).",
    input_schema: { type: "object", properties: { event_id: str("Termin-ID"), status: { type: "string", enum: ["accepted", "declined", "tentative"] }, guild_id: str("Server-ID (optional)") }, required: ["event_id", "status"] },
    run: async (ctx, i) => {
      const e = await svc.setRsvp(ctx.userId, gidOf(ctx, i), i.event_id, i.status);
      return { termin: e.title, status: i.status, zusagen: e.rsvp };
    },
  },
  {
    name: "list_resources",
    description: "Listet Räume und Geräte, die an Terminen gebucht werden können.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => plus.listResources(ctx.userId, gidOf(ctx, i)),
  },
  {
    name: "create_resource",
    description: "Legt einen Raum oder ein Gerät an (Doppelbuchungen werden dann bei Terminen verhindert).",
    input_schema: { type: "object", properties: { name: str("Name, z. B. Besprechungsraum 1"), kind: { type: "string", enum: ["room", "device"] }, capacity: num("Plätze (optional)"), guild_id: str("Server-ID (optional)") }, required: ["name"] },
    run: async (ctx, i) => plus.createResource(ctx.userId, gidOf(ctx, i), plus.resourceInput.parse({ name: i.name, kind: i.kind ?? "room", capacity: i.capacity ?? null })),
  },
  {
    name: "create_booking_link",
    description: "Legt eine öffentliche Buchungsseite für den Nutzer an (Terminart mit Dauer, Pufferzeiten, Vorlauf). Externe buchen freie Zeiten ohne Login. Gibt den Link zurück.",
    input_schema: {
      type: "object",
      properties: {
        title: str("Name der Terminart, z. B. Kennenlerngespräch"), duration_minutes: num("Dauer (Standard 30)"), buffer_before_minutes: num("Puffer vor dem Termin"), buffer_after_minutes: num("Puffer danach"),
        min_notice_minutes: num("Mindestvorlauf (Standard 120)"), max_days_ahead: num("wie viele Tage im Voraus buchbar (Standard 30)"), description: str("Beschreibung"), location: str("Ort"),
        video_channel: str("Nexus-Sprachkanal für den Call (optional)"), slug: str("eigener Linkname (a–z, 0–9, -)"), guild_id: str("Server-ID (optional)"),
      },
      required: ["title"],
    },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      let cid: string | null = null;
      if (i.video_channel) {
        const n = String(i.video_channel).replace(/^#/, "").toLowerCase();
        const [c] = await sql`SELECT id FROM channels WHERE guild_id = ${gid} AND type IN ('voice','stage') AND (id = ${i.video_channel} OR lower(name) = ${n}) LIMIT 1`;
        if (!c) throw bad(`Sprachkanal „${i.video_channel}“ nicht gefunden`);
        cid = c.id;
      }
      const t = await plus.createBookingType(ctx.userId, gid, plus.bookingInput.parse({
        title: i.title, description: i.description, location: i.location, slug: i.slug, duration_min: i.duration_minutes, buffer_before_min: i.buffer_before_minutes,
        buffer_after_min: i.buffer_after_minutes, min_notice_min: i.min_notice_minutes, max_days_ahead: i.max_days_ahead, video_channel_id: cid,
      }));
      return { titel: t.title, link: `/book/${t.slug}`, hinweis: "Hänge die Adresse deines Servers davor. Die Arbeitszeiten legst du unter Kalender → Verfügbarkeit fest." };
    },
  },
  {
    name: "list_booking_links",
    description: "Listet die öffentlichen Buchungsseiten des Nutzers samt anstehender Buchungen.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const [types, bookings] = await Promise.all([plus.listBookingTypes(ctx.userId, gid), plus.listBookings(ctx.userId, gid)]);
      return { terminarten: types.map((t) => ({ id: t.id, titel: t.title, link: `/book/${t.slug}`, dauer_min: t.duration_min, aktiv: t.active, anstehend: t.upcoming })),
        buchungen: bookings.filter((b) => b.status === "booked").map((b) => ({ art: b.type_title, gast: b.guest_name, start: b.start_at })) };
    },
  },
  {
    name: "set_working_hours",
    description: "Setzt die Arbeitszeiten des Nutzers für Buchungsseiten, z. B. {\"mo\":[[\"09:00\",\"12:00\"],[\"13:00\",\"17:00\"]],\"di\":[[\"09:00\",\"17:00\"]]}. Nicht genannte Tage = frei.",
    input_schema: { type: "object", properties: { hours: { type: "object", description: "Wochentag (mo…so) → Liste von [von, bis] im Format HH:MM" }, tz: str(TZ_DESC), guild_id: str("Server-ID (optional)") }, required: ["hours"] },
    run: async (ctx, i) => {
      const hours: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(i.hours ?? {})) {
        const d = WD[k.toLowerCase()];
        if (d === undefined) throw bad(`Unbekannter Wochentag „${k}“`);
        hours[String(d)] = v;
      }
      const r = await plus.setAvailability(ctx.userId, gidOf(ctx, i), { tz: i.tz, hours });
      return { gespeichert: true, zeitzone: r.tz, arbeitszeiten: r.hours };
    },
  },
  {
    name: "time_report",
    description: "Zeitbericht gruppiert nach Kunde, Projekt oder Person (optional mit zweiter Ebene): Dauer, abrechenbare Stunden, Betrag. Ohne Zeitraum: aktuelle Woche.",
    input_schema: {
      type: "object",
      properties: {
        group: { type: "string", enum: ["customer", "project", "person"], description: "Gruppierung (Standard customer)" }, then: { type: "string", enum: ["customer", "project", "person"], description: "zweite Ebene (optional)" },
        from: str("Beginn (ISO oder JJJJ-MM-TT)"), to: str("Ende (exklusiv)"), person: str("nur diese Person (Name)"), only_billable: { type: "boolean" }, tz: str(TZ_DESC), guild_id: str("Server-ID (optional)"),
      },
    },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i); const tz = safeTz(i.tz);
      const def = svc.weekRange(tz);
      const from = i.from ? when(i.from, tz, "from").date : def.from;
      const to = i.to ? when(i.to, tz, "to").date : def.to;
      let user: string | undefined;
      if (i.person) { const r = await svc.resolveMembers(gid, [i.person]); if (!r.ids.length) throw bad(`Person „${i.person}“ nicht gefunden`); user = r.ids[0]; }
      const group = (["customer", "project", "person"].includes(i.group) ? i.group : "customer") as any;
      const then = ["customer", "project", "person"].includes(i.then) && i.then !== group ? (i.then as any) : null;
      return plus.timeReport(ctx.userId, gid, { from, to, group, then, user, billable: i.only_billable ? true : undefined });
    },
  },
  {
    name: "submit_timesheet",
    description: "Reicht den Stundenzettel einer Woche des Nutzers zur Freigabe ein (danach sind die Zeiten gesperrt). Ohne Angabe: aktuelle Woche.",
    input_schema: { type: "object", properties: { week_start: str("Montag der Woche (JJJJ-MM-TT)"), note: str("Anmerkung"), tz: str(TZ_DESC), guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => {
      const tz = safeTz(i.tz);
      const r = await plus.submitTimesheet(ctx.userId, gidOf(ctx, i), i.week_start ?? weekStartOf(new Date(), tz), tz, i.note ?? "");
      return { woche: r.week_start, status: r.status, minuten: r.total_minutes };
    },
  },
  {
    name: "decide_timesheet",
    description: "Gibt den eingereichten Stundenzettel einer Person frei oder lehnt ihn ab (nur mit Recht „Server verwalten“). Danach werden die Zeiten der Woche gesperrt bzw. wieder bearbeitbar.",
    needsApproval: true,
    input_schema: { type: "object", properties: { person: str("Name der Person"), week_start: str("Montag der Woche (JJJJ-MM-TT)"), decision: { type: "string", enum: ["approve", "reject", "reopen"] }, note: str("Begründung"), guild_id: str("Server-ID (optional)") }, required: ["person", "week_start", "decision"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const r = await svc.resolveMembers(gid, [i.person]);
      if (!r.ids.length) throw bad(`Person „${i.person}“ nicht gefunden`);
      const out = await plus.decideTimesheet(ctx.userId, gid, r.ids[0], i.week_start, i.decision, i.note ?? "");
      return { status: (out as any).status ?? "reopened" };
    },
  },
];
