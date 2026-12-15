/**
 * Reine Logik des Kalender-Moduls (ohne DB) – Zeitzonen, Serien-Expansion, ICS-Export/-Import,
 * freie Termine finden, Zeiterfassungs-Auswertung, CSV. Wird von den Unit-Tests direkt geprüft.
 */

// ------------------------------------------------------------------ Zeitzonen
const dtf = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string) {
  let f = dtf.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", weekday: "short" });
    dtf.set(tz, f);
  }
  return f;
}

export function isValidTz(tz: unknown): tz is string {
  if (typeof tz !== "string" || !tz || tz.length > 64) return false;
  try { fmt(tz); return true; } catch { return false; }
}
export const safeTz = (tz: unknown, fallback = "Europe/Berlin") => (isValidTz(tz) ? tz : fallback);

const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
export interface WallClock { y: number; m: number; d: number; h: number; mi: number; s: number; wd: number }

/** Wanduhrzeit eines Zeitpunkts in einer Zeitzone (m = 1–12, wd = 0 Sonntag … 6 Samstag). */
export function wallClock(ms: number, tz: string): WallClock {
  if (tz === "UTC") {
    const d = new Date(ms);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds(), wd: d.getUTCDay() };
  }
  const o: Record<string, string> = {};
  for (const p of fmt(tz).formatToParts(new Date(ms))) o[p.type] = p.value;
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second, wd: WD[o.weekday] ?? 0 };
}

function offsetMs(ms: number, tz: string) {
  const w = wallClock(ms, tz);
  return Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi, w.s) - Math.floor(ms / 1000) * 1000;
}

/** Wanduhrzeit in `tz` → UTC-Millisekunden. Monat 1–12; Überläufe (Tag 32, Stunde 24 …) werden normalisiert. */
export function zonedToUtc(y: number, m: number, d: number, h = 0, mi = 0, s = 0, tz = "UTC"): number {
  const guess = Date.UTC(y, m - 1, d, h, mi, s);
  if (tz === "UTC") return guess;
  const o1 = offsetMs(guess, tz);
  let t = guess - o1;
  const o2 = offsetMs(t, tz);
  if (o2 !== o1) t = guess - o2;
  return t;
}

/** „2026-12-11T10:00“, „2026-12-11 10:00“, „2026-12-11“ (ganzer Tag) oder ISO mit Offset/Z. */
export function parseDateInput(s: string, tz: string): { date: Date; dateOnly: boolean } | null {
  const str = String(s ?? "").trim();
  let m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return { date: new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])), dateOnly: true };
  m = str.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/);
  if (m) return { date: new Date(zonedToUtc(+m[1], +m[2], +m[3], +m[4], +m[5], +(m[6] ?? 0), tz)), dateOnly: false };
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : { date: d, dateOnly: false };
}

// ------------------------------------------------------------------ Serien
export type Recurrence = "none" | "daily" | "weekly" | "monthly" | "yearly";
export const RECURRENCES: Recurrence[] = ["none", "daily", "weekly", "monthly", "yearly"];
export interface SeriesInput {
  start: Date | string;
  end: Date | string;
  all_day?: boolean;
  tz?: string | null;
  recurrence?: Recurrence | string | null;
  recurrence_until?: Date | string | null;
  exdates?: (Date | string)[] | null;
  /** alle n Tage/Wochen/Monate/Jahre (Standard 1) */
  interval?: number | null;
  /** Wochentage 0 = Sonntag … 6 = Samstag (wöchentlich; monatlich zusammen mit `nth`) */
  byday?: number[] | null;
  /** monatlich: n-ter Wochentag (1–4) bzw. -1 = letzter */
  nth?: number | null;
  /** Gesamtzahl der Vorkommen (inkl. ausgelassener) */
  count?: number | null;
}
export interface Occurrence { start: Date; end: Date; index: number }

const ms = (d: Date | string) => (d instanceof Date ? d.getTime() : new Date(d).getTime());
const DAY = 86_400_000;

/** Liegt [s, e) im Fenster [from, to)? Termine ohne Dauer zählen, wenn ihr Beginn im Fenster liegt. */
const overlaps = (s: number, e: number, from: number, to: number) => (e > s ? s < to && e > from : s >= from && s < to);

const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m = 1–12
/** Tag des Monats (1–31) des n-ten Wochentags `wd` (0 = So); n = -1 → letzter. null, wenn es ihn nicht gibt. */
export function nthWeekdayOfMonth(y: number, m: number, wd: number, n: number): number | null {
  const dim = daysInMonth(y, m);
  if (n === -1) {
    const lastWd = new Date(Date.UTC(y, m - 1, dim)).getUTCDay();
    return dim - ((lastWd - wd + 7) % 7);
  }
  const firstWd = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const day = 1 + ((wd - firstWd + 7) % 7) + (n - 1) * 7;
  return day <= dim ? day : null;
}

/**
 * Expandiert einen (ggf. wiederkehrenden) Termin in alle Vorkommen, die das Fenster [from, to) berühren.
 * Unterstützt Intervalle (alle 2 Wochen), Wochentage (Mo+Mi+Fr), „n-ter Wochentag im Monat“, jährlich, Ende per Datum (inklusiv) oder Anzahl.
 * Wiederholungen laufen in Wanduhrzeit der Termin-Zeitzone (10 Uhr bleibt 10 Uhr, auch über die Zeitumstellung); ganztägige Termine in UTC.
 * Monatlich am 31. überspringt Monate ohne diesen Tag. `index` ist die laufende Nummer des Vorkommens in der Serie (0 = erster).
 */
