/** Assist: REST-Routen. Jede Route prüft Anmeldung; Mitgliedschaft/Rechte prüft der Service bzw. die Modulfunktionen. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../../lib/auth.js";
import * as svc from "./service.js";

const run = z.object({
  action: z.string().min(1).max(60),
  ref: z.record(z.string(), z.string().max(64)).default({}),
  params: z.record(z.string(), z.string().max(300)).default({}),
});
const applyBody = z.object({
  data: z.unknown().optional(),
  options: z.object({ account_id: z.string().max(40).optional(), channel_id: z.string().max(40).optional() }).default({}),
});

export async function routes(app: FastifyInstance) {
  svc.startSweeper();
  app.get("/api/guilds/:gid/assist/actions", async (req) => svc.catalog(await requireUser(req), (req.params as any).gid));
  app.post("/api/guilds/:gid/assist/run", async (req) => svc.start(await requireUser(req), (req.params as any).gid, run.parse(req.body ?? {})));
  app.get("/api/assist/jobs/:id", async (req) => svc.getJob(await requireUser(req), (req.params as any).id));
  app.get("/api/assist/jobs/:id/options", async (req) => svc.applyOptions(await requireUser(req), (req.params as any).id));
  app.post("/api/assist/jobs/:id/apply", async (req) => svc.apply(await requireUser(req), (req.params as any).id, applyBody.parse(req.body ?? {})));
  app.delete("/api/assist/jobs/:id", async (req) => svc.discard(await requireUser(req), (req.params as any).id));
}
