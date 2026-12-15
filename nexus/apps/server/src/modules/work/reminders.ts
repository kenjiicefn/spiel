/**
 * Tägliche Erinnerungen: alle 5 Minuten prüfen, ob Aufgaben heute fällig oder überfällig sind, und dem
 * Zugewiesenen einmal pro Tag (ab 8 Uhr Ortszeit) eine Direktnachricht von Claude schicken
 * + Socket-Event „hub:reminder“ (Web zeigt Toast + Ton).
 */
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { createMessage } from "../../lib/messages.js";
import { CLAUDE_ID } from "../../lib/claudeUser.js";
import { emitToUser, refreshRooms } from "../../lib/realtime.js";
import { notify } from "../../lib/notify.js";
import { OPEN_STATUSES, addDays, hourIn, isValidTz, reminderText, todayIn } from "./logic.js";

const TZ = (() => { const t = process.env.REMINDER_TZ ?? "Europe/Berlin"; return isValidTz(t) ? t : "UTC"; })();
const START_HOUR = Number(process.env.REMINDER_HOUR ?? 8);
let timer: NodeJS.Timeout | null = null;
let running = false;

async function dmChannel(userId: string): Promise<string> {
  const [ex] = await sql`SELECT c.id FROM channels c WHERE c.type = 'dm'
    AND EXISTS (SELECT 1 FROM dm_participants WHERE channel_id = c.id AND user_id = ${CLAUDE_ID})
    AND EXISTS (SELECT 1 FROM dm_participants WHERE channel_id = c.id AND user_id = ${userId})`;
  if (ex) return ex.id;
  const cid = id();
  await sql`INSERT INTO channels (id, type, name, owner_id) VALUES (${cid}, 'dm', '', ${CLAUDE_ID})`;
  await sql`INSERT INTO dm_participants VALUES (${cid}, ${CLAUDE_ID}), (${cid}, ${userId})`;
  await refreshRooms(userId);
  emitToUser(userId, "dms:update", {});
  return cid;
}

/** Direktnachricht von Claude an eine Person (Erinnerungen, Erwähnungen). */
export async function notifyUser(userId: string, text: string) {
  const cid = await dmChannel(userId);
  await createMessage({ channelId: cid, authorId: CLAUDE_ID, content: text });
}

/** Ein Durchlauf. `force` ignoriert die Uhrzeit (für Tests). Gibt die Zahl der benachrichtigten Personen zurück. */
export async function runReminders(force = false): Promise<number> {
  if (running) return 0;
  if (!force && hourIn(TZ) < START_HOUR) return 0;
  running = true;
  try {
    const today = todayIn(TZ);
    const tomorrow = addDays(today, 1);
    const due = await sql`SELECT t.id, t.guild_id, t.number, t.title, to_char(t.due_date, 'YYYY-MM-DD') AS due_date, t.assignee_id,
        coalesce(c.prefix, 'NX') AS prefix, g.name AS guild_name,
        EXISTS (SELECT 1 FROM task_deps d JOIN tasks b ON b.id = d.blocked_by WHERE d.task_id = t.id AND b.status IN ${sql(OPEN_STATUSES)}) AS blocked
      FROM tasks t JOIN users u ON u.id = t.assignee_id JOIN guilds g ON g.id = t.guild_id
      JOIN members m ON m.guild_id = t.guild_id AND m.user_id = t.assignee_id
      LEFT JOIN task_counters c ON c.guild_id = t.guild_id
      WHERE t.status IN ${sql(OPEN_STATUSES)} AND t.due_date <= ${tomorrow}::date AND u.is_bot = false
        AND NOT EXISTS (SELECT 1 FROM task_reminders r WHERE r.task_id = t.id AND r.user_id = t.assignee_id AND r.day = ${today}::date)
      ORDER BY t.due_date, t.priority DESC LIMIT 2000`;
    if (!due.length) return 0;
    // gruppiert nach Person + Server
    const groups = new Map<string, typeof due>();
    for (const t of due) {
      const k = `${t.assignee_id}|${t.guild_id}`;
      if (!groups.has(k)) groups.set(k, [] as any);
      groups.get(k)!.push(t);
    }
    let n = 0;
    for (const list of groups.values()) {
      const { assignee_id: uid, guild_id: gid, guild_name } = list[0];
      // erst eintragen (verhindert Doppelversand bei parallelen Läufen)
      const inserted = await sql`INSERT INTO task_reminders (task_id, user_id, day)
        SELECT x, ${uid}, ${today}::date FROM unnest(${list.map((t) => t.id)}::text[]) x ON CONFLICT DO NOTHING RETURNING task_id`;
      const ids = new Set(inserted.map((r) => r.task_id));
      const fresh = list.filter((t) => ids.has(t.id)).map((t) => ({ id: t.id, key: `${t.prefix}-${t.number}`, title: t.title, due_date: t.due_date, blocked: !!list.find((x) => x.id === t.id)?.blocked }));
      // nur Vorschau auf morgen? Dann keine Nachricht (der Eintrag verhindert doppelte Erinnerung heute)
      if (!fresh.some((t) => t.due_date && t.due_date <= today)) continue;
      try {
        const cid = await dmChannel(uid);
        await createMessage({ channelId: cid, authorId: CLAUDE_ID, content: reminderText(fresh, today, guild_name) });
      } catch (e) { console.error("[tasks] Erinnerung als DM fehlgeschlagen", e); }
      emitToUser(uid, "hub:reminder", {
        guildId: gid, module: "tasks", today,
        tasks: fresh.filter((t) => t.due_date && t.due_date <= today).map((t) => ({ ...t, overdue: !!t.due_date && t.due_date < today })),
      });
      const now = fresh.filter((t) => t.due_date && t.due_date <= today);
      void notify(uid, "due", { title: now.length === 1 ? `${now[0].due_date < today ? "Überfällig" : "Heute fällig"}: ${now[0].key} ${now[0].title}` : `${now.length} Aufgaben sind fällig`, body: now.slice(0, 3).map((t) => `${t.key} ${t.title}`).join(" · "), guildId: gid, link: { guildId: gid, hub: "tasks", ...(now.length === 1 ? { taskId: now[0].id } : {}) }, dedupeKey: `tasks-due:${gid}:${today}`, toast: false });
      n++;
    }
    return n;
  } finally {
    running = false;
  }
}

export function startReminders() {
  if (timer || process.env.NODE_ENV === "test" || process.env.VITEST) return;
  const tick = () => runReminders().catch((e) => console.error("[tasks] Erinnerungen", e));
  setTimeout(tick, 20_000).unref();
  timer = setInterval(tick, 5 * 60_000);
  timer.unref();
}
