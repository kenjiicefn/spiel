/** Claude-Werkzeuge für Aufgaben & Projekte. Laufen mit den Rechten von ctx.userId. */
import type { ToolDef, ToolCtx } from "../../lib/tools.js";
import { bad } from "../../lib/access.js";
import { PRIORITY_LABEL, STATUS_LABEL, cleanLabels, parseDueDate, parsePriority, parseStatus, todayIn } from "./logic.js";
import * as svc from "./service.js";

const str = (description: string) => ({ type: "string", description });
const gid = (ctx: ToolCtx, i: any) => {
  const g = i.guild_id ?? ctx.guildId;
  if (!g) throw bad("guild_id fehlt");
  return g as string;
};
const TZ = "Europe/Berlin";

const brief = (t: any) => ({
  key: t.key, id: t.id, title: t.title, status: STATUS_LABEL[t.status as keyof typeof STATUS_LABEL], priority: PRIORITY_LABEL[t.priority],
  assignee_id: t.assignee_id, due_date: t.due_date, project_id: t.project_id, labels: t.labels,
  subtasks: t.subtasks_total ? `${t.subtasks_done}/${t.subtasks_total}` : undefined,
});

/** Gemeinsame Felder von create_task/update_task in DB-Werte übersetzen. */
async function fieldsFrom(ctx: ToolCtx, g: string, i: any) {
  const out: Record<string, any> = {};
  const today = todayIn(TZ);
  if (i.title !== undefined) out.title = String(i.title);
  if (i.description !== undefined) out.description = String(i.description);
  if (i.status !== undefined) {
    const s = parseStatus(i.status);
    if (!s) throw bad(`Unbekannter Status „${i.status}“ (erlaubt: backlog, todo, in_progress, review, done, canceled)`);
    out.status = s;
  }
  if (i.priority !== undefined) {
    const p = parsePriority(i.priority);
    if (p === null) throw bad(`Unbekannte Priorität „${i.priority}“ (0–4 oder keine/niedrig/mittel/hoch/dringend)`);
    out.priority = p;
  }
  if (i.due_date !== undefined) {
    const d = parseDueDate(i.due_date, today);
    if (d === undefined) throw bad(`Fälligkeit „${i.due_date}“ nicht verstanden (z. B. 2026-12-24, morgen, Freitag)`);
    out.due_date = d;
  }
  if (i.assignee !== undefined) out.assignee_id = await svc.resolveMember(g, ctx.userId, i.assignee);
  if (i.project !== undefined) out.project_id = i.project ? (await svc.findProject(g, String(i.project))).id : null;
  if (i.labels !== undefined) out.labels = cleanLabels(i.labels);
  if (i.estimate_minutes !== undefined) out.estimate_minutes = i.estimate_minutes === null ? null : Math.max(0, Math.round(Number(i.estimate_minutes)));
  return out;
}

const taskProps = {
  description: str("Beschreibung (Markdown)"),
  project: str("Projekt per Name oder ID (leer = kein Projekt)"),
  assignee: str("Zuweisung per Name, Benutzername, ID oder „ich“ (leer = niemand)"),
  due_date: str("Fälligkeit: JJJJ-MM-TT, TT.MM., heute, morgen, Freitag, +3 … (leer = keine)"),
  priority: str("Priorität: keine, niedrig, mittel, hoch, dringend (oder 0–4)"),
  status: str("Status: backlog, todo, in_progress, review, done, canceled (deutsch geht auch: erledigt, in Arbeit …)"),
  labels: { type: "array", items: { type: "string" }, description: "Labels" },
  estimate_minutes: { type: "number", description: "Schätzung in Minuten" },
  guild_id: str("Server-ID (optional, Standard: aktueller Server)"),
};

