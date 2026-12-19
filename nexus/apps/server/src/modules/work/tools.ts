/** Claude-Werkzeuge für Aufgaben & Projekte. Laufen mit den Rechten von ctx.userId. */
import type { ToolDef, ToolCtx } from "../../lib/tools.js";
import { bad } from "../../lib/access.js";
import { PRIORITY_LABEL, STATUS_LABEL, cleanLabels, parseDueDate, parsePriority, parseStatus, todayIn } from "./logic.js";
import * as svc from "./service.js";
import * as plus from "./plusService.js";
import { describeRecurrence, fmtMinutes, normalizeAction, parseDuration, parseRecurrence } from "./plus.js";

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
  recurrence: t.recurrence ? describeRecurrence(t.recurrence) : undefined,
  blocked: t.open_blockers ? `blockiert von ${t.open_blockers} offenen Aufgabe(n)` : undefined,
  time: t.tracked_minutes || t.estimate_minutes ? `${fmtMinutes(t.tracked_minutes || 0)} gebucht${t.estimate_minutes ? ` / ${fmtMinutes(t.estimate_minutes)} geschätzt` : ""}` : undefined,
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
  if (i.start_date !== undefined) {
    const d = parseDueDate(i.start_date, today);
    if (d === undefined) throw bad(`Startdatum „${i.start_date}“ nicht verstanden`);
    out.start_date = d;
  }
  if (i.recurrence !== undefined) {
    const r = parseRecurrence(i.recurrence);
    if (r === undefined) throw bad(`Wiederholung „${i.recurrence}“ nicht verstanden (täglich, wöchentlich, monatlich, alle 2 Wochen, werktags, nie)`);
    out.recurrence = r;
  }
  if (i.blocked_by !== undefined) {
    const refs: string[] = Array.isArray(i.blocked_by) ? i.blocked_by : i.blocked_by ? [i.blocked_by] : [];
    out.blocked_by = [];
    for (const r of refs) out.blocked_by.push((await svc.findTask(g, String(r))).id);
  }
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
  start_date: str("Startdatum (wie due_date)"),
  recurrence: str("Wiederholung: täglich, wöchentlich, monatlich, jährlich, alle 2 Wochen, werktags, montags … oder „nie“ (entfernt). Beim Erledigen entsteht die nächste Aufgabe automatisch."),
  blocked_by: { type: "array", items: { type: "string" }, description: "Aufgaben (Kürzel/ID), die diese Aufgabe blockieren (ersetzt die bisherige Liste)" },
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
    description: "Ändert eine Aufgabe: Status (z. B. erledigt), Titel, Beschreibung, Priorität, Zuweisung, Fälligkeit, Start, Wiederholung, Abhängigkeiten, Projekt, Labels. Aufgabe per Kürzel (NX-12), Nummer, ID oder Titel.",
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
    name: "log_task_time",
    description: "Bucht Arbeitszeit auf eine Aufgabe (z. B. „1h 30m“, „45“ Minuten). Zeigt danach gebucht vs. geschätzt.",
    input_schema: { type: "object", properties: { task: str("Kürzel, Nummer, ID oder Titel"), duration: str("Dauer: 90, 45 min, 1h 30m, 1,5h"), note: str("Notiz (optional)"), day: str("Tag (Standard heute)"), guild_id: str("Server-ID (optional)") }, required: ["task", "duration"] },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canWrite(ctx.userId, g);
      const m = parseDuration(i.duration);
      if (!m) throw bad(`Dauer „${i.duration}“ nicht verstanden (z. B. 90, 45 min, 1h 30m)`);
      const t = await svc.findTask(g, String(i.task));
      const day = i.day ? parseDueDate(i.day, todayIn(TZ)) ?? undefined : undefined;
      return brief(await plus.addTime(g, ctx.userId, t.id, m, i.note ? String(i.note) : "", day));
    },
  },
  {
    name: "bulk_update_tasks",
    description: "Ändert mehrere Aufgaben auf einmal (Kürzel/IDs): Status, Zuweisung, Fälligkeit, Projekt, Priorität, Label hinzufügen/entfernen, Termine um N Tage verschieben.",
    needsApproval: true,
    input_schema: {
      type: "object",
      properties: {
        tasks: { type: "array", items: { type: "string" }, description: "Kürzel oder IDs (max. 200)" },
        status: str("Neuer Status"), assignee: str("Zuweisung (Name/ich/niemand)"), due_date: str("Fälligkeit"), project: str("Projekt (leer = entfernen)"), priority: str("Priorität"),
        add_label: str("Label hinzufügen"), remove_label: str("Label entfernen"), shift_days: { type: "number", description: "Fälligkeit/Start um so viele Tage verschieben" },
        guild_id: str("Server-ID (optional)"),
      },
      required: ["tasks"],
    },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canWrite(ctx.userId, g);
      const ids: string[] = [];
      for (const r of (i.tasks as string[]).slice(0, 200)) ids.push((await svc.findTask(g, String(r))).id);
      const f = await fieldsFrom(ctx, g, { status: i.status, assignee: i.assignee, due_date: i.due_date, project: i.project, priority: i.priority });
      return plus.bulkUpdate(g, ctx.actorId, ids, { ...f, add_labels: i.add_label ? [String(i.add_label)] : undefined, remove_labels: i.remove_label ? [String(i.remove_label)] : undefined, shift_days: i.shift_days ? Math.round(Number(i.shift_days)) : undefined } as any);
    },
  },
  {
    name: "list_task_labels",
    description: "Listet alle Labels mit Farbe und Anzahl der Aufgaben.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => { const g = gid(ctx, i); await svc.canRead(ctx.userId, g); return svc.labelsOf(g); },
  },
  {
    name: "set_task_label_color",
    description: "Setzt die Farbe eines Labels (#RRGGBB).",
    input_schema: { type: "object", properties: { label: str("Label"), color: str("Farbe #RRGGBB"), guild_id: str("Server-ID (optional)") }, required: ["label", "color"] },
    run: async (ctx, i) => { const g = gid(ctx, i); await svc.canWrite(ctx.userId, g); return plus.setLabelColor(g, String(i.label), String(i.color)); },
  },
  {
    name: "list_task_templates",
    description: "Listet Aufgaben- und Projektvorlagen.",
    input_schema: { type: "object", properties: { kind: str("task oder project (optional)"), guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canRead(ctx.userId, g);
      return (await plus.listTemplates(g, i.kind)).map((t: any) => ({ id: t.id, kind: t.kind, name: t.name, tasks: t.kind === "project" ? t.data.tasks?.length : undefined }));
    },
  },
  {
    name: "create_from_task_template",
    description: "Legt aus einer Vorlage eine Aufgabe (kind task) oder ein ganzes Projekt mit Aufgaben (kind project) an. Fälligkeiten der Vorlage sind Tage ab dem Starttag.",
    input_schema: { type: "object", properties: { template: str("Name oder ID der Vorlage"), name: str("Name des neuen Projekts bzw. Titel der Aufgabe (optional)"), project: str("Projekt für eine Aufgabe (optional)"), assignee: str("Zuweisung (optional)"), start: str("Starttag (Standard heute)"), guild_id: str("Server-ID (optional)") }, required: ["template"] },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canWrite(ctx.userId, g);
      const tpl = await plus.findTemplate(g, String(i.template));
      const start = i.start ? parseDueDate(i.start, todayIn(TZ)) ?? undefined : undefined;
      const assignee_id = i.assignee !== undefined ? await svc.resolveMember(g, ctx.userId, i.assignee) : undefined;
      if (tpl.kind === "project") {
        const r = await plus.instantiateProjectTemplate(g, ctx.actorId, tpl.id, { name: i.name ? String(i.name) : tpl.name, start, assignee_id });
        return { project: { id: r.project.id, name: r.project.name }, tasks_created: r.created };
      }
      const project_id = i.project ? (await svc.findProject(g, String(i.project))).id : undefined;
      return brief(await plus.instantiateTaskTemplate(g, ctx.actorId, tpl.id, { title: i.name ? String(i.name) : undefined, project_id, assignee_id, start }));
    },
  },
  {
    name: "save_project_as_template",
    description: "Speichert ein bestehendes Projekt samt Aufgaben als Projektvorlage.",
    input_schema: { type: "object", properties: { project: str("Projekt (Name/ID)"), name: str("Name der Vorlage"), guild_id: str("Server-ID (optional)") }, required: ["project", "name"] },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canWrite(ctx.userId, g);
      const p = await svc.findProject(g, String(i.project));
      const t = await plus.projectToTemplate(g, ctx.userId, p.id, String(i.name));
      return { id: t.id, name: t.name, tasks: (t.data as any).tasks.length };
    },
  },
  {
    name: "list_task_rules",
    description: "Listet Regeln „wenn Status X, dann …“ (Zuweisen, Label setzen, Nachricht in Kanal, Kommentar).",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => { const g = gid(ctx, i); await svc.canRead(ctx.userId, g); return plus.listRules(g); },
  },
  {
    name: "create_task_rule",
    description: "Legt eine Regel an: Wechselt eine Aufgabe in den Status `when_status` (optional nur in einem Projekt), wird die Aktion ausgeführt. action: assign (Person), label (Label setzen), message (Text in Kanal posten), comment (Kommentar). Platzhalter im Text: {key} {title} {assignee} {status} {project}.",
    input_schema: {
      type: "object",
      properties: {
        when_status: str("Auslöser-Status (z. B. erledigt, prüfung)"), action: str("assign | label | message | comment"), person: str("bei assign: Person (Name/ich/niemand)"), label: str("bei label: Label"),
        channel_id: str("bei message: Kanal-ID"), text: str("bei message/comment: Text"), project: str("nur für dieses Projekt (optional)"), name: str("Name der Regel (optional)"), guild_id: str("Server-ID (optional)"),
      },
      required: ["when_status", "action"],
    },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canWrite(ctx.userId, g);
      const st = parseStatus(i.when_status);
      if (!st) throw bad(`Unbekannter Status „${i.when_status}“`);
      const raw: any = { type: i.action, label: i.label, channel_id: i.channel_id, text: i.text };
      if (i.action === "assign") raw.user_id = await svc.resolveMember(g, ctx.userId, i.person ?? "");
      const action = normalizeAction(raw);
      if (!action) throw bad("Aktion unvollständig");
      return plus.saveRule(g, ctx.userId, { trigger_status: st, action, name: i.name, project_id: i.project ? (await svc.findProject(g, String(i.project))).id : null });
    },
  },
  {
    name: "delete_task_rule",
    description: "Löscht eine Regel (ID aus list_task_rules).",
    needsApproval: true,
    input_schema: { type: "object", properties: { rule_id: str("Regel-ID"), guild_id: str("Server-ID (optional)") }, required: ["rule_id"] },
    run: async (ctx, i) => { const g = gid(ctx, i); await svc.canWrite(ctx.userId, g); await plus.deleteRule(g, String(i.rule_id)); return { ok: true }; },
  },
  {
    name: "list_task_views",
    description: "Listet die gespeicherten Aufgaben-Ansichten (Filter) der Person.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => { const g = gid(ctx, i); await svc.canRead(ctx.userId, g); return plus.listViews(g, ctx.userId); },
  },
  {
    name: "save_task_view",
    description: "Speichert eine Aufgaben-Ansicht für die Person. Filter-Felder: project (ID/none), assignee (ID/me/none), priority (0-4), label, status (open/closed/…), q, group (status|project|assignee|priority), mode (list|board|timeline).",
    input_schema: { type: "object", properties: { name: str("Name der Ansicht"), filter: { type: "object", description: "Filter als Objekt" }, guild_id: str("Server-ID (optional)") }, required: ["name", "filter"] },
    run: async (ctx, i) => { const g = gid(ctx, i); await svc.canRead(ctx.userId, g); return plus.saveView(g, ctx.userId, String(i.name), i.filter); },
  },
  {
    name: "export_tasks_csv",
    description: "Exportiert Aufgaben als CSV-Text (Semikolon-getrennt, Spalten Kürzel, Titel, Status, Zuweisung, Fällig, Schätzung, gebuchte Zeit …). Optional gefiltert.",
    input_schema: { type: "object", properties: { project: str("Projekt (optional)"), status: str("Status oder open/closed (optional)"), guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canRead(ctx.userId, g);
      const csv = await plus.exportCsv(g, ctx.userId, { project: i.project ? (await svc.findProject(g, String(i.project))).id : undefined, status: i.status ? String(i.status).split(",").map((s) => s.trim()) : undefined });
      return { rows: csv.split("\r\n").length - 2, csv: csv.slice(0, 60_000), truncated: csv.length > 60_000 };
    },
  },
  {
    name: "import_tasks_csv",
    description: "Importiert Aufgaben aus CSV-Text (Kopfzeile mit Titel; optional Status, Priorität, Zuweisung, Projekt, Fällig, Start, Schätzung (min), Labels, Wiederholung). Fehlende Projekte werden angelegt.",
    needsApproval: true,
    input_schema: { type: "object", properties: { csv: str("CSV-Inhalt"), guild_id: str("Server-ID (optional)") }, required: ["csv"] },
    run: async (ctx, i) => { const g = gid(ctx, i); await svc.canWrite(ctx.userId, g); return plus.importCsv(g, ctx.actorId, String(i.csv)); },
  },
  {
    name: "my_day",
    description: "Überblick „Heute“ für die Person: Fokus-Liste, Überfälliges, Wochenüberblick, Zahlen.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await svc.canRead(ctx.userId, g);
      const s = await svc.summary(g, ctx.userId, TZ);
      return { today: s.today, open: s.open, overdue: s.overdue, due_today: s.dueToday, done_this_week: s.doneThisWeek, focus: s.focus.map(brief), overdue_tasks: s.overdueList.map(brief), week: s.week, tracked_this_week: fmtMinutes(s.trackedThisWeekMinutes) };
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