export function expandOccurrences(ev: SeriesInput, from: Date, to: Date, max = 1000): Occurrence[] {
  const s0 = ms(ev.start), e0 = ms(ev.end), f = from.getTime(), t = to.getTime();
  const dur = Math.max(0, e0 - s0);
  const rec = (ev.recurrence ?? "none") as Recurrence;
  if (!["daily", "weekly", "monthly", "yearly"].includes(rec)) return overlaps(s0, e0, f, t) ? [{ start: new Date(s0), end: new Date(e0), index: 0 }] : [];
  const tz = ev.all_day ? "UTC" : safeTz(ev.tz, "UTC");
  const until = ev.recurrence_until ? ms(ev.recurrence_until) : Infinity;
  const ex = new Set((ev.exdates ?? []).map(ms));
  const w = wallClock(s0, tz);
  const interval = Math.max(1, Math.min(99, Math.round(ev.interval ?? 1)));
  const count = ev.count && ev.count > 0 ? Math.floor(ev.count) : null;
  const byday = [...new Set((ev.byday ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const nth = ev.nth && [-1, 1, 2, 3, 4].includes(ev.nth) ? ev.nth : null;

  /** Beginn(e) der Periode p (sortiert) als UTC-ms; Perioden vor dem Serienbeginn liefern nichts. */
  const periodStarts = (p: number): number[] => {
    if (rec === "daily") return [zonedToUtc(w.y, w.m, w.d + p * interval, w.h, w.mi, w.s, tz)];
    if (rec === "weekly") {
      const days = byday.length ? byday : [w.wd];
      const monday = w.d - ((w.wd + 6) % 7);
      return days.map((wd) => zonedToUtc(w.y, w.m, monday + p * interval * 7 + ((wd + 6) % 7), w.h, w.mi, w.s, tz)).filter((x) => x >= s0).sort((a, b) => a - b);
    }
    if (rec === "monthly") {
      const probe = new Date(Date.UTC(w.y, w.m - 1 + p * interval, 1));
      const y = probe.getUTCFullYear(), m = probe.getUTCMonth() + 1;
      let day: number | null = w.d;
      if (nth) day = nthWeekdayOfMonth(y, m, byday[0] ?? w.wd, nth);
      else if (w.d > daysInMonth(y, m)) day = null;
      if (day === null) return [];
      const x = zonedToUtc(y, m, day, w.h, w.mi, w.s, tz);
      return x >= s0 ? [x] : [];
    }
    const y = w.y + p * interval;
    if (w.m === 2 && w.d === 29 && daysInMonth(y, 2) < 29) return [];
    return [zonedToUtc(y, w.m, w.d, w.h, w.mi, w.s, tz)];
  };

  // Mit Anzahl muss von Anfang an gezählt werden; sonst reicht ein Startpunkt kurz vor dem Fenster.
  const periodLen = (rec === "daily" ? DAY : rec === "weekly" ? 7 * DAY : rec === "monthly" ? 28 * DAY : 365 * DAY) * interval;
  let p = count ? 0 : Math.max(0, Math.floor((f - dur - s0) / periodLen) - 2);
  let idx = 0;
  const out: Occurrence[] = [];
  for (let guard = 0; guard < 20000 && out.length < max; guard++, p++) {
    const list = periodStarts(p);
    let stop = false;
    for (const s of list) {
      if (count && idx >= count) { stop = true; break; }
      if (s > until || s >= t) { stop = true; break; }
      const myIdx = idx++;
      if (ex.has(s)) continue;
      if (overlaps(s, s + dur, f, t)) { out.push({ start: new Date(s), end: new Date(s + dur), index: myIdx }); if (out.length >= max) break; }
    }
    if (stop) break;
    if (!list.length && periodStartLowerBound(p, periodLen, s0) >= t) break;
  }
  return out;
}
function periodStartLowerBound(p: number, len: number, s0: number) { return s0 + (p - 1) * len; }

/** Wie viele Vorkommen liegen vor `before` (für „dieser und alle folgenden“ bei Serien mit Anzahl)? */
export function occurrencesBefore(ev: SeriesInput, before: Date): number {
  const o = expandOccurrences({ ...ev, exdates: [], count: ev.count }, new Date(ms(ev.start) - DAY), before, 5000);
  return o.filter((x) => x.start.getTime() < before.getTime()).length;
}

// ------------------------------------------------------------------ RRULE (Import/Export)
export interface RuleParts { recurrence: Recurrence; interval: number; byday: number[]; nth: number | null; count: number | null; until: Date | null; lossy: boolean }
const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/** RRULE-Wert (ohne „RRULE:“) lesen. Nicht abbildbare Teile (BYMONTHDAY-Listen, BYSETPOS ≠ ±1 …) setzen `lossy`. */
export function parseRrule(value: string, parseUntil: (v: string) => Date | null): RuleParts | null {
  const r: Record<string, string> = {};
  for (const kv of String(value).split(";")) { const i = kv.indexOf("="); if (i > 0) r[kv.slice(0, i).trim().toUpperCase()] = kv.slice(i + 1).trim(); }
  const map: Record<string, Recurrence> = { DAILY: "daily", WEEKLY: "weekly", MONTHLY: "monthly", YEARLY: "yearly" };
  const recurrence = map[(r.FREQ ?? "").toUpperCase()];
  if (!recurrence) return null;
  let lossy = false;
  const interval = Math.max(1, Math.min(99, parseInt(r.INTERVAL ?? "1", 10) || 1));
  let byday: number[] = [], nth: number | null = null;
  if (r.BYDAY) {
    for (const part of r.BYDAY.split(",")) {
      const m = part.trim().toUpperCase().match(/^([+-]?\d{1,2})?(SU|MO|TU|WE|TH|FR|SA)$/);
      if (!m) { lossy = true; continue; }
      byday.push(BYDAY.indexOf(m[2]));
      if (m[1] && recurrence === "monthly") { const n = parseInt(m[1], 10); if ([-1, 1, 2, 3, 4].includes(n)) nth = n; else lossy = true; }
      else if (m[1]) lossy = true;
    }
    if (recurrence === "daily" || recurrence === "yearly") { byday = []; lossy = true; }
    if (recurrence === "monthly" && byday.length > 1) { byday = byday.slice(0, 1); lossy = true; }
  }
  if (recurrence === "monthly" && r.BYSETPOS && byday.length) { const n = parseInt(r.BYSETPOS, 10); if ([-1, 1, 2, 3, 4].includes(n)) nth = n; else lossy = true; }
  if (r.BYMONTHDAY && !/^\d+$/.test(r.BYMONTHDAY)) lossy = true;
  if (r.BYMONTH && recurrence !== "yearly") lossy = true;
  const count = r.COUNT ? Math.max(1, Math.min(1000, parseInt(r.COUNT, 10) || 0)) || null : null;
  const until = r.UNTIL ? parseUntil(r.UNTIL) : null;
  return { recurrence, interval, byday, nth, count, until, lossy };
}

export function buildRrule(e: { recurrence: string; interval?: number | null; byday?: number[] | null; nth?: number | null; count?: number | null; until?: string | null }): string {
  let rr = `FREQ=${e.recurrence.toUpperCase()}`;
  if (e.interval && e.interval > 1) rr += `;INTERVAL=${e.interval}`;
  const days = e.byday ?? [];
  if (days.length && (e.recurrence === "weekly" || (e.recurrence === "monthly" && e.nth))) {
    rr += `;BYDAY=${days.map((d) => (e.recurrence === "monthly" && e.nth ? String(e.nth) : "") + BYDAY[d]).join(",")}`;
  }
  if (e.count) rr += `;COUNT=${e.count}`;
  else if (e.until) rr += `;UNTIL=${e.until}`;
  return rr;
}

/** „Bis einschließlich“-Datum (YYYY-MM-DD) → letzter Moment dieses Tages in `tz`. */
export function untilFromDate(v: string | null | undefined, tz: string, allDay: boolean): Date | null {
  if (!v) return null;
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) { const d = new Date(v); return isNaN(d.getTime()) ? null : d; }
  return new Date(zonedToUtc(+m[1], +m[2], +m[3], 23, 59, 59, allDay ? "UTC" : tz));
}

// ------------------------------------------------------------------ ICS-Export
export interface IcsEvent {
  id: string; uid?: string | null; title: string; description?: string | null; location?: string | null;
  start: Date | string; end: Date | string; all_day?: boolean; tz?: string | null;
  recurrence?: string | null; recurrence_until?: Date | string | null; exdates?: (Date | string)[] | null;
  reminder_minutes?: number | null; url?: string | null; external_attendees?: string[] | null;
  created_at?: Date | string | null; updated_at?: Date | string | null;
  interval?: number | null; byday?: number[] | null; nth?: number | null; count?: number | null;
  /** Ausnahme einer Serie: ursprünglicher Beginn des ersetzten Vorkommens (UID = die der Serie) */
  recurrence_id?: Date | string | null;
}

export const icsEscape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const p2 = (n: number) => String(n).padStart(2, "0");
const utcStamp = (d: number) => { const x = new Date(d); return `${x.getUTCFullYear()}${p2(x.getUTCMonth() + 1)}${p2(x.getUTCDate())}T${p2(x.getUTCHours())}${p2(x.getUTCMinutes())}${p2(x.getUTCSeconds())}Z`; };
const dateStamp = (d: number) => { const x = new Date(d); return `${x.getUTCFullYear()}${p2(x.getUTCMonth() + 1)}${p2(x.getUTCDate())}`; };
const localStamp = (d: number, tz: string) => { const w = wallClock(d, tz); return `${w.y}${p2(w.m)}${p2(w.d)}T${p2(w.h)}${p2(w.mi)}${p2(w.s)}`; };

/** Zeilen nach RFC 5545 auf 75 Oktette falten (UTF-8-sicher). */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let cur = "", bytes = 0, limit = 75;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > limit) { parts.push(cur); cur = ""; bytes = 0; limit = 74; }
    cur += ch; bytes += b;
  }
  parts.push(cur);
  return parts.join("\r\n ");
}

