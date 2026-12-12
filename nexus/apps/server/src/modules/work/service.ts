/** Datenzugriff für Aufgaben & Projekte – gemeinsam genutzt von REST-Routen und Claude-Werkzeugen. */
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { P, has } from "../../lib/perms.js";
import { guildPerms, forbid, notFound, bad } from "../../lib/access.js";
import { emitToGuild } from "../../lib/realtime.js";
import {
  CLOSED_STATUSES, OPEN_STATUSES, STATUSES, type TaskStatus, cleanLabels, diffTask, keyPrefix, parseTaskRef, positionBetween, todayIn, weekStart,
} from "./logic.js";

// ------------------------------------------------------------------ Rechte
export async function canRead(uid: string, gid: string) {
  const p = await guildPerms(uid, gid);
  if (!has(p, P.VIEW_CHANNEL)) throw forbid();
  return p;
}
export async function canWrite(uid: string, gid: string) {
  const p = await guildPerms(uid, gid);
  if (!has(p, P.VIEW_CHANNEL) || !has(p, P.MANAGE_DATA)) throw forbid("Du darfst hier keine Aufgaben bearbeiten");
  return p;
}

export const changed = (gid: string, extra: Record<string, unknown> = {}) => emitToGuild(gid, "hub:update", { guildId: gid, module: "tasks", ...extra });

// ------------------------------------------------------------------ Serialisierung
const TASK_COLS = sql`t.id, t.guild_id, t.project_id, t.number, t.title, t.description, t.status, t.priority, t.assignee_id,
  to_char(t.due_date, 'YYYY-MM-DD') AS due_date, to_char(t.start_date, 'YYYY-MM-DD') AS start_date, t.estimate_minutes, t.labels,
  t.parent_id, t.position, t.link_type, t.link_id, t.created_by, t.created_at, t.updated_at, t.completed_at,
  (SELECT prefix FROM task_counters c WHERE c.guild_id = t.guild_id) AS prefix,
  (SELECT count(*)::int FROM tasks s WHERE s.parent_id = t.id) AS subtasks_total,
  (SELECT count(*)::int FROM tasks s WHERE s.parent_id = t.id AND s.status = 'done') AS subtasks_done,
  (SELECT count(*)::int FROM task_comments c WHERE c.task_id = t.id) AS comments_count`;

export type Task = Record<string, any> & { id: string; key: string; status: TaskStatus };

export function serialize(r: any): Task {
  const { prefix, ...rest } = r;
  return { ...rest, position: Number(r.position), key: `${prefix ?? "NX"}-${r.number}` } as Task;
}

export async function getTask(gid: string, tid: string): Promise<Task> {
  const [r] = await sql`SELECT ${TASK_COLS} FROM tasks t WHERE t.id = ${tid} AND t.guild_id = ${gid}`;
  if (!r) throw notFound("Aufgabe nicht gefunden");
  return serialize(r);
}

/** Aufgabe per ID, Kürzel („NX-12“), „#12“ oder Nummer finden. */
export async function findTask(gid: string, ref: string): Promise<Task> {
  const [byId] = await sql`SELECT id FROM tasks WHERE id = ${ref} AND guild_id = ${gid}`;
  if (byId) return getTask(gid, byId.id);
  const n = parseTaskRef(ref);
  if (n !== null) {
    const [r] = await sql`SELECT id FROM tasks WHERE guild_id = ${gid} AND number = ${n}`;
    if (r) return getTask(gid, r.id);
  }
  const [t] = await sql`SELECT id FROM tasks WHERE guild_id = ${gid} AND title ILIKE ${"%" + ref + "%"} ORDER BY (status IN ('done','canceled')), updated_at DESC LIMIT 1`;
  if (t) return getTask(gid, t.id);
  throw notFound(`Aufgabe „${ref}“ nicht gefunden`);
}

