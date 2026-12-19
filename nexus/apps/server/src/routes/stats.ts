import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sql } from "../lib/db.js";
import { requireUser } from "../lib/auth.js";
import { requireGuildPerm } from "../lib/access.js";
import { P } from "../lib/perms.js";
import { CLAUDE_ID } from "../lib/claudeUser.js";

/** Preise in US-$ pro 1 Mio. Tokens (Eingabe, Ausgabe, Cache-Lesen, Cache-Schreiben). Nur Schätzung. */
const PRICES: Record<string, [number, number, number, number]> = {
  "claude-opus-5-5": [4, 20, 0.2, 5],
  "claude-fable-5-2": [8, 40, 0.2, 10],
  "claude-sonnet-5-5": [2, 10, 0.1, 2.5],
  "claude-haiku-5-5": [0.1, 0.5, 0.01, 0.125],
};
const DONE = /erledigt|done|fertig|abgeschlossen|gewonnen|bezahlt|geliefert|^kunde$|closed|won/i;
const LOST = /verloren|abgesagt|storniert|abgelehnt|lost|cancel/i;

const q = z.object({ days: z.coerce.number().int().min(1).max(365).default(30), tz: z.string().max(64).default("UTC") });

async function safeTz(tz: string) {
  const [ok] = await sql`SELECT 1 FROM pg_timezone_names WHERE name = ${tz}`;
  return ok ? tz : "UTC";
}
const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 1000) / 10 : null);

/** Status-Feld einer Tabelle und welche Optionen „erledigt“ bzw. „verloren“ bedeuten. */
function statusField(fields: any[]) {
  const sel = fields.filter((f) => f.type === "select" && Array.isArray(f.options) && f.options.length);
  const f = sel.find((x) => /^(status|stage)$/i.test(x.id) || /status|phase|stand/i.test(x.name)) ?? sel[0];
  if (!f) return null;
  let done = f.options.filter((o: string) => DONE.test(o));
  if (!done.length) done = [f.options[f.options.length - 1]];
  const lost = f.options.filter((o: string) => LOST.test(o) && !done.includes(o));
  return { id: f.id as string, name: f.name as string, options: f.options as string[], done: done as string[], lost: lost as string[] };
}

