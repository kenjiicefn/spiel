/** Reine Logik der Berichte (ohne Datenbank): Kennzahlen-Katalog, Zeiträume, Zeitraster, Kachel-Prüfung, Versandplan, Texte, CSV. */
import { wallClock, zonedToUtc } from "../calendar/logic.js";

export const TZ = "Europe/Berlin";

// ------------------------------------------------------------------ Katalog
export type Unit = "cents" | "count" | "minutes";
export type Shape = "series" | "breakdown" | "scalar";
export type Group = "finance" | "crm" | "tasks" | "time" | "social" | "chat";
export interface MetricDef {
  id: string; group: Group; label: string; description: string; unit: Unit; shape: Shape;
  /** Momentaufnahme (offene Posten, Pipeline …): kein Vergleich zur Vorperiode */
  snapshot?: boolean;
  /** Welche Richtung ist gut (für die Färbung des Vergleichs) */
  goodWhen?: "up" | "down";
}
const m = (id: string, group: Group, label: string, description: string, unit: Unit, shape: Shape, o: Partial<MetricDef> = {}): MetricDef => ({ id, group, label, description, unit, shape, ...o });

export const METRICS: MetricDef[] = [
  m("revenue", "finance", "Umsatz", "Bezahlte Rechnungen (netto) nach Zahlungsdatum", "cents", "series"),
  m("revenue_by_customer", "finance", "Umsatz je Kunde", "Bezahlte Rechnungen (netto) je Kunde im Zeitraum", "cents", "breakdown"),
  m("outstanding_by_customer", "finance", "Offene Posten je Kunde", "Noch nicht bezahlte, versendete Rechnungen (brutto)", "cents", "breakdown", { snapshot: true, goodWhen: "down" }),
  m("overdue_by_customer", "finance", "Überfällige Rechnungen je Kunde", "Versendete Rechnungen nach Fälligkeit (brutto)", "cents", "breakdown", { snapshot: true, goodWhen: "down" }),
  m("pipeline_by_stage", "crm", "Pipeline je Phase", "Offene Deals (Summe) je Phase", "cents", "breakdown", { snapshot: true }),
  m("pipeline_weighted", "crm", "Gewichtete Pipeline", "Offene Deals, gewichtet mit der Abschlusswahrscheinlichkeit", "cents", "scalar", { snapshot: true }),
  m("deals_won_value", "crm", "Gewonnene Deals (Wert)", "Wert der im Zeitraum gewonnenen Deals", "cents", "series"),
  m("deals_won", "crm", "Gewonnene Deals (Anzahl)", "Anzahl der im Zeitraum gewonnenen Deals", "count", "series"),
  m("tasks_done", "tasks", "Aufgaben erledigt", "Durchsatz: im Zeitraum erledigte Aufgaben", "count", "series"),
  m("tasks_created", "tasks", "Aufgaben angelegt", "Im Zeitraum neu angelegte Aufgaben", "count", "series"),
  m("tasks_done_by_assignee", "tasks", "Erledigt je Person", "Erledigte Aufgaben je zugewiesener Person", "count", "breakdown"),
  m("tasks_open_by_status", "tasks", "Offene Aufgaben je Status", "Aktuell offene Aufgaben nach Status", "count", "breakdown", { snapshot: true }),
  m("tasks_overdue_by_assignee", "tasks", "Überfällige Aufgaben", "Aktuell überfällige Aufgaben je Person", "count", "breakdown", { snapshot: true, goodWhen: "down" }),
  m("time_minutes", "time", "Erfasste Zeit", "Zeiterfassung aus dem Kalender", "minutes", "series"),
  m("time_by_customer", "time", "Zeit je Kunde", "Erfasste Zeit je Kunde", "minutes", "breakdown"),
  m("time_by_project", "time", "Zeit je Projekt", "Erfasste Zeit je Projekt", "minutes", "breakdown"),
  m("time_by_user", "time", "Zeit je Person", "Erfasste Zeit je Person", "minutes", "breakdown"),
  m("social_published", "social", "Veröffentlichte Beiträge", "Im Zeitraum veröffentlichte Social-Beiträge", "count", "series"),
  m("social_by_platform", "social", "Veröffentlichungen je Plattform", "Erfolgreich gesendete Beiträge je Plattform", "count", "breakdown"),
  m("chat_messages", "chat", "Chat-Nachrichten", "Nachrichten von Personen in Kanälen, die du sehen darfst", "count", "series"),
  m("chat_by_channel", "chat", "Chat-Aktivität je Kanal", "Nachrichten je Kanal (nur sichtbare Kanäle)", "count", "breakdown"),
];
export const METRIC_BY_ID = new Map(METRICS.map((x) => [x.id, x]));
export const GROUP_LABEL: Record<Group, string> = { finance: "Rechnungen", crm: "CRM", tasks: "Aufgaben", time: "Zeiterfassung", social: "Social", chat: "Chat" };