// ------------------------------------------------------------------ Projekte
export async function listProjects(gid: string, includeArchived = false) {
  return sql`SELECT p.*,
      (SELECT count(*)::int FROM tasks t WHERE t.project_id = p.id AND t.parent_id IS NULL AND t.status <> 'canceled') AS task_count,
      (SELECT count(*)::int FROM tasks t WHERE t.project_id = p.id AND t.parent_id IS NULL AND t.status = 'done') AS done_count,
      (SELECT count(*)::int FROM tasks t WHERE t.project_id = p.id AND t.parent_id IS NULL AND t.status IN ${sql(OPEN_STATUSES)}) AS open_count
    FROM projects p WHERE p.guild_id = ${gid} ${includeArchived ? sql`` : sql`AND p.status = 'active'`}
    ORDER BY p.status, p.position, p.created_at`;
}

export async function findProject(gid: string, ref: string) {
  const [p] = await sql`SELECT * FROM projects WHERE guild_id = ${gid} AND (id = ${ref} OR lower(name) = lower(${ref})) LIMIT 1`;
  if (p) return p;
  const [q] = await sql`SELECT * FROM projects WHERE guild_id = ${gid} AND name ILIKE ${"%" + ref + "%"} ORDER BY status, created_at LIMIT 1`;
  if (q) return q;
  throw notFound(`Projekt „${ref}“ nicht gefunden`);
}

export async function createProject(gid: string, uid: string, b: { name: string; color?: string; icon?: string | null; description?: string }) {
  const pid = id();
  const [{ pos }] = await sql`SELECT coalesce(max(position), 0) + 1024 AS pos FROM projects WHERE guild_id = ${gid}`;
  await sql`INSERT INTO projects (id, guild_id, name, color, icon, description, position, created_by)
    VALUES (${pid}, ${gid}, ${b.name.trim()}, ${b.color ?? "#6865f5"}, ${b.icon ?? null}, ${b.description ?? ""}, ${pos}, ${uid})`;
  changed(gid);
  const [p] = (await listProjects(gid, true)).filter((x: any) => x.id === pid);
  return p;
}

export async function updateProject(gid: string, pid: string, b: Record<string, any>) {
  const [p] = await sql`SELECT * FROM projects WHERE id = ${pid} AND guild_id = ${gid}`;
  if (!p) throw notFound("Projekt nicht gefunden");
  const next = {
    name: b.name?.trim() ?? p.name, color: b.color ?? p.color, icon: b.icon === undefined ? p.icon : b.icon,
    description: b.description ?? p.description, status: b.status ?? p.status, position: b.position ?? p.position,
  };
  await sql`UPDATE projects SET name = ${next.name}, color = ${next.color}, icon = ${next.icon}, description = ${next.description},
    status = ${next.status}, position = ${next.position}, updated_at = now() WHERE id = ${pid}`;
  changed(gid);
  const [out] = (await listProjects(gid, true)).filter((x: any) => x.id === pid);
  return out;
}

// ------------------------------------------------------------------ Aufgaben: Liste
export interface TaskFilter {
  project?: string;          // ID, "none"
  assignee?: string;         // ID, "me", "none"
  status?: string[];         // Liste; "open" = alle offenen, "closed"
  priority?: number[];
  label?: string;
  q?: string;
  due_before?: string;       // inkl.
  due_after?: string;        // inkl.
  parent?: string;           // "any" | ID | (Standard) nur oberste Ebene
  link_type?: string;
  link_id?: string;
  limit?: number;
}

