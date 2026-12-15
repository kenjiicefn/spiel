/** Aufgaben+: Zeiterfassung, Label-Farben, Vorlagen, Ansichten, Regeln, Sammelbearbeitung, CSV. */
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { bad, notFound } from "../../lib/access.js";
import { STATUS_LABEL, PRIORITY_LABEL, addDays, cleanLabels, todayIn } from "./logic.js";
import {
  CSV_COLUMNS, type ImportRow, type TemplateTask, datesFromOffset, describeRecurrence, normalizeAction, normalizeRecurrence, parseCsv, rowsToImport, toCsv,
} from "./plus.js";
import * as svc from "./service.js";

const TZ = "Europe/Berlin";

// ------------------------------------------------------------------ Zeiterfassung
export async function listTime(gid: string, tid: string) {
  await svc.getTask(gid, tid);
  return sql`SELECT x.id, x.minutes, to_char(x.day, 'YYYY-MM-DD') AS day, x.note, x.user_id, x.created_at,
      (SELECT row_to_json(u) FROM (SELECT id, username, display_name, avatar_url, accent_color, is_bot FROM users WHERE id = x.user_id) u) AS user
    FROM task_time x WHERE x.task_id = ${tid} ORDER BY x.day DESC, x.created_at DESC`;
}
export async function addTime(gid: string, uid: string, tid: string, minutes: number, note = "", day?: string) {
  await svc.getTask(gid, tid);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 100000) throw bad("Zeit in Minuten (1 bis 100 000)");
  const tid2 = id();
  await sql`INSERT INTO task_time (id, task_id, user_id, minutes, day, note) VALUES (${tid2}, ${tid}, ${uid}, ${minutes}, ${day ?? todayIn(TZ)}::date, ${note.slice(0, 300)})`;
  await sql`UPDATE tasks SET updated_at = now() WHERE id = ${tid}`;
  svc.changed(gid, { taskId: tid });
  return svc.getTask(gid, tid);
}
export async function deleteTime(gid: string, uid: string, tid: string, entryId: string, canManage: boolean) {
  const [e] = await sql`SELECT x.user_id FROM task_time x JOIN tasks t ON t.id = x.task_id WHERE x.id = ${entryId} AND t.id = ${tid} AND t.guild_id = ${gid}`;
  if (!e) throw notFound("Eintrag nicht gefunden");
  if (e.user_id !== uid && !canManage) throw bad("Nur eigene Zeiteinträge können gelöscht werden");
  await sql`DELETE FROM task_time WHERE id = ${entryId}`;
  svc.changed(gid, { taskId: tid });
  return svc.getTask(gid, tid);
}

// ------------------------------------------------------------------ Label-Farben
export async function setLabelColor(gid: string, name: string, color: string) {
  const n = cleanLabels([name])[0];
  if (!n) throw bad("Label fehlt");
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw bad("Farbe als #RRGGBB");
  await sql`INSERT INTO task_labels (guild_id, name, color) VALUES (${gid}, ${n}, ${color}) ON CONFLICT (guild_id, name) DO UPDATE SET color = ${color}`;
  svc.changed(gid);
  return svc.labelsOf(gid);
}
export async function renameLabel(gid: string, from: string, to: string) {
  const n = cleanLabels([to])[0];
  if (!n) throw bad("Neuer Name fehlt");
  await sql`UPDATE tasks SET labels = (SELECT coalesce(array_agg(DISTINCT CASE WHEN l = ${from} THEN ${n} ELSE l END), '{}') FROM unnest(labels) l) WHERE guild_id = ${gid} AND ${from} = ANY(labels)`;
  await sql`UPDATE task_labels SET name = ${n} WHERE guild_id = ${gid} AND name = ${from} AND NOT EXISTS (SELECT 1 FROM task_labels WHERE guild_id = ${gid} AND name = ${n})`;
  await sql`DELETE FROM task_labels WHERE guild_id = ${gid} AND name = ${from}`;
  svc.changed(gid);
  return svc.labelsOf(gid);
}
export async function deleteLabel(gid: string, name: string) {
  await sql`UPDATE tasks SET labels = array_remove(labels, ${name}) WHERE guild_id = ${gid} AND ${name} = ANY(labels)`;
  await sql`DELETE FROM task_labels WHERE guild_id = ${gid} AND name = ${name}`;
  svc.changed(gid);
  return svc.labelsOf(gid);
}

