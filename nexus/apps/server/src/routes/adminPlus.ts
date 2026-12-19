/** Admin Plus: Claude-Gedächtnis/Anweisungen, geplante Claude-Aufgaben, Auto-Mod, Betriebs-Hinweise. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import os from "node:os";
import { sql } from "../lib/db.js";
import { id } from "../lib/ids.js";
import { config } from "../lib/config.js";
import { requireUser } from "../lib/auth.js";
import { P, has } from "../lib/perms.js";
import { guildPerms, channelPerms, requireGuildPerm, bad, forbid, notFound, audit } from "../lib/access.js";
import { emitToGuild } from "../lib/realtime.js";
import { NOTE_MAX, NOTES_PER_GUILD } from "../lib/claudeNotes.js";
import { scheduleInput, nextRun, runSchedule, startScheduleTicker, stopScheduleTicker } from "../lib/claudeSchedule.js";
import { hasAbo } from "../lib/claudeAbo.js";
import { ruleInput, evaluateRules, SpamTracker } from "../lib/automod.js";

const MAX_SCHEDULES = 20;
const MAX_RULES = 30;

export default async function adminPlusRoutes(app: FastifyInstance) {
  app.addHook("onReady", async () => { if (process.env.NEXUS_NO_SCHEDULER !== "1") startScheduleTicker(); });
  app.addHook("onClose", async () => stopScheduleTicker());

  // ------------------------------------------------------------ Claude-Gedächtnis & Anweisungen
  app.get("/api/guilds/:gid/claude-notes", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const perms = await guildPerms(uid, gid);
    const rows = await sql`SELECT n.*, u.display_name AS author_name FROM claude_notes n LEFT JOIN users u ON u.id = n.created_by WHERE n.guild_id = ${gid} ORDER BY n.created_at` as any[];
    // Kanal-Notizen nur für Kanäle, die die Person sehen darf
    const seen = new Map<string, boolean>();
    const out = [];
    for (const n of rows) {
      if (n.channel_id) {
        if (!seen.has(n.channel_id)) seen.set(n.channel_id, await channelPerms(uid, n.channel_id).then((c) => has(c.perms, P.VIEW_CHANNEL)).catch(() => false));
        if (!seen.get(n.channel_id)) continue;
      }
      out.push(n);
    }
    return { notes: out, canManage: has(perms, P.MANAGE_GUILD) };
  });

  app.post("/api/guilds/:gid/claude-notes", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const b = z.object({ kind: z.enum(["memory", "instruction"]), channelId: z.string().max(40).nullable().optional(), text: z.string().trim().min(1).max(NOTE_MAX) }).parse(req.body);
    const gp = await guildPerms(uid, gid);
    if (b.channelId) {
      const { perms, channel } = await channelPerms(uid, b.channelId);
      if (channel.guild_id !== gid) throw notFound("Kanal nicht gefunden");
      // Anweisungen: nur wer den Kanal verwalten darf; Gedächtnis: jede Person, die dort schreiben darf
      if (b.kind === "instruction" ? !has(perms, P.MANAGE_CHANNELS) : !has(perms, P.SEND_MESSAGES) || !has(perms, P.VIEW_CHANNEL)) throw forbid();
    } else if (!has(gp, P.MANAGE_GUILD)) throw forbid("Nur Server-Admins ändern das Server-Gedächtnis und die Server-Anweisungen");
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM claude_notes WHERE guild_id = ${gid}`;
    if (n >= NOTES_PER_GUILD) throw bad(`Es sind höchstens ${NOTES_PER_GUILD} Einträge pro Server möglich`);
    const nid = id();
    await sql`INSERT INTO claude_notes (id, guild_id, channel_id, kind, text, created_by) VALUES (${nid}, ${gid}, ${b.channelId ?? null}, ${b.kind}, ${b.text}, ${uid})`;
    await audit(gid, uid, b.kind === "memory" ? "claude.memory.add" : "claude.instruction.add", nid, { channelId: b.channelId ?? null });
    emitToGuild(gid, "hub:update", { guildId: gid, module: "claude-notes" });
    return { id: nid };
  });

  /** Darf `uid` diesen Eintrag ändern/löschen? Eigene Gedächtnis-Einträge immer; sonst Admin des Servers bzw. Kanalverwalter. */
  const canEditNote = async (uid: string, n: any) => {
    if (n.kind === "memory" && n.created_by === uid) return true;
    if (n.channel_id) return has((await channelPerms(uid, n.channel_id)).perms, P.MANAGE_CHANNELS);
    return has(await guildPerms(uid, n.guild_id), P.MANAGE_GUILD);
  };
  app.patch("/api/claude-notes/:nid", async (req) => {
    const uid = await requireUser(req);
    const [n] = await sql`SELECT * FROM claude_notes WHERE id = ${(req.params as any).nid}`;
    if (!n) throw notFound();
    if (!(await canEditNote(uid, n))) throw forbid();
    const b = z.object({ text: z.string().trim().min(1).max(NOTE_MAX) }).parse(req.body);
    await sql`UPDATE claude_notes SET text = ${b.text}, updated_at = now() WHERE id = ${n.id}`;
    await audit(n.guild_id, uid, "claude.note.update", n.id);
    emitToGuild(n.guild_id, "hub:update", { guildId: n.guild_id, module: "claude-notes" });
    return { ok: true };
  });
  app.delete("/api/claude-notes/:nid", async (req) => {
    const uid = await requireUser(req);
    const [n] = await sql`SELECT * FROM claude_notes WHERE id = ${(req.params as any).nid}`;
    if (!n) throw notFound();
    if (!(await canEditNote(uid, n))) throw forbid();
    await sql`DELETE FROM claude_notes WHERE id = ${n.id}`;
    await audit(n.guild_id, uid, "claude.note.delete", n.id, { kind: n.kind });
    emitToGuild(n.guild_id, "hub:update", { guildId: n.guild_id, module: "claude-notes" });
    return { ok: true };
  });

  // ------------------------------------------------------------ Geplante Claude-Aufgaben
  const decorate = (s: any) => ({ ...s, next_run: s.enabled ? nextRun(s)?.toISOString() ?? null : null });
  app.get("/api/guilds/:gid/claude-schedules", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const perms = await guildPerms(uid, gid);
    const manager = has(perms, P.MANAGE_CONNECTORS) || has(perms, P.MANAGE_GUILD);
    const rows = await sql`SELECT s.*, u.display_name AS owner_name, c.name AS channel_name FROM claude_schedules s
      LEFT JOIN users u ON u.id = s.owner_id LEFT JOIN channels c ON c.id = s.channel_id
      WHERE s.guild_id = ${gid} ${manager ? sql`` : sql`AND s.owner_id = ${uid}`} ORDER BY s.created_at` as any[];
    return { schedules: rows.map((s) => ({ ...decorate(s), mine: s.owner_id === uid })), hasAbo: await hasAbo(uid), canManage: manager };
  });
  app.post("/api/guilds/:gid/claude-schedules", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const b = scheduleInput.parse(req.body);
    const { perms, channel } = await channelPerms(uid, b.channelId);
    if (channel.guild_id !== gid) throw notFound("Kanal nicht gefunden");
    if (!has(perms, P.VIEW_CHANNEL) || !has(perms, P.SEND_MESSAGES) || !has(perms, P.USE_CLAUDE)) throw forbid("Du darfst Claude in diesem Kanal nicht nutzen");
    if (!(await hasAbo(uid))) throw bad("Verbinde zuerst dein Claude-Abo (Einstellungen → Claude über mein Abo). Geplante Aufgaben laufen immer über dein eigenes Abo.");
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM claude_schedules WHERE guild_id = ${gid}`;
    if (n >= MAX_SCHEDULES) throw bad(`Es sind höchstens ${MAX_SCHEDULES} geplante Aufgaben pro Server möglich`);
    const sid = id();
    await sql`INSERT INTO claude_schedules (id, guild_id, channel_id, owner_id, name, prompt, days, time, tz, enabled)
      VALUES (${sid}, ${gid}, ${b.channelId}, ${uid}, ${b.name}, ${b.prompt}, ${b.days}, ${b.time}, ${b.tz}, ${b.enabled})`;
    await audit(gid, uid, "claude.schedule.create", sid, { name: b.name, days: b.days, time: b.time });
    return { id: sid };
  });
  app.patch("/api/claude-schedules/:sid", async (req) => {
    const uid = await requireUser(req);
    const [s] = await sql`SELECT * FROM claude_schedules WHERE id = ${(req.params as any).sid}` as any[];
    if (!s) throw notFound();
    const gp = await guildPerms(uid, s.guild_id);
    const manager = has(gp, P.MANAGE_CONNECTORS) || has(gp, P.MANAGE_GUILD);
    const raw = z.object({ enabled: z.boolean().optional() }).passthrough().parse(req.body);
    if (s.owner_id !== uid) {
      // Fremde Aufgaben dürfen Admins nur pausieren – den Auftrag zu ändern würde unter fremdem Abo laufen
      if (!manager) throw forbid();
      if (Object.keys(raw).some((k) => k !== "enabled")) throw forbid("Nur die Person, die die Aufgabe angelegt hat, kann sie ändern. Du kannst sie pausieren oder löschen.");
      await sql`UPDATE claude_schedules SET enabled = ${raw.enabled ?? s.enabled} WHERE id = ${s.id}`;
    } else {
      const b = scheduleInput.partial().parse(req.body);
      if (b.channelId && b.channelId !== s.channel_id) {
        const { perms, channel } = await channelPerms(uid, b.channelId);
        if (channel.guild_id !== s.guild_id || !has(perms, P.SEND_MESSAGES) || !has(perms, P.USE_CLAUDE)) throw forbid();
      }
      const upd: Record<string, unknown> = Object.fromEntries(Object.entries({ name: b.name, prompt: b.prompt, days: b.days, time: b.time, tz: b.tz, enabled: b.enabled, channel_id: b.channelId }).filter(([, v]) => v !== undefined));
      if (Object.keys(upd).length) await sql`UPDATE claude_schedules SET ${sql(upd)} WHERE id = ${s.id}`;
    }
    await audit(s.guild_id, uid, "claude.schedule.update", s.id);
    return { ok: true };
  });
  app.delete("/api/claude-schedules/:sid", async (req) => {
    const uid = await requireUser(req);
    const [s] = await sql`SELECT * FROM claude_schedules WHERE id = ${(req.params as any).sid}` as any[];
    if (!s) throw notFound();
    const gp = await guildPerms(uid, s.guild_id);
    if (s.owner_id !== uid && !(has(gp, P.MANAGE_CONNECTORS) || has(gp, P.MANAGE_GUILD))) throw forbid();
    await sql`DELETE FROM claude_schedules WHERE id = ${s.id}`;
    await audit(s.guild_id, uid, "claude.schedule.delete", s.id, { name: s.name });
    return { ok: true };
  });
  /** Sofort ausführen – nur die Besitzerin/der Besitzer (läuft mit deren Abo). */
  app.post("/api/claude-schedules/:sid/run", async (req) => {
    const uid = await requireUser(req);
    const [s] = await sql`SELECT * FROM claude_schedules WHERE id = ${(req.params as any).sid}` as any[];
    if (!s) throw notFound();
    if (s.owner_id !== uid) throw forbid("Nur die Person, die die Aufgabe angelegt hat, kann sie starten");
    const r = await runSchedule(s, "manuell gestartet");
    if (!r.ok) throw bad(r.reason ?? "Konnte nicht gestartet werden");
    return { ok: true };
  });

  // ------------------------------------------------------------ Auto-Mod
  const ruleOut = (r: any) => ({ id: r.id, name: r.name, kind: r.kind, config: r.config, action: r.action, timeoutMinutes: r.timeout_minutes, enabled: r.enabled, hits: r.hits });
  app.get("/api/guilds/:gid/automod", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_GUILD);
    return (await sql`SELECT * FROM automod_rules WHERE guild_id = ${gid} ORDER BY created_at`).map(ruleOut);
  });
  app.post("/api/guilds/:gid/automod", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_GUILD);
    const b = ruleInput.parse(req.body);
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM automod_rules WHERE guild_id = ${gid}`;
    if (n >= MAX_RULES) throw bad(`Höchstens ${MAX_RULES} Regeln pro Server`);
    const rid = id();
    await sql`INSERT INTO automod_rules (id, guild_id, name, kind, config, action, timeout_minutes, enabled) VALUES (${rid}, ${gid}, ${b.name}, ${b.kind}, ${sql.json(b.config as any)}, ${b.action}, ${b.timeoutMinutes}, ${b.enabled})`;
    await audit(gid, uid, "automod.rule.create", rid, { name: b.name, kind: b.kind });
    return { id: rid };
  });
  app.patch("/api/guilds/:gid/automod/:rid", async (req) => {
    const uid = await requireUser(req);
    const { gid, rid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_GUILD);
    const [cur] = await sql`SELECT * FROM automod_rules WHERE id = ${rid} AND guild_id = ${gid}` as any[];
    if (!cur) throw notFound();
    const b = ruleInput.parse({ name: cur.name, kind: cur.kind, config: cur.config, action: cur.action, timeoutMinutes: cur.timeout_minutes, enabled: cur.enabled, ...(req.body as object) });
    await sql`UPDATE automod_rules SET name = ${b.name}, config = ${sql.json(b.config as any)}, action = ${b.action}, timeout_minutes = ${b.timeoutMinutes}, enabled = ${b.enabled} WHERE id = ${rid}`;
    await audit(gid, uid, "automod.rule.update", rid, { name: b.name, enabled: b.enabled });
    return { ok: true };
  });
  app.delete("/api/guilds/:gid/automod/:rid", async (req) => {
    const uid = await requireUser(req);
    const { gid, rid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_GUILD);
    const r = await sql`DELETE FROM automod_rules WHERE id = ${rid} AND guild_id = ${gid} RETURNING name`;
    if (!r.length) throw notFound();
    await audit(gid, uid, "automod.rule.delete", rid, { name: r[0].name });
    return { ok: true };
  });
  /** Trockenlauf: würde diese Nachricht blockiert? (zählt nicht als Spam, ändert nichts) */
  app.post("/api/guilds/:gid/automod/test", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_GUILD);
    const b = z.object({ content: z.string().max(4000) }).parse(req.body);
    const rules = (await sql`SELECT id, name, kind, config, action, timeout_minutes, enabled FROM automod_rules WHERE guild_id = ${gid} AND enabled`) as any[];
    const v = evaluateRules(rules.filter((r) => r.kind !== "spam"), { content: b.content, key: "test", now: Date.now() }, new SpamTracker());
    return v ? { blocked: true, rule: v.rule.name, reason: v.reason } : { blocked: false };
  });

  // ------------------------------------------------------------ Betrieb: Docker-/Datenbank-Hinweise (nur Besitzer)
  app.get("/api/guilds/:gid/ops", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const [g] = await sql`SELECT owner_id FROM guilds WHERE id = ${gid}`;
    if (!g) throw notFound();
    if (g.owner_id !== uid) throw forbid("Nur der Besitzer sieht die Betriebsinformationen");
    const [db] = await sql`SELECT version() AS version, pg_size_pretty(pg_database_size(current_database())) AS size, current_database() AS name`;
    const [counts] = await sql`SELECT (SELECT count(*)::int FROM users WHERE NOT is_bot) AS users, (SELECT count(*)::int FROM messages) AS messages, (SELECT count(*)::int FROM files) AS files`;
    return {
      db: { version: String(db.version).split(" ").slice(0, 2).join(" "), size: db.size, name: db.name },
      counts,
      runtime: { node: process.version, platform: `${process.platform}/${process.arch}`, uptimeSeconds: Math.round(process.uptime()), memoryMb: Math.round(process.memoryUsage().rss / 1048576), load: os.loadavg()[0] },
      config: { registrationOpen: config.registrationOpen, secureCookies: config.secureCookies, maxUploadMb: Math.round(config.maxUploadBytes / 1048576), dataDir: config.dataDir },
      hints: [
        { title: "Datenbank sichern", cmd: "docker compose exec db pg_dump -U nexus nexus | gzip > nexus-$(date +%F).sql.gz" },
        { title: "Dateien sichern", cmd: "tar czf nexus-daten-$(date +%F).tgz ./data" },
        { title: "Aktualisieren", cmd: "git pull && docker compose up -d --build" },
        { title: "Logs ansehen", cmd: "docker compose logs -f --tail=100 app" },
      ],
    };
  });
}
