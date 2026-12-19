/** REST-Routen der Claude-Agenten. Verwalten (anlegen, ändern, löschen, Log, alles im Gedächtnis) darf nur, wer den Server verwalten darf. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../../lib/auth.js";
import { avatarSvg } from "./logic.js";
import { mcpRoutes } from "./mcp.js";
import * as svc from "./service.js";

const id = z.string().min(1).max(64);
const chan = z.object({ channelId: id, mode: z.enum(["mention", "auto"]) });
const fields = {
  name: z.string().min(1).max(60), description: z.string().max(300), rolePrompt: z.string().max(8000), color: z.string().max(9), emoji: z.string().max(16),
  access: z.record(z.string().max(30), z.string().max(10)), deniedTools: z.array(z.string().max(80)).max(300), requireApproval: z.boolean(), memoryEnabled: z.boolean(),
  memoryLimit: z.number().int().min(500).max(20000), enabled: z.boolean(), channels: z.array(chan).max(100),
};
const createBody = z.object({ ...fields, description: fields.description.optional(), rolePrompt: fields.rolePrompt.optional(), color: fields.color.optional(), emoji: fields.emoji.optional(),
  access: fields.access.optional(), deniedTools: fields.deniedTools.optional(), requireApproval: fields.requireApproval.optional(), memoryEnabled: fields.memoryEnabled.optional(),
  memoryLimit: fields.memoryLimit.optional(), enabled: fields.enabled.optional(), channels: fields.channels.optional() });
const patchBody = createBody.partial();
const noteBody = z.object({ text: z.string().min(1).max(1000) });

export async function routes(app: FastifyInstance) {
  svc.register();
  await mcpRoutes(app);

  app.get("/api/guilds/:gid/agents", async (req) => svc.listAgents(await requireUser(req), (req.params as any).gid));
  app.post("/api/guilds/:gid/agents", async (req) => svc.createAgent(await requireUser(req), (req.params as any).gid, createBody.parse(req.body ?? {})));
  app.get("/api/guilds/:gid/agent-catalog", async (req) => svc.catalog(await requireUser(req), (req.params as any).gid));

  app.get("/api/agents/:aid", async (req) => svc.agentDetail(await requireUser(req), (req.params as any).aid));
  app.patch("/api/agents/:aid", async (req) => svc.updateAgent(await requireUser(req), (req.params as any).aid, patchBody.parse(req.body ?? {})));
  app.delete("/api/agents/:aid", async (req) => svc.deleteAgent(await requireUser(req), (req.params as any).aid));

  // Avatar als SVG (Farbe + Emoji/Initialen). Öffentlich lesbar (zeigt nur Farbe und Initialen), mit strenger CSP.
  app.get("/api/agents/:aid/avatar.svg", async (req, reply) => {
    const [a] = await (await import("../../lib/db.js")).sql`SELECT name, color, emoji FROM agents WHERE id = ${(req.params as any).aid}`;
    if (!a) return reply.code(404).send("");
    return reply.header("content-type", "image/svg+xml; charset=utf-8").header("cache-control", "public, max-age=3600").header("content-security-policy", "default-src 'none'; style-src 'unsafe-inline'")
      .send(avatarSvg(a.name, a.color, a.emoji));
  });

  app.get("/api/agents/:aid/memory", async (req) => svc.listMemory(await requireUser(req), (req.params as any).aid));
  app.post("/api/agents/:aid/memory", async (req) => svc.humanAddNote(await requireUser(req), (req.params as any).aid, noteBody.parse(req.body ?? {}).text));
  app.delete("/api/agents/:aid/memory", async (req) => svc.clearMemory(await requireUser(req), (req.params as any).aid));
  app.patch("/api/agents/:aid/memory/:nid", async (req) => svc.editNote(await requireUser(req), (req.params as any).aid, (req.params as any).nid, noteBody.parse(req.body ?? {}).text));
  app.delete("/api/agents/:aid/memory/:nid", async (req) => svc.deleteNote(await requireUser(req), (req.params as any).aid, (req.params as any).nid));

  app.get("/api/agents/:aid/log", async (req) => {
    const q = z.object({ limit: z.coerce.number().int().min(1).max(200).default(50), before: z.string().max(40).optional(), kind: z.enum(["run", "tool", "memory", "approval", "blocked"]).optional() }).parse(req.query ?? {});
    return svc.listLog(await requireUser(req), (req.params as any).aid, q);
  });

  app.get("/api/channels/:cid/agents", async (req) => svc.agentsForChannel(await requireUser(req), (req.params as any).cid));
  app.put("/api/channels/:cid/agent-pick", async (req) => svc.setPick(await requireUser(req), (req.params as any).cid, z.object({ agentId: id.nullable() }).parse(req.body ?? {}).agentId));
}