// ------------------------------------------------------------------ Vorlagen
export async function listTemplates(gid: string, kind?: string) {
  return sql`SELECT id, kind, name, data, created_by, created_at FROM task_templates WHERE guild_id = ${gid} ${kind ? sql`AND kind = ${kind}` : sql``} ORDER BY kind, name`;
}
function cleanTemplateTask(t: any, depth = 0): TemplateTask | null {
  if (!t || typeof t.title !== "string" || !t.title.trim()) return null;
  const out: TemplateTask = { title: t.title.trim().slice(0, 300) };
  if (typeof t.description === "string" && t.description) out.description = t.description.slice(0, 50_000);
  if (Number.isInteger(t.priority) && t.priority >= 0 && t.priority <= 4) out.priority = t.priority;
  if (Array.isArray(t.labels)) out.labels = cleanLabels(t.labels);
  if (Number.isFinite(t.estimate_minutes) && t.estimate_minutes >= 0) out.estimate_minutes = Math.round(t.estimate_minutes);
  if (Number.isFinite(t.offset_days)) out.offset_days = Math.round(t.offset_days);
  if (Number.isFinite(t.duration_days) && t.duration_days > 0) out.duration_days = Math.round(t.duration_days);
  if (depth < 1 && Array.isArray(t.subtasks)) out.subtasks = t.subtasks.map((s: any) => cleanTemplateTask(s, depth + 1)).filter(Boolean).slice(0, 50) as TemplateTask[];
  return out;
}
export async function saveTemplate(gid: string, uid: string, b: { kind: "task" | "project"; name: string; data: any; id?: string }) {
  const name = b.name.trim().slice(0, 80);
  if (!name) throw bad("Name fehlt");
  let data: any;
  if (b.kind === "task") {
    const t = cleanTemplateTask(b.data);
    if (!t) throw bad("Vorlage braucht einen Aufgabentitel");
    data = t;
  } else {
    const d = b.data ?? {};
    data = {
      project: { color: /^#[0-9a-fA-F]{6}$/.test(d.project?.color ?? "") ? d.project.color : "#6865f5", icon: d.project?.icon ? String(d.project.icon).slice(0, 16) : null, description: String(d.project?.description ?? "").slice(0, 4000) },
      tasks: (Array.isArray(d.tasks) ? d.tasks : []).map((t: any) => cleanTemplateTask(t)).filter(Boolean).slice(0, 200),
    };
  }
  const tid = b.id ?? id();
  if (b.id) {
    const r = await sql`UPDATE task_templates SET name = ${name}, data = ${sql.json(data)} WHERE id = ${b.id} AND guild_id = ${gid} AND kind = ${b.kind} RETURNING id`;
    if (!r.length) throw notFound("Vorlage nicht gefunden");
  } else {
    await sql`INSERT INTO task_templates (id, guild_id, kind, name, data, created_by) VALUES (${tid}, ${gid}, ${b.kind}, ${name}, ${sql.json(data)}, ${uid})`;
  }
  svc.changed(gid);
  const [t] = await sql`SELECT id, kind, name, data, created_by, created_at FROM task_templates WHERE id = ${tid}`;
  return t;
}
export async function deleteTemplate(gid: string, tid: string) {
  const r = await sql`DELETE FROM task_templates WHERE id = ${tid} AND guild_id = ${gid} RETURNING id`;
  if (!r.length) throw notFound("Vorlage nicht gefunden");
  svc.changed(gid);
}
export async function findTemplate(gid: string, ref: string, kind?: string) {
  const rows = await sql`SELECT * FROM task_templates WHERE guild_id = ${gid} ${kind ? sql`AND kind = ${kind}` : sql``} AND (id = ${ref} OR lower(name) = lower(${ref}) OR name ILIKE ${"%" + ref + "%"}) ORDER BY (id = ${ref}) DESC, (lower(name) = lower(${ref})) DESC LIMIT 1`;
  if (!rows[0]) throw notFound(`Vorlage „${ref}“ nicht gefunden`);
  return rows[0];
}

async function createFromTemplateTask(gid: string, uid: string, t: TemplateTask, base: string, extra: { project_id?: string | null; assignee_id?: string | null; parent_id?: string | null }) {
  const dates = datesFromOffset(base, t.offset_days, t.duration_days);
  const created = await svc.createTask(gid, uid, {
    title: t.title, description: t.description ?? "", priority: t.priority ?? 0, labels: t.labels ?? [], estimate_minutes: t.estimate_minutes ?? null,
    ...dates, ...extra,
  });
  for (const s of t.subtasks ?? []) await createFromTemplateTask(gid, uid, s, base, { project_id: extra.project_id, assignee_id: extra.assignee_id, parent_id: created.id });
  return created;
}

/** Aufgabenvorlage → neue Aufgabe (Datum = Start + Versatz). */
export async function instantiateTaskTemplate(gid: string, uid: string, templateId: string, opts: { project_id?: string | null; assignee_id?: string | null; start?: string; title?: string } = {}) {
  const tpl = await findTemplate(gid, templateId, "task");
  const data = { ...(tpl.data as TemplateTask) };
  if (opts.title) data.title = opts.title;
  return createFromTemplateTask(gid, uid, data, opts.start ?? todayIn(TZ), { project_id: opts.project_id ?? null, assignee_id: opts.assignee_id ?? null });
}

/** Projektvorlage → neues Projekt samt Aufgaben (Start = Starttag, Fälligkeiten relativ). */
export async function instantiateProjectTemplate(gid: string, uid: string, templateId: string, opts: { name: string; start?: string; assignee_id?: string | null }) {
  const tpl = await findTemplate(gid, templateId, "project");
  const d = tpl.data as { project: { color: string; icon: string | null; description: string }; tasks: TemplateTask[] };
  const p = await svc.createProject(gid, uid, { name: opts.name.trim().slice(0, 80) || tpl.name, color: d.project.color, icon: d.project.icon, description: d.project.description });
  const base = opts.start ?? todayIn(TZ);
  const count = (l: TemplateTask[]): number => l.reduce((a, t) => a + 1 + count(t.subtasks ?? []), 0);
  for (const t of d.tasks) await createFromTemplateTask(gid, uid, t, base, { project_id: p.id, assignee_id: opts.assignee_id ?? null });
  return { project: p, created: count(d.tasks) };
}

/** Bestehendes Projekt als Vorlage speichern (Fälligkeiten werden Versatz ab frühestem Datum). */
export async function projectToTemplate(gid: string, uid: string, projectId: string, name: string) {
  const [p] = await sql`SELECT * FROM projects WHERE id = ${projectId} AND guild_id = ${gid}`;
  if (!p) throw notFound("Projekt nicht gefunden");
  const tasks = await svc.listTasks(gid, uid, { project: projectId, parent: "any", limit: 500 });
  const dates = tasks.flatMap((t: any) => [t.due_date, t.start_date]).filter(Boolean).sort() as string[];
  const min = dates[0] ?? null;
  const days = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
  const conv = (t: any): TemplateTask => ({
    title: t.title, description: t.description, priority: t.priority, labels: t.labels, estimate_minutes: t.estimate_minutes,
    offset_days: t.due_date && min ? days(min, t.due_date) : null, duration_days: t.due_date && t.start_date ? days(t.start_date, t.due_date) : null,
    subtasks: tasks.filter((s: any) => s.parent_id === t.id).map(conv),
  });
  const top = tasks.filter((t: any) => !t.parent_id).map(conv);
  return saveTemplate(gid, uid, { kind: "project", name, data: { project: { color: p.color, icon: p.icon, description: p.description }, tasks: top } });
}

// ------------------------------------------------------------------ Ansichten (pro Person)
export async function listViews(gid: string, uid: string) {
  return sql`SELECT id, name, filter, created_at FROM task_views WHERE guild_id = ${gid} AND user_id = ${uid} ORDER BY created_at`;
}
export async function saveView(gid: string, uid: string, name: string, filter: unknown) {
  const n = name.trim().slice(0, 60);
  if (!n) throw bad("Name fehlt");
  if (typeof filter !== "object" || filter === null || JSON.stringify(filter).length > 4000) throw bad("Ungültiger Filter");
  const vid = id();
  await sql`INSERT INTO task_views (id, guild_id, user_id, name, filter) VALUES (${vid}, ${gid}, ${uid}, ${n}, ${sql.json(filter as any)})`;
  const [v] = await sql`SELECT id, name, filter, created_at FROM task_views WHERE id = ${vid}`;
  return v;
}
export async function deleteView(gid: string, uid: string, vid: string) {
  const r = await sql`DELETE FROM task_views WHERE id = ${vid} AND guild_id = ${gid} AND user_id = ${uid} RETURNING id`;
  if (!r.length) throw notFound("Ansicht nicht gefunden");
}

// ------------------------------------------------------------------ Regeln
export async function listRules(gid: string) {
  return sql`SELECT id, project_id, name, trigger_status, action, enabled, created_at FROM task_rules WHERE guild_id = ${gid} ORDER BY created_at`;
}
export async function saveRule(gid: string, uid: string, b: { id?: string; project_id?: string | null; name?: string; trigger_status: string; action: unknown; enabled?: boolean }) {
  const action = normalizeAction(b.action);
  if (!action) throw bad("Aktion unvollständig (zuweisen, Label setzen, Nachricht in Kanal oder Kommentar)");
  if (action.type === "assign" && action.user_id) { const [m] = await sql`SELECT 1 FROM members WHERE guild_id = ${gid} AND user_id = ${action.user_id}`; if (!m) throw bad("Person ist kein Mitglied"); }
  if (action.type === "message") { const [c] = await sql`SELECT 1 FROM channels WHERE id = ${action.channel_id} AND guild_id = ${gid}`; if (!c) throw bad("Kanal nicht gefunden"); }
  if (b.project_id) { const [p] = await sql`SELECT 1 FROM projects WHERE id = ${b.project_id} AND guild_id = ${gid}`; if (!p) throw bad("Projekt nicht gefunden"); }
  const rid = b.id ?? id();
  const name = (b.name ?? "").trim().slice(0, 80);
  if (b.id) {
    const r = await sql`UPDATE task_rules SET project_id = ${b.project_id ?? null}, name = ${name}, trigger_status = ${b.trigger_status}, action = ${sql.json(action as any)}, enabled = ${b.enabled ?? true}
      WHERE id = ${b.id} AND guild_id = ${gid} RETURNING id`;
    if (!r.length) throw notFound("Regel nicht gefunden");
  } else {
    await sql`INSERT INTO task_rules (id, guild_id, project_id, name, trigger_status, action, enabled, created_by)
      VALUES (${rid}, ${gid}, ${b.project_id ?? null}, ${name}, ${b.trigger_status}, ${sql.json(action as any)}, ${b.enabled ?? true}, ${uid})`;
  }
  svc.changed(gid);
  const [r] = await sql`SELECT id, project_id, name, trigger_status, action, enabled, created_at FROM task_rules WHERE id = ${rid}`;
  return r;
}
export async function deleteRule(gid: string, rid: string) {
  const r = await sql`DELETE FROM task_rules WHERE id = ${rid} AND guild_id = ${gid} RETURNING id`;
  if (!r.length) throw notFound("Regel nicht gefunden");
  svc.changed(gid);
}

// ------------------------------------------------------------------ Sammelbearbeitung
export type BulkPatch = { status?: any; priority?: number; assignee_id?: string | null; due_date?: string | null; start_date?: string | null; project_id?: string | null; add_labels?: string[]; remove_labels?: string[]; shift_days?: number };
export async function bulkUpdate(gid: string, uid: string, ids: string[], p: BulkPatch) {
  const uniq = [...new Set(ids)].slice(0, 500);
  let done = 0;
  const errors: string[] = [];
  for (const tid of uniq) {
    try {
      const t = await svc.getTask(gid, tid);
      const body: Record<string, any> = {};
      for (const k of ["status", "priority", "assignee_id", "due_date", "start_date", "project_id"] as const) if (p[k] !== undefined) body[k] = p[k];
      if (p.add_labels?.length || p.remove_labels?.length) {
        const rm = new Set((p.remove_labels ?? []).map((x) => x.toLowerCase()));
        body.labels = cleanLabels([...t.labels.filter((l: string) => !rm.has(l.toLowerCase())), ...(p.add_labels ?? [])]);
      }
      if (p.shift_days) {
        if (t.due_date) body.due_date = addDays(t.due_date, p.shift_days);
        if (t.start_date) body.start_date = addDays(t.start_date, p.shift_days);
      }
      await svc.updateTask(gid, uid, tid, body);
      done++;
    } catch (e: any) { errors.push(`${tid}: ${e.message}`); }
  }
  return { updated: done, errors };
}
export async function bulkDelete(gid: string, ids: string[]) {
  const uniq = [...new Set(ids)].slice(0, 500);
  const r = await sql`DELETE FROM tasks WHERE guild_id = ${gid} AND id IN ${sql(uniq)} RETURNING id`;
  svc.changed(gid);
  return { deleted: r.length };
}

// ------------------------------------------------------------------ CSV
export async function exportCsv(gid: string, uid: string, filter: svc.TaskFilter = {}): Promise<string> {
  const tasks = await svc.listTasks(gid, uid, { ...filter, parent: "any", limit: 2000 });
  const [users, projects] = [
    await sql`SELECT u.id, u.display_name, u.username FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${gid}`,
    await sql`SELECT id, name FROM projects WHERE guild_id = ${gid}`,
  ];
  const key = new Map(tasks.map((t: any) => [t.id, t.key]));
  const rows: unknown[][] = [[...CSV_COLUMNS]];
  for (const t of tasks as any[]) {
    rows.push([
      t.key, t.title, t.description, STATUS_LABEL[t.status as keyof typeof STATUS_LABEL], PRIORITY_LABEL[t.priority],
      users.find((u) => u.id === t.assignee_id)?.display_name ?? "", projects.find((p) => p.id === t.project_id)?.name ?? "",
      t.due_date ?? "", t.start_date ?? "", t.estimate_minutes ?? "", t.tracked_minutes || "", (t.labels as string[]).join("; "),
      t.recurrence ? describeRecurrence(normalizeRecurrence(t.recurrence)) : "", t.parent_id ? key.get(t.parent_id) ?? "" : "",
    ]);
  }
  return toCsv(rows);
}

export async function importCsv(gid: string, uid: string, text: string, dryRun = false) {
  if (text.length > 5_000_000) throw bad("Datei zu groß (max. 5 MB)");
  const { items, errors } = rowsToImport(parseCsv(text), todayIn(TZ));
  if (items.length > 1000) throw bad("Maximal 1000 Aufgaben pro Import");
  if (dryRun) return { created: 0, preview: items.length, errors };
  const members = await sql`SELECT u.id, u.username, u.display_name, m.nick FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${gid}`;
  const projCache = new Map<string, string>();
  const keyToId = new Map<string, string>();
  let created = 0;
  const errs = [...errors];
  const sorted = [...items.filter((i) => !i.parent), ...items.filter((i) => i.parent)]; // Eltern zuerst
  for (const it of sorted as ImportRow[]) {
    try {
      let project_id: string | null | undefined;
      if (it.project) {
        const k = it.project.toLowerCase();
        if (!projCache.has(k)) {
          const [p] = await sql`SELECT id FROM projects WHERE guild_id = ${gid} AND lower(name) = ${k} LIMIT 1`;
          projCache.set(k, p?.id ?? (await svc.createProject(gid, uid, { name: it.project.slice(0, 80) })).id);
        }
        project_id = projCache.get(k)!;
      }
      const lc = it.assignee?.toLowerCase();
      const assignee_id = lc ? members.find((m) => [m.username, m.display_name, m.nick].some((v) => v && v.toLowerCase() === lc))?.id ?? null : undefined;
      let parent_id: string | undefined;
      if (it.parent) parent_id = keyToId.get(it.parent) ?? (await svc.findTask(gid, it.parent).then((t) => t.id).catch(() => undefined));
      const t = await svc.createTask(gid, uid, {
        title: it.title, description: it.description, status: it.status, priority: it.priority, due_date: it.due_date ?? null, start_date: it.start_date ?? null,
        estimate_minutes: it.estimate_minutes ?? null, labels: it.labels, recurrence: it.recurrence ?? null, project_id, assignee_id, parent_id,
      });
      if (it.key) keyToId.set(it.key, t.id);
      created++;
    } catch (e: any) { errs.push(`„${it.title}“: ${e.message}`); }
  }
  return { created, errors: errs };
}
