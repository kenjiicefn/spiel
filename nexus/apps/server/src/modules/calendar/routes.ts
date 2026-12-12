/** REST-Routen: Termine (inkl. Serien), ICS-Abo + Import, Zeiterfassung (Timer, Einträge, Auswertung, CSV). */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { requireUser } from "../../lib/auth.js";
import { bad, guildPerms, notFound } from "../../lib/access.js";
import { P, has } from "../../lib/perms.js";
import { id, token, sha256 } from "../../lib/ids.js";
import { encrypt, decrypt } from "../../lib/crypto.js";
import { buildIcs, parseIcs, safeTz, toCsv } from "./logic.js";
import * as svc from "./service.js";
import { runCalendarReminders, startCalendarReminders } from "./reminders.js";

const range = z.object({ from: z.string().max(40).optional(), to: z.string().max(40).optional(), user: z.string().max(64).optional(), tz: z.string().max(64).optional() });

function parseRange(q: z.infer<typeof range>, tz: string, fallback: () => { from: Date; to: Date }) {
  if (!q.from || !q.to) return fallback();
  const from = new Date(q.from), to = new Date(q.to);
  if (isNaN(from.getTime()) || isNaN(to.getTime())) throw bad("from/to müssen ISO-Datumswerte sein");
  return { from, to };
}
const monthRange = () => {
  const n = new Date();
  return { from: new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), 1)), to: new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 1, 1)) };
};
const fmtDur = (min: number) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, "0")}`;

export async function routes(app: FastifyInstance) {
  startCalendarReminders();

  // ---------------------------------------------------------------- Termine
  app.get("/api/guilds/:gid/events", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canRead(uid, gid);
    const q = range.parse(req.query);
    const { from, to } = parseRange(q, "UTC", monthRange);
    return svc.listEvents(gid, from, to, q.user);
  });

  app.get("/api/guilds/:gid/events/:eid", async (req) => {
    const uid = await requireUser(req);
    const { gid, eid } = req.params as any;
    await svc.canRead(uid, gid);
    return svc.serialize(await svc.getEvent(gid, eid));
  });

  app.post("/api/guilds/:gid/events", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    return svc.createEvent(uid, gid, svc.eventCreate.parse(req.body));
  });

  app.patch("/api/guilds/:gid/events/:eid", async (req) => {
    const uid = await requireUser(req);
    const { gid, eid } = req.params as any;
    return svc.updateEvent(uid, gid, eid, svc.eventPatch.parse(req.body));
  });

  app.delete("/api/guilds/:gid/events/:eid", async (req) => {
    const uid = await requireUser(req);
    const { gid, eid } = req.params as any;
    const { occurrence, scope } = z.object({ occurrence: z.string().max(40).optional(), scope: z.enum(["series", "occurrence"]).optional() }).parse(req.query);
    const id0 = scope === "series" ? svc.baseId(eid) : eid;
    return svc.deleteEvent(uid, gid, id0, scope === "series" ? null : occurrence);
  });

  // ICS-Import: Dateiinhalt als Text
  app.post("/api/guilds/:gid/events/import", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canWrite(uid, gid);
    const { ics, tz } = z.object({ ics: z.string().min(10).max(4_500_000), tz: z.string().max(64).optional() }).parse(req.body);
    if (!/BEGIN:VCALENDAR/i.test(ics)) throw bad("Das ist keine gültige .ics-Datei");
    const parsed = parseIcs(ics, safeTz(tz)).slice(0, 3000);
    let imported = 0, skipped = 0;
    for (const e of parsed) {
      const r = await sql`INSERT INTO calendar_events (id, guild_id, title, description, start_at, end_at, all_day, tz, location, attendees,
          recurrence, recurrence_until, reminder_minutes, ical_uid, created_by)
        VALUES (${id()}, ${gid}, ${e.title.slice(0, 300)}, ${e.description.slice(0, 20000)}, ${e.start}, ${e.end}, ${e.all_day}, ${e.tz}, ${e.location.slice(0, 500)},
          ${[uid]}, ${e.recurrence}, ${e.recurrence_until}, ${e.reminder_minutes}, ${e.uid}, ${uid})
        ON CONFLICT (guild_id, ical_uid) WHERE ical_uid IS NOT NULL DO NOTHING RETURNING id`;
      if (r.length) imported++; else skipped++;
    }
    if (imported) svc.changed(gid);
    return { imported, skipped, total: parsed.length };
  });

  // ---------------------------------------------------------------- ICS-Abo
  const feedPath = (t: string) => `/api/calendar/feed/${t}.ics`;
  app.get("/api/guilds/:gid/calendar/feed", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canRead(uid, gid);
    const [f] = await sql`SELECT token_enc, scope, created_at, last_used_at FROM calendar_feeds WHERE guild_id = ${gid} AND user_id = ${uid}`;
    if (!f) return { path: null };
    return { path: feedPath(decrypt(f.token_enc)), scope: f.scope, created_at: f.created_at, last_used_at: f.last_used_at };
  });

  app.post("/api/guilds/:gid/calendar/feed", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canRead(uid, gid);
    const { scope, renew } = z.object({ scope: z.enum(["all", "mine"]).optional(), renew: z.boolean().optional() }).parse(req.body ?? {});
    const [f] = await sql`SELECT id, token_enc, scope FROM calendar_feeds WHERE guild_id = ${gid} AND user_id = ${uid}`;
    if (f && !renew) {
      if (scope && scope !== f.scope) await sql`UPDATE calendar_feeds SET scope = ${scope} WHERE id = ${f.id}`;
      return { path: feedPath(decrypt(f.token_enc)), scope: scope ?? f.scope };
    }
    const t = token(24);
    await sql`INSERT INTO calendar_feeds (id, guild_id, user_id, token_hash, token_enc, scope) VALUES (${id()}, ${gid}, ${uid}, ${sha256(t)}, ${encrypt(t)}, ${scope ?? f?.scope ?? "all"})
      ON CONFLICT (guild_id, user_id) DO UPDATE SET token_hash = excluded.token_hash, token_enc = excluded.token_enc, scope = excluded.scope, created_at = now(), last_used_at = NULL`;
    return { path: feedPath(t), scope: scope ?? f?.scope ?? "all" };
  });

  app.delete("/api/guilds/:gid/calendar/feed", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await sql`DELETE FROM calendar_feeds WHERE guild_id = ${gid} AND user_id = ${uid}`;
    return { ok: true };
  });

  // öffentlich (nur mit geheimem Token)
  app.get("/api/calendar/feed/:file", async (req, reply) => {
    const { file } = req.params as any;
    const t = String(file).replace(/\.ics$/i, "");
    if (!/^[\w-]{20,64}$/.test(t)) throw notFound();
    const [f] = await sql`SELECT f.id, f.guild_id, f.user_id, f.scope, g.name AS guild_name FROM calendar_feeds f JOIN guilds g ON g.id = f.guild_id WHERE f.token_hash = ${sha256(t)}`;
    if (!f) throw notFound("Abo nicht gefunden");
    const p = await guildPerms(f.user_id, f.guild_id).catch(() => 0);
    if (!has(p, P.VIEW_CHANNEL)) throw notFound("Abo nicht gefunden");
    const who = f.scope === "mine" ? sql`AND (created_by = ${f.user_id} OR ${f.user_id} = ANY(attendees))` : sql``;
    const rows = await sql`SELECT * FROM calendar_events WHERE guild_id = ${f.guild_id} ${who}
      AND (end_at > now() - interval '365 days' OR (recurrence <> 'none' AND (recurrence_until IS NULL OR recurrence_until > now() - interval '365 days')))
      ORDER BY start_at LIMIT 5000`;
    sql`UPDATE calendar_feeds SET last_used_at = now() WHERE id = ${f.id}`.catch(() => {});
    const host = (req.headers["x-forwarded-host"] as string) ?? req.headers.host ?? "nexus";
    const proto = (req.headers["x-forwarded-proto"] as string) ?? req.protocol ?? "https";
    const ics = buildIcs(rows.map((r) => ({
      id: r.id, uid: r.ical_uid, title: r.title, description: r.description, location: r.location, start: r.start_at, end: r.end_at, all_day: r.all_day, tz: r.tz,
      recurrence: r.recurrence, recurrence_until: r.recurrence_until, exdates: r.exdates, reminder_minutes: r.reminder_minutes,
      url: r.video_channel_id ? `${proto}://${host}/#/${r.guild_id}/${r.video_channel_id}` : r.video_url, external_attendees: r.external_attendees,
      created_at: r.created_at, updated_at: r.updated_at,
    })), { name: `${f.guild_name} – Nexus`, domain: String(host).split(":")[0] });
    reply.header("Content-Type", "text/calendar; charset=utf-8").header("Cache-Control", "private, max-age=300")
      .header("Content-Disposition", `inline; filename="nexus.ics"`);
    return ics;
  });

  // Testhilfe/Admin: Erinnerungen sofort prüfen
  app.post("/api/guilds/:gid/events/reminders/run", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canWrite(uid, gid);
    return { notified: await runCalendarReminders() };
  });

  // ---------------------------------------------------------------- Zeiterfassung
  const tzOf = (q: { tz?: string }) => safeTz(q.tz);

  app.get("/api/guilds/:gid/time", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canRead(uid, gid);
    const q = range.parse(req.query);
    const { from, to } = parseRange(q, tzOf(q), () => svc.weekRange(tzOf(q)));
    return svc.listTime(gid, from, to, q.user);
  });

  app.get("/api/guilds/:gid/time/current", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canRead(uid, gid);
    return { entry: await svc.currentTimer(uid, gid) };
  });

  app.post("/api/guilds/:gid/time", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const body = svc.timeCreate.extend({ tz: z.string().max(64).optional() }).parse(req.body);
    return svc.createTime(uid, gid, body, safeTz(body.tz));
  });

  app.post("/api/guilds/:gid/time/start", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    return svc.startTimer(uid, gid, svc.timerStart.parse(req.body ?? {}));
  });

  app.post("/api/guilds/:gid/time/stop", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    return { entry: await svc.stopTimer(uid, gid) };
  });

  app.get("/api/guilds/:gid/time/summary", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canRead(uid, gid);
    const q = range.parse(req.query);
    const { from, to } = parseRange(q, tzOf(q), () => svc.weekRange(tzOf(q)));
    return svc.timeSummary(gid, from, to, tzOf(q), q.user);
  });

  app.get("/api/guilds/:gid/time/export.csv", async (req, reply) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canRead(uid, gid);
    const q = range.parse(req.query);
    const tz = tzOf(q);
    const { from, to } = parseRange(q, tz, () => svc.weekRange(tz));
    const list = (await svc.listTime(gid, from, to, q.user)).reverse();
    const d = (iso: string) => new Date(iso).toLocaleDateString("de-DE", { timeZone: tz, day: "2-digit", month: "2-digit", year: "numeric" });
    const t = (iso: string) => new Date(iso).toLocaleTimeString("de-DE", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
    const rows: (string | number | null)[][] = [["Datum", "Person", "Projekt", "Beschreibung", "Beginn", "Ende", "Dauer (h:mm)", "Stunden", "Abrechenbar", "Satz (EUR/h)", "Betrag (EUR)"]];
    for (const e of list) {
      const end = e.end ?? new Date().toISOString();
      const min = (new Date(end).getTime() - new Date(e.start).getTime()) / 60000;
      const amount = e.billable && e.rate_cents ? ((min / 60) * e.rate_cents) / 100 : null;
      rows.push([d(e.start), e.user?.display_name ?? e.user_id, e.project, e.description, t(e.start), e.end ? t(e.end) : "läuft", fmtDur(min),
        (min / 60).toFixed(2).replace(".", ","), e.billable ? "ja" : "nein", e.rate_cents != null ? (e.rate_cents / 100).toFixed(2).replace(".", ",") : "",
        amount != null ? amount.toFixed(2).replace(".", ",") : ""]);
    }
    const name = `zeiten-${from.toISOString().slice(0, 10)}.csv`;
    reply.header("Content-Type", "text/csv; charset=utf-8").header("Content-Disposition", `attachment; filename="${name}"`);
    return toCsv(rows);
  });

  app.patch("/api/guilds/:gid/time/:tid", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid } = req.params as any;
    const body = svc.timePatch.extend({ tz: z.string().max(64).optional() }).parse(req.body);
    return svc.updateTime(uid, gid, tid, body, safeTz(body.tz));
  });

  app.delete("/api/guilds/:gid/time/:tid", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid } = req.params as any;
    return svc.deleteTime(uid, gid, tid);
  });
}
