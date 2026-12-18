/** REST-Routen des Team-Stands (Feed, Anwesenheit, Claude-Aktivität, Rückblicke, Übergabe). Jede Route prüft Anmeldung; Mitgliedschaft/Rechte prüfen die Services. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../../lib/auth.js";
import { HttpError } from "../../lib/access.js";
import { makeLimiter } from "../meetings/logic.js";
import { CATEGORIES, RANGES, isCategory, prefsSchema, resolveRange, ymdOf, type RangeId } from "./standLogic.js";
import * as stand from "./standService.js";
import * as dig from "./digests.js";

const readLimit = makeLimiter(240, 60_000);
const beatLimit = makeLimiter(30, 60_000);
const throttle = (ok: boolean) => { if (!ok) throw new HttpError(429, "Zu viele Anfragen – bitte warte einen Moment."); };

const rangeQ = z.object({ range: z.enum(RANGES).default("7d"), from: z.string().max(10).optional(), to: z.string().max(10).optional() });

export async function standRoutes(app: FastifyInstance) {
  void dig.startSweeper();
  const gidOf = (req: any) => (req.params as any).gid as string;

  app.get("/api/guilds/:gid/team/stand/prefs", async (req) => stand.getMyPrefs(gidOf(req), await requireUser(req)));
  app.put("/api/guilds/:gid/team/stand/prefs", async (req) => {
    const uid = await requireUser(req);
    return stand.setMyPrefs(gidOf(req), uid, prefsSchema.parse(req.body ?? {}));
  });

  app.post("/api/guilds/:gid/team/presence", async (req) => {
    const uid = await requireUser(req);
    throttle(beatLimit(`b:${uid}`));
    const b = z.object({ view: z.string().max(32).nullish() }).strict().parse(req.body ?? {});
    return stand.heartbeat(gidOf(req), uid, b.view ?? null);
  });
  app.post("/api/guilds/:gid/team/recent", async (req) => {
    const uid = await requireUser(req);
    throttle(beatLimit(`r:${uid}`));
    const b = z.object({ kind: z.string().max(20), id: z.string().max(64) }).strict().parse(req.body ?? {});
    return stand.recordOpen(gidOf(req), uid, b.kind, b.id);
  });
  app.get("/api/guilds/:gid/team/board", async (req) => {
    const uid = await requireUser(req);
    throttle(readLimit(`g:${uid}`));
    return stand.board(gidOf(req), uid);
  });

  app.get("/api/guilds/:gid/team/feed", async (req) => {
    const uid = await requireUser(req);
    throttle(readLimit(`g:${uid}`));
    const q = rangeQ.extend({
      person: z.string().max(40).optional(), categories: z.string().max(200).optional(), before: z.string().max(40).optional(), limit: z.coerce.number().int().min(1).max(100).default(40),
    }).parse(req.query ?? {});
    const before = q.before ? new Date(q.before) : null;
    if (before && isNaN(+before)) throw new HttpError(400, "Ungültiger Zeitpunkt");
    const categories = q.categories ? q.categories.split(",").filter(isCategory) : [];
    return stand.feed(gidOf(req), uid, { range: resolveRange(q.range as RangeId, new Date(), { from: q.from, to: q.to }), person: q.person || null, categories, before, limit: q.limit });
  });
  app.get("/api/guilds/:gid/team/feed/meta", async (req) => { await requireUser(req); return { categories: CATEGORIES, ranges: RANGES }; });

  app.get("/api/guilds/:gid/team/claude", async (req) => {
    const uid = await requireUser(req);
    throttle(readLimit(`g:${uid}`));
    const q = rangeQ.extend({ person: z.string().max(40).optional() }).parse(req.query ?? {});
    const r = resolveRange(q.range as RangeId, new Date(), { from: q.from, to: q.to });
    return q.person ? stand.claudeActivity(gidOf(req), uid, q.person, r) : stand.claudeOverview(gidOf(req), uid, r);
  });

  // ---- Rückblicke
  app.get("/api/guilds/:gid/team/digests", async (req) => dig.listDigests(await requireUser(req), gidOf(req)));
  app.post("/api/guilds/:gid/team/digests", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ kind: z.enum(["day", "week", "handover"]), range: z.enum(["today", "yesterday", "week", "last_week"]).optional() }).strict().parse(req.body ?? {});
    return dig.startDigest(uid, gidOf(req), b);
  });
  app.get("/api/team/digests/:id", async (req) => dig.getDigest(await requireUser(req), (req.params as any).id));
  app.patch("/api/team/digests/:id", async (req) => dig.editDigest(await requireUser(req), (req.params as any).id, z.object({ text: z.string().max(8000) }).strict().parse(req.body ?? {}).text));
  app.post("/api/team/digests/:id/post", async (req) => dig.postDigest(await requireUser(req), (req.params as any).id, z.object({ channelId: z.string().min(1).max(40) }).strict().parse(req.body ?? {}).channelId));
  app.delete("/api/team/digests/:id", async (req) => dig.discardDigest(await requireUser(req), (req.params as any).id));

  // ---- Übergabe-Notizen
  app.get("/api/guilds/:gid/team/handover/draft", async (req) => {
    const uid = await requireUser(req);
    throttle(readLimit(`g:${uid}`));
    const q = z.object({ day: z.string().max(10).optional(), lang: z.enum(["de", "en"]).default("de") }).parse(req.query ?? {});
    return dig.handoverFor(gidOf(req), uid, q.day ?? ymdOf(new Date()), q.lang);
  });
  app.get("/api/guilds/:gid/team/handovers", async (req) => dig.listHandovers(await requireUser(req), gidOf(req)));
  app.post("/api/guilds/:gid/team/handovers", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ text: z.string().min(1).max(6000), recipientId: z.string().max(40).nullish(), channelId: z.string().max(40).nullish(), day: z.string().max(10).optional() }).strict().parse(req.body ?? {});
    return dig.saveHandover(uid, gidOf(req), b);
  });
  app.delete("/api/team/handovers/:id", async (req) => dig.deleteHandover(await requireUser(req), (req.params as any).id));
}
