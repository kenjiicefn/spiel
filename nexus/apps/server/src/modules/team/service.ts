/** Team-Arbeit: Datenzugriff und Abläufe (Übergabe, Start, Abschluss, Rückgabe, Stand, Konflikte). Gemeinsam für REST-Routen und Claude-Werkzeuge. */
import { sql } from "../../lib/db.js";
import { bad, forbid, notFound, audit } from "../../lib/access.js";
import { emitToGuild } from "../../lib/realtime.js";
import { createMessage } from "../../lib/messages.js";
import { runningFor } from "../../lib/claudeAbo.js";
import * as svc from "../work/service.js";
import { notifyUser } from "../work/reminders.js";
import { PRIORITY_LABEL } from "../work/logic.js";
import { workspaceAccess, type Workspace } from "./access.js";
import { prefsMap } from "./standService.js";
import { readCloneState, resolveCommit } from "./gitState.js";
import {
  type WorkState, isActive, canTransition, handoverCheck, ownTaskCheck, normalizeFiles, detectConflicts, conflictsFor, acceptanceCriteria, buildWorkOrder, shortSha, isSha,
} from "./logic.js";

export const teamChanged = (gid: string, extra: Record<string, unknown> = {}) => emitToGuild(gid, "hub:update", { guildId: gid, module: "team", ...extra });
export const reportEnabled = () => process.env.NEXUS_TEAM_REPORT === "1";

type Row = {
  task_id: string; user_id: string; guild_id: string; channel_id: string | null; branch: string; state: WorkState; source: "clone" | "report"; started_at: Date;
  last_commit: string | null; last_commit_subject: string | null; files_changed: string[]; claude_running: boolean; finished_commit: string | null; finished_at: Date | null; last_activity_at: Date; updated_at: Date;
};

export async function guildOwnerId(gid: string): Promise<string | null> {
  const [g] = await sql`SELECT owner_id FROM guilds WHERE id = ${gid}`;
  return g?.owner_id ?? null;
}
const getRow = async (tid: string, uid: string) => ((await sql`SELECT * FROM task_work WHERE task_id = ${tid} AND user_id = ${uid}`)[0] as Row | undefined) ?? null;
const nameOf = async (uid: string) => (await sql`SELECT display_name FROM users WHERE id = ${uid}`)[0]?.display_name ?? "Jemand";

// ------------------------------------------------------------------ Klon-Stand aktualisieren (nur Metadaten)

const lastRefresh = new Map<string, number>();
const gate = new Map<string, number>();
/** Mindestabstand erzwungener Auffrischungen je Person und Server. Gibt die Wartezeit in Sekunden zurück (0 = frei, zählt dann als Aufruf). */
export function refreshGate(gid: string, uid: string, now = Date.now(), minMs = 5000): number {
  const k = `${gid}:${uid}`;
  const last = gate.get(k) ?? 0;
  if (now - last < minMs) return Math.ceil((last + minMs - now) / 1000);
  if (gate.size > 5000) gate.clear();
  gate.set(k, now);
  return 0;
}
async function refreshRow(r: Row): Promise<boolean> {
  if (r.source !== "clone" || !r.channel_id) return false;
  const [cc] = await sql`SELECT base_branch FROM code_channels WHERE channel_id = ${r.channel_id}`;
  if (!cc) return false;
  const st = await readCloneState(r.channel_id, cc.base_branch).catch(() => null);
  if (!st) return false;
  const files = JSON.stringify(st.files);
  const same = files === JSON.stringify(r.files_changed ?? []) && st.lastCommit === r.last_commit && st.branch === r.branch;
  if (same) return false;
  await sql`UPDATE task_work SET files_changed = ${sql.json(st.files as any)}, last_commit = ${st.lastCommit}, last_commit_subject = ${st.lastCommitSubject}, branch = ${st.branch || r.branch},
    last_activity_at = now(), updated_at = now() WHERE task_id = ${r.task_id} AND user_id = ${r.user_id}`;
  return true;
}

