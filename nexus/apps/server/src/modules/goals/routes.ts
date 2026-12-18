/** Ziele & Meilensteine: REST-Routen. Jede Route prüft Anmeldung; Mitgliedschaft/Rechte prüft der Service. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../../lib/auth.js";
import { HttpError } from "../../lib/access.js";
import { makeLimiter } from "../meetings/logic.js";
import * as svc from "./service.js";
import * as ai from "./checkinAi.js";

const valueBody = z.object({ value: z.number().finite(), note: z.string().max(300).optional() });
const taskBody = z.object({ task_id: z.string().min(1).max(64) });
const applyBody = z.object({ text: z.string().max(12000).optional() });
const q = z.object({ status: z.string().max(20).optional(), goal_id: z.string().max(64).optional(), kind: z.string().max(10).optional(), start: z.string().max(10).optional(), week: z.string().max(10).optional() });
const writeLimit = makeLimiter(240, 60_000);

export async function routes(app: FastifyInstance) {
  ai.startSweeper();
  const P = "/api/guilds/:gid/goals";
  const who = async (req: any) => { const uid = await requireUser(req); return { uid, gid: (req.params as any).gid as string, p: req.params as any, q: q.parse(req.query ?? {}) }; };
  const write = async (req: any) => { const c = await who(req); if (!writeLimit(`w:${c.uid}`)) throw new HttpError(429, "Zu viele Änderungen – bitte warte einen Moment."); return c; };

  app.get(`${P}/metrics`, async (req) => { const { uid, gid } = await who(req); await svc.canRead(uid, gid); return { metrics: svc.catalog() }; });
  app.get(`${P}/overview`, async (req) => { const { uid, gid } = await who(req); return svc.overview(uid, gid); });

  // Ziele
  app.get(P, async (req) => { const { uid, gid, q } = await who(req); return svc.listGoals(uid, gid, { status: q.status }); });
  app.post(P, async (req) => { const { uid, gid } = await write(req); return svc.createGoal(uid, gid, req.body ?? {}); });
  app.get(`${P}/:id`, async (req) => { const { uid, gid, p } = await who(req); return svc.getGoal(uid, gid, p.id); });
  app.patch(`${P}/:id`, async (req) => { const { uid, gid, p } = await write(req); return svc.updateGoal(uid, gid, p.id, req.body ?? {}); });
  app.delete(`${P}/:id`, async (req) => { const { uid, gid, p } = await write(req); return svc.deleteGoal(uid, gid, p.id); });
  app.post(`${P}/key-results/:kid/value`, async (req) => { const { uid, gid, p } = await write(req); const b = valueBody.parse(req.body ?? {}); return svc.setKrValue(uid, gid, p.kid, b); });
  app.get(`${P}/key-results/:kid/history`, async (req) => { const { uid, gid, p } = await who(req); return svc.krHistory(uid, gid, p.kid); });

  // Meilensteine
  app.get(`${P}/milestones`, async (req) => { const { uid, gid, q } = await who(req); return svc.listMilestones(uid, gid, { goal_id: q.goal_id }); });
  app.post(`${P}/milestones`, async (req) => { const { uid, gid } = await write(req); return svc.createMilestone(uid, gid, req.body ?? {}); });
  app.patch(`${P}/milestones/:mid`, async (req) => { const { uid, gid, p } = await write(req); return svc.updateMilestone(uid, gid, p.mid, req.body ?? {}); });
  app.delete(`${P}/milestones/:mid`, async (req) => { const { uid, gid, p } = await write(req); return svc.deleteMilestone(uid, gid, p.mid); });
  app.post(`${P}/milestones/:mid/tasks`, async (req) => {
    const { uid, gid, p } = await write(req); const b = taskBody.parse(req.body ?? {});
    const cur = (await svc.listMilestones(uid, gid)).find((m) => m.id === p.mid);
    if (!cur) throw new HttpError(404, "Meilenstein nicht gefunden");
    return svc.updateMilestone(uid, gid, p.mid, { task_ids: [...new Set([...cur.tasks.map((t) => t.id), b.task_id])] });
  });
  app.delete(`${P}/milestones/:mid/tasks/:tid`, async (req) => {
    const { uid, gid, p } = await write(req);
    const cur = (await svc.listMilestones(uid, gid)).find((m) => m.id === p.mid);
    if (!cur) throw new HttpError(404, "Meilenstein nicht gefunden");
    return svc.updateMilestone(uid, gid, p.mid, { task_ids: cur.tasks.map((t) => t.id).filter((x) => x !== p.tid) });
  });

  // Umsatz-Tracker
  app.get(`${P}/revenue`, async (req) => { const { uid, gid, q } = await who(req); return svc.revenue(uid, gid, { kind: q.kind, start: q.start }); });
  app.put(`${P}/revenue-targets`, async (req) => { const { uid, gid } = await write(req); return svc.setRevenueTarget(uid, gid, req.body ?? {}); });

  // Wochen-Check-ins
  app.get(`${P}/checkins`, async (req) => { const { uid, gid, q } = await who(req); return svc.checkinWeek(uid, gid, q.week); });
  app.put(`${P}/checkins`, async (req) => { const { uid, gid } = await write(req); return svc.saveCheckin(uid, gid, req.body ?? {}); });
  app.delete(`${P}/checkins`, async (req) => { const { uid, gid, q } = await write(req); return svc.deleteCheckin(uid, gid, q.week ?? svc.currentWeek()); });

  // Claude: Check-in zusammenfassen (Vorschau → Freigabe)
  app.post(`${P}/checkins/summarize`, async (req) => { const { uid, gid } = await who(req); const b = z.object({ week_start: z.string().max(10).optional() }).parse(req.body ?? {}); return ai.start(uid, gid, b.week_start); });
  app.get("/api/goals/jobs/:id", async (req) => ai.getJob(await requireUser(req), (req.params as any).id));
  app.post("/api/goals/jobs/:id/apply", async (req) => ai.apply(await requireUser(req), (req.params as any).id, applyBody.parse(req.body ?? {}).text));
  app.delete("/api/goals/jobs/:id", async (req) => ai.discard(await requireUser(req), (req.params as any).id));
}
