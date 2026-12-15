import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../lib/auth.js";
import * as data from "../lib/dataService.js";
import workspace from "./workspace.js";
import { listRowsEnriched } from "./workspaceDb.js";

export default async function dataRoutes(app: FastifyInstance) {
  await app.register(workspace); // Workspace Plus (Ansichten, Formulare, Versionen, Freigaben …)
  app.get("/api/guilds/:gid/tables", async (req) => data.listTables(await requireUser(req), (req.params as any).gid));
  app.get("/api/channels/:cid/table", async (req) => data.tableForChannel(await requireUser(req), (req.params as any).cid));
  app.post("/api/guilds/:gid/tables", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ name: z.string().min(1).max(100), fields: z.array(data.fieldSchema).optional(), channelId: z.string().optional() }).parse(req.body);
    return data.createTable(uid, (req.params as any).gid, b.name, b.fields ?? [], b.channelId);
  });
  app.patch("/api/tables/:tid", async (req) => {
    const b = z.object({ name: z.string().min(1).max(100).optional(), fields: z.array(data.fieldSchema).optional() }).parse(req.body);
    return data.updateTable(await requireUser(req), (req.params as any).tid, b);
  });
  app.delete("/api/tables/:tid", async (req) => data.deleteTable(await requireUser(req), (req.params as any).tid));
  app.get("/api/tables/:tid/rows", async (req) => {
    const q = z.object({ filter: z.string().optional(), q: z.string().optional() }).parse(req.query);
    return listRowsEnriched(await requireUser(req), (req.params as any).tid, { where: q.filter ? JSON.parse(q.filter) : undefined, search: q.q });
  });
  app.post("/api/tables/:tid/rows", async (req) => data.createRow(await requireUser(req), (req.params as any).tid, z.record(z.string(), z.any()).parse(req.body)));
  app.patch("/api/rows/:rid", async (req) => data.updateRow(await requireUser(req), (req.params as any).rid, z.record(z.string(), z.any()).parse(req.body)));
  app.delete("/api/rows/:rid", async (req) => data.deleteRow(await requireUser(req), (req.params as any).rid));
  app.get("/api/tables/:tid/history", async (req) => data.history(await requireUser(req), (req.params as any).tid));

  app.get("/api/channels/:cid/docs", async (req) => data.listDocs(await requireUser(req), (req.params as any).cid));
  app.post("/api/channels/:cid/docs", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ title: z.string().min(1).max(200), content: z.string().max(500_000).default("") }).parse(req.body);
    return data.createDoc(uid, (req.params as any).cid, b.title, b.content);
  });
  app.get("/api/docs/:did", async (req) => data.getDoc(await requireUser(req), (req.params as any).did));
  app.patch("/api/docs/:did", async (req) => {
    const b = z.object({ title: z.string().min(1).max(200).optional(), content: z.string().max(500_000).optional() }).parse(req.body);
    return data.updateDoc(await requireUser(req), (req.params as any).did, b);
  });
  app.delete("/api/docs/:did", async (req) => data.deleteDoc(await requireUser(req), (req.params as any).did));
}
