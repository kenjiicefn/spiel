/**
 * Termin-Erinnerungen: jede Minute prüfen, welche Vorkommen ihre Erinnerungszeit erreicht haben,
 * und Teilnehmern + Ersteller das Socket-Event „calendar:reminder“ schicken (Web: Toast + Ton).
 */
import { sql } from "../../lib/db.js";
import { emitToUser } from "../../lib/realtime.js";
import { notify } from "../../lib/notify.js";
import { expandOccurrences } from "./logic.js";

let timer: NodeJS.Timeout | null = null;
let running = false;
const GRACE = 2 * 60_000; // verpasste Erinnerungen (Neustart) bis 2 min nach Beginn nachholen

export async function runCalendarReminders(now = new Date()): Promise<number> {
  if (running) return 0;
  running = true;
  try {
    const t = now.getTime();
    const rows = await sql`SELECT e.id, e.guild_id, e.title, e.start_at, e.end_at, e.all_day, e.tz, e.recurrence, e.recurrence_until, e.exdates,
        e.reminder_minutes, e.location, e.video_channel_id, e.attendees, e.created_by, g.name AS guild_name
      FROM calendar_events e JOIN guilds g ON g.id = e.guild_id
      WHERE e.reminder_minutes IS NOT NULL AND (
        (e.recurrence = 'none' AND e.start_at > ${new Date(t - GRACE)} AND e.start_at - make_interval(mins => e.reminder_minutes) <= ${now})
        OR (e.recurrence <> 'none' AND e.start_at <= ${new Date(t + 40320 * 60_000)} AND (e.recurrence_until IS NULL OR e.recurrence_until > ${new Date(t - GRACE)})))
      LIMIT 5000`;
    let n = 0;
    for (const e of rows) {
      const lead = e.reminder_minutes * 60_000;
      const occs = expandOccurrences({ start: e.start_at, end: e.end_at, all_day: e.all_day, tz: e.tz, recurrence: e.recurrence, recurrence_until: e.recurrence_until, exdates: e.exdates },
        new Date(t - GRACE), new Date(t + lead + 60_000), 5);
      for (const o of occs) {
        const s = o.start.getTime();
        if (s - lead > t || s < t - GRACE) continue;
        const ins = await sql`INSERT INTO calendar_reminders_sent (event_id, occurrence_start) VALUES (${e.id}, ${o.start}) ON CONFLICT DO NOTHING RETURNING event_id`;
        if (!ins.length) continue;
        const to = new Set<string>([...(e.attendees ?? []), ...(e.created_by ? [e.created_by] : [])]);
        const members = to.size ? await sql`SELECT user_id FROM members WHERE guild_id = ${e.guild_id} AND user_id IN ${sql([...to])}` : [];
        const payload = {
          guildId: e.guild_id, guildName: e.guild_name, eventId: e.id, title: e.title, start: o.start.toISOString(), end: o.end.toISOString(),
          all_day: e.all_day, minutes: e.reminder_minutes, location: e.location || null, video_channel_id: e.video_channel_id ?? null,
        };
        for (const m of members) {
          emitToUser(m.user_id, "calendar:reminder", payload);
          void notify(m.user_id, "reminder", { title: `Termin: ${e.title}`, body: e.all_day ? "ganztägig" : `ab ${o.start.toLocaleTimeString("de-DE", { timeZone: e.tz || "Europe/Berlin", hour: "2-digit", minute: "2-digit" })}${e.location ? ` · ${e.location}` : ""}`, guildId: e.guild_id, link: { guildId: e.guild_id, hub: "calendar", eventId: e.id }, dedupeKey: `cal-rem:${e.id}:${o.start.getTime()}`, toast: false });
        }
        n += members.length;
      }
    }
    // alte Einträge aufräumen
    if (Math.random() < 0.02) await sql`DELETE FROM calendar_reminders_sent WHERE occurrence_start < now() - interval '30 days'`;
    return n;
  } finally {
    running = false;
  }
}

export function startCalendarReminders() {
  if (timer || process.env.VITEST) return;
  timer = setInterval(() => { runCalendarReminders().catch((err) => console.error("calendar reminders", err)); }, 60_000);
  timer.unref?.();
  setTimeout(() => runCalendarReminders().catch(() => {}), 5_000).unref?.();
}
