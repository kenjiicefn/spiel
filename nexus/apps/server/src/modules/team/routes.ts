/** REST-Routen der Team-Arbeit. Lesen (Team-Stand) = Aufgaben-Leserecht im Server; Schreiben = Aufgaben-Schreibrecht + Zuweisungsregeln (logic.ts). */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../../lib/auth.js";
import { requireChannelPerm, notFound, HttpError } from "../../lib/access.js";
import { P } from "../../lib/perms.js";
import { sql } from "../../lib/db.js";
import { registerCodeExtension, channelCtx } from "../../lib/codeChannel.js";
import { isActive, TEAM_PROMPT, WORK_STATES } from "./logic.js";
import * as team from "./service.js";
import { teamCodeTools } from "./tools.js";
import { standRoutes } from "./standRoutes.js";

let ticker: NodeJS.Timeout | null = null;

export async function routes(app: FastifyInstance) {
  await standRoutes(app);
  // Einhängepunkt im Code-Kanal: Werkzeuge, Prompt, Lauf-Hooks, Konfliktprüfung vor dem Pushen
  registerCodeExtension({
    tools: teamCodeTools,
    prompt: async () => TEAM_PROMPT,
    onRunStart: async (r) => { if (r.guildId) { await sql`UPDATE task_work SET last_activity_at = now() WHERE user_id = ${r.userId} AND channel_id = ${r.channelId} AND state IN ('handed_over', 'working')`; team.teamChanged(r.guildId); } },
    onRunEnd: async (r) => { if (r.guildId) { await team.refreshGuild(r.guildId, { userId: r.userId, force: true }); team.teamChanged(r.guildId); } },
    prePush: async (r) => (r.guildId ? team.conflictsForUser(r.guildId, r.userId) : { files: [], sameTask: [] }),
  });
  // Läuft Claude gerade, den Stand der Klone alle 12 s auffrischen (nur Einträge mit Änderungen lösen eine Aktualisierung aus)
  if (!ticker) {
    ticker = setInterval(async () => {
      try {
        const gs = await sql`SELECT DISTINCT guild_id FROM task_work WHERE state IN ('handed_over', 'working') AND source = 'clone'`;
        for (const g of gs) await team.refreshGuild(g.guild_id, { force: true });
      } catch {}
    }, 12_000);
    ticker.unref();
  }

  app.get("/api/guilds/:gid/team/status", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    return team.status(gid, uid);
  });

  app.post("/api/guilds/:gid/team/refresh", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await (await import("../work/service.js")).canRead(uid, gid);
    // erzwungene Auffrischung startet git-Prozesse für alle aktiven Klone – pro Person und Server höchstens alle 5 s
    const wait = team.refreshGate(gid, uid);
    if (wait > 0) throw new HttpError(429, `Zu viele Aktualisierungen – bitte warte ${wait} Sekunden.`);
    await team.refreshGuild(gid, { force: true });
    return { ok: true };
  });

  /** Konflikte des Code-Kanals dieser Person (nur Dateinamen und Namen), für die Warnung im Code-Kanal. */
  app.get("/api/channels/:cid/team/conflicts", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    await requireChannelPerm(uid, cid, P.VIEW_CHANNEL);
    const ctx = await channelCtx(cid);
    if (!ctx?.guild_id) throw notFound("Kanal nicht gefunden");
    await (await import("../work/service.js")).canRead(uid, ctx.guild_id);
    return { guildId: ctx.guild_id, ...(await team.conflictsForUser(ctx.guild_id, uid)) };
  });

  app.get("/api/guilds/:gid/tasks/:tid/work", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid } = req.params as any;
    return team.taskWork(gid, uid, tid);
  });

  app.post("/api/guilds/:gid/tasks/:tid/work/handover", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid } = req.params as any;
    const b = z.object({ note: z.string().max(1000).optional(), channelId: z.string().max(40).optional() }).parse(req.body ?? {});
    return team.handover(gid, uid, tid, b);
  });

  app.post("/api/guilds/:gid/tasks/:tid/work/finish", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid } = req.params as any;
    const b = z.object({ commit: z.string().max(40).optional(), summary: z.string().max(1500).optional(), status: z.enum(["done", "review"]).optional() }).parse(req.body ?? {});
    return team.finishWork(gid, uid, tid, b);
  });

  app.post("/api/guilds/:gid/tasks/:tid/work/release", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid } = req.params as any;
    const b = z.object({ userId: z.string().max(40).optional() }).parse(req.body ?? {});
    return team.release(gid, uid, tid, b.userId);
  });

  /** Nur mit NEXUS_TEAM_REPORT=1 (Tests/Server-Betrieb): eigenen Arbeitsstand melden. Sonst 404. */
  app.post("/api/guilds/:gid/team/report", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const b = z.object({
      task: z.string().min(1).max(80), branch: z.string().max(100).optional(), files: z.array(z.string().max(500)).max(500).optional(),
      lastCommit: z.string().regex(/^[0-9a-fA-F]{7,40}$/).nullable().optional(), lastCommitSubject: z.string().max(200).nullable().optional(), running: z.boolean().optional(),
      state: z.enum(WORK_STATES).optional(),
    }).strict().parse(req.body);
    return team.report(gid, uid, b);
  });
}
export { isActive };
