/** Reine Logik für Ziele & Meilensteine (ohne Datenbank, gut testbar): Fortschritt, Tempo, Zeiträume, Umsatz-Hochrechnung, Eingabe-Prüfung. */
import { z } from "zod";
import { addDays, diffDays, isDateStr } from "../reports/logic.js";
import { weekStart as mondayOf } from "../work/logic.js";
import { KR_METRIC_BY_ID } from "./metrics.js";

export { addDays, diffDays, isDateStr };
export const TZ = "Europe/Berlin";
export const MAX_GOAL_DAYS = 800;               // gleiche Obergrenze wie die Berichte (Zeitraum-Abfrage)
export const MAX_KRS = 12;

// ------------------------------------------------------------------ Fortschritt
/** Anteil des Weges von Start- zum Zielwert (0 = nichts, 1 = Ziel erreicht; kann über 1 liegen, nie unter 0). Funktioniert auch für fallende Ziele (Ziel < Start). */
export function krFraction(start: number, target: number, current: number): number {
  if (![start, target, current].every(Number.isFinite)) return 0;
  if (target === start) return current >= target ? 1 : 0;
  return Math.max(0, (current - start) / (target - start));
}
/** Fortschritt eines Ziels: Mittel der auf 100 % gedeckelten Key Results; null ohne Key Results. */
export function goalProgress(fractions: number[]): number | null {
  if (!fractions.length) return null;
  return fractions.reduce((a, f) => a + Math.min(1, f), 0) / fractions.length;
}
/** Wie viel vom Zeitraum ist vorbei (0–1), heute mitgezählt. */
export function elapsedFraction(start: string, end: string, today: string): number {
  if (today < start) return 0;
  const total = diffDays(start, end) + 1;
  return Math.min(1, (diffDays(start, today) + 1) / total);
}
export type Pace = "not_started" | "on_track" | "behind" | "achieved" | "missed" | "no_krs";
/** Ehrliche Einordnung: erreicht, im Plan (Fortschritt ≥ vergangene Zeit − 10 Punkte), hinterher, verpasst (Zeitraum vorbei). Keine Vorhersage. */
export function paceOf(progress: number | null, start: string, end: string, today: string): Pace {
  if (progress == null) return "no_krs";
  if (progress >= 1) return "achieved";
  if (today > end) return "missed";
  if (today < start) return "not_started";
  return progress >= elapsedFraction(start, end, today) - 0.1 ? "on_track" : "behind";
}

// ------------------------------------------------------------------ Meilensteine
export type MilestoneState = "done" | "overdue" | "soon" | "later";
export function milestoneState(status: string, due: string, today: string): MilestoneState {
  if (status === "done") return "done";
  if (due < today) return "overdue";
  return diffDays(today, due) <= 7 ? "soon" : "later";
}

// ------------------------------------------------------------------ Umsatz-Zeiträume
export type RevKind = "month" | "quarter";
export const quarterStart = (day: string) => { const m = Number(day.slice(5, 7)); const qm = Math.floor((m - 1) / 3) * 3 + 1; return `${day.slice(0, 4)}-${String(qm).padStart(2, "0")}-01`; };
export const monthStart = (day: string) => day.slice(0, 8) + "01";
export const periodStart = (kind: RevKind, day: string) => (kind === "month" ? monthStart(day) : quarterStart(day));
export function addMonths(first: string, n: number): string {
  const y = Number(first.slice(0, 4)), m = Number(first.slice(5, 7)) - 1 + n;
  const yy = y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12;
  return `${yy}-${String(mm + 1).padStart(2, "0")}-01`;
}
export const periodEnd = (kind: RevKind, start: string) => addDays(addMonths(start, kind === "month" ? 1 : 3), -1);
export const stepPeriod = (kind: RevKind, start: string, dir: -1 | 1) => addMonths(start, (kind === "month" ? 1 : 3) * dir);
export const isPeriodStart = (kind: RevKind, s: string) => isDateStr(s) && periodStart(kind, s) === s;

/** Mindestens so viele Tage müssen vergangen sein, bevor eine Hochrechnung gezeigt wird – davor wäre sie Zufall. */
export const MIN_PROJECTION_DAYS = 7;
export interface RevenueMath {
  total_days: number; elapsed_days: number; remaining_days: number; state: "future" | "running" | "past";
  projection_cents: number | null; projection_note: "ok" | "too_early" | "period_over" | "not_started";
  needed_per_day_cents: number | null; gap_cents: number | null; fraction: number | null;
}
/** Ist, Ziel und lineare Hochrechnung („wenn es im bisherigen Tempo weitergeht“). Keine Prognose: nur Dreisatz auf die vergangenen Tage. */
export function revenueMath(o: { start: string; end: string; today: string; actualCents: number; targetCents: number | null }): RevenueMath {
  const total = diffDays(o.start, o.end) + 1;
  const state = o.today < o.start ? "future" : o.today > o.end ? "past" : "running";
  const elapsed = state === "future" ? 0 : state === "past" ? total : diffDays(o.start, o.today) + 1;
  const remaining = total - elapsed;
  let projection: number | null = null, note: RevenueMath["projection_note"] = "ok";
  if (state === "future") note = "not_started";
  else if (state === "past") { projection = o.actualCents; note = "period_over"; }
  else if (elapsed < MIN_PROJECTION_DAYS) note = "too_early";
  else projection = Math.round((o.actualCents / elapsed) * total);
  const t = o.targetCents;
  return {
    total_days: total, elapsed_days: elapsed, remaining_days: remaining, state, projection_cents: projection, projection_note: note,
    needed_per_day_cents: t != null && remaining > 0 && state === "running" ? Math.max(0, Math.ceil((t - o.actualCents) / remaining)) : null,
    gap_cents: t != null ? t - o.actualCents : null,
    fraction: t != null && t > 0 ? o.actualCents / t : null,
  };
}
/** Tageswerte → laufende Summe (nur bis `upTo`, damit die Linie nicht in die Zukunft läuft). */
export function cumulative(days: { day: string; cents: number }[], upTo: string): { day: string; cents: number; cum: number }[] {
  let run = 0;
  return days.filter((d) => d.day <= upTo).map((d) => { run += d.cents; return { ...d, cum: run }; });
}