export const tools: ToolDef[] = [
  {
    name: "list_tasks",
    description: "Listet Aufgaben des Servers (Modul Aufgaben). Filter optional: Projekt (Name/ID), Zuweisung (Name/„ich“/„niemand“), Status (open = alle offenen), Label, Suchtext, fällig bis.",
    input_schema: {
      type: "object",
      properties: {
        project: str("Projekt per Name oder ID"), assignee: str("Person (Name/ID/ich/niemand)"),
        status: str("Status oder „open“/„closed“, mehrere mit Komma"), label: str("Label"), q: str("Suchtext oder Kürzel (z. B. NX-12)"),
        due_before: str("fällig bis (inkl.), z. B. heute, morgen, 2026-12-31"), limit: { type: "number", description: "max. 200, Standard 50" },
        guild_id: str("Server-ID (optional)"),
      },
    },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canRead(ctx.userId, g);
      const status = i.status ? String(i.status).split(",").map((s) => { const t = s.trim(); return t === "open" || t === "closed" ? t : parseStatus(t) ?? t; }) : ["open"];
      const assignee = i.assignee !== undefined ? await svc.resolveMember(g, ctx.userId, i.assignee) : undefined;
      const rows = await svc.listTasks(g, ctx.userId, {
        project: i.project ? (await svc.findProject(g, String(i.project))).id : undefined,
        assignee: assignee === null ? "none" : assignee ?? undefined,
        status, label: i.label, q: i.q, parent: "any",
        due_before: i.due_before ? parseDueDate(i.due_before, todayIn(TZ)) ?? undefined : undefined,
        limit: Math.min(Number(i.limit ?? 50), 200),
      });
      return rows.map(brief);
    },
  },
  {
    name: "create_task",
    description: "Legt eine Aufgabe an (Modul Aufgaben). Projekt und Zuweisung dürfen per Name angegeben werden. Gibt Kürzel (z. B. NX-12) und ID zurück.",
    input_schema: { type: "object", properties: { title: str("Titel"), parent: str("Übergeordnete Aufgabe (Kürzel/ID) für eine Unteraufgabe"), ...taskProps }, required: ["title"] },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canWrite(ctx.userId, g);
      const f = await fieldsFrom(ctx, g, i);
      if (i.parent) {
        const p = await svc.findTask(g, String(i.parent));
        f.parent_id = p.id;
        if (f.project_id === undefined) f.project_id = p.project_id;
      }
      const t = await svc.createTask(g, ctx.actorId, { ...f, title: String(i.title) } as any);
      return brief(t);
    },
  },
  {
    name: "update_task",
    description: "Ändert eine Aufgabe: Status (z. B. erledigt), Titel, Beschreibung, Priorität, Zuweisung, Fälligkeit, Projekt, Labels. Aufgabe per Kürzel (NX-12), Nummer, ID oder Titel.",
    input_schema: { type: "object", properties: { task: str("Kürzel, Nummer, ID oder Titel der Aufgabe"), title: str("Neuer Titel"), comment: str("Optional: Kommentar dazu schreiben"), ...taskProps }, required: ["task"] },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canWrite(ctx.userId, g);
      const t = await svc.findTask(g, String(i.task));
      const f = await fieldsFrom(ctx, g, i);
      const out = await svc.updateTask(g, ctx.actorId, t.id, f);
      if (i.comment) await svc.addComment(g, ctx.actorId, t.id, String(i.comment));
      return brief(out);
    },
  },
  {
    name: "comment_task",
    description: "Schreibt einen Kommentar zu einer Aufgabe (Kürzel, Nummer, ID oder Titel).",
    input_schema: { type: "object", properties: { task: str("Aufgabe"), content: str("Kommentar (Markdown)"), guild_id: str("Server-ID (optional)") }, required: ["task", "content"] },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canRead(ctx.userId, g);
      const t = await svc.findTask(g, String(i.task));
      const c = await svc.addComment(g, ctx.actorId, t.id, String(i.content));
      return { ok: true, task: t.key, comment_id: c?.id };
    },
  },
  {
    name: "delete_task",
    description: "Löscht eine Aufgabe samt Unteraufgaben und Kommentaren endgültig.",
    needsApproval: true,
    input_schema: { type: "object", properties: { task: str("Kürzel, Nummer oder ID"), guild_id: str("Server-ID (optional)") }, required: ["task"] },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canWrite(ctx.userId, g);
      const t = await svc.findTask(g, String(i.task));
      await svc.deleteTask(g, t.id);
      return { ok: true, deleted: t.key };
    },
  },
  {
    name: "list_projects",
    description: "Listet die Projekte des Servers mit Fortschritt (offene/erledigte Aufgaben).",
    input_schema: { type: "object", properties: { include_archived: { type: "boolean", description: "auch archivierte" }, guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canRead(ctx.userId, g);
      return (await svc.listProjects(g, !!i.include_archived)).map((p: any) => ({
        id: p.id, name: p.name, icon: p.icon, status: p.status, description: p.description, open: p.open_count, done: p.done_count, total: p.task_count,
      }));
    },
  },
  {
    name: "create_project",
    description: "Legt ein Projekt an (Name, optional Farbe #RRGGBB, Emoji, Beschreibung).",
    input_schema: { type: "object", properties: { name: str("Name"), color: str("Farbe #RRGGBB"), icon: str("Emoji"), description: str("Beschreibung"), guild_id: str("Server-ID (optional)") }, required: ["name"] },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canWrite(ctx.userId, g);
      const color = typeof i.color === "string" && /^#[0-9a-fA-F]{6}$/.test(i.color) ? i.color : undefined;
      const p = await svc.createProject(g, ctx.actorId, { name: String(i.name).slice(0, 80), color, icon: i.icon ? String(i.icon).slice(0, 16) : null, description: i.description ? String(i.description) : "" });
      return { id: p.id, name: p.name };
    },
  },
];
