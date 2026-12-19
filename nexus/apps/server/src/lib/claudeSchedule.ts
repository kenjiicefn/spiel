/**
 * Geplante Claude-Aufgaben („jeden Montag 9 Uhr …“). Jede Aufgabe läuft ausschließlich mit dem Abo der Person,
 * die sie angelegt hat – nie mit dem Token einer anderen Person. Fehlt das Abo oder die Berechtigung, wird übersprungen.
 */
import { z } from "zod";
import { sql } from "./db.js";
import { channelPerms } from "./access.js";
import { P, has } from "./perms.js";
import { hasAbo, enqueueAbo } from "./claudeAbo.js";
import { createMessage } from "./messages.js";
import { CLAUDE_ID } from "./claudeUser.js";

export const validTz = (tz: string) => { try { new Intl.DateTimeFormat("de-DE", { timeZone: tz }); return true; } catch { return false; } };

export const scheduleInput = z.object({
  name: z.string().trim().min(1).max(80),
  channelId: z.string().max(40),
  prompt: z.string().trim().min(1).max(4000),
  days: z.array(z.number().int().min(1).max(7)).min(1).max(7).transform((d) => [...new Set(d)].sort()),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Uhrzeit als HH:MM"),
  tz: z.string().max(60).refine(validTz, "Unbekannte Zeitzone").default("Europe/Berlin"),
  enabled: z.boolean().default(true),
});

const WD: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
/** ISO-Wochentag (1 = Montag) und "HH:MM" in der Zeitzone. */
export function localParts(d: Date, tz: string): { day: number; hm: string } {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { day: WD[get("weekday")] ?? 1, hm: `${get("hour")}:${get("minute")}` };
}

export interface Schedule { id: string; days: number[]; time: string; tz: string; enabled: boolean; last_run_at: string | Date | null }

/** Ist die Aufgabe in dieser Minute fällig (und in dieser Minute noch nicht gelaufen)? */
export function isDue(s: Schedule, now: Date): boolean {
  if (!s.enabled) return false;
  const p = localParts(now, s.tz);
  if (p.hm !== s.time || !s.days.includes(p.day)) return false;
  const minuteStart = now.getTime() - (now.getTime() % 60_000);
  return !s.last_run_at || new Date(s.last_run_at).getTime() < minuteStart;
}

/** Nächster Lauf (auf die Minute genau) in den nächsten 8 Tagen – für die Anzeige. */
export function nextRun(s: Pick<Schedule, "days" | "time" | "tz">, from = new Date()): Date | null {
  const start = from.getTime() - (from.getTime() % 60_000) + 60_000;
  for (let i = 0; i < 8 * 24 * 60; i++) {
    const d = new Date(start + i * 60_000);
    const p = localParts(d, s.tz);
    if (p.hm === s.time && s.days.includes(p.day)) return d;
  }
  return null;
}

async function note(channelId: string, content: string) {
  await createMessage({ channelId, authorId: CLAUDE_ID, content, kind: "system" }).catch(() => {});
}

/** Führt eine Aufgabe aus – mit dem Abo des Besitzers. Gibt zurück, ob sie gestartet wurde. */
export async function runSchedule(s: any, how = "Zeitplan"): Promise<{ ok: boolean; reason?: string }> {
  const fail = async (reason: string, user: string) => {
    await sql`UPDATE claude_schedules SET last_status = 'skipped', last_error = ${reason} WHERE id = ${s.id}`;
    await note(s.channel_id, `⏰ Geplante Aufgabe **${s.name}** wurde übersprungen: ${user}`);
    return { ok: false, reason };
  };
  try {
    const [g] = await sql`SELECT claude_enabled FROM guilds WHERE id = ${s.guild_id}`;
    if (!g?.claude_enabled) return fail("Claude ist auf diesem Server ausgeschaltet", "Claude ist auf diesem Server ausgeschaltet.");
    const { perms } = await channelPerms(s.owner_id, s.channel_id).catch(() => ({ perms: 0 }));
    if (!has(perms, P.VIEW_CHANNEL) || !has(perms, P.SEND_MESSAGES) || !has(perms, P.USE_CLAUDE)) return fail("Der Besitzer hat keine Berechtigung mehr", "Die Person, die sie angelegt hat, darf Claude hier nicht mehr nutzen.");
    if (!(await hasAbo(s.owner_id))) return fail("Das Claude-Abo des Besitzers ist nicht verbunden", "Das Claude-Abo der Person, die sie angelegt hat, ist nicht verbunden. Es wird nie ein fremdes Abo verwendet.");
    const [u] = await sql`SELECT display_name FROM users WHERE id = ${s.owner_id}`;
    await sql`UPDATE claude_schedules SET last_status = 'started', last_error = NULL WHERE id = ${s.id}`;
    await note(s.channel_id, `⏰ Geplante Aufgabe **${s.name}** läuft (angelegt von ${u?.display_name ?? "?"}, über deren Claude-Abo).`);
    await enqueueAbo({ channelId: s.channel_id, userId: s.owner_id, guildId: s.guild_id, instruction: `${s.prompt}\n\nAuslöser: ${how} „${s.name}“` });
    return { ok: true };
  } catch (e) {
    await sql`UPDATE claude_schedules SET last_status = 'error', last_error = ${(e as Error).message.slice(0, 300)} WHERE id = ${s.id}`.catch(() => {});
    return { ok: false, reason: (e as Error).message };
  }
}

/** Einmal pro Minute fällige Aufgaben starten. Jede wird atomar „beansprucht“, damit sie nie doppelt läuft. */
export async function scheduleTick(now = new Date()) {
  const rows = await sql`SELECT * FROM claude_schedules WHERE enabled` as any[];
  for (const s of rows) {
    if (!isDue(s, now)) continue;
    const minuteStart = new Date(now.getTime() - (now.getTime() % 60_000));
    const claimed = await sql`UPDATE claude_schedules SET last_run_at = ${now} WHERE id = ${s.id} AND (last_run_at IS NULL OR last_run_at < ${minuteStart}) RETURNING id`;
    if (claimed.length) runSchedule(s).catch(() => {});
  }
}

let timer: NodeJS.Timeout | null = null;
export function startScheduleTicker() {
  if (timer) return;
  timer = setInterval(() => scheduleTick().catch(() => {}), 30_000);
  timer.unref();
}
export function stopScheduleTicker() { if (timer) clearInterval(timer); timer = null; }