/** Aktualisiert die Stände aller aktiven Einträge, die der Server aus Klonen lesen kann. `userId`: nur dessen Einträge. Gedrosselt (außer force). */
export async function refreshGuild(gid: string, o: { userId?: string; force?: boolean } = {}): Promise<boolean> {
  const key = `${gid}:${o.userId ?? "*"}`;
  if (!o.force && Date.now() - (lastRefresh.get(key) ?? 0) < 8000) return false;
  lastRefresh.set(key, Date.now());
  const rows = (await sql`SELECT * FROM task_work WHERE guild_id = ${gid} AND state IN ('handed_over', 'working') AND source = 'clone' ${o.userId ? sql`AND user_id = ${o.userId}` : sql``}`) as unknown as Row[];
  let changed = false;
  for (const r of rows) if (await refreshRow(r).catch(() => false)) changed = true;
  if (changed) teamChanged(gid);
  return changed;
}

// ------------------------------------------------------------------ Stand

const view = (r: Row, key: string, title: string) => {
  const running = r.source === "clone" ? (r.channel_id ? runningFor(r.channel_id).length > 0 : false) : r.claude_running;
  return {
    taskId: r.task_id, key, title, state: r.state, branch: r.branch, source: r.source, lastCommit: shortSha(r.last_commit), lastCommitSubject: r.last_commit_subject,
    files: r.files_changed ?? [], claudeRunning: running && isActive(r.state), startedAt: r.started_at, lastActivityAt: r.last_activity_at, finishedAt: r.finished_at, finishedCommit: shortSha(r.finished_commit),
  };
};

async function activeEntries(gid: string) {
  const rows = (await sql`SELECT w.*, t.number, t.title, coalesce(c.prefix, 'NX') AS prefix FROM task_work w JOIN tasks t ON t.id = w.task_id LEFT JOIN task_counters c ON c.guild_id = t.guild_id
    WHERE w.guild_id = ${gid} AND w.state IN ('handed_over', 'working')`) as any[];
  return rows.map((r) => ({ row: r as Row, key: `${r.prefix}-${r.number}`, title: r.title as string }));
}

export async function conflictsOfGuild(gid: string) {
  const act = await activeEntries(gid);
  const c = detectConflicts(act.map((a) => ({ userId: a.row.user_id, taskId: a.row.task_id, taskKey: a.key, state: a.row.state, files: a.row.files_changed ?? [] })));
  return { c, keys: new Map(act.map((a) => [a.row.task_id, a.key])) };
}