export const KINDS = ["number", "line", "bar", "pie", "table"] as const;
export type Kind = (typeof KINDS)[number];
export interface Tile { id: string; metric: string; kind: Kind; title?: string; w: 1 | 2 | 3; compare?: boolean }

/** Welche Darstellung zu welcher Kennzahl passt: Linie nur für Verläufe, Torte nur für Aufteilungen. */
export function kindsFor(def: MetricDef): Kind[] {
  if (def.shape === "series") return ["number", "line", "bar", "table"];
  if (def.shape === "breakdown") return ["number", "bar", "pie", "table"];
  return ["number", "table"];
}
export function validateTiles(raw: unknown): { ok: true; tiles: Tile[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) return { ok: false, error: "Kacheln fehlen" };
  if (raw.length > 24) return { ok: false, error: "Höchstens 24 Kacheln je Dashboard" };
  const seen = new Set<string>(); const tiles: Tile[] = [];
  for (const r of raw) {
    const x = r as Record<string, unknown>;
    const def = typeof x?.metric === "string" ? METRIC_BY_ID.get(x.metric) : undefined;
    if (!def) return { ok: false, error: `Unbekannte Kennzahl: ${String(x?.metric).slice(0, 40)}` };
    const kind = x.kind as Kind;
    if (!KINDS.includes(kind) || !kindsFor(def).includes(kind)) return { ok: false, error: `Darstellung „${String(x.kind).slice(0, 12)}“ passt nicht zu „${def.label}“` };
    let id = String(x.id ?? "").replace(/[^\w-]/g, "").slice(0, 40) || `t${tiles.length + 1}`;
    while (seen.has(id)) id += "x";
    seen.add(id);
    const w = x.w === 1 || x.w === 2 || x.w === 3 ? x.w : kind === "number" ? 1 : 2;
    const title = typeof x.title === "string" && x.title.trim() ? x.title.trim().slice(0, 80) : undefined;
    tiles.push({ id, metric: def.id, kind, w, ...(title ? { title } : {}), ...(kind === "number" && x.compare === false ? { compare: false } : {}) });
  }
  return { ok: true, tiles };
}

// ------------------------------------------------------------------ Zeiträume
export const PRESETS = ["today", "7d", "30d", "90d", "this_week", "last_week", "this_month", "last_month", "this_quarter", "last_quarter", "this_year", "last_year", "custom"] as const;
export type Preset = (typeof PRESETS)[number];
export const isPreset = (p: unknown): p is Preset => typeof p === "string" && (PRESETS as readonly string[]).includes(p);
export interface Span { from: string; to: string }          // beide inklusive, YYYY-MM-DD
export type Grain = "day" | "week" | "month";
export interface Range extends Span { prev: Span; grain: Grain; preset: Preset; days: number }

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const parse = (s: string) => { const [y, mo, d] = s.split("-").map(Number); return new Date(Date.UTC(y, mo - 1, d)); };
export const addDays = (s: string, n: number) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
export const diffDays = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000);
const addMonths = (s: string, n: number) => { const d = parse(s); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); return ymd(d); };
const monthEnd = (s: string) => addDays(addMonths(s, 1), -1);
const mondayOf = (s: string) => addDays(s, -((parse(s).getUTCDay() + 6) % 7));
export const isDateStr = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(parse(s)) === s;
export function todayIn(tz = TZ, now = new Date()): string { const w = wallClock(now.getTime(), tz); return `${w.y}-${pad(w.m)}-${pad(w.d)}`; }
export const MAX_DAYS = 800;

export function grainFor(days: number): Grain { return days <= 35 ? "day" : days <= 140 ? "week" : "month"; }