export function buildIcs(events: IcsEvent[], opts: { name: string; now?: Date; domain?: string }): string {
  const now = (opts.now ?? new Date()).getTime();
  const L: string[] = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Nexus//Kalender//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsEscape(opts.name)}`, "REFRESH-INTERVAL;VALUE=DURATION:PT15M", "X-PUBLISHED-TTL:PT15M",
  ];
  for (const e of events) {
    const s = ms(e.start), en = ms(e.end);
    const rec = (e.recurrence ?? "none").toLowerCase();
    const recurring = ["daily", "weekly", "monthly", "yearly"].includes(rec);
    const tz = safeTz(e.tz, "UTC");
    L.push("BEGIN:VEVENT");
    L.push(`UID:${e.uid || `${e.id}@${opts.domain ?? "nexus"}`}`);
    L.push(`DTSTAMP:${utcStamp(e.updated_at ? ms(e.updated_at) : now)}`);
    if (e.created_at) L.push(`CREATED:${utcStamp(ms(e.created_at))}`);
    if (e.all_day) {
      L.push(`DTSTART;VALUE=DATE:${dateStamp(s)}`);
      L.push(`DTEND;VALUE=DATE:${dateStamp(Math.max(en, s + DAY))}`);
    } else if (recurring && tz !== "UTC") {
      L.push(`DTSTART;TZID=${tz}:${localStamp(s, tz)}`);
      L.push(`DTEND;TZID=${tz}:${localStamp(en, tz)}`);
    } else {
      L.push(`DTSTART:${utcStamp(s)}`);
      L.push(`DTEND:${utcStamp(en)}`);
    }
    if (e.recurrence_id) {
      const r = ms(e.recurrence_id);
      L.push(e.all_day ? `RECURRENCE-ID;VALUE=DATE:${dateStamp(r)}` : tz !== "UTC" ? `RECURRENCE-ID;TZID=${tz}:${localStamp(r, tz)}` : `RECURRENCE-ID:${utcStamp(r)}`);
    }
    if (recurring) {
      const until = e.count ? null : e.recurrence_until ? (e.all_day ? dateStamp(ms(e.recurrence_until)) : utcStamp(ms(e.recurrence_until))) : null;
      L.push("RRULE:" + buildRrule({ recurrence: rec, interval: e.interval, byday: e.byday, nth: e.nth, count: e.count, until }));
      for (const x of e.exdates ?? []) {
        const v = ms(x);
        L.push(e.all_day ? `EXDATE;VALUE=DATE:${dateStamp(v)}` : tz !== "UTC" ? `EXDATE;TZID=${tz}:${localStamp(v, tz)}` : `EXDATE:${utcStamp(v)}`);
      }
    }
    L.push(`SUMMARY:${icsEscape(e.title || "(Ohne Titel)")}`);
    const desc = [e.description ?? "", e.url ? `Videocall: ${e.url}` : ""].filter(Boolean).join("\n\n");
    if (desc) L.push(`DESCRIPTION:${icsEscape(desc)}`);
    if (e.location) L.push(`LOCATION:${icsEscape(e.location)}`);
    if (e.url) L.push(`URL:${e.url.replace(/[\r\n]/g, "")}`);
    for (const a of e.external_attendees ?? []) if (!/[\r\n;,:"]/.test(a)) L.push(`ATTENDEE;ROLE=REQ-PARTICIPANT:mailto:${a}`);
    if (e.reminder_minutes != null) {
      L.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEscape(e.title || "Termin")}`, `TRIGGER:-PT${Math.max(0, e.reminder_minutes)}M`, "END:VALARM");
    }
    L.push("END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return L.map(foldLine).join("\r\n") + "\r\n";
}

// ------------------------------------------------------------------ ICS-Import
export interface ParsedIcsEvent {
  uid: string | null; title: string; description: string; location: string;
  start: Date; end: Date; all_day: boolean; tz: string;
  recurrence: Recurrence; recurrence_until: Date | null; reminder_minutes: number | null;
  interval: number; byday: number[]; nth: number | null; count: number | null;
  exdates: Date[]; recurrence_id: Date | null; attendees: string[]; lossy: boolean;
}

const icsUnescape = (s: string) => s.replace(/\\([\\;,nN])/g, (_, c) => (c === "n" || c === "N" ? "\n" : c));

/** Häufige Windows-Zeitzonennamen aus Outlook-Exporten. */
const WIN_TZ: Record<string, string> = {
  "W. Europe Standard Time": "Europe/Berlin", "Central Europe Standard Time": "Europe/Budapest", "Romance Standard Time": "Europe/Paris",
  "GMT Standard Time": "Europe/London", "UTC": "UTC", "Eastern Standard Time": "America/New_York", "Pacific Standard Time": "America/Los_Angeles",
  "Central Standard Time": "America/Chicago", "Mountain Standard Time": "America/Denver",
};

interface Prop { name: string; params: Record<string, string>; value: string }
function parseProp(line: string): Prop | null {
  let inQ = false, i = 0;
  for (; i < line.length; i++) { const c = line[i]; if (c === '"') inQ = !inQ; else if (c === ":" && !inQ) break; }
  if (i >= line.length) return null;
  const head = line.slice(0, i), value = line.slice(i + 1);
  const [name, ...ps] = head.split(";");
  const params: Record<string, string> = {};
  for (const p of ps) { const j = p.indexOf("="); if (j > 0) params[p.slice(0, j).toUpperCase()] = p.slice(j + 1).replace(/^"|"$/g, ""); }
  return { name: name.toUpperCase(), params, value };
}

function parseIcsDate(p: Prop, defTz: string): { date: Date; allDay: boolean; tz: string } | null {
  const v = p.value.trim();
  let m = v.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m || p.params.VALUE === "DATE") {
    m = m ?? v.match(/^(\d{4})(\d{2})(\d{2})/);
    if (!m) return null;
    return { date: new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])), allDay: true, tz: "UTC" };
  }
  m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!m) return null;
  const [y, mo, d, h, mi, s] = [+m[1], +m[2], +m[3], +m[4], +m[5], +(m[6] ?? 0)];
  if (m[7]) return { date: new Date(Date.UTC(y, mo - 1, d, h, mi, s)), allDay: false, tz: defTz };
  const tz = resolveTzid(p.params.TZID, defTz);
  return { date: new Date(zonedToUtc(y, mo, d, h, mi, s, tz)), allDay: false, tz };
}

/** TZID auflösen: IANA-Name, Windows-Name oder Pfade wie „/softwarestudio.org/Olson_20011030_5/Europe/Berlin“. */
export function resolveTzid(raw: string | undefined, defTz: string): string {
  if (!raw) return defTz;
  const r = String(raw);
  try { fmt(r); return r; } catch { /* nicht IANA */ }
  if (WIN_TZ[r]) return WIN_TZ[r];
  const parts = r.replace(/^\/+/, "").split("/");
  for (let n = Math.min(3, parts.length); n >= 1; n--) { const cand = parts.slice(-n).join("/"); if (isValidTz(cand)) return cand; }
  return defTz;
}

function parseDuration(v: string): number | null {
  const m = v.trim().match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return null;
  const sign = m[1] === "-" ? -1 : 1;
  return sign * (((+(m[2] ?? 0) * 7 + +(m[3] ?? 0)) * 24 + +(m[4] ?? 0)) * 3600 + +(m[5] ?? 0) * 60 + +(m[6] ?? 0)) * 1000;
}

/** Einfacher, robuster Parser für VEVENTs (DTSTART/DTEND/DURATION/SUMMARY/DESCRIPTION/LOCATION/RRULE/VALARM). */
export function parseIcs(text: string, defaultTz = "Europe/Berlin"): ParsedIcsEvent[] {
  const defTz = safeTz(defaultTz);
  const lines = String(text).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  const out: ParsedIcsEvent[] = [];
  const stack: string[] = [];
  let cur: Record<string, Prop> | null = null;
  let alarm: number | null = null;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line) continue;
    const up = line.toUpperCase();
    if (up.startsWith("BEGIN:")) {
      const comp = up.slice(6).trim();
      stack.push(comp);
      if (comp === "VEVENT") { cur = {}; alarm = null; }
      continue;
    }
    if (up.startsWith("END:")) {
      const comp = stack.pop();
      if (comp === "VEVENT" && cur) {
        try { const e = finishEvent(cur, alarm, defTz); if (e && out.length < 5000) out.push(e); } catch { /* kaputter Termin → überspringen */ }
        cur = null;
      }
      continue;
    }
    const top = stack[stack.length - 1];
    const p = parseProp(line);
    if (!p || !cur) continue;
    if (top === "VALARM") {
      if (p.name === "TRIGGER" && p.params.RELATED !== "END") {
        const d = parseDuration(p.value);
        if (d !== null && d <= 0 && alarm === null) alarm = Math.round(-d / 60000);
      }
      continue;
    }
    if (top === "VEVENT") {
      if (p.name === "EXDATE" || p.name === "ATTENDEE") cur[`${p.name}#${Object.keys(cur).length}`] = p;
      else if (!(p.name in cur)) cur[p.name] = p;
    }
  }
  return out;
}