export async function status(gid: string, uid: string) {
  await svc.canRead(uid, gid);
  await refreshGuild(gid).catch(() => {});
  const members = await sql`SELECT u.id, u.display_name, u.avatar_url, u.accent_color FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${gid} AND u.is_bot = false ORDER BY u.display_name`;
  const rows = (await sql`SELECT w.*, t.number, t.title, coalesce(c.prefix, 'NX') AS prefix FROM task_work w JOIN tasks t ON t.id = w.task_id LEFT JOIN task_counters c ON c.guild_id = t.guild_id
    WHERE w.guild_id = ${gid} AND (w.state IN ('handed_over', 'working') OR w.finished_at > now() - interval '7 days') ORDER BY w.last_activity_at DESC`) as any[];
  const open = await sql`SELECT assignee_id, count(*)::int AS n FROM tasks WHERE guild_id = ${gid} AND assignee_id IS NOT NULL AND status IN ('backlog', 'todo', 'in_progress', 'review') AND parent_id IS NULL GROUP BY 1`;
  const openBy = new Map(open.map((o: any) => [o.assignee_id, o.n as number]));
  const { c, keys } = await conflictsOfGuild(gid);
  const nm = new Map(members.map((m: any) => [m.id, m.display_name as string]));
  const confUsers = new Map<string, Set<string>>();
  for (const f of c.files) for (const u of f.userIds) { const s = confUsers.get(u) ?? new Set(); s.add(f.file); confUsers.set(u, s); }
  const prefsOf = await prefsMap(gid);
  const people = members.map((m: any) => {
    // Freigabe: Wer seinen Aufgabenstatus nicht teilt, erscheint für andere ohne Aufgaben/Dateien (nur der Name). Konflikt-Warnungen bleiben an (nur Dateinamen).
    const hidden = m.id !== uid && !prefsOf(m.id).tasks;
    const mine = hidden ? [] : rows.filter((r) => r.user_id === m.id);
    const active = mine.filter((r) => isActive(r.state)).map((r) => view(r, `${r.prefix}-${r.number}`, r.title));
    const fin = mine.filter((r) => r.state === "finished").map((r) => view(r, `${r.prefix}-${r.number}`, r.title))[0] ?? null;
    const files = [...new Set(active.flatMap((a) => a.files))].sort();
    return {
      id: m.id, name: m.display_name, avatar_url: m.avatar_url, accent_color: m.accent_color, isMe: m.id === uid, openTasks: hidden ? 0 : openBy.get(m.id) ?? 0, hidden,
      current: active[0] ?? null, others: active.slice(1), lastFinished: fin, files, claudeRunning: active.some((a) => a.claudeRunning),
      lastActivityAt: mine.reduce<Date | null>((x, r) => (!x || r.last_activity_at > x ? r.last_activity_at : x), null),
      conflictFiles: [...(confUsers.get(m.id) ?? [])].sort(),
    };
  }).sort((a, b) => Number(!!b.current) - Number(!!a.current) || Number(b.isMe) - Number(a.isMe) || a.name.localeCompare(b.name));
  return {
    people,
    conflicts: {
      files: c.files.map((f) => ({ file: f.file, people: f.userIds.map((u) => ({ id: u, name: nm.get(u) ?? "?" })), tasks: f.taskIds.map((t) => keys.get(t) ?? "?") })),
      sameTask: c.sameTask.map((t) => ({ task: keys.get(t.taskId) ?? "?", people: t.userIds.map((u) => ({ id: u, name: nm.get(u) ?? "?" })) })),
    },
    reportEnabled: reportEnabled(), generatedAt: new Date().toISOString(),
  };
}

/** Konflikte, an denen die Person beteiligt ist (Warnung vor dem Pushen). Nur Dateinamen und Namen. */
export async function conflictsForUser(gid: string, uid: string) {
  await refreshGuild(gid, { force: true }).catch(() => {});
  const { c, keys } = await conflictsOfGuild(gid);
  const mine = conflictsFor(uid, c);
  const names = async (ids: string[]) => (await Promise.all(ids.filter((x) => x !== uid).map(nameOf)));
  return {
    files: await Promise.all(mine.files.map(async (f) => ({ file: f.file, names: await names(f.userIds) }))),
    sameTask: await Promise.all(mine.sameTask.map(async (t) => ({ key: keys.get(t.taskId) ?? "?", names: await names(t.userIds) }))),
  };
}

// ------------------------------------------------------------------ Aufgabe: Ansicht + Übergabe

async function actor(gid: string, uid: string) {
  let canWrite = true;
  await svc.canWrite(uid, gid).catch(() => { canWrite = false; });
  return { userId: uid, isOwner: (await guildOwnerId(gid)) === uid, canWrite };
}