/** Löst Voreinstellung (oder eigenen Zeitraum) in konkrete Tage auf; die Vorperiode ist die vorige Kalender-Einheit bzw. gleich lang davor. */
export function resolveRange(preset: Preset, custom?: { from?: string; to?: string }, today = todayIn()): Range {
  let from = today, to = today, prev: Span | null = null;
  const first = (s: string) => s.slice(0, 8) + "01";
  switch (preset) {
    case "today": break;
    case "7d": from = addDays(today, -6); break;
    case "30d": from = addDays(today, -29); break;
    case "90d": from = addDays(today, -89); break;
    case "this_week": from = mondayOf(today); prev = { from: addDays(from, -7), to: addDays(from, -7 + diffDays(from, today)) }; break;
    case "last_week": { const mo = mondayOf(today); from = addDays(mo, -7); to = addDays(mo, -1); prev = { from: addDays(from, -7), to: addDays(to, -7) }; break; }
    case "this_month": { from = first(today); const p = addMonths(from, -1); prev = { from: p, to: addDays(p, Math.min(diffDays(from, today), diffDays(p, monthEnd(p)))) }; break; }
    case "last_month": { const c = first(today); from = addMonths(c, -1); to = addDays(c, -1); const p = addMonths(from, -1); prev = { from: p, to: monthEnd(p) }; break; }
    case "this_quarter": case "last_quarter": {
      const cur = parse(today); const qm = Math.floor(cur.getUTCMonth() / 3) * 3;
      const qs = `${cur.getUTCFullYear()}-${pad(qm + 1)}-01`;
      if (preset === "this_quarter") { from = qs; prev = { from: addMonths(qs, -3), to: addDays(addMonths(qs, -3), Math.min(diffDays(qs, today), diffDays(addMonths(qs, -3), addDays(qs, -1)))) }; }
      else { from = addMonths(qs, -3); to = addDays(qs, -1); prev = { from: addMonths(from, -3), to: addDays(from, -1) }; }
      break;
    }
    case "this_year": { from = `${today.slice(0, 4)}-01-01`; const py = `${Number(today.slice(0, 4)) - 1}-01-01`; prev = { from: py, to: addDays(py, Math.min(diffDays(from, today), 364)) }; break; }
    case "last_year": { const y = Number(today.slice(0, 4)); from = `${y - 1}-01-01`; to = `${y - 1}-12-31`; prev = { from: `${y - 2}-01-01`, to: `${y - 2}-12-31` }; break; }
    case "custom": {
      if (!isDateStr(custom?.from) || !isDateStr(custom?.to)) throw new RangeError("Zeitraum: von/bis fehlen oder sind ungültig");
      from = custom!.from!; to = custom!.to!;
      if (from > to) [from, to] = [to, from];
      break;
    }
  }
  const days = diffDays(from, to) + 1;
  if (days > MAX_DAYS) throw new RangeError(`Zeitraum zu lang (höchstens ${MAX_DAYS} Tage)`);
  if (!prev) prev = { from: addDays(from, -days), to: addDays(from, -1) };
  return { from, to, prev, grain: grainFor(days), preset, days };
}

/** Anfang des Zeitraum-Rasters (Woche → Montag, Monat → 1.) */
export function bucketStart(day: string, grain: Grain): string { return grain === "day" ? day : grain === "week" ? mondayOf(day) : day.slice(0, 8) + "01"; }
/** Alle Raster-Schlüssel eines Zeitraums, lückenlos. */
export function bucketKeys(span: Span, grain: Grain): string[] {
  const out: string[] = [];
  let k = bucketStart(span.from, grain);
  for (let i = 0; i < 1000 && k <= span.to; i++) {
    out.push(k);
    k = grain === "day" ? addDays(k, 1) : grain === "week" ? addDays(k, 7) : addMonths(k, 1);
  }
  return out;
}
/** Grenzen als Zeitpunkte (von inkl., bis exkl.) in der Zeitzone. */
export function spanInstants(span: Span, tz = TZ): { from: Date; to: Date } {
  const [y1, m1, d1] = span.from.split("-").map(Number); const next = addDays(span.to, 1); const [y2, m2, d2] = next.split("-").map(Number);
  return { from: new Date(zonedToUtc(y1, m1, d1, 0, 0, 0, tz)), to: new Date(zonedToUtc(y2, m2, d2, 0, 0, 0, tz)) };
}
/** Werte in lückenloses Raster legen. */
export function fillSeries(keys: string[], values: Map<string, number>): { key: string; value: number }[] {
  return keys.map((key) => ({ key, value: values.get(key) ?? 0 }));
}
export const pctChange = (cur: number, prev: number | null | undefined): number | null => (prev == null || prev === 0 ? (prev === 0 && cur === 0 ? 0 : null) : ((cur - prev) / Math.abs(prev)) * 100);