export async function listTasks(gid: string, uid: string, f: TaskFilter) {
  const conds = [sql`t.guild_id = ${gid}`];
  if (f.parent === "any") { /* alle */ } else if (f.parent) conds.push(sql`t.parent_id = ${f.parent}`); else if (!f.link_type) conds.push(sql`t.parent_id IS NULL`);
  if (f.project === "none") conds.push(sql`t.project_id IS NULL`); else if (f.project) conds.push(sql`t.project_id = ${f.project}`);
  if (f.assignee === "none") conds.push(sql`t.assignee_id IS NULL`); else if (f.assignee) conds.push(sql`t.assignee_id = ${f.assignee === "me" ? uid : f.assignee}`);
  if (f.status?.length) {
    const st = new Set<string>();
    for (const s of f.status) {
      if (s === "open") OPEN_STATUSES.forEach((x) => st.add(x));
      else if (s === "closed") CLOSED_STATUSES.forEach((x) => st.add(x));
      else if ((STATUSES as readonly string[]).includes(s)) st.add(s);
    }
    if (st.size) conds.push(sql`t.status IN ${sql([...st])}`);
  }
  if (f.priority?.length) conds.push(sql`t.priority IN ${sql(f.priority)}`);
  if (f.label) conds.push(sql`${f.label} = ANY(t.labels)`);
  if (f.q?.trim()) {
    const q = f.q.trim();
    const n = parseTaskRef(q);
    conds.push(n !== null ? sql`(t.number = ${n} OR t.title ILIKE ${"%" + q + "%"})` : sql`(t.title ILIKE ${"%" + q + "%"} OR t.description ILIKE ${"%" + q + "%"})`);
  }
  if (f.due_before) conds.push(sql`t.due_date <= ${f.due_before}::date`);
  if (f.due_after) conds.push(sql`t.due_date >= ${f.due_after}::date`);
  if (f.link_type) conds.push(sql`t.link_type = ${f.link_type}`);
  if (f.link_id) conds.push(sql`t.link_id = ${f.link_id}`);
  const where = conds.reduce((a, c) => sql`${a} AND ${c}`);
  const rows = await sql`SELECT ${TASK_COLS} FROM tasks t WHERE ${where} ORDER BY t.position, t.number DESC LIMIT ${Math.min(f.limit ?? 2000, 2000)}`;
  return rows.map(serialize);
}

// ------------------------------------------------------------------ Aufgaben: Anlegen / Ändern
export interface TaskInput {
  title?: string; description?: string; status?: TaskStatus; priority?: number; assignee_id?: string | null; due_date?: string | null;
  start_date?: string | null; estimate_minutes?: number | null; labels?: string[]; project_id?: string | null; parent_id?: string | null;
  position?: number; link_type?: string | null; link_id?: string | null;
}

async function assertMember(gid: string, userId: string | null | undefined) {
  if (!userId) return;
  const [m] = await sql`SELECT 1 FROM members WHERE guild_id = ${gid} AND user_id = ${userId}`;
  if (!m) throw bad("Zugewiesene Person ist kein Mitglied dieses Servers");
}
async function assertProject(gid: string, pid: string | null | undefined) {
  if (!pid) return;
  const [p] = await sql`SELECT 1 FROM projects WHERE id = ${pid} AND guild_id = ${gid}`;
  if (!p) throw bad("Projekt nicht gefunden");
}
async function assertParent(gid: string, parent: string | null | undefined, self?: string) {
  if (!parent) return;
  if (parent === self) throw bad("Eine Aufgabe kann nicht ihre eigene Unteraufgabe sein");
  const [p] = await sql`SELECT parent_id FROM tasks WHERE id = ${parent} AND guild_id = ${gid}`;
  if (!p) throw bad("Übergeordnete Aufgabe nicht gefunden");
  if (self && p.parent_id === self) throw bad("Zirkuläre Unteraufgaben sind nicht erlaubt");
}

async function nextNumber(gid: string): Promise<{ number: number; prefix: string }> {
  const [g] = await sql`SELECT name FROM guilds WHERE id = ${gid}`;
  const [r] = await sql`INSERT INTO task_counters (guild_id, last_number, prefix) VALUES (${gid}, 1, ${keyPrefix(g?.name)})
    ON CONFLICT (guild_id) DO UPDATE SET last_number = task_counters.last_number + 1 RETURNING last_number, prefix`;
  return { number: r.last_number, prefix: r.prefix };
}

async function logActivity(tid: string, actor: string, kind: string, field?: string | null, from?: unknown, to?: unknown) {
  await sql`INSERT INTO task_activity (id, task_id, actor_id, kind, field, old_value, new_value)
    VALUES (${id()}, ${tid}, ${actor}, ${kind}, ${field ?? null}, ${from === undefined || from === null ? null : sql.json(from as any)}, ${to === undefined || to === null ? null : sql.json(to as any)})`;
}