export async function taskWork(gid: string, uid: string, tid: string) {
  await svc.canRead(uid, gid);
  const t = await svc.getTask(gid, tid);
  const rows = (await sql`SELECT w.*, u.display_name FROM task_work w JOIN users u ON u.id = w.user_id WHERE w.task_id = ${tid} ORDER BY w.updated_at DESC`) as any[];
  const a = await actor(gid, uid);
  const chk = handoverCheck(a, { assigneeId: t.assignee_id, status: t.status });
  let blocked: string | null = chk.ok ? null : chk.reason;
  let workspace: Workspace | null = null;
  if (chk.ok) {
    workspace = await workspaceAccess().find(uid, gid);
    if (!workspace) {
      const acc = workspaceAccess().check({ userId: uid, ownerId: await guildOwnerId(gid) });
      blocked = acc.ok ? "Du hast in diesem Server noch keinen Code-Kanal mit Repository (Claude-Kanal → Kanal bearbeiten → Repository)." : acc.reason;
    }
  }
  const mineRow = rows.find((r) => r.user_id === uid);
  return {
    work: rows.map((r) => ({ ...view(r, t.key, t.title), userId: r.user_id, name: r.display_name, mine: r.user_id === uid })),
    canHandover: !blocked && !(mineRow && isActive(mineRow.state)), blockedReason: blocked, workspace: workspace ? { branch: workspace.work, repo: workspace.repo, channelId: workspace.channelId } : null,
    mineTask: !t.assignee_id || t.assignee_id === uid,
    canRelease: rows.some((r) => isActive(r.state) && (r.user_id === uid || a.isOwner)),
    canFinish: !!mineRow && isActive(mineRow.state),
  };
}

async function setTaskStatus(gid: string, uid: string, t: svc.Task, status: string, extra: Record<string, any> = {}) {
  if (t.status === status && !Object.keys(extra).length) return;
  await svc.updateTask(gid, uid, t.id, { status: status as any, ...extra });
}

export async function handover(gid: string, uid: string, tid: string, o: { note?: string; channelId?: string } = {}) {
  const t = await svc.getTask(gid, tid);
  const a = await actor(gid, uid);
  await svc.canRead(uid, gid);
  const chk = handoverCheck(a, { assigneeId: t.assignee_id, status: t.status });
  if (!chk.ok) throw forbid(chk.reason);
  const ws = await workspaceAccess().find(uid, gid);
  if (!ws) {
    const acc = workspaceAccess().check({ userId: uid, ownerId: await guildOwnerId(gid) });
    throw acc.ok ? bad("Du hast in diesem Server noch keinen Code-Kanal mit Repository.") : forbid(acc.reason);
  }
  if (o.channelId && o.channelId !== ws.channelId) throw forbid("Das ist nicht dein Code-Kanal.");
  const cur = await getRow(tid, uid);
  if (cur && isActive(cur.state)) throw bad("Diese Aufgabe ist schon an Claude übergeben.");
  if (!canTransition(cur?.state ?? null, "handed_over")) throw bad("Übergabe in diesem Zustand nicht möglich.");
  const subs = await sql`SELECT title FROM tasks WHERE parent_id = ${tid} ORDER BY position, number`;
  const order = buildWorkOrder({
    key: t.key, title: t.title, description: t.description, criteria: acceptanceCriteria(t.description, subs as any), branch: ws.work, base: ws.base, note: o.note,
    priority: t.priority > 0 ? PRIORITY_LABEL[t.priority] ?? null : null, due: t.due_date,
  });
  await sql`INSERT INTO task_work (task_id, user_id, guild_id, channel_id, branch, state, source, started_at, files_changed, finished_commit, finished_at, claude_running, last_activity_at, updated_at)
    VALUES (${tid}, ${uid}, ${gid}, ${ws.channelId}, ${ws.work}, 'handed_over', 'clone', now(), '[]'::jsonb, NULL, NULL, false, now(), now())
    ON CONFLICT (task_id, user_id) DO UPDATE SET channel_id = EXCLUDED.channel_id, branch = EXCLUDED.branch, state = 'handed_over', source = 'clone', started_at = now(),
      files_changed = '[]'::jsonb, finished_commit = NULL, finished_at = NULL, claude_running = false, last_activity_at = now(), updated_at = now()`;
  const patch: Record<string, any> = {};
  if (!t.assignee_id) patch.assignee_id = uid;
  if (t.status === "backlog" || t.status === "todo") patch.status = "in_progress";
  if (Object.keys(patch).length) await svc.updateTask(gid, uid, tid, patch);
  await audit(gid, uid, "team.handover", tid, { key: t.key, channelId: ws.channelId, branch: ws.work }).catch(() => {});
  teamChanged(gid, { taskId: tid });
  // Der Auftrag erscheint als Nachricht der Person im eigenen Code-Kanal und startet Claude dort (wie jede Nachricht in einem Claude-Kanal).
  await createMessage({ channelId: ws.channelId, authorId: uid, content: order, data: { teamWork: { taskId: tid, key: t.key } } });
  return { ok: true, channelId: ws.channelId, branch: ws.work };
}