export default async function statsRoutes(app: FastifyInstance) {
  // ---------- Server-Insights ----------
  app.get("/api/guilds/:gid/insights", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_GUILD);
    const { days, tz: tzIn } = q.parse(req.query);
    const tz = await safeTz(tzIn);
    const since = sql`now() - make_interval(days => ${days})`;
    const prev = sql`now() - make_interval(days => ${days * 2})`;
    const chans = sql`(SELECT id FROM channels WHERE guild_id = ${gid})`;

    const [cur, before, members, storage, voiceNow, voicePrev] = await Promise.all([
      sql`SELECT count(*)::int AS messages, count(DISTINCT author_id) FILTER (WHERE author_id <> ${CLAUDE_ID})::int AS active,
            count(*) FILTER (WHERE author_id = ${CLAUDE_ID})::int AS claude_messages
          FROM messages WHERE channel_id IN ${chans} AND created_at >= ${since}`,
      sql`SELECT count(*)::int AS messages, count(DISTINCT author_id) FILTER (WHERE author_id <> ${CLAUDE_ID})::int AS active
          FROM messages WHERE channel_id IN ${chans} AND created_at >= ${prev} AND created_at < ${since}`,
      sql`SELECT count(*) FILTER (WHERE u.is_bot = false)::int AS total,
            (SELECT count(*) FROM member_events WHERE guild_id = ${gid} AND kind = 'join' AND at >= ${since} AND user_id <> ${CLAUDE_ID})::int AS joins,
            (SELECT count(*) FROM member_events WHERE guild_id = ${gid} AND kind = 'leave' AND at >= ${since} AND user_id <> ${CLAUDE_ID})::int AS leaves
          FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${gid}`,
      sql`SELECT coalesce(sum(size), 0)::bigint AS bytes, count(*)::int AS files,
            count(*) FILTER (WHERE created_at >= ${since})::int AS new_files, coalesce(sum(size) FILTER (WHERE created_at >= ${since}), 0)::bigint AS new_bytes
          FROM files WHERE guild_id = ${gid} AND complete`,
      sql`SELECT coalesce(sum(extract(epoch FROM (coalesce(ended_at, now()) - greatest(started_at, ${since})))) / 60, 0)::float AS minutes,
            count(DISTINCT user_id)::int AS users, count(*) FILTER (WHERE streamed)::int AS streams
          FROM voice_sessions WHERE guild_id = ${gid} AND coalesce(ended_at, now()) >= ${since}`,
      sql`SELECT coalesce(sum(extract(epoch FROM (least(coalesce(ended_at, now()), ${since}) - greatest(started_at, ${prev})))) / 60, 0)::float AS minutes
          FROM voice_sessions WHERE guild_id = ${gid} AND coalesce(ended_at, now()) >= ${prev} AND started_at < ${since}`,
    ]);

    const daily = await sql`
      WITH d AS (SELECT generate_series(date_trunc('day', (now() AT TIME ZONE ${tz}) - make_interval(days => ${days - 1})), date_trunc('day', now() AT TIME ZONE ${tz}), '1 day') AS day)
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
        (SELECT count(*) FROM messages m WHERE m.channel_id IN ${chans} AND m.author_id <> ${CLAUDE_ID} AND date_trunc('day', m.created_at AT TIME ZONE ${tz}) = d.day)::int AS messages,
        (SELECT count(*) FROM messages m WHERE m.channel_id IN ${chans} AND m.author_id = ${CLAUDE_ID} AND date_trunc('day', m.created_at AT TIME ZONE ${tz}) = d.day)::int AS claude,
        (SELECT count(DISTINCT author_id) FROM messages m WHERE m.channel_id IN ${chans} AND m.author_id <> ${CLAUDE_ID} AND date_trunc('day', m.created_at AT TIME ZONE ${tz}) = d.day)::int AS active,
        (SELECT coalesce(sum(extract(epoch FROM (coalesce(ended_at, now()) - started_at))) / 60, 0) FROM voice_sessions v WHERE v.guild_id = ${gid} AND date_trunc('day', v.started_at AT TIME ZONE ${tz}) = d.day)::float AS voice,
        (SELECT count(*) FROM member_events e WHERE e.guild_id = ${gid} AND e.kind = 'join' AND e.user_id <> ${CLAUDE_ID} AND date_trunc('day', e.at AT TIME ZONE ${tz}) = d.day)::int AS joins,
        (SELECT count(*) FROM member_events e WHERE e.guild_id = ${gid} AND e.kind = 'leave' AND e.user_id <> ${CLAUDE_ID} AND date_trunc('day', e.at AT TIME ZONE ${tz}) = d.day)::int AS leaves
      FROM d ORDER BY d.day`;

    const heat = await sql`SELECT (extract(isodow FROM created_at AT TIME ZONE ${tz}) - 1)::int AS dow, extract(hour FROM created_at AT TIME ZONE ${tz})::int AS hour, count(*)::int AS n
      FROM messages WHERE channel_id IN ${chans} AND author_id <> ${CLAUDE_ID} AND created_at >= ${since} GROUP BY 1, 2`;

    const [topChannels, topMembers, voiceChannels] = await Promise.all([
      sql`SELECT c.id, c.name, c.type, count(m.id)::int AS messages FROM channels c JOIN messages m ON m.channel_id = c.id
          WHERE c.guild_id = ${gid} AND m.created_at >= ${since} GROUP BY c.id ORDER BY messages DESC LIMIT 8`,
      sql`SELECT u.id, u.display_name, u.avatar_url, u.accent_color, u.is_bot, count(m.id)::int AS messages,
            (SELECT coalesce(sum(extract(epoch FROM (coalesce(v.ended_at, now()) - v.started_at))) / 60, 0) FROM voice_sessions v WHERE v.guild_id = ${gid} AND v.user_id = u.id AND v.started_at >= ${since})::float AS voice
          FROM messages m JOIN users u ON u.id = m.author_id
          WHERE m.channel_id IN ${chans} AND m.created_at >= ${since} GROUP BY u.id ORDER BY messages DESC LIMIT 8`,
      sql`SELECT c.id, c.name, coalesce(sum(extract(epoch FROM (coalesce(v.ended_at, now()) - v.started_at))) / 60, 0)::float AS minutes
          FROM voice_sessions v JOIN channels c ON c.id = v.channel_id WHERE v.guild_id = ${gid} AND v.started_at >= ${since}
          GROUP BY c.id ORDER BY minutes DESC LIMIT 6`,
    ]);

    // Claude
    const [cl] = await sql`SELECT count(*)::int AS runs, count(*) FILTER (WHERE status = 'ok')::int AS ok,
        count(*) FILTER (WHERE status IN ('error', 'limit', 'refused'))::int AS failed, count(*) FILTER (WHERE trigger = 'automation')::int AS automation, count(*) FILTER (WHERE model LIKE 'abo:%')::int AS abo,
        coalesce(sum(tool_calls), 0)::int AS tool_calls, coalesce(avg(turns) FILTER (WHERE turns > 0), 0)::float AS avg_turns,
        coalesce(avg(extract(epoch FROM (finished_at - started_at))) FILTER (WHERE status = 'ok'), 0)::float AS avg_seconds
      FROM agent_runs WHERE guild_id = ${gid} AND started_at >= ${since}`;
    const tok = await sql`SELECT coalesce(model, '?') AS model, sum(input_tokens)::bigint AS input, sum(output_tokens)::bigint AS output,
        sum(cache_read_tokens)::bigint AS cache_read, sum(cache_write_tokens)::bigint AS cache_write
      FROM agent_runs WHERE guild_id = ${gid} AND started_at >= ${since} GROUP BY 1`;
    let cost = 0, costKnown = true;
    const tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
    for (const t of tok) {
      const i = Number(t.input), o = Number(t.output), r = Number(t.cache_read), w = Number(t.cache_write);
      tokens.input += i; tokens.output += o; tokens.cacheRead += r; tokens.cacheWrite += w;
      if (String(t.model).startsWith("abo:")) continue; // läuft über das eigene Claude-Abo: keine API-Kosten
      const p = PRICES[String(t.model).replace(/-\d{8}$/, "")];
      if (p) cost += (i * p[0] + o * p[1] + r * p[2] + w * p[3]) / 1e6; else if (i + o > 0) costKnown = false;
    }
    const [dbActs] = await sql`SELECT count(*) FILTER (WHERE h.actor_id = ${CLAUDE_ID})::int AS claude, count(*)::int AS total
      FROM db_history h JOIN db_tables t ON t.id = h.table_id WHERE t.guild_id = ${gid} AND h.at >= ${since}`;

    // Effektivität: Status-Felder der Datenbanken
    const tables = await sql`SELECT t.id, t.name, t.fields, t.channel_id FROM db_tables t WHERE t.guild_id = ${gid}`;
    const productivity = [];
    for (const t of tables) {
      const sf = statusField(t.fields);
      if (!sf) continue;
      const dateF = (t.fields as any[]).find((f) => f.type === "date");
      const rows = await sql`SELECT id, data, created_at FROM db_rows WHERE table_id = ${t.id}`;
      const byOption: Record<string, number> = Object.fromEntries(sf.options.map((o) => [o, 0]));
      let open = 0, overdue = 0;
      const today = new Date().toISOString().slice(0, 10);
      for (const r of rows) {
        const v = r.data?.[sf.id];
        if (v != null && v in byOption) byOption[v]++;
        const isClosed = sf.done.includes(v) || sf.lost.includes(v);
        if (!isClosed) {
          open++;
          const due = dateF ? r.data?.[dateF.id] : null;
          if (due && String(due).slice(0, 10) < today) overdue++;
        }
      }
      // Erledigungen im Zeitraum aus der Historie (erste Erledigung je Zeile)
      const doneEv = await sql`SELECT DISTINCT ON (h.row_id) h.row_id, h.at, h.actor_id, r.created_at
        FROM db_history h LEFT JOIN db_rows r ON r.id = h.row_id
        WHERE h.table_id = ${t.id} AND h.action IN ('update', 'create') AND h.data ->> ${sf.id} IN ${sql(sf.done)}
        ORDER BY h.row_id, h.at`;
      const inRange = doneEv.filter((e) => Date.now() - new Date(e.at).getTime() <= days * 864e5);
      const created = rows.filter((r) => Date.now() - new Date(r.created_at).getTime() <= days * 864e5).length;
      const cycle = inRange.filter((e) => e.created_at).map((e) => (new Date(e.at).getTime() - new Date(e.created_at).getTime()) / 36e5);
      const weekly = await sql`
        WITH w AS (SELECT generate_series(date_trunc('week', now() AT TIME ZONE ${tz}) - interval '7 weeks', date_trunc('week', now() AT TIME ZONE ${tz}), '1 week') AS wk)
        SELECT to_char(w.wk, 'YYYY-MM-DD') AS week,
          (SELECT count(*) FROM db_rows r WHERE r.table_id = ${t.id} AND date_trunc('week', r.created_at AT TIME ZONE ${tz}) = w.wk)::int AS created,
          (SELECT count(DISTINCT h.row_id) FROM db_history h WHERE h.table_id = ${t.id} AND h.data ->> ${sf.id} IN ${sql(sf.done)} AND date_trunc('week', h.at AT TIME ZONE ${tz}) = w.wk)::int AS done
        FROM w ORDER BY w.wk`;
      const won = sf.done.reduce((a, o) => a + (byOption[o] ?? 0), 0);
      const lost = sf.lost.reduce((a, o) => a + (byOption[o] ?? 0), 0);
      productivity.push({
        tableId: t.id, channelId: t.channel_id, name: t.name, field: sf.name, options: sf.options, done: sf.done, lost: sf.lost,
        byOption, total: rows.length, open, overdue, created, completed: inRange.length,
        completedByClaude: inRange.filter((e) => e.actor_id === CLAUDE_ID).length,
        completionRate: rows.length ? Math.round((won / rows.length) * 1000) / 10 : null,
        winRate: sf.lost.length && won + lost ? Math.round((won / (won + lost)) * 1000) / 10 : null,
        avgCycleHours: cycle.length ? Math.round((cycle.reduce((a, b) => a + b, 0) / cycle.length) * 10) / 10 : null,
        weekly,
      });
    }
    const [docs] = await sql`SELECT count(*)::int AS total, count(*) FILTER (WHERE d.updated_at >= ${since})::int AS updated
      FROM docs d JOIN channels c ON c.id = d.channel_id WHERE c.guild_id = ${gid}`;

    return {
      days, tz,
      summary: {
        members: members[0].total, joins: members[0].joins, leaves: members[0].leaves,
        messages: cur[0].messages - cur[0].claude_messages, messagesDelta: pct(cur[0].messages, before[0].messages),
        claudeMessages: cur[0].claude_messages,
        activeMembers: cur[0].active, activeDelta: pct(cur[0].active, before[0].active),
        engagement: members[0].total ? Math.round((cur[0].active / members[0].total) * 1000) / 10 : 0,
        voiceMinutes: Math.round(voiceNow[0].minutes), voiceDelta: pct(voiceNow[0].minutes, voicePrev[0].minutes),
        voiceUsers: voiceNow[0].users, streams: voiceNow[0].streams,
        storageBytes: Number(storage[0].bytes), files: storage[0].files, newFiles: storage[0].new_files, newBytes: Number(storage[0].new_bytes),
        docs: docs.total, docsUpdated: docs.updated,
      },
      daily, heat, topChannels, topMembers, voiceChannels,
      claude: { ...cl, tokens, cost: Math.round(cost * 100) / 100, costKnown, dbActions: dbActs.claude, dbActionsTotal: dbActs.total },
      productivity,
    };
  });

  // ---------- Persönliche Statistiken ----------
  app.get("/api/me/stats", async (req) => {
    const uid = await requireUser(req);
    const { days, tz: tzIn } = q.parse(req.query);
    const tz = await safeTz(tzIn);
    const since = sql`now() - make_interval(days => ${days})`;
    const [m] = await sql`SELECT count(*)::int AS messages, count(DISTINCT date_trunc('day', created_at AT TIME ZONE ${tz}))::int AS active_days,
        coalesce(avg(length(content)), 0)::float AS avg_len
      FROM messages WHERE author_id = ${uid} AND created_at >= ${since}`;
    const [allTime] = await sql`SELECT count(*)::int AS messages, min(created_at) AS first FROM messages WHERE author_id = ${uid}`;
    const [v] = await sql`SELECT coalesce(sum(extract(epoch FROM (coalesce(ended_at, now()) - started_at))) / 60, 0)::float AS minutes, count(*)::int AS sessions,
        count(*) FILTER (WHERE streamed)::int AS streams FROM voice_sessions WHERE user_id = ${uid} AND started_at >= ${since}`;
    const [r] = await sql`SELECT
        (SELECT count(*) FROM reactions WHERE user_id = ${uid})::int AS given,
        (SELECT count(*) FROM reactions x JOIN messages mm ON mm.id = x.message_id WHERE mm.author_id = ${uid} AND x.user_id <> ${uid})::int AS received`;
    const [f] = await sql`SELECT count(*)::int AS files, coalesce(sum(size), 0)::bigint AS bytes FROM files WHERE uploader_id = ${uid} AND created_at >= ${since} AND complete`;
    const [c] = await sql`SELECT count(*)::int AS runs, coalesce(sum(tool_calls), 0)::int AS tool_calls FROM agent_runs WHERE user_id = ${uid} AND started_at >= ${since}`;
    const [d] = await sql`SELECT count(*)::int AS edits FROM db_history WHERE actor_id = ${uid} AND at >= ${since}`;
    const daily = await sql`
      WITH d AS (SELECT generate_series(date_trunc('day', (now() AT TIME ZONE ${tz}) - make_interval(days => ${days - 1})), date_trunc('day', now() AT TIME ZONE ${tz}), '1 day') AS day)
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
        (SELECT count(*) FROM messages m WHERE m.author_id = ${uid} AND date_trunc('day', m.created_at AT TIME ZONE ${tz}) = d.day)::int AS messages,
        (SELECT coalesce(sum(extract(epoch FROM (coalesce(ended_at, now()) - started_at))) / 60, 0) FROM voice_sessions v WHERE v.user_id = ${uid} AND date_trunc('day', v.started_at AT TIME ZONE ${tz}) = d.day)::float AS voice
      FROM d ORDER BY d.day`;
    const hours = await sql`SELECT extract(hour FROM created_at AT TIME ZONE ${tz})::int AS hour, count(*)::int AS n
      FROM messages WHERE author_id = ${uid} AND created_at >= ${since} GROUP BY 1`;
    const topChannels = await sql`SELECT c.id, c.name, c.type, g.name AS guild_name, count(*)::int AS messages
      FROM messages m JOIN channels c ON c.id = m.channel_id LEFT JOIN guilds g ON g.id = c.guild_id
      WHERE m.author_id = ${uid} AND m.created_at >= ${since} AND c.guild_id IS NOT NULL GROUP BY c.id, g.name ORDER BY messages DESC LIMIT 5`;
    const topEmojis = await sql`SELECT emoji, count(*)::int AS n FROM reactions WHERE user_id = ${uid} GROUP BY emoji ORDER BY n DESC LIMIT 5`;
    // Serie: aufeinanderfolgende Tage mit mindestens einer Nachricht bis heute
    const act = await sql`SELECT DISTINCT to_char(created_at AT TIME ZONE ${tz}, 'YYYY-MM-DD') AS day FROM messages WHERE author_id = ${uid} AND created_at >= now() - interval '400 days'`;
    const set = new Set(act.map((x) => x.day));
    const [{ today }] = await sql`SELECT to_char(now() AT TIME ZONE ${tz}, 'YYYY-MM-DD') AS today`;
    let streak = 0;
    const dt = new Date(today + "T12:00:00Z");
    if (!set.has(today)) dt.setUTCDate(dt.getUTCDate() - 1);
    while (set.has(dt.toISOString().slice(0, 10))) { streak++; dt.setUTCDate(dt.getUTCDate() - 1); }
    return {
      days, tz,
      summary: {
        messages: m.messages, activeDays: m.active_days, avgLength: Math.round(m.avg_len), allTimeMessages: allTime.messages, firstMessage: allTime.first,
        voiceMinutes: Math.round(v.minutes), voiceSessions: v.sessions, streams: v.streams,
        reactionsGiven: r.given, reactionsReceived: r.received, files: f.files, fileBytes: Number(f.bytes),
        claudeRuns: c.runs, claudeToolCalls: c.tool_calls, dbEdits: d.edits, streak,
      },
      daily, hours, topChannels, topEmojis,
    };
  });
}
