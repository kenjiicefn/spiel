// Gemeinsame Typen, Formate und Hilfen des Moduls „Ziele & Meilensteine“.
import { t, fmtCurrency, fmtDate, fmtNumber } from "../../i18n";

export const COLOR = "#f5a524";

export type Pace = "not_started" | "on_track" | "behind" | "achieved" | "missed" | "no_krs" | "dropped";
export type Unit = "count" | "cents" | "percent" | "custom";
export interface Person { id: string; name: string; avatar_url?: string | null }
export interface KeyResult {
  id: string; title: string; unit: Unit; unit_label: string; start_value: number; target_value: number; value: number; source: string | null;
  auto: boolean; mode: "period" | "snapshot" | null; source_label: string | null; fraction: number; error?: string;
}
export interface Goal {
  id: string; title: string; description: string; period_start: string; period_end: string; status: "active" | "achieved" | "dropped";
  owners: Person[]; key_results: KeyResult[]; progress: number | null; elapsed: number; pace: Pace; milestones: { total: number; done: number };
}
export interface MetricInfo { id: string; label: string; description: string; unit: "count" | "cents"; mode: "period" | "snapshot"; group: "finance" | "crm" | "tasks" }
export interface MsTask { id: string; key: string; title: string; status: string; due_date: string | null; assignee_name: string | null }
export interface Milestone {
  id: string; goal_id: string | null; goal_title: string | null; title: string; description: string; due_date: string; status: "open" | "in_progress" | "done";
  completed_at: string | null; state: "done" | "overdue" | "soon" | "later"; tasks: MsTask[]; tasks_done: number;
}
export interface RevMath {
  total_days: number; elapsed_days: number; remaining_days: number; state: "future" | "running" | "past"; projection_cents: number | null;
  projection_note: "ok" | "too_early" | "period_over" | "not_started"; needed_per_day_cents: number | null; gap_cents: number | null; fraction: number | null;
}
export interface Revenue {
  kind: "month" | "quarter"; start: string; end: string; today: string; prev_start: string; next_start: string; current_start: string;
  target_cents: number | null; target_source: "own" | "months" | null; actual_cents: number; math: RevMath; daily: { day: string; cents: number; cum: number }[];
  months: { start: string; end: string; target_cents: number | null; actual_cents: number; math: RevMath }[]; method: string;
}
export interface CheckinItem { id: string; user: Person; went_well: string; stuck: string; focus: string; updated_at: string; mine: boolean }
export interface Week {
  week_start: string; week_end: string; prev_week: string; next_week: string | null; is_current: boolean; current_week: string;
  items: CheckinItem[]; missing: Person[]; summary: { text: string; at: string; by: string | null } | null;
}

export const day = (iso: string) => new Date(iso + "T12:00:00");
export const fmtDay = (iso: string, o: Intl.DateTimeFormatOptions = { dateStyle: "medium" }) => fmtDate(day(iso), o);
export const fmtPeriod = (a: string, b: string) => `${fmtDay(a)} – ${fmtDay(b)}`;
export const pct = (f: number | null | undefined) => (f == null ? "–" : `${fmtNumber(Math.round(f * 100))} %`);

/** Wert eines Key Results mit Einheit. */
export function fmtKr(k: Pick<KeyResult, "unit" | "unit_label">, v: number): string {
  if (k.unit === "cents") return fmtCurrency(v, "EUR");
  if (k.unit === "percent") return `${fmtNumber(v, { maximumFractionDigits: 1 })} %`;
  const n = fmtNumber(v, { maximumFractionDigits: 2 });
  return k.unit === "custom" && k.unit_label ? `${n} ${k.unit_label}` : n;
}
/** Euro-Eingabe („1.234,50“ oder „1234.5“) → Zahl; leer/ungültig → null. */
export function parseNum(s: string): number | null {
  const x = s.trim().replace(/\s/g, "");
  if (!x) return null;
  const norm = /,/.test(x) ? x.replace(/\./g, "").replace(",", ".") : x;
  const n = Number(norm);
  return Number.isFinite(n) ? n : null;
}
/** Anzeigewert für ein Eingabefeld (Cent → Euro). */
export const toInput = (unit: Unit, v: number) => String(unit === "cents" ? Math.round(v) / 100 : v).replace(".", ",");
export const fromInput = (unit: Unit, s: string): number | null => { const n = parseNum(s); return n == null ? null : unit === "cents" ? Math.round(n * 100) : n; };

export const PACE_LABEL: Record<Pace, () => string> = {
  not_started: () => t("goals.pace_not_started"), on_track: () => t("goals.pace_on_track"), behind: () => t("goals.pace_behind"), achieved: () => t("goals.pace_achieved"),
  missed: () => t("goals.pace_missed"), no_krs: () => t("goals.pace_no_krs"), dropped: () => t("goals.pace_dropped"),
};
export const PACE_TONE: Record<Pace, "neutral" | "ok" | "info" | "warn" | "danger"> = { not_started: "neutral", on_track: "info", behind: "warn", achieved: "ok", missed: "danger", no_krs: "neutral", dropped: "neutral" };

export const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function quarterRange(offset = 0): { start: string; end: string } {
  const n = new Date(); const q = Math.floor(n.getMonth() / 3) + offset;
  const y = n.getFullYear() + Math.floor(q / 4), qq = ((q % 4) + 4) % 4;
  return { start: isoDate(new Date(y, qq * 3, 1)), end: isoDate(new Date(y, qq * 3 + 3, 0)) };
}
export const yearRange = () => ({ start: `${new Date().getFullYear()}-01-01`, end: `${new Date().getFullYear()}-12-31` });