// ------------------------------------------------------------------ Start / Abschluss / Rückgabe

export async function startWork(gid: string, uid: string, ref: string, ctx: { channelId?: string } = {}) {
  await svc.canWrite(uid, gid);
  const t = await svc.findTask(gid, ref);
  const own = ownTaskCheck(uid, { assigneeId: t.assignee_id, status: t.status });
  if (!own.ok) throw forbid(own.reason);
  const cur = await getRow(t.id, uid);
  if (!canTransition(cur?.state ?? null, "working")) throw bad("Start in diesem Zustand nicht möglich.");
  const ws = await workspaceAccess().find(uid, gid);
  const ch = cur?.channel_id ?? ws?.channelId ?? null;
  const source = ws && ch === ws.channelId ? "clone" : (cur?.source ?? "report");
  await sql`INSERT INTO task_work (task_id, user_id, guild_id, channel_id, branch, state, source, started_at, last_activity_at, updated_at)
    VALUES (${t.id}, ${uid}, ${gid}, ${ch}, ${ws?.work ?? cur?.branch ?? ""}, 'working', ${source}, now(), now(), now())
    ON CONFLICT (task_id, user_id) DO UPDATE SET state = 'working', finished_at = NULL, finished_commit = NULL, last_activity_at = now(), updated_at = now(),
      started_at = CASE WHEN task_work.state IN ('finished', 'released') THEN now() ELSE task_work.started_at END`;
  if (t.status === "backlog" || t.status === "todo") await svc.updateTask(gid, uid, t.id, { status: "in_progress" });
  await audit(gid, uid, "team.start", t.id, { key: t.key }).catch(() => {});
  teamChanged(gid, { taskId: t.id });
  return { ok: true, task: t.key, title: t.title, branch: ws?.work ?? cur?.branch ?? "", note: "Arbeite nur an dieser und deinen übrigen eigenen Aufgaben; prüfe team_status vor größeren Änderungen." };
}