// ------------------------------------------------------------------ Versandplan
export interface Plan { frequency: "weekly" | "monthly"; weekday: number; day_of_month: number; hour: number; tz?: string }
/** Nächster Ausführungszeitpunkt strikt nach `after` (Wochentag 0 = Sonntag; Monatstag 1–28, damit jeder Monat ihn hat). */
export function nextRun(plan: Plan, after = new Date()): Date {
  const tz = plan.tz || TZ;
  const w = wallClock(after.getTime(), tz);
  for (let i = 0; i < 70; i++) {
    const day = addDays(`${w.y}-${pad(w.m)}-${pad(w.d)}`, i);
    const [y, mo, d] = day.split("-").map(Number);
    const ok = plan.frequency === "weekly" ? parse(day).getUTCDay() === plan.weekday : d === plan.day_of_month;
    if (!ok) continue;
    const t = zonedToUtc(y, mo, d, plan.hour, 0, 0, tz);
    if (t > after.getTime()) return new Date(t);
  }
  throw new Error("Kein Termin gefunden");
}
export const defaultPresetFor = (f: "weekly" | "monthly"): Preset => (f === "weekly" ? "last_week" : "last_month");

// ------------------------------------------------------------------ Ergebnis-Typen & Texte
export interface Row { key: string; label: string; value: number; extra?: number }
export interface MetricResult {
  metric: string; unit: Unit; shape: Shape; snapshot: boolean;
  total: number; previous: number | null; change: number | null;
  series?: { key: string; value: number }[]; previousSeries?: { key: string; value: number }[];
  rows?: Row[]; truncated?: boolean; scope?: "all" | "own" | "visible";
}
export interface Denied { metric: string; denied: true }

export const fmtMinutes = (min: number) => { const h = Math.floor(min / 60), r = Math.round(min % 60); return h ? `${h} h${r ? ` ${r} min` : ""}` : `${r} min`; };
export function fmtValue(unit: Unit, v: number): string {
  if (unit === "cents") return new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(v / 100);
  if (unit === "minutes") return fmtMinutes(v);
  return new Intl.NumberFormat("de-DE").format(v);
}
export const fmtDe = (iso: string) => iso.split("-").reverse().join(".");
export const rangeText = (r: Span) => (r.from === r.to ? fmtDe(r.from) : `${fmtDe(r.from)} – ${fmtDe(r.to)}`);

/** Kurzer deutscher Text zu einem Ergebnis (für Claude-Werkzeuge, Chat-Nachricht, Benachrichtigung). */
export function describeResult(def: MetricDef, r: MetricResult, top = 5): string {
  let s = `**${def.label}:** ${fmtValue(def.unit, r.total)}`;
  if (r.change != null && !r.snapshot && r.previous != null) s += ` (${r.change >= 0 ? "+" : "−"}${Math.abs(r.change).toLocaleString("de-DE", { maximumFractionDigits: 1 })} % ggü. Vorperiode ${fmtValue(def.unit, r.previous)})`;
  else if (r.previous != null && !r.snapshot) s += ` (Vorperiode ${fmtValue(def.unit, r.previous)})`;
  if (r.rows?.length && def.shape === "breakdown") s += "\n" + r.rows.slice(0, top).map((x) => `- ${x.label}: ${fmtValue(def.unit, x.value)}`).join("\n");
  if (r.scope === "own") s += "\n_(nur deine eigenen Einträge)_";
  return s;
}

// ------------------------------------------------------------------ CSV
const csvCell = (v: string | number | null | undefined) => { let s = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[";\n\r,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
/** Semikolon-getrennt mit BOM (Excel DE). Formelzeichen am Anfang werden entschärft. */
export function toCsv(rows: (string | number | null | undefined)[][]): string { return "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n"; }
export function resultToCsvRows(def: MetricDef, r: MetricResult): (string | number)[][] {
  const num = (v: number) => (def.unit === "cents" ? v / 100 : v);
  const unit = def.unit === "cents" ? "EUR" : def.unit === "minutes" ? "Minuten" : "Anzahl";
  if (r.series) return [["Zeitraum", `${def.label} (${unit})`, "Vorperiode"], ...r.series.map((p, i) => [p.key, num(p.value), r.previousSeries?.[i] ? num(r.previousSeries[i].value) : ""])] as any;
  if (r.rows) return [["Name", `${def.label} (${unit})`], ...r.rows.map((x) => [x.label, num(x.value)])];
  return [["Kennzahl", `Wert (${unit})`], [def.label, num(r.total)]];
}