export async function createTask(gid: string, uid: string, b: TaskInput & { title: string }) {
  const title = b.title.trim();
  if (!title) throw bad("Titel fehlt");
  await Promise.all([assertMember(gid, b.assignee_id), assertProject(gid, b.project_id), assertParent(gid, b.parent_id)]);
  const status = b.status ?? "todo";
  let position = b.position;
  if (position === undefined) {
    const [{ min }] = await sql`SELECT min(position) AS min FROM tasks WHERE guild_id = ${gid} AND status = ${status}`;
    position = positionBetween(null, min === null ? null : Number(min));
  }
  const { number } = await nextNumber(gid);
  const tid = id();
  await sql`INSERT INTO tasks (id, guild_id, project_id, number, title, description, status, priority, assignee_id, due_date, start_date,
      estimate_minutes, labels, parent_id, position, link_type, link_id, created_by, completed_at)
    VALUES (${tid}, ${gid}, ${b.project_id ?? null}, ${number}, ${title.slice(0, 300)}, ${b.description ?? ""}, ${status}, ${b.priority ?? 0},
      ${b.assignee_id ?? null}, ${b.due_date ?? null}, ${b.start_date ?? null}, ${b.estimate_minutes ?? null}, ${cleanLabels(b.labels)},
      ${b.parent_id ?? null}, ${position}, ${b.link_type ?? null}, ${b.link_id ?? null}, ${uid}, ${status === "done" ? sql`now()` : null})`;
  await logActivity(tid, uid, "created");
  if (b.parent_id) await logActivity(b.parent_id, uid, "subtask", null, null, { id: tid, title });
  changed(gid, { taskId: tid });
  return getTask(gid, tid);
}

export async function updateTask(gid: string, uid: string, tid: string, b: TaskInput) {
  const old = await getTask(gid, tid);
  if (b.assignee_id !== undefined) await assertMember(gid, b.assignee_id);
  if (b.project_id !== undefined) await assertProject(gid, b.project_id);
  if (b.parent_id !== undefined) await assertParent(gid, b.parent_id, tid);
  const patch: Record<string, any> = { ...b };
  if (patch.labels !== undefined) patch.labels = cleanLabels(patch.labels);
  if (patch.title !== undefined) { patch.title = String(patch.title).trim().slice(0, 300); if (!patch.title) throw bad("Titel fehlt"); }
  const diffs = diffTask(old, patch);
  const n = { ...old, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) };
  const completed = n.status === "done" ? (old.status === "done" ? old.completed_at : new Date()) : null;
  await sql`UPDATE tasks SET title = ${n.title}, description = ${n.description}, status = ${n.status}, priority = ${n.priority},
      assignee_id = ${n.assignee_id ?? null}, due_date = ${n.due_date ?? null}, start_date = ${n.start_date ?? null},
      estimate_minutes = ${n.estimate_minutes ?? null}, labels = ${n.labels ?? []}, project_id = ${n.project_id ?? null},
      parent_id = ${n.parent_id ?? null}, position = ${n.position}, link_type = ${n.link_type ?? null}, link_id = ${n.link_id ?? null},
      completed_at = ${completed}, updated_at = ${diffs.length ? sql`now()` : sql`updated_at`}
    WHERE id = ${tid}`;
  for (const d of diffs) await logActivity(tid, uid, "changed", d.field, d.from, d.to);
  if (diffs.length || b.position !== undefined) changed(gid, { taskId: tid });
  return getTask(gid, tid);
}

export async function deleteTask(gid: string, tid: string) {
  const t = await getTask(gid, tid);
  await sql`DELETE FROM tasks WHERE id = ${tid}`;
  changed(gid, { taskId: tid });
  return t;
}

// ------------------------------------------------------------------ Detail, Kommentare, Verlauf
const USER_MINI = sql`u.id, u.username, u.display_name, u.avatar_url, u.accent_color, u.is_bot`;

export async function taskDetail(gid: string, tid: string) {
  const task = await getTask(gid, tid);
  const [subtasks, comments, activity, parent] = await Promise.all([
    listTasks(gid, "", { parent: tid }),
    listComments(tid),
    sql`SELECT a.id, a.kind, a.field, a.old_value, a.new_value, a.created_at, a.actor_id,
        (SELECT row_to_json(x) FROM (SELECT ${USER_MINI} FROM users u WHERE u.id = a.actor_id) x) AS actor
      FROM task_activity a WHERE a.task_id = ${tid} ORDER BY a.created_at, a.id`,
    task.parent_id ? sql`SELECT ${TASK_COLS} FROM tasks t WHERE t.id = ${task.parent_id}`.then((r) => (r[0] ? serialize(r[0]) : null)) : Promise.resolve(null),
  ]);
  return { task, subtasks, comments, activity, parent };
}