function finishEvent(c: Record<string, Prop>, alarm: number | null, defTz: string): ParsedIcsEvent | null {
  if (!c.DTSTART) return null;
  if (c.STATUS && c.STATUS.value.toUpperCase() === "CANCELLED") return null;
  const st = parseIcsDate(c.DTSTART, defTz);
  if (!st) return null;
  let end: Date | null = null;
  if (c.DTEND) end = parseIcsDate(c.DTEND, defTz)?.date ?? null;
  else if (c.DURATION) { const d = parseDuration(c.DURATION.value); if (d !== null) end = new Date(st.date.getTime() + Math.max(0, d)); }
  if (!end || end < st.date) end = new Date(st.date.getTime() + (st.allDay ? DAY : 0));
  let recurrence: Recurrence = "none", until: Date | null = null, interval = 1, byday: number[] = [], nth: number | null = null, count: number | null = null, lossy = false;
  if (c.RRULE) {
    const rule = parseRrule(c.RRULE.value, (v) => parseIcsDate({ name: "UNTIL", params: {}, value: v }, st.tz)?.date ?? null);
    if (rule) {
      ({ recurrence, interval, byday, nth, count, lossy } = rule);
      until = rule.until;
      if (until && st.allDay) until = new Date(until.getTime() + DAY - 1000);
    } else lossy = true;
  }
  const exdates: Date[] = [];
  for (const [k, pr] of Object.entries(c)) {
    if (!k.startsWith("EXDATE#")) continue;
    for (const v of pr.value.split(",")) { const d = parseIcsDate({ ...pr, value: v }, st.tz); if (d && !isNaN(d.date.getTime())) exdates.push(d.date); }
  }
  const attendees: string[] = [];
  for (const [k, pr] of Object.entries(c)) {
    if (!k.startsWith("ATTENDEE#")) continue;
    const m = pr.value.trim().match(/^mailto:([^\s@]+@[^\s@]+\.[^\s@]+)$/i);
    if (m && m[1].length <= 200) attendees.push(m[1].toLowerCase());
  }
  const rid = c["RECURRENCE-ID"] ? parseIcsDate(c["RECURRENCE-ID"], st.tz)?.date ?? null : null;
  if (isNaN(st.date.getTime()) || isNaN(end.getTime())) return null;
  return {
    uid: c.UID?.value.trim() || null,
    title: icsUnescape(c.SUMMARY?.value ?? "").trim() || "(Ohne Titel)",
    description: icsUnescape(c.DESCRIPTION?.value ?? "").trim(),
    location: icsUnescape(c.LOCATION?.value ?? "").trim(),
    start: st.date, end, all_day: st.allDay, tz: st.allDay ? defTz : st.tz,
    recurrence, recurrence_until: until, reminder_minutes: alarm,
    interval, byday, nth, count, exdates, recurrence_id: rid, attendees: [...new Set(attendees)].slice(0, 100), lossy,
  };
}