export async function finishWork(gid: string, uid: string, ref: string, o: { commit?: string; summary?: string; status?: "done" | "review" } = {}) {
  await svc.canWrite(uid, gid);
  const t = await svc.findTask(gid, ref);
  const own = ownTaskCheck(uid, { assigneeId: t.assignee_id, status: t.status });
  if (!own.ok) throw forbid(own.reason);
  let row = await getRow(t.id, uid);
  if (!row || !isActive(row.state)) throw bad("Für diese Aufgabe läuft keine Arbeit – starte sie zuerst (start_task_work bzw. „An Claude übergeben“).");
  if (row.source === "clone") { await refreshRow(row).catch(() => {}); row = (await getRow(t.id, uid))!; }
  let commit: string | null = null;
  if (o.commit) {
    if (!isSha(o.commit)) throw bad("Ungültige Commit-Kennung (7–40 Hex-Zeichen).");
    commit = row.channel_id ? await resolveCommit(row.channel_id, o.commit) : null;
    if (!commit && row.source === "clone" && row.channel_id) throw bad("Dieser Commit existiert im Klon nicht.");
    commit = commit ?? o.commit.toLowerCase();
  } else commit = row.last_commit;
  await sql`UPDATE task_work SET state = 'finished', finished_commit = ${commit}, finished_at = now(), claude_running = false, last_activity_at = now(), updated_at = now() WHERE task_id = ${t.id} AND user_id = ${uid}`;
  const status = o.status ?? "done";
  const who = await nameOf(uid);
  const text = `🔗 ${status === "done" ? "Erledigt" : "Zur Prüfung"} von **${who}** (mit Claude) auf Branch \`${row.branch || "?"}\`${commit ? `, Commit \`${commit.slice(0, 7)}\`` : ""}.${o.summary ? `\n\n${o.summary.slice(0, 1500)}` : ""}`;
  await svc.addComment(gid, uid, t.id, text).catch(() => {});
  await svc.updateTask(gid, uid, t.id, { status });
  // Hinweis an den Ersteller (und – falls abweichend – die Person, die zuletzt zugewiesen hat, entfällt: die Zuweisung ist die arbeitende Person)
  if (t.created_by && t.created_by !== uid) await notifyUser(t.created_by, `✅ **${who}** hat \`${t.key}\` ${t.title} abgeschlossen${commit ? ` (Commit \`${commit.slice(0, 7)}\` auf \`${row.branch}\`)` : ""}.`).catch(() => {});
  await audit(gid, uid, "team.finish", t.id, { key: t.key, commit }).catch(() => {});
  teamChanged(gid, { taskId: t.id });
  return { ok: true, task: t.key, status, commit: shortSha(commit) };
}

export async function release(gid: string, uid: string, tid: string, targetUser?: string) {
  await svc.canRead(uid, gid);
  const t = await svc.getTask(gid, tid);
  const owner = (await guildOwnerId(gid)) === uid;
  const who = targetUser ?? uid;
  if (who !== uid && !owner) throw forbid("Nur der Besitzer kann die Arbeit anderer zurücknehmen.");
  const row = await getRow(tid, who);
  if (!row || !isActive(row.state)) throw bad("Es läuft keine Arbeit an dieser Aufgabe.");
  await sql`UPDATE task_work SET state = 'released', claude_running = false, updated_at = now(), last_activity_at = now() WHERE task_id = ${tid} AND user_id = ${who}`;
  if (t.status === "in_progress" && t.assignee_id === who) await svc.updateTask(gid, uid, tid, { status: "todo" });
  await audit(gid, uid, "team.release", tid, { key: t.key, user: who }).catch(() => {});
  teamChanged(gid, { taskId: tid });
  return { ok: true };
}

// ------------------------------------------------------------------ Meldung (Test-/Server-Betrieb-Schnittstelle)

/**
 * Arbeitsstand einer Person MELDEN, wenn der Server ihren Klon nicht selbst lesen kann (Mitglied ohne Code-Kanal). Nur für die eigene,
 * zugewiesene Aufgabe; nur Metadaten (Dateinamen, Commit-Kennung). Standardmäßig AUS (NEXUS_TEAM_REPORT=1 für Tests bzw. später für einen
 * Runner im Server-Betrieb). Kann nie den Stand anderer Personen setzen.
 */
export async function report(gid: string, uid: string, b: { task: string; branch?: string; files?: string[]; lastCommit?: string | null; lastCommitSubject?: string | null; running?: boolean; state?: WorkState }) {
  if (!reportEnabled()) throw notFound("Nicht verfügbar");
  await svc.canWrite(uid, gid);
  const t = await svc.findTask(gid, b.task);
  const own = ownTaskCheck(uid, { assigneeId: t.assignee_id, status: t.status });
  if (!own.ok) throw forbid(own.reason);
  const cur = await getRow(t.id, uid);
  if (cur?.source === "clone" && cur.channel_id) throw forbid("Dieser Stand wird vom Server aus dem Klon gelesen und kann nicht gemeldet werden.");
  const state = b.state ?? "working";
  if (!canTransition(cur?.state ?? null, state) && cur?.state !== state) throw bad("Ungültiger Zustandswechsel.");
  const files = normalizeFiles(b.files ?? []);
  if (b.lastCommit && !isSha(b.lastCommit)) throw bad("Ungültige Commit-Kennung.");
  await sql`INSERT INTO task_work (task_id, user_id, guild_id, channel_id, branch, state, source, files_changed, last_commit, last_commit_subject, claude_running, last_activity_at, updated_at)
    VALUES (${t.id}, ${uid}, ${gid}, NULL, ${(b.branch ?? "").slice(0, 100)}, ${state}, 'report', ${sql.json(files as any)}, ${b.lastCommit?.toLowerCase() ?? null}, ${b.lastCommitSubject?.slice(0, 200) ?? null}, ${!!b.running}, now(), now())
    ON CONFLICT (task_id, user_id) DO UPDATE SET branch = EXCLUDED.branch, state = EXCLUDED.state, files_changed = EXCLUDED.files_changed, last_commit = EXCLUDED.last_commit,
      last_commit_subject = EXCLUDED.last_commit_subject, claude_running = EXCLUDED.claude_running, last_activity_at = now(), updated_at = now(),
      finished_at = CASE WHEN EXCLUDED.state = 'finished' THEN now() ELSE NULL END, finished_commit = CASE WHEN EXCLUDED.state = 'finished' THEN EXCLUDED.last_commit ELSE NULL END`;
  if (state === "working" && (t.status === "backlog" || t.status === "todo")) await svc.updateTask(gid, uid, t.id, { status: "in_progress" });
  teamChanged(gid, { taskId: t.id });
  return { ok: true };
}

// ------------------------------------------------------------------ Werkzeug-Daten

export async function myTasks(gid: string, uid: string) {
  await svc.canRead(uid, gid);
  const rows = (await sql`SELECT t.id, t.number, t.title, t.status, t.priority, to_char(t.due_date, 'YYYY-MM-DD') AS due_date, coalesce(c.prefix, 'NX') AS prefix, w.state AS work_state, w.branch
    FROM tasks t LEFT JOIN task_counters c ON c.guild_id = t.guild_id LEFT JOIN task_work w ON w.task_id = t.id AND w.user_id = ${uid}
    WHERE t.guild_id = ${gid} AND t.assignee_id = ${uid} AND t.status IN ('backlog', 'todo', 'in_progress', 'review') ORDER BY t.priority DESC, t.due_date NULLS LAST, t.number LIMIT 50`) as any[];
  return rows.map((r) => ({ key: `${r.prefix}-${r.number}`, title: r.title, status: r.status, priority: PRIORITY_LABEL[r.priority], due_date: r.due_date, work: r.work_state ?? null, branch: r.branch || undefined }));
}

/** team_status für Claude: Metadaten pro Person (Aufgabe, Branch, Dateinamen, Läuft, Konflikte) – keine Inhalte. */
export async function teamSummary(gid: string, uid: string) {
  const s = await status(gid, uid);
  return {
    people: s.people.filter((p) => p.current || p.openTasks).map((p) => ({
      name: p.name, me: p.isMe, task: p.current ? `${p.current.key} ${p.current.title}` : null, state: p.current?.state ?? null, branch: p.current?.branch || null,
      claude_running: p.claudeRunning, last_commit: p.current?.lastCommit ?? null, files: p.files.slice(0, 60), open_tasks: p.openTasks, last_activity: p.lastActivityAt,
    })),
    conflicts: [...s.conflicts.files.map((f) => ({ file: f.file, people: f.people.map((x) => x.name), tasks: f.tasks })), ...s.conflicts.sameTask.map((t) => ({ same_task: t.task, people: t.people.map((x) => x.name) }))],
    hint: s.conflicts.files.length || s.conflicts.sameTask.length ? "Es gibt Überschneidungen – stimm dich mit den genannten Personen ab oder weiche auf andere Dateien aus." : "Keine Überschneidungen.",
  };
}