export async function listComments(tid: string) {
  return sql`SELECT c.id, c.task_id, c.content, c.created_at, c.edited_at, c.author_id,
      (SELECT row_to_json(x) FROM (SELECT ${USER_MINI} FROM users u WHERE u.id = c.author_id) x) AS author
    FROM task_comments c WHERE c.task_id = ${tid} ORDER BY c.created_at, c.id`;
}

export async function addComment(gid: string, uid: string, tid: string, content: string) {
  await getTask(gid, tid);
  const text = content.trim();
  if (!text) throw bad("Leerer Kommentar");
  const cid = id();
  await sql`INSERT INTO task_comments (id, task_id, author_id, content) VALUES (${cid}, ${tid}, ${uid}, ${text.slice(0, 8000)})`;
  await sql`UPDATE tasks SET updated_at = now() WHERE id = ${tid}`;
  changed(gid, { taskId: tid });
  const [c] = (await listComments(tid)).filter((x: any) => x.id === cid);
  return c;
}

// ------------------------------------------------------------------ Zusammenfassung (API-Vertrag für „Heute“)
export async function summary(gid: string, uid: string, tz: string) {
  const today = todayIn(tz);
  const monday = weekStart(today);
  const [counts] = await sql`SELECT
      count(*) FILTER (WHERE status IN ${sql(OPEN_STATUSES)})::int AS open,
      count(*) FILTER (WHERE status IN ${sql(OPEN_STATUSES)} AND due_date < ${today}::date)::int AS overdue,
      count(*) FILTER (WHERE status IN ${sql(OPEN_STATUSES)} AND due_date = ${today}::date)::int AS due_today,
      count(*) FILTER (WHERE status = 'done' AND completed_at >= (${monday}::date::timestamp AT TIME ZONE ${tz}))::int AS done_week,
      count(*) FILTER (WHERE status IN ${sql(OPEN_STATUSES)} AND assignee_id = ${uid})::int AS mine_open
    FROM tasks WHERE guild_id = ${gid}`;
  const mine = (await sql`SELECT ${TASK_COLS} FROM tasks t WHERE t.guild_id = ${gid} AND t.assignee_id = ${uid} AND t.status IN ${sql(OPEN_STATUSES)}
      ORDER BY t.due_date ASC NULLS LAST, t.priority DESC, t.position LIMIT 8`).map(serialize);
  return { open: counts.open, overdue: counts.overdue, dueToday: counts.due_today, doneThisWeek: counts.done_week, mine, mineOpen: counts.mine_open, today };
}

export async function labelsOf(gid: string) {
  return sql`SELECT l AS label, count(*)::int AS count FROM tasks, unnest(labels) l WHERE guild_id = ${gid} GROUP BY l ORDER BY count(*) DESC, l LIMIT 100`;
}

// ------------------------------------------------------------------ Personen auflösen (Claude-Werkzeuge)
export async function resolveMember(gid: string, uid: string, ref: string | null | undefined): Promise<string | null | undefined> {
  if (ref === undefined) return undefined;
  if (ref === null || ref === "" || /^(niemand|keine?r?|none|null)$/i.test(ref)) return null;
  if (/^(me|ich|mir|mich)$/i.test(ref)) return uid;
  const r = ref.replace(/^@/, "").trim();
  const rows = await sql`SELECT u.id, u.username, u.display_name, m.nick FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${gid}`;
  const lc = r.toLowerCase();
  const hit = rows.find((x) => x.id === r) ?? rows.find((x) => [x.username, x.display_name, x.nick].some((v) => v && v.toLowerCase() === lc))
    ?? rows.find((x) => [x.username, x.display_name, x.nick].some((v) => v && v.toLowerCase().startsWith(lc)));
  if (!hit) throw notFound(`Mitglied „${ref}“ nicht gefunden`);
  return hit.id;
}