// ------------------------------------------------------------------ Freie Termine
export interface Busy { start: Date | string; end: Date | string }
export interface SlotOptions {
  from: Date; to: Date; durationMinutes: number; tz?: string;
  dayStartHour?: number; dayEndHour?: number; stepMinutes?: number; workdays?: number[];
}

/** Erster freier Slot (Werktags 9–18 Uhr in `tz`, Raster 15 min), der mit keinem belegten Zeitraum kollidiert. */
export function findFreeSlot(busy: Busy[], o: SlotOptions): { start: Date; end: Date } | null {
  const tz = safeTz(o.tz);
  const dur = Math.round(o.durationMinutes) * 60000;
  if (!(dur > 0)) return null;
  const step = (o.stepMinutes ?? 15) * 60000;
  const days = new Set(o.workdays ?? [1, 2, 3, 4, 5]);
  const b = busy.map((x) => [ms(x.start), ms(x.end)] as const).filter(([s, e]) => e > s).sort((x, y) => x[0] - y[0]);
  const from = o.from.getTime(), to = o.to.getTime();
  const w0 = wallClock(from, tz);
  for (let i = 0; i < 400; i++) {
    const day = new Date(Date.UTC(w0.y, w0.m - 1, w0.d + i));
    const [y, m, d] = [day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate()];
    const winStart = zonedToUtc(y, m, d, o.dayStartHour ?? 9, 0, 0, tz);
    if (winStart >= to) break;
    if (!days.has(day.getUTCDay())) continue;
    const winEnd = Math.min(zonedToUtc(y, m, d, o.dayEndHour ?? 18, 0, 0, tz), to);
    let c = Math.max(winStart, from);
    c = winStart + Math.ceil((c - winStart) / step) * step;
    while (c + dur <= winEnd) {
      const hit = b.find(([s, e]) => s < c + dur && e > c);
      if (!hit) return { start: new Date(c), end: new Date(c + dur) };
      c = winStart + Math.ceil((hit[1] - winStart) / step) * step;
    }
  }
  return null;
}