// ------------------------------------------------------------------ Eingaben
const bound = z.number().finite().min(-1e12).max(1e12);
const date = z.string().refine(isDateStr, "Datum im Format JJJJ-MM-TT");
const text = (n: number) => z.string().trim().max(n);
const id = z.string().trim().min(1).max(64);

export const krInput = z.object({
  id: id.optional(),
  title: text(160).min(1, "Titel fehlt"),
  unit: z.enum(["count", "cents", "percent", "custom"]).default("count"),
  unit_label: text(24).default(""),
  start_value: bound.default(0),
  target_value: bound,
  current_value: bound.optional(),
  source: z.string().max(40).nullable().optional(),
});
export type KrInput = z.infer<typeof krInput>;

/** Prüft/normalisiert ein Key Result: bekannte Kennzahl → Einheit kommt aus dem Katalog; Start- und Zielwert dürfen nicht gleich sein. */
export function normalizeKr(k: KrInput): KrInput & { source: string | null } {
  const source = k.source ? k.source : null;
  if (source) {
    const m = KR_METRIC_BY_ID.get(source);
    if (!m) throw new RangeError("Unbekannte Kennzahl für das Key Result");
    k = { ...k, unit: m.unit, unit_label: "" };
  }
  if (k.unit !== "custom") k = { ...k, unit_label: "" };
  if (k.target_value === k.start_value) throw new RangeError("Startwert und Zielwert dürfen nicht gleich sein");
  return { ...k, source };
}

export const goalInput = z.object({
  title: text(160).min(1, "Titel fehlt"),
  description: text(4000).default(""),
  period_start: date,
  period_end: date,
  status: z.enum(["active", "achieved", "dropped"]).default("active"),
  owner_ids: z.array(id).max(10).default([]),
  key_results: z.array(krInput).max(MAX_KRS).optional(),
});
export const goalPatch = z.object({
  title: text(160).min(1, "Titel fehlt").optional(), description: text(4000).optional(), period_start: date.optional(), period_end: date.optional(),
  status: z.enum(["active", "achieved", "dropped"]).optional(), owner_ids: z.array(id).max(10).optional(), key_results: z.array(krInput).max(MAX_KRS).optional(),
});
export function checkPeriod(start: string, end: string) {
  if (end < start) throw new RangeError("Das Ende liegt vor dem Beginn");
  if (diffDays(start, end) + 1 > MAX_GOAL_DAYS) throw new RangeError(`Zeitraum zu lang (höchstens ${MAX_GOAL_DAYS} Tage)`);
}

export const milestoneInput = z.object({
  title: text(160).min(1, "Titel fehlt"),
  description: text(4000).default(""),
  due_date: date,
  status: z.enum(["open", "in_progress", "done"]).default("open"),
  goal_id: id.nullable().optional(),
  task_ids: z.array(id).max(60).optional(),
});
export const milestonePatch = z.object({
  title: text(160).min(1, "Titel fehlt").optional(), description: text(4000).optional(), due_date: date.optional(),
  status: z.enum(["open", "in_progress", "done"]).optional(), goal_id: id.nullable().optional(), task_ids: z.array(id).max(60).optional(),
});

export const checkinInput = z.object({
  week_start: date.optional(),
  went_well: text(3000).default(""),
  stuck: text(3000).default(""),
  focus: text(3000).default(""),
}).refine((v) => v.went_well || v.stuck || v.focus, "Bitte schreib mindestens eine Zeile");

export const revenueTargetInput = z.object({
  kind: z.enum(["month", "quarter"]),
  start: date,
  target_cents: z.number().int().min(0).max(1e13).nullable(),
});

/** Montag der Woche eines Tages (ISO). */
export const weekOf = (day: string) => mondayOf(day);
/** Check-ins sind für die laufende und die letzten 8 Wochen möglich (nicht für die Zukunft). */
export function checkWeek(week: string, today: string): void {
  if (!isDateStr(week) || mondayOf(week) !== week) throw new RangeError("Die Woche muss ein Montag sein");
  const cur = mondayOf(today);
  if (week > cur) throw new RangeError("Check-ins für kommende Wochen gibt es nicht");
  if (week < addDays(cur, -8 * 7)) throw new RangeError("Diese Woche ist zu lange her");
}

const dmy = (d: string) => d.split("-").reverse().join(".");
/** „14.12.2026 – 20.12.2026“ für die Woche, die an `week` (Montag) beginnt. */
export const fmtWeekDe = (week: string) => `${dmy(week)} – ${dmy(addDays(week, 6))}`;
