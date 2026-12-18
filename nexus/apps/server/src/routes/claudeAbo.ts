/** Einstellungen „Claude über mein Abo“ und Steuerung laufender Abo-Aufträge (Abbrechen, Neuer Chat). */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../lib/auth.js";
import { requireChannelPerm, bad, forbid, notFound } from "../lib/access.js";
import { P, has } from "../lib/perms.js";
import { sql } from "../lib/db.js";
import { id } from "../lib/ids.js";
import { getMessage } from "../lib/messages.js";
import { emitToChannel } from "../lib/realtime.js";
import { CLAUDE_ID } from "../lib/claudeUser.js";
import {
  detectCli, aboAccount, saveAboToken, deleteAbo, testAbo, cancelRun, runOwner, resetSession, hasSession, runningFor, openTerminal, INSTALL_CMDS, normalizeToken, workDir, aboConfigDir, adoptSession, enqueueAbo, hasAbo,
} from "../lib/claudeAbo.js";
import { guildPerms } from "../lib/access.js";
import { listLocalSessions, copySessionInto, isSessionId } from "../lib/claudeSessions.js";

const isLoopback = (ip: string) => ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";

export default async function claudeAboRoutes(app: FastifyInstance) {
  /** Status: Claude Code vorhanden? Abo verbunden? */
  app.get("/api/me/claude-abo", async (req) => {
    const uid = await requireUser(req);
    const cli = await detectCli((req.query as any)?.recheck === "1");
    const local = process.env.NEXUS_LOCAL === "1" && isLoopback(req.socket.remoteAddress ?? "");
    return {
      cli: cli.found ? { found: true, version: cli.version } : { found: false },
      platform: process.platform,
      install: process.platform === "win32" ? { shell: "PowerShell", cmd: INSTALL_CMDS.windows } : { shell: "Terminal", cmd: INSTALL_CMDS.unix },
      canOpenTerminal: local,
      canImportSessions: local,
      account: await aboAccount(uid),
    };
  });

  /** Token speichern (verschlüsselt). Der Token wird nie zurückgegeben. */
  app.put("/api/me/claude-abo", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ token: z.string().min(1).max(4000) }).parse(req.body);
    try { normalizeToken(b.token); } catch (e) { throw bad((e as Error).message); }
    await saveAboToken(uid, b.token);
    return { ok: true, account: await aboAccount(uid) };
  });

  /** Trennen: Token, Sitzungen und Arbeitsordner löschen. */
  app.delete("/api/me/claude-abo", async (req) => {
    const uid = await requireUser(req);
    await deleteAbo(uid);
    return { ok: true };
  });

  app.post("/api/me/claude-abo/test", async (req) => {
    const uid = await requireUser(req);
    if (!(await aboAccount(uid))) throw bad("Kein Abo verbunden");
    return testAbo(uid);
  });

  /** Nur in der Desktop-App (Server auf diesem PC): Terminal mit `claude setup-token` bzw. dem Installer öffnen. */
  app.post("/api/me/claude-abo/terminal", async (req) => {
    await requireUser(req);
    if (process.env.NEXUS_LOCAL !== "1" || !isLoopback(req.socket.remoteAddress ?? "")) throw forbid("Nur auf dem Rechner möglich, auf dem Nexus läuft");
    const { what } = z.object({ what: z.enum(["setup-token", "install"]) }).parse(req.body);
    const ok = await openTerminal(what);
    if (!ok) throw bad("Das Terminal konnte nicht geöffnet werden – bitte öffne es selbst.");
    return { ok: true };
  });

  /** Laufenden oder wartenden Auftrag abbrechen (eigener Auftrag oder Moderator des Kanals). */
  app.post("/api/claude-abo/runs/:rid/cancel", async (req) => {
    const uid = await requireUser(req);
    const r = runOwner((req.params as any).rid);
    if (!r) throw notFound("Dieser Auftrag läuft nicht mehr");
    let force = false;
    if (r.userId !== uid) {
      const { perms } = await requireChannelPerm(uid, r.channelId, P.VIEW_CHANNEL);
      if (!has(perms, P.MANAGE_MESSAGES)) throw forbid("Nur die Person, die gefragt hat, kann abbrechen");
      force = true;
    }
    return { ok: await cancelRun(r.id, uid, force) };
  });

  /** Status für die Kopfzeile eines Claude-Kanals. */
  app.get("/api/channels/:cid/claude-abo", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    await requireChannelPerm(uid, cid, P.VIEW_CHANNEL);
    return { connected: !!(await aboAccount(uid)), hasSession: await hasSession(cid, uid), running: runningFor(cid) };
  });

  /** „Neuer Chat“: Claude vergisst die bisherige Unterhaltung in diesem Kanal (nur für dich). */
  app.post("/api/channels/:cid/claude-abo/new-chat", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    await requireChannelPerm(uid, cid, P.SEND_MESSAGES);
    const [u] = await sql`SELECT display_name FROM users WHERE id = ${uid}`;
    const mid = id();
    await sql`INSERT INTO messages (id, channel_id, author_id, content, kind, data)
      VALUES (${mid}, ${cid}, ${CLAUDE_ID}, ${`Neuer Chat mit Claude – gestartet von ${u?.display_name ?? "?"}`}, 'system', ${sql.json({ aboNewChat: uid } as any)})`;
    emitToChannel(cid, "message:create", await getMessage(mid));
    await resetSession(cid, uid, mid);
    return { ok: true };
  });

  const localOnly = (req: any) => {
    if (process.env.NEXUS_LOCAL !== "1" || !isLoopback(req.socket.remoteAddress ?? "")) throw forbid("Nur in der Desktop-App auf dem Rechner möglich, auf dem Nexus läuft");
  };

  /** Lokale Claude-Code-Sitzungen dieses Rechners (nur Desktop-App, nur mit verbundenem Abo). Inhalte werden nie geloggt. */
  app.get("/api/me/claude-sessions", async (req) => {
    const uid = await requireUser(req);
    localOnly(req);
    if (!(await aboAccount(uid))) throw bad("Verbinde zuerst dein Claude-Abo (Einstellungen → Claude über mein Abo)");
    return { sessions: await listLocalSessions() };
  });

  /** Eine lokale Sitzung für diesen Kanal übernehmen: Datei ins Konfig-Verzeichnis der Person kopieren, Sitzung setzen. */
  app.post("/api/channels/:cid/claude-abo/adopt", async (req) => {
    const uid = await requireUser(req);
    localOnly(req);
    const { cid } = req.params as any;
    await requireChannelPerm(uid, cid, P.SEND_MESSAGES);
    const { sessionId } = z.object({ sessionId: z.string().max(64) }).parse(req.body);
    if (!isSessionId(sessionId)) throw bad("Ungültige Sitzungs-ID");
    if (!(await aboAccount(uid))) throw bad("Verbinde zuerst dein Claude-Abo");
    if (runningFor(cid).some((r) => r.userId === uid)) throw bad("Claude arbeitet gerade – warte, bis die Antwort fertig ist");
    let info;
    try { info = await copySessionInto(sessionId, aboConfigDir(uid), workDir(uid, cid)); }
    catch (e) { throw bad((e as Error).message); }
    const [u] = await sql`SELECT display_name FROM users WHERE id = ${uid}`;
    const mid = id();
    await sql`INSERT INTO messages (id, channel_id, author_id, content, kind, data)
      VALUES (${mid}, ${cid}, ${CLAUDE_ID}, ${`Sitzung „${info.title}“ übernommen – von ${u?.display_name ?? "?"}. Claude macht dort weiter, wo du aufgehört hast.`}, 'system', ${sql.json({ aboAdopt: uid } as any)})`;
    emitToChannel(cid, "message:create", await getMessage(mid));
    await adoptSession(cid, uid, sessionId, mid);
    return { ok: true, title: info.title, project: info.project, messages: info.messages };
  });

  /** Antwort neu generieren: dieselbe Nachricht wird erneut an Claude gegeben (nur eigene Aufträge, über das eigene Abo). */
  app.post("/api/channels/:cid/claude-abo/regenerate", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    const { perms, channel } = await requireChannelPerm(uid, cid, P.SEND_MESSAGES);
    if (!has(perms, P.USE_CLAUDE)) throw forbid("Du darfst Claude hier nicht nutzen");
    const { messageId } = z.object({ messageId: z.string().max(40) }).parse(req.body);
    const [m] = await sql`SELECT author_id, data FROM messages WHERE id = ${messageId} AND channel_id = ${cid}`;
    const abo = m?.data?.abo;
    if (!m || m.author_id !== CLAUDE_ID || !abo) throw notFound("Diese Antwort kann nicht neu generiert werden");
    if (abo.requester !== uid) throw forbid("Nur die Person, die gefragt hat, kann die Antwort neu generieren");
    if (!abo.trigger) throw bad("Zu dieser Antwort gibt es keine Frage, die erneut gestellt werden könnte");
    if (!["done", "error", "cancelled"].includes(abo.state)) throw bad("Claude arbeitet noch an dieser Antwort");
    if (!(await hasAbo(uid))) throw bad("Dein Claude-Abo ist nicht verbunden");
    if (runningFor(cid).some((r) => r.userId === uid)) throw bad("Claude arbeitet gerade – warte, bis die Antwort fertig ist");
    const runId = await enqueueAbo({ channelId: cid, userId: uid, guildId: channel.guild_id, triggerId: abo.trigger,
      instruction: "Die Person möchte eine neue, bessere Antwort auf ihre letzte Nachricht (die bisherige Antwort hat sie nicht überzeugt). Beantworte sie noch einmal, eigenständig und ohne dich auf die vorige Antwort zu beziehen." });
    return { ok: true, runId };
  });

  /** Nutzung: Aufträge, Tokens und Limit-Hinweise der letzten Tage. Mit ?guildId= (und Server-Recht) für den ganzen Server. */
  app.get("/api/me/claude-usage", async (req) => {
    const uid = await requireUser(req);
    const q = z.object({ days: z.coerce.number().int().min(1).max(90).default(30), guildId: z.string().max(40).optional() }).parse(req.query);
    let scope = sql`agent_runs.user_id = ${uid}`;
    if (q.guildId) {
      const perms = await guildPerms(uid, q.guildId);
      if (!has(perms, P.MANAGE_GUILD)) throw forbid("Nur Server-Admins sehen die Nutzung des ganzen Servers");
      scope = sql`agent_runs.guild_id = ${q.guildId}`;
    }
    const since = new Date(Date.now() - q.days * 86_400_000);
    const [tot] = await sql`SELECT count(*)::int AS runs, count(*) FILTER (WHERE status = 'error')::int AS errors, count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
        coalesce(sum(input_tokens), 0)::bigint AS input_tokens, coalesce(sum(output_tokens), 0)::bigint AS output_tokens,
        coalesce(sum(cache_read_tokens), 0)::bigint AS cache_read_tokens, coalesce(sum(tool_calls), 0)::int AS tool_calls,
        coalesce(avg(extract(epoch FROM finished_at - started_at)) FILTER (WHERE finished_at IS NOT NULL), 0)::float AS avg_seconds
      FROM agent_runs WHERE ${scope} AND started_at >= ${since}`;
    const byDay = await sql`SELECT to_char(started_at AT TIME ZONE 'Europe/Berlin', 'YYYY-MM-DD') AS day, count(*)::int AS runs,
        (coalesce(sum(input_tokens), 0) + coalesce(sum(output_tokens), 0))::bigint AS tokens
      FROM agent_runs WHERE ${scope} AND started_at >= ${since} GROUP BY 1 ORDER BY 1`;
    const byChannel = await sql`SELECT agent_runs.channel_id, c.name, count(*)::int AS runs FROM agent_runs LEFT JOIN channels c ON c.id = agent_runs.channel_id
      WHERE ${scope} AND agent_runs.started_at >= ${since} GROUP BY 1, 2 ORDER BY runs DESC LIMIT 5`;
    const [lim] = await sql`SELECT count(*)::int AS hits, max(started_at) AS last_at FROM agent_runs
      WHERE ${scope} AND started_at >= now() - interval '24 hours' AND status = 'error' AND error ~* '(limit|rate|quota|überlastet|usage)'`;
    return {
      days: q.days, totals: { ...tot, input_tokens: Number(tot.input_tokens), output_tokens: Number(tot.output_tokens), cache_read_tokens: Number(tot.cache_read_tokens) },
      byDay: byDay.map((d) => ({ ...d, tokens: Number(d.tokens) })), byChannel, limit: { hits24h: lim.hits, lastAt: lim.last_at },
      account: q.guildId ? undefined : await aboAccount(uid),
    };
  });
}