// ------------------------------------------------------------------ Zeiterfassung
export interface TimeEntryLike { user_id: string; project_label?: string | null; start: Date | string; end: Date | string | null; billable: boolean; rate_cents?: number | null }

/** Minuten eines Eintrags im Fenster [from, to) – laufende Einträge zählen bis `now`. */
export function entryMinutes(e: TimeEntryLike, from: Date, to: Date, now: Date): number {
  const s = Math.max(ms(e.start), from.getTime());
  const en = Math.min(e.end ? ms(e.end) : now.getTime(), to.getTime());
  return en > s ? (en - s) / 60000 : 0;
}

export function summarizeTime(entries: TimeEntryLike[], from: Date, to: Date, now = new Date(), tz = "Europe/Berlin") {
  const zone = safeTz(tz);
  let total = 0, billable = 0, cents = 0;
  const byUser = new Map<string, { minutes: number; billableMinutes: number }>();
  const byProject = new Map<string, number>();
  const byDay = new Map<string, number>();
  for (const e of entries) {
    const min = entryMinutes(e, from, to, now);
    if (min <= 0) continue;
    total += min;
    if (e.billable) { billable += min; if (e.rate_cents) cents += (min / 60) * e.rate_cents; }
    const u = byUser.get(e.user_id) ?? { minutes: 0, billableMinutes: 0 };
    u.minutes += min; if (e.billable) u.billableMinutes += min;
    byUser.set(e.user_id, u);
    const p = (e.project_label ?? "").trim() || "Ohne Projekt";
    byProject.set(p, (byProject.get(p) ?? 0) + min);
    const w = wallClock(Math.max(ms(e.start), from.getTime()), zone);
    const key = `${w.y}-${p2(w.m)}-${p2(w.d)}`;
    byDay.set(key, (byDay.get(key) ?? 0) + min);
  }
  const r = (n: number) => Math.round(n);
  return {
    totalMinutes: r(total),
    billableMinutes: r(billable),
    billableCents: r(cents),
    byUser: [...byUser].map(([user_id, v]) => ({ user_id, minutes: r(v.minutes), billableMinutes: r(v.billableMinutes) })).sort((a, b) => b.minutes - a.minutes),
    byProject: [...byProject].map(([project, minutes]) => ({ project, minutes: r(minutes) })).sort((a, b) => b.minutes - a.minutes),
    byDay: [...byDay].map(([day, minutes]) => ({ day, minutes: r(minutes) })).sort((a, b) => a.day.localeCompare(b.day)),
  };
}

