/** Reine Logik des Aufgaben-Moduls (ohne DB) – unit-getestet in test/work.test.ts. */

export const STATUSES = ["backlog", "todo", "in_progress", "review", "done", "canceled"] as const;
export type TaskStatus = (typeof STATUSES)[number];
export const OPEN_STATUSES: TaskStatus[] = ["backlog", "todo", "in_progress", "review"];
export const CLOSED_STATUSES: TaskStatus[] = ["done", "canceled"];

export const STATUS_LABEL: Record<TaskStatus, string> = {
  backlog: "Backlog", todo: "Zu erledigen", in_progress: "In Arbeit", review: "Prüfung", done: "Erledigt", canceled: "Abgebrochen",
};
export const PRIORITY_LABEL = ["Keine", "Niedrig", "Mittel", "Hoch", "Dringend"] as const;

const norm = (s: string) => s.trim().toLowerCase().replace(/[_\-\s]+/g, " ");

/** Status aus Freitext (deutsch/englisch) → interner Wert, sonst null. */
export function parseStatus(input: unknown): TaskStatus | null {
  if (typeof input !== "string" || !input.trim()) return null;
  const s = norm(input);
  const map: Record<string, TaskStatus> = {
    backlog: "backlog", später: "backlog", irgendwann: "backlog", idee: "backlog",
    todo: "todo", "to do": "todo", offen: "todo", "zu erledigen": "todo", geplant: "todo", neu: "todo",
    "in progress": "in_progress", "in arbeit": "in_progress", "in bearbeitung": "in_progress", läuft: "in_progress", doing: "in_progress", begonnen: "in_progress",
    review: "review", prüfung: "review", "in prüfung": "review", "zur prüfung": "review", freigabe: "review",
    done: "done", erledigt: "done", fertig: "done", abgeschlossen: "done", completed: "done", complete: "done",
    canceled: "canceled", cancelled: "canceled", abgebrochen: "canceled", verworfen: "canceled", storniert: "canceled", "wird nicht gemacht": "canceled",
  };
  return map[s] ?? null;
}

/** Priorität aus Zahl oder Wort → 0..4, sonst null. */
export function parsePriority(input: unknown): number | null {
  if (typeof input === "number" && Number.isInteger(input) && input >= 0 && input <= 4) return input;
  if (typeof input !== "string" || !input.trim()) return null;
  const s = norm(input);
  if (/^[0-4]$/.test(s)) return Number(s);
  const map: Record<string, number> = {
    keine: 0, none: 0, ohne: 0, "no priority": 0,
    niedrig: 1, low: 1, gering: 1,
    mittel: 2, medium: 2, normal: 2,
    hoch: 3, high: 3, wichtig: 3,
    dringend: 4, urgent: 4, sofort: 4, kritisch: 4, asap: 4,
  };
  return map[s] ?? null;
}

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const fromYmd = (s: string) => new Date(`${s}T00:00:00Z`);

/** Heutiges Datum (YYYY-MM-DD) in einer Zeitzone; ungültige Zone → UTC. */
export function todayIn(tz: string | undefined, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return ymd(now);
  }
}
export function isValidTz(tz: string) {
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; }
}
/** Stunde (0–23) in einer Zeitzone. */
export function hourIn(tz: string, now = new Date()): number {
  try { return Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(now)) % 24; } catch { return now.getUTCHours(); }
}

export function addDays(day: string, n: number): string {
  const d = fromYmd(day);
  d.setUTCDate(d.getUTCDate() + n);
  return ymd(d);
}
/** Montag der Woche (ISO), in der `day` liegt. */
export function weekStart(day: string): string {
  const d = fromYmd(day);
  const wd = (d.getUTCDay() + 6) % 7; // 0 = Montag
  return addDays(day, -wd);
}

const WEEKDAYS: Record<string, number> = { montag: 0, dienstag: 1, mittwoch: 2, donnerstag: 3, freitag: 4, samstag: 5, sonntag: 6, monday: 0, tuesday: 1, wednesday: 2, thursday: 3, friday: 4, saturday: 5, sunday: 6 };

/**
 * Fälligkeit aus Freitext: „2026-12-24“, „24.12.2026“, „24.12.“, „heute“, „morgen“, „übermorgen“,
 * „+3“ / „in 3 Tagen“, „nächste Woche“, Wochentag („Freitag“ = nächster Freitag, heute ausgeschlossen).
 * Leer/„keine“ → null (= entfernen). Unbekannt → undefined.
 */
export function parseDueDate(input: unknown, today: string): string | null | undefined {
  if (input === null) return null;
  if (typeof input !== "string") return undefined;
  const s = input.trim().toLowerCase();
  if (!s || s === "keine" || s === "none" || s === "ohne") return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})?$/);
  if (m) {
    let y = m[3] ? +m[3] : +today.slice(0, 4);
    if (y < 100) y += 2000;
    let out = valid(y, +m[2], +m[1]);
    if (out && !m[3] && out < today) out = valid(y + 1, +m[2], +m[1]);
    return out;
  }
  if (s === "heute" || s === "today") return today;
  if (s === "morgen" || s === "tomorrow") return addDays(today, 1);
  if (s === "übermorgen") return addDays(today, 2);
  m = s.match(/^(?:\+|in\s+)(\d{1,3})(?:\s*(?:tagen|tage|tag|days?|d))?$/);
  if (m) return addDays(today, +m[1]);
  m = s.match(/^in\s+(\d{1,2})\s+wochen?$/);
  if (m) return addDays(today, 7 * +m[1]);
  if (s === "nächste woche" || s === "next week") return addDays(weekStart(today), 7);
  if (s === "ende der woche" || s === "end of week") return addDays(weekStart(today), 4);
  const wd = WEEKDAYS[s.replace(/^(nächsten?|kommenden?|am)\s+/, "")];
  if (wd !== undefined) {
    const cur = (fromYmd(today).getUTCDay() + 6) % 7;
    let diff = (wd - cur + 7) % 7;
    if (diff === 0) diff = 7;
    return addDays(today, diff);
  }
  return undefined;
}
function valid(y: number, mo: number, d: number): string | undefined {
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return undefined;
  return ymd(dt);
}

