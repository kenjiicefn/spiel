/** Reine Logik für Aufgaben+ (Wiederholungen, CSV, Erwähnungen, Regeln, Abhängigkeiten) – unit-getestet in test/work-plus.test.ts. */
import { addDays, parseDueDate, parsePriority, parseStatus, type TaskStatus } from "./logic.js";

// ------------------------------------------------------------------ Wiederholungen
export type Recurrence = { freq: "daily" | "weekly" | "monthly" | "yearly"; interval: number; weekdays?: number[] /* 0 = Montag */ };

const pad = (n: number) => String(n).padStart(2, "0");
const parts = (day: string) => ({ y: +day.slice(0, 4), m: +day.slice(5, 7), d: +day.slice(8, 10) });
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const weekdayOf = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

/** Wiederholungsregel prüfen/normalisieren; ungültig → null. */
export function normalizeRecurrence(r: unknown): Recurrence | null {
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  if (!["daily", "weekly", "monthly", "yearly"].includes(String(o.freq))) return null;
  const interval = Math.round(Number(o.interval ?? 1));
  if (!Number.isFinite(interval) || interval < 1 || interval > 365) return null;
  const out: Recurrence = { freq: o.freq as Recurrence["freq"], interval };
  if (out.freq === "weekly" && Array.isArray(o.weekdays)) {
    const w = [...new Set(o.weekdays.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort();
    if (w.length) out.weekdays = w;
  }
  return out;
}

/** Freitext → Wiederholung: „täglich“, „wöchentlich“, „alle 2 Wochen“, „monatlich“, „montags“, „werktags“ … Leer/„nie“ → null. */
export function parseRecurrence(input: unknown): Recurrence | null | undefined {
  if (input === null || input === "") return null;
  if (typeof input === "object") return normalizeRecurrence(input) ?? undefined;
  if (typeof input !== "string") return undefined;
  const s = input.trim().toLowerCase();
  if (!s || ["nie", "keine", "none", "ohne", "aus"].includes(s)) return null;
  if (/^(täglich|jeden tag|daily)$/.test(s)) return { freq: "daily", interval: 1 };
  if (/^(wöchentlich|jede woche|weekly)$/.test(s)) return { freq: "weekly", interval: 1 };
  if (/^(monatlich|jeden monat|monthly)$/.test(s)) return { freq: "monthly", interval: 1 };
  if (/^(jährlich|jedes jahr|yearly)$/.test(s)) return { freq: "yearly", interval: 1 };
  if (/^(werktags|wochentags|montag bis freitag|mo-fr)$/.test(s)) return { freq: "weekly", interval: 1, weekdays: [0, 1, 2, 3, 4] };
  let m = s.match(/^alle\s+(\d{1,3})\s+(tage|tagen|wochen|monate|monaten|jahre|jahren)$/);
  if (m) {
    const f = m[2].startsWith("tag") ? "daily" : m[2].startsWith("woch") ? "weekly" : m[2].startsWith("monat") ? "monthly" : "yearly";
    return normalizeRecurrence({ freq: f, interval: +m[1] }) ?? undefined;
  }
  const names = ["montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag", "sonntag"];
  const wd = names.findIndex((n) => s === n + "s" || s === "jeden " + n);
  if (wd >= 0) return { freq: "weekly", interval: 1, weekdays: [wd] };
  return undefined;
}

export function describeRecurrence(r: Recurrence | null | undefined): string {
  if (!r) return "Keine Wiederholung";
  const n = r.interval;
  const names = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  if (r.freq === "daily") return n === 1 ? "Täglich" : `Alle ${n} Tage`;
  if (r.freq === "weekly") {
    const w = r.weekdays?.length ? ` (${r.weekdays.map((d) => names[d]).join(", ")})` : "";
    return (n === 1 ? "Wöchentlich" : `Alle ${n} Wochen`) + w;
  }
  if (r.freq === "monthly") return n === 1 ? "Monatlich" : `Alle ${n} Monate`;
  return n === 1 ? "Jährlich" : `Alle ${n} Jahre`;
}

/** Nächster Termin nach `from` (YYYY-MM-DD). Monatsende wird geklammert (31.01. → 28.02.). */
export function nextOccurrence(r: Recurrence, from: string): string {
  const { y, m, d } = parts(from);
  if (r.freq === "daily") return addDays(from, r.interval);
  if (r.freq === "weekly") {
    if (r.weekdays?.length) {
      // nächster passender Wochentag; nach dem letzten Wochentag der Woche springt es um `interval` Wochen
      const cur = weekdayOf(from);
      const later = r.weekdays.find((w) => w > cur);
      if (later !== undefined) return addDays(from, later - cur);
      return addDays(from, 7 * r.interval - cur + r.weekdays[0]);
    }
    return addDays(from, 7 * r.interval);
  }
  if (r.freq === "monthly") {
    const total = y * 12 + (m - 1) + r.interval;
    const ny = Math.floor(total / 12), nm = (total % 12) + 1;
    return `${ny}-${pad(nm)}-${pad(Math.min(d, daysIn(ny, nm)))}`;
  }
  const ny = y + r.interval;
  return `${ny}-${pad(m)}-${pad(Math.min(d, daysIn(ny, m)))}`;
}

/** Nächste Instanz: Fälligkeit/Start verschieben sich gemeinsam. Ohne Fälligkeit zählt `today`. */
export function nextInstanceDates(r: Recurrence, due: string | null, start: string | null, today: string): { due_date: string; start_date: string | null } {
  let nd = nextOccurrence(r, due ?? today);
  // nicht in der Vergangenheit anlegen (z. B. wenn lange nicht erledigt)
  let guard = 0;
  while (nd < today && guard++ < 1000) nd = nextOccurrence(r, nd);
  let ns: string | null = null;
  if (start && due) {
    const diff = Math.round((Date.parse(`${due}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000);
    ns = addDays(nd, -Math.max(0, diff));
  }
  return { due_date: nd, start_date: ns };
}

// ------------------------------------------------------------------ Erwähnungen
/** @name im Text finden (Kleinschreibung, ohne @). */
export function parseMentions(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/(?:^|[\s(])@([\p{L}\p{N}_.-]{2,32})/gu)) out.add(m[1].replace(/[.-]+$/, "").toLowerCase());
  return [...out];
}

// ------------------------------------------------------------------ CSV
export const CSV_COLUMNS = ["Kürzel", "Titel", "Beschreibung", "Status", "Priorität", "Zuweisung", "Projekt", "Fällig", "Start", "Schätzung (min)", "Gebucht (min)", "Labels", "Wiederholung", "Übergeordnet"] as const;

export function csvEscape(v: unknown, sep = ";"): string {
  let s = v === null || v === undefined ? "" : String(v);
  // Formel-Injektion in Excel entschärfen
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = "'" + s;
  return /["\n\r]/.test(s) || s.includes(sep) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function toCsv(rows: unknown[][], sep = ";"): string {
  return "﻿" + rows.map((r) => r.map((c) => csvEscape(c, sep)).join(sep)).join("\r\n") + "\r\n";
}
/** CSV lesen (Trennzeichen ; , oder Tab wird erkannt; Anführungszeichen, BOM, Zeilenumbrüche in Feldern). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const first = src.split(/\r?\n/, 1)[0] ?? "";
  const count = (c: string) => first.split(c).length - 1;
  const sep = [";", ",", "\t"].sort((a, b) => count(b) - count(a))[0];
  const rows: string[][] = [];
  let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"') { if (src[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; row.push(cur); cur = ""; if (row.some((x) => x.trim())) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows.map((r) => r.map((x) => (x.startsWith("'") && /^'[=+\-@]/.test(x) ? x.slice(1) : x)));
}

const HEAD: Record<string, string> = {
  titel: "title", title: "title", name: "title", aufgabe: "title",
  beschreibung: "description", description: "description",
  status: "status", priorität: "priority", prioritaet: "priority", priority: "priority",
  zuweisung: "assignee", zugewiesen: "assignee", assignee: "assignee", verantwortlich: "assignee",
  projekt: "project", project: "project",
  fällig: "due", faellig: "due", fälligkeit: "due", due: "due", "due date": "due",
  start: "start", startdatum: "start",
  "schätzung (min)": "estimate", schätzung: "estimate", estimate: "estimate",
  labels: "labels", label: "labels", tags: "labels",
  wiederholung: "recurrence", recurrence: "recurrence",
  übergeordnet: "parent", parent: "parent", kürzel: "key", key: "key",
};
export type ImportRow = { title: string; description?: string; status?: TaskStatus; priority?: number; assignee?: string; project?: string; due_date?: string | null; start_date?: string | null; estimate_minutes?: number | null; labels?: string[]; recurrence?: Recurrence | null; parent?: string; key?: string };

/** CSV-Zeilen → Aufgaben-Eingaben; Fehler pro Zeile werden gesammelt (Zeilennummer ab 2). */
export function rowsToImport(rows: string[][], today: string): { items: ImportRow[]; errors: string[] } {
  const errors: string[] = [];
  if (rows.length < 2) return { items: [], errors: ["Die Datei braucht eine Kopfzeile und mindestens eine Aufgabe"] };
  const cols = rows[0].map((h) => HEAD[h.trim().toLowerCase()] ?? null);
  if (!cols.includes("title")) return { items: [], errors: ["Spalte „Titel“ fehlt in der Kopfzeile"] };
  const items: ImportRow[] = [];
  rows.slice(1).forEach((r, idx) => {
    const line = idx + 2;
    const get = (k: string) => { const i = cols.indexOf(k as any); return i >= 0 ? (r[i] ?? "").trim() : ""; };
    const title = get("title");
    if (!title) { errors.push(`Zeile ${line}: Titel fehlt`); return; }
    const it: ImportRow = { title: title.slice(0, 300) };
    const desc = get("description"); if (desc) it.description = desc;
    const st = get("status");
    if (st) { const p = parseStatus(st); if (!p) { errors.push(`Zeile ${line}: Status „${st}“ unbekannt`); return; } it.status = p; }
    const pr = get("priority");
    if (pr) { const p = parsePriority(pr); if (p === null) { errors.push(`Zeile ${line}: Priorität „${pr}“ unbekannt`); return; } it.priority = p; }
    for (const [k, f] of [["due", "due_date"], ["start", "start_date"]] as const) {
      const v = get(k);
      if (v) { const d = parseDueDate(v, today); if (!d) { errors.push(`Zeile ${line}: Datum „${v}“ nicht verstanden`); return; } (it as any)[f] = d; }
    }
    const est = get("estimate");
    if (est) { const n = Number(est.replace(",", ".")); if (!Number.isFinite(n) || n < 0) { errors.push(`Zeile ${line}: Schätzung „${est}“ ungültig`); return; } it.estimate_minutes = Math.round(n); }
    const labels = get("labels"); if (labels) it.labels = labels.split(/[;,|]/).map((x) => x.trim()).filter(Boolean);
    const rec = get("recurrence");
    if (rec) { const p = parseRecurrence(rec.replace(/^Keine Wiederholung$/i, "")); if (p === undefined) { errors.push(`Zeile ${line}: Wiederholung „${rec}“ unbekannt`); return; } it.recurrence = p; }
    const as = get("assignee"); if (as) it.assignee = as;
    const pj = get("project"); if (pj) it.project = pj;
    const pa = get("parent"); if (pa) it.parent = pa;
    const key = get("key"); if (key) it.key = key;
    items.push(it);
  });
  return { items, errors };
}

// ------------------------------------------------------------------ Regeln
export type RuleAction =
  | { type: "assign"; user_id: string | null }
  | { type: "label"; label: string }
  | { type: "message"; channel_id: string; text: string }
  | { type: "comment"; text: string };

export function normalizeAction(a: any): RuleAction | null {
  if (!a || typeof a !== "object") return null;
  if (a.type === "assign") return { type: "assign", user_id: a.user_id ? String(a.user_id).slice(0, 64) : null };
  if (a.type === "label" && typeof a.label === "string" && a.label.trim()) return { type: "label", label: a.label.trim().slice(0, 32) };
  if (a.type === "message" && a.channel_id && typeof a.text === "string" && a.text.trim()) return { type: "message", channel_id: String(a.channel_id).slice(0, 64), text: a.text.trim().slice(0, 1500) };
  if (a.type === "comment" && typeof a.text === "string" && a.text.trim()) return { type: "comment", text: a.text.trim().slice(0, 2000) };
  return null;
}
export function describeAction(a: RuleAction, who?: (id: string) => string, channel?: (id: string) => string): string {
  if (a.type === "assign") return a.user_id ? `zuweisen an ${who?.(a.user_id) ?? "Person"}` : "Zuweisung entfernen";
  if (a.type === "label") return `Label „${a.label}“ setzen`;
  if (a.type === "message") return `Nachricht in ${channel?.(a.channel_id) ?? "Kanal"} senden`;
  return "Kommentar schreiben";
}
/** Platzhalter {key}, {title}, {assignee}, {status}, {project} in Regel-Texten. */
export function fillTemplate(text: string, vars: Record<string, string | null | undefined>): string {
  return text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}
/** Passt eine Regel zu einem Statuswechsel? Nur bei echtem Wechsel auf den Auslöser-Status. */
export function ruleApplies(rule: { trigger_status: string; project_id: string | null; enabled: boolean }, oldStatus: string, newStatus: string, projectId: string | null): boolean {
  return rule.enabled && oldStatus !== newStatus && rule.trigger_status === newStatus && (!rule.project_id || rule.project_id === projectId);
}

// ------------------------------------------------------------------ Abhängigkeiten
/** Würde die Kante task → blocker einen Kreis erzeugen? `deps` = bestehende Kanten (Aufgabe → Blocker). */
export function wouldCycle(deps: Map<string, string[]>, task: string, blocker: string): boolean {
  if (task === blocker) return true;
  const seen = new Set<string>();
  const stack = [blocker];
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === task) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    for (const n of deps.get(cur) ?? []) stack.push(n);
  }
  return false;
}

// ------------------------------------------------------------------ Vorlagen
export type TemplateTask = { title: string; description?: string; priority?: number; labels?: string[]; estimate_minutes?: number | null; offset_days?: number | null; duration_days?: number | null; subtasks?: TemplateTask[] };
/** Absolute Fälligkeit/Start aus Versatz relativ zum Starttag. */
export function datesFromOffset(base: string, offset: number | null | undefined, duration: number | null | undefined) {
  if (offset === null || offset === undefined) return { start_date: null as string | null, due_date: null as string | null };
  const due = addDays(base, offset);
  return { due_date: due, start_date: duration && duration > 0 ? addDays(due, -duration) : null };
}

export function fmtMinutes(m: number | null | undefined): string {
  if (m == null) return "—";
  const h = Math.floor(m / 60), r = m % 60;
  return h ? `${h} h${r ? ` ${r} min` : ""}` : `${r} min`;
}
/** „1h 30m“, „90“, „1,5h“, „45 min“ → Minuten, sonst null. */
export function parseDuration(input: unknown): number | null {
  if (typeof input === "number") return Number.isFinite(input) && input > 0 ? Math.round(input) : null;
  if (typeof input !== "string") return null;
  const s = input.trim().toLowerCase().replace(",", ".");
  let m = s.match(/^(\d+(?:\.\d+)?)\s*(?:h|std|stunden?)\s*(?:(\d+)\s*(?:m|min)?)?$/);
  if (m) return Math.round(+m[1] * 60 + (m[2] ? +m[2] : 0)) || null;
  m = s.match(/^(\d+)\s*(?:m|min|minuten?)?$/);
  if (m) return +m[1] || null;
  m = s.match(/^(\d+):(\d{2})$/);
  if (m) return +m[1] * 60 + +m[2] || null;
  return null;
}