/**
 * CSV mit Semikolon (Excel DE), Anführungszeichen bei Bedarf, BOM für Umlaute.
 * Schutz vor Formel-Injection: Text, der mit = + - @ Tab oder Zeilenumbruch beginnt, bekommt ein führendes Apostroph.
 * Echte Zahlen (typeof number) bleiben unverändert, auch negative.
 */
export function csvCell(v: string | number | null | undefined): string {
  let s = v == null ? "" : String(v);
  if (typeof v !== "number" && /^[\s]*[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = "'" + s;
  return /[;"\n\r]/.test(s) || s.startsWith("'") ? `"${s.replace(/"/g, '""')}"` : s;
}
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";
}

// ------------------------------------------------------------------ Verfügbarkeit + Buchungsslots
/** Arbeitszeiten: Wochentag (0 = So … 6 = Sa) → Zeitfenster „HH:MM“. Standard: Mo–Fr 9–17 Uhr. */
export type WorkHours = Record<string, [string, string][]>;
export const DEFAULT_HOURS: WorkHours = Object.fromEntries([1, 2, 3, 4, 5].map((d) => [String(d), [["09:00", "17:00"]]])) as WorkHours;

const hmToMin = (v: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(v); return m ? Math.min(24 * 60, +m[1] * 60 + +m[2]) : NaN; };

/** Prüft/normalisiert Arbeitszeiten (höchstens 6 Fenster je Tag, Ende nach Beginn, ohne Überlappung). */
export function normalizeHours(input: unknown): WorkHours | null {
  if (!input || typeof input !== "object") return null;
  const out: WorkHours = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (!/^[0-6]$/.test(k) || !Array.isArray(v)) return null;
    const wins: [number, number][] = [];
    for (const w of v.slice(0, 6)) {
      if (!Array.isArray(w) || w.length !== 2) return null;
      const a = hmToMin(String(w[0])), b = hmToMin(String(w[1]));
      if (isNaN(a) || isNaN(b) || b <= a) return null;
      wins.push([a, b]);
    }
    wins.sort((x, y) => x[0] - y[0]);
    for (let i = 1; i < wins.length; i++) if (wins[i][0] < wins[i - 1][1]) return null;
    if (wins.length) out[k] = wins.map(([a, b]) => [`${p2(Math.floor(a / 60))}:${p2(a % 60)}`, `${p2(Math.floor(b / 60))}:${p2(b % 60)}`] as [string, string]);
  }
  return out;
}

export interface BookingRule {
  hours: WorkHours; tz: string; durationMin: number; bufferBeforeMin?: number; bufferAfterMin?: number; stepMin?: number;
  minNoticeMin?: number; maxDaysAhead?: number; maxPerDay?: number | null;
  /** Beginn bereits gebuchter Termine dieser Terminart (für das Tageslimit) */
  existing?: (Date | string)[];
}
/**
 * Buchbare Startzeiten (UTC-ISO) zwischen `from` und `to`: innerhalb der Arbeitszeiten (Zeitzone des Anbieters),
 * mit Vorlauf, Pufferzeiten vor/nach dem Termin und Tageslimit; belegte Zeiten (Termine, bestehende Buchungen) sperren.
 */
export function computeBookableSlots(busy: Busy[], rule: BookingRule, from: Date, to: Date, now = new Date()): Date[] {
  const tz = safeTz(rule.tz);
  const dur = rule.durationMin * 60_000;
  const before = (rule.bufferBeforeMin ?? 0) * 60_000, after = (rule.bufferAfterMin ?? 0) * 60_000;
  const step = Math.max(5, rule.stepMin ?? 30) * 60_000;
  const earliest = Math.max(from.getTime(), now.getTime() + (rule.minNoticeMin ?? 0) * 60_000);
  const latest = Math.min(to.getTime(), now.getTime() + (rule.maxDaysAhead ?? 30) * DAY);
  if (!(dur > 0) || latest <= earliest) return [];
  const b = busy.map((x) => [ms(x.start), ms(x.end)] as const).filter(([s, e]) => e > s).sort((x, y) => x[0] - y[0]);
  const own = (rule.existing ?? []).map(ms);
  const out: Date[] = [];
  const w0 = wallClock(earliest, tz);
  for (let i = 0; i < 400; i++) {
    const day = new Date(Date.UTC(w0.y, w0.m - 1, w0.d + i));
    const [y, m, d] = [day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate()];
    if (zonedToUtc(y, m, d, 0, 0, 0, tz) >= latest) break;
    const wins = rule.hours[String(day.getUTCDay())] ?? [];
    let perDay = 0;
    if (rule.maxPerDay) {
      const ds = zonedToUtc(y, m, d, 0, 0, 0, tz), de = zonedToUtc(y, m, d + 1, 0, 0, 0, tz);
      perDay = (rule.existing ?? []).map(ms).filter((x) => x >= ds && x < de).length;
    }
    for (const [ws, we] of wins) {
      const a = hmToMin(ws), z = hmToMin(we);
      const winStart = zonedToUtc(y, m, d, 0, a, 0, tz), winEnd = zonedToUtc(y, m, d, 0, z, 0, tz);
      // Raster ab Fensterbeginn
      for (let c = winStart; c + dur <= winEnd; c += step) {
        if (c < earliest) continue;
        if (c >= latest) break;
        if (b.some(([s, e]) => s < c + dur + after && e > c - before)) continue;
        // bereits gebuchte Termine dieser Art tragen ihre eigenen Puffer (vor/nach) mit
        if (own.some((x) => x - before < c + dur && x + dur + after > c)) continue;
        if (rule.maxPerDay && perDay >= rule.maxPerDay) continue;
        out.push(new Date(c));
      }
    }
  }
  return out.sort((x, y) => x.getTime() - y.getTime());
}

// ------------------------------------------------------------------ Zeitberichte
export interface ReportEntry { user_id: string; user_name?: string; project?: string | null; company_id?: string | null; company_name?: string | null; start: Date | string; end: Date | string | null; billable: boolean; rate_cents?: number | null }
export type ReportDim = "customer" | "project" | "person";
export interface ReportRow { key: string; label: string; minutes: number; billableMinutes: number; cents: number; children?: ReportRow[] }

const dimOf = (e: ReportEntry, d: ReportDim): [string, string] =>
  d === "customer" ? [e.company_id ?? "", e.company_name || "Ohne Kunde"]
    : d === "project" ? [(e.project ?? "").trim().toLowerCase(), (e.project ?? "").trim() || "Ohne Projekt"]
      : [e.user_id, e.user_name || e.user_id];

/** Gruppiert Zeiteinträge im Fenster nach einer Dimension, optional mit zweiter Ebene. Beträge in Cent (nur abrechenbar mit Satz). */
export function buildTimeReport(entries: ReportEntry[], from: Date, to: Date, group: ReportDim, then: ReportDim | null, now = new Date()) {
  const roots = new Map<string, ReportRow>();
  const total = { minutes: 0, billableMinutes: 0, cents: 0 };
  const add = (map: Map<string, ReportRow>, [key, label]: [string, string], min: number, bill: boolean, cents: number) => {
    let r = map.get(key);
    if (!r) { r = { key, label, minutes: 0, billableMinutes: 0, cents: 0 }; map.set(key, r); }
    r.minutes += min; if (bill) r.billableMinutes += min; r.cents += cents;
    return r;
  };
  const kids = new WeakMap<ReportRow, Map<string, ReportRow>>();
  for (const e of entries) {
    const min = entryMinutes({ user_id: e.user_id, start: e.start, end: e.end, billable: e.billable }, from, to, now);
    if (min <= 0) continue;
    const cents = e.billable && e.rate_cents ? (min / 60) * e.rate_cents : 0;
    total.minutes += min; if (e.billable) total.billableMinutes += min; total.cents += cents;
    const root = add(roots, dimOf(e, group), min, e.billable, cents);
    if (then && then !== group) {
      let m = kids.get(root); if (!m) { m = new Map(); kids.set(root, m); }
      add(m, dimOf(e, then), min, e.billable, cents);
    }
  }
  const fin = (r: ReportRow): ReportRow => ({ ...r, minutes: Math.round(r.minutes), billableMinutes: Math.round(r.billableMinutes), cents: Math.round(r.cents) });
  const rows = [...roots.values()].sort((a, b) => b.minutes - a.minutes).map((r) => {
    const out = fin(r);
    const m = kids.get(r);
    if (m) out.children = [...m.values()].sort((a, b) => b.minutes - a.minutes).map(fin);
    return out;
  });
  return { rows, total: { minutes: Math.round(total.minutes), billableMinutes: Math.round(total.billableMinutes), cents: Math.round(total.cents) } };
}

/** Montag (YYYY-MM-DD) der Woche, in die `d` in `tz` fällt. */
export function weekStartOf(d: Date, tz: string): string {
  const w = wallClock(d.getTime(), safeTz(tz));
  const mon = new Date(Date.UTC(w.y, w.m - 1, w.d - ((w.wd + 6) % 7)));
  return `${mon.getUTCFullYear()}-${p2(mon.getUTCMonth() + 1)}-${p2(mon.getUTCDate())}`;
}
/** [Beginn, Ende) der Woche mit Montag `weekStart` in `tz`. */
export function weekBounds(weekStart: string, tz: string): { from: Date; to: Date } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(weekStart);
  if (!m) return null;
  const z = safeTz(tz);
  return { from: new Date(zonedToUtc(+m[1], +m[2], +m[3], 0, 0, 0, z)), to: new Date(zonedToUtc(+m[1], +m[2], +m[3] + 7, 0, 0, 0, z)) };
}