/** Fälligkeits-Einordnung für Anzeige/Erinnerungen. */
export function dueState(due: string | null | undefined, today: string): "none" | "overdue" | "today" | "soon" | "later" {
  if (!due) return "none";
  if (due < today) return "overdue";
  if (due === today) return "today";
  if (due <= addDays(today, 3)) return "soon";
  return "later";
}

/** Position zwischen zwei Nachbarn (Float-Sortierung). */
export function positionBetween(before: number | null | undefined, after: number | null | undefined): number {
  const b = before ?? null, a = after ?? null;
  if (b === null && a === null) return 0;
  if (b === null) return (a as number) - 1024;
  if (a === null) return b + 1024;
  return (b + a) / 2;
}

/** Kürzel-Präfix aus dem Servernamen („Nexus Studio“ → „NS“, „Agentur“ → „AGE“). */
export function keyPrefix(name: string | null | undefined): string {
  const words = String(name ?? "").normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => /\p{L}/u.test(w));
  const letters = (w: string) => w.replace(/[^A-Za-z]/g, "");
  let p = words.length >= 2 ? words.slice(0, 3).map((w) => letters(w)[0] ?? "").join("") : letters(words[0] ?? "").slice(0, 3);
  p = p.toUpperCase();
  return p.length >= 2 ? p : "NX";
}

/** Erkennt ein Kürzel wie „NX-12“, „#12“ oder „12“ → Nummer. */
export function parseTaskRef(ref: string): number | null {
  const m = String(ref).trim().match(/^(?:[A-Za-z]{1,6}-|#)?(\d{1,7})$/);
  return m ? Number(m[1]) : null;
}

export const TRACKED_FIELDS = ["title", "description", "status", "priority", "assignee_id", "due_date", "start_date", "estimate_minutes", "labels", "project_id", "parent_id"] as const;
export type TrackedField = (typeof TRACKED_FIELDS)[number];

/** Welche Felder ändern sich wirklich? (für den Verlauf) */
export function diffTask(old: Record<string, any>, patch: Record<string, any>): { field: TrackedField; from: any; to: any }[] {
  const out: { field: TrackedField; from: any; to: any }[] = [];
  for (const f of TRACKED_FIELDS) {
    if (!(f in patch) || patch[f] === undefined) continue;
    const a = old[f] ?? null, b = patch[f] ?? null;
    const same = Array.isArray(a) || Array.isArray(b) ? JSON.stringify([...(a ?? [])].sort()) === JSON.stringify([...(b ?? [])].sort()) : a === b;
    if (!same) out.push({ field: f, from: f === "description" ? null : a, to: f === "description" ? null : b });
  }
  return out;
}

/** Labels säubern: trimmen, Duplikate (ohne Groß/Klein) entfernen, max. 12 à 32 Zeichen. */
export function cleanLabels(labels: unknown): string[] {
  if (!Array.isArray(labels)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const l of labels) {
    const s = String(l ?? "").trim().replace(/\s+/g, " ").slice(0, 32);
    if (!s || seen.has(s.toLowerCase())) continue;
    seen.add(s.toLowerCase());
    out.push(s);
    if (out.length >= 12) break;
  }
  return out;
}

/** Text der täglichen Erinnerung (überfällig, heute, Vorschau auf morgen). */
export function reminderText(tasks: { key: string; title: string; due_date: string | null; blocked?: boolean }[], today: string, guildName: string): string {
  const overdue = tasks.filter((t) => t.due_date && t.due_date < today);
  const dueToday = tasks.filter((t) => t.due_date === today);
  const soon = tasks.filter((t) => t.due_date && t.due_date > today);
  const fmt = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;
  const parts: string[] = [];
  const head = [dueToday.length && `${dueToday.length} heute fällig`, overdue.length && `${overdue.length} überfällig`, soon.length && `${soon.length} morgen`].filter(Boolean).join(", ");
  parts.push(`⏰ **Erinnerung aus ${guildName}:** ${head}.`);
  const line = (t: (typeof tasks)[number], extra = "") => `• \`${t.key}\` ${t.title}${extra}${t.blocked ? " – 🔒 blockiert" : ""}`;
  const shown = [...overdue, ...dueToday, ...soon].slice(0, 12);
  for (const t of shown) {
    parts.push(line(t, t.due_date && t.due_date < today ? ` – fällig seit ${fmt(t.due_date)}` : t.due_date && t.due_date > today ? " – morgen" : ""));
  }
  if (tasks.length > shown.length) parts.push(`… und ${tasks.length - shown.length} weitere.`);
  return parts.join("\n");
}
