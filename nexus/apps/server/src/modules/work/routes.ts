/** REST-Routen: Projekte, Aufgaben, Unteraufgaben, Kommentare, Verlauf, Zusammenfassung. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { requireUser } from "../../lib/auth.js";
import { forbid, notFound } from "../../lib/access.js";
import { P, has } from "../../lib/perms.js";
import { STATUSES, isValidTz } from "./logic.js";
import * as svc from "./service.js";
import { runReminders, startReminders } from "./reminders.js";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Datum als JJJJ-MM-TT");
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Farbe als #RRGGBB");

const projectIn = z.object({
  name: z.string().trim().min(1).max(80),
  color: color.optional(),
  icon: z.string().max(16).nullable().optional(),
  description: z.string().max(4000).optional(),
});
const projectPatch = projectIn.partial().extend({ status: z.enum(["active", "archived"]).optional(), position: z.number().finite().optional() });

const taskFields = {
  title: z.string().trim().min(1).max(300),
  description: z.string().max(50_000),
  status: z.enum(STATUSES),
  priority: z.number().int().min(0).max(4),
  assignee_id: z.string().max(64).nullable(),
  due_date: dateStr.nullable(),
  start_date: dateStr.nullable(),
  estimate_minutes: z.number().int().min(0).max(100_000).nullable(),
  labels: z.array(z.string().max(32)).max(12),
  project_id: z.string().max(64).nullable(),
  parent_id: z.string().max(64).nullable(),
  position: z.number().finite(),
  link_type: z.string().max(32).nullable(),
  link_id: z.string().max(64).nullable(),
};
const taskCreate = z.object(taskFields).partial().required({ title: true });
const taskPatch = z.object(taskFields).partial();

const listQuery = z.object({
  project: z.string().max(64).optional(),
  assignee: z.string().max(64).optional(),
  status: z.string().max(200).optional(),
  priority: z.string().max(20).optional(),
  label: z.string().max(32).optional(),
  q: z.string().max(200).optional(),
  due_before: dateStr.optional(),
  due_after: dateStr.optional(),
  parent: z.string().max(64).optional(),
  link_type: z.string().max(32).optional(),
  link_id: z.string().max(64).optional(),
  limit: z.coerce.number().int().min(1).max(2000).optional(),
});

export async function routes(app: FastifyInstance) {
  startReminders();

  // ---------------- Projekte
  app.get("/api/guilds/:gid/projects", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canRead(uid, gid);
    const { archived } = z.object({ archived: z.string().optional() }).parse(req.query);
    return svc.listProjects(gid, archived === "1" || archived === "true");
  });

  app.post("/api/guilds/:gid/projects", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canWrite(uid, gid);
    return svc.createProject(gid, uid, projectIn.parse(req.body));
  });

  app.patch("/api/guilds/:gid/projects/:pid", async (req) => {
    const uid = await requireUser(req);
    const { gid, pid } = req.params as any;
    await svc.canWrite(uid, gid);
    return svc.updateProject(gid, pid, projectPatch.parse(req.body));
  });

  app.delete("/api/guilds/:gid/projects/:pid", async (req) => {
    const uid = await requireUser(req);
    const { gid, pid } = req.params as any;
    const perms = await svc.canWrite(uid, gid);
    const [p] = await sql`SELECT created_by FROM projects WHERE id = ${pid} AND guild_id = ${gid}`;
    if (!p) throw notFound("Projekt nicht gefunden");
    if (p.created_by !== uid && !has(perms, P.MANAGE_GUILD)) throw forbid("Nur wer das Projekt angelegt hat oder Server-Admins dürfen es löschen");
    const { tasks } = z.object({ tasks: z.enum(["keep", "delete"]).default("keep") }).parse(req.query);
    if (tasks === "delete") await sql`DELETE FROM tasks WHERE project_id = ${pid}`;
    await sql`DELETE FROM projects WHERE id = ${pid}`;
    svc.changed(gid);
    return { ok: true };
  });

  // ---------------- Aufgaben
  app.get("/api/guilds/:gid/tasks", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canRead(uid, gid);
    const f = listQuery.parse(req.query);
    return svc.listTasks(gid, uid, {
      ...f,
      status: f.status ? f.status.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
      priority: f.priority ? f.priority.split(",").map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 4) : undefined,
    });
  });

  app.get("/api/guilds/:gid/tasks/summary", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canRead(uid, gid);
    const { tz } = z.object({ tz: z.string().max(64).optional() }).parse(req.query);
    return svc.summary(gid, uid, tz && isValidTz(tz) ? tz : "Europe/Berlin");
  });

  app.get("/api/guilds/:gid/tasks/labels", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canRead(uid, gid);
    return svc.labelsOf(gid);
  });

  /** Erinnerungen sofort prüfen (nur Server-Admins; v. a. für Tests). */
  app.post("/api/guilds/:gid/tasks/reminders/run", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const perms = await svc.canRead(uid, gid);
    if (!has(perms, P.MANAGE_GUILD)) throw forbid();
    return { notified: await runReminders(true) };
  });

  app.post("/api/guilds/:gid/tasks", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await svc.canWrite(uid, gid);
    return svc.createTask(gid, uid, taskCreate.parse(req.body) as any);
  });

  app.get("/api/guilds/:gid/tasks/:tid", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid } = req.params as any;
    await svc.canRead(uid, gid);
    return svc.taskDetail(gid, tid);
  });

  app.patch("/api/guilds/:gid/tasks/:tid", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid } = req.params as any;
    await svc.canWrite(uid, gid);
    return svc.updateTask(gid, uid, tid, taskPatch.parse(req.body) as any);
  });

  app.delete("/api/guilds/:gid/tasks/:tid", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid } = req.params as any;
    await svc.canWrite(uid, gid);
    await svc.deleteTask(gid, tid);
    return { ok: true };
  });

  app.get("/api/guilds/:gid/tasks/:tid/subtasks", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid } = req.params as any;
    await svc.canRead(uid, gid);
    return svc.listTasks(gid, uid, { parent: tid });
  });

  app.post("/api/guilds/:gid/tasks/:tid/subtasks", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid } = req.params as any;
    await svc.canWrite(uid, gid);
    const parent = await svc.getTask(gid, tid);
    const b = taskCreate.parse(req.body);
    return svc.createTask(gid, uid, { project_id: parent.project_id, ...b, parent_id: tid } as any);
  });

  app.get("/api/guilds/:gid/tasks/:tid/comments", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid } = req.params as any;
    await svc.canRead(uid, gid);
    await svc.getTask(gid, tid);
    return svc.listComments(tid);
  });

  app.post("/api/guilds/:gid/tasks/:tid/comments", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid } = req.params as any;
    const perms = await svc.canRead(uid, gid);
    if (!has(perms, P.SEND_MESSAGES) && !has(perms, P.MANAGE_DATA)) throw forbid();
    const { content } = z.object({ content: z.string().trim().min(1).max(8000) }).parse(req.body);
    return svc.addComment(gid, uid, tid, content);
  });

  app.delete("/api/guilds/:gid/tasks/:tid/comments/:cid", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid, cid } = req.params as any;
    const perms = await svc.canRead(uid, gid);
    const [c] = await sql`SELECT c.author_id FROM task_comments c JOIN tasks t ON t.id = c.task_id WHERE c.id = ${cid} AND t.id = ${tid} AND t.guild_id = ${gid}`;
    if (!c) throw notFound("Kommentar nicht gefunden");
    if (c.author_id !== uid && !has(perms, P.MANAGE_MESSAGES)) throw forbid();
    await sql`DELETE FROM task_comments WHERE id = ${cid}`;
    svc.changed(gid, { taskId: tid });
    return { ok: true };
  });

  app.get("/api/guilds/:gid/tasks/:tid/activity", async (req) => {
    const uid = await requireUser(req);
    const { gid, tid } = req.params as any;
    await svc.canRead(uid, gid);
    return (await svc.taskDetail(gid, tid)).activity;
  });
}
