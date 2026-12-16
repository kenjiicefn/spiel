// Gemeinsame Typen, Formate, Vorlagen und Hilfen der Berichte.
import { t, fmtNumber, fmtCurrency, fmtDate } from "../../i18n";
import { api } from "../../api";

export type Unit = "cents" | "count" | "minutes";
export type Shape = "series" | "breakdown" | "scalar";
export type Kind = "number" | "line" | "bar" | "pie" | "table";
export type Preset = "today" | "7d" | "30d" | "90d" | "this_week" | "last_week" | "this_month" | "last_month" | "this_quarter" | "last_quarter" | "this_year" | "last_year" | "custom";
export interface MetricInfo { id: string; group: string; groupLabel: string; unit: Unit; shape: Shape; snapshot?: boolean; goodWhen?: "up" | "down"; kinds: Kind[] }
export interface Tile { id: string; metric: string; kind: Kind; title?: string; w: 1 | 2 | 3 }
export interface Row { key: string; label: string; value: number; extra?: number }
export interface Point { key: string; value: number }
export interface MetricResult {
  metric: string; unit: Unit; shape: Shape; snapshot: boolean; total: number; previous: number | null; change: number | null;
  series?: Point[]; previousSeries?: Point[]; rows?: Row[]; truncated?: boolean; scope?: "all" | "own" | "visible";
}
export type Cell = MetricResult | { metric: string; denied: true } | { metric: string; error: string };
export interface RangeInfo { from: string; to: string; prev: { from: string; to: string }; grain: "day" | "week" | "month"; days: number; preset: Preset }
export interface Dashboard { id: string; name: string; description: string; tiles: Tile[]; range_preset: Preset; visibility: "private" | "shared"; shared_role_ids: string[]; owner: { id: string; name: string } | null; mine: boolean; editable: boolean; updated_at: string }
export interface Schedule { id: string; dashboard_id: string; dashboard_name: string; frequency: "weekly" | "monthly"; weekday: number; day_of_month: number; hour: number; range_preset: Preset; target: "notification" | "channel"; channel_id: string | null; channel_name: string | null; active: boolean; next_run_at: string; last_run_at: string | null; last_error: string | null; created_by: string }

export const isResult = (c: Cell | undefined): c is MetricResult => !!c && "total" in c;

export const PRESETS: Preset[] = ["today", "7d", "30d", "90d", "this_week", "last_week", "this_month", "last_month", "this_quarter", "last_quarter", "this_year", "last_year", "custom"];
export const presetLabel = (p: Preset) => t(`reports.p_${p}`);
export const metricLabel = (id: string) => t(`reports.m_${id}`);
export const metricHint = (id: string) => t(`reports.d_${id}`);
export const kindLabel = (k: Kind) => t(`reports.k_${k}`);

// ------------------------------------------------------------------ Formate
export function fmtMinutes(min: number) {
  const h = Math.floor(min / 60), r = Math.round(min % 60);
  return h ? (r ? `${fmtNumber(h)} h ${r} min` : `${fmtNumber(h)} h`) : `${r} min`;
}
export function fmtVal(unit: Unit, v: number): string {
  if (unit === "cents") return fmtCurrency(v, "EUR");
  if (unit === "minutes") return fmtMinutes(v);
  return fmtNumber(v);
}
/** Kurz für Achsen: 1,2 Tsd. € / 3 h */
export function fmtAxis(unit: Unit, v: number): string {
  if (unit === "cents") return new Intl.NumberFormat(undefined, { style: "currency", currency: "EUR", notation: "compact", maximumFractionDigits: 1 }).format(v / 100);
  if (unit === "minutes") return v >= 60 ? `${fmtNumber(Math.round((v / 60) * 10) / 10)} h` : `${Math.round(v)} min`;
  return new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(v);
}
export function fmtPct(p: number) { return `${p > 0 ? "+" : p < 0 ? "−" : ""}${fmtNumber(Math.abs(Math.round(p * 10) / 10))} %`; }
const d = (iso: string) => new Date(iso + "T12:00:00");
export function fmtBucket(key: string, grain: "day" | "week" | "month", long = false) {
  if (grain === "month") return fmtDate(d(key), long ? { month: "long", year: "numeric" } : { month: "short", year: "2-digit" });
  if (grain === "week") return long ? t("reports.week_of", { date: fmtDate(d(key), { dateStyle: "medium" }) }) : fmtDate(d(key), { day: "2-digit", month: "2-digit" });
  return fmtDate(d(key), long ? { weekday: "short", day: "2-digit", month: "short", year: "numeric" } : { day: "2-digit", month: "2-digit" });
}
export const fmtSpan = (r: { from: string; to: string }) => (r.from === r.to ? fmtDate(d(r.from)) : `${fmtDate(d(r.from))} – ${fmtDate(d(r.to))}`);
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
export const weekdayName = (wd: number) => fmtDate(new Date(Date.UTC(2024, 0, 7 + wd, 12)), { weekday: "long", timeZone: "UTC" });

// ------------------------------------------------------------------ CSV (Browser-Download)
export function downloadText(filename: string, text: string, mime = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export async function exportCsv(gid: string, metrics: string[], range: { preset: Preset; from?: string; to?: string }) {
  const r = await api<{ filename: string; csv: string }>(`/guilds/${gid}/reports/export`, { body: { metrics, ...range } });
  downloadText(r.filename, r.csv);
}

// ------------------------------------------------------------------ Vorlagen
let n = 0;
const tile = (metric: string, kind: Kind, w: 1 | 2 | 3 = kind === "number" ? 1 : 2, title?: string): Tile => ({ id: `t${Date.now().toString(36)}${(n++).toString(36)}`, metric, kind, w, ...(title ? { title } : {}) });
export interface Template { id: string; name: string; description: string; preset: Preset; tiles: () => Tile[] }
export const TEMPLATES: Template[] = [
  { id: "business", name: t("reports.tpl_business"), description: t("reports.tpl_business_d"), preset: "30d",
    tiles: () => [tile("revenue", "number"), tile("outstanding_by_customer", "number"), tile("pipeline_weighted", "number"), tile("deals_won_value", "number"),
      tile("revenue", "line", 3), tile("pipeline_by_stage", "bar"), tile("outstanding_by_customer", "table"), tile("revenue_by_customer", "pie")] },
  { id: "team", name: t("reports.tpl_team"), description: t("reports.tpl_team_d"), preset: "30d",
    tiles: () => [tile("tasks_done", "number"), tile("tasks_created", "number"), tile("tasks_overdue_by_assignee", "number"), tile("chat_messages", "number"),
      tile("tasks_done", "bar", 3), tile("tasks_done_by_assignee", "pie"), tile("tasks_overdue_by_assignee", "table"), tile("chat_by_channel", "bar")] },
  { id: "time", name: t("reports.tpl_time"), description: t("reports.tpl_time_d"), preset: "this_month",
    tiles: () => [tile("time_minutes", "number"), tile("time_minutes", "line", 2), tile("time_by_customer", "pie"), tile("time_by_project", "bar"), tile("time_by_user", "table")] },
  { id: "marketing", name: t("reports.tpl_marketing"), description: t("reports.tpl_marketing_d"), preset: "90d",
    tiles: () => [tile("social_published", "number"), tile("social_published", "bar", 2), tile("social_by_platform", "pie"), tile("chat_messages", "line", 3)] },
];

/** Schmale Breiten-Hilfe: Anteil in % */
export const share = (v: number, total: number) => (total > 0 ? Math.round((v / total) * 1000) / 10 : 0);
