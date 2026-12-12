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
export type Recurrence = "none" | "daily" | "weekly" | "monthly";
export interface SeriesInput {
  start: Date | string;
  end: Date | string;
  all_day?: boolean;
  tz?: string | null;
  recurrence?: Recurrence | string | null;
  recurrence_until?: Date | string | null;
  exdates?: (Date | string)[] | null;
}
export interface Occurrence { start: Date; end: Date; index: number }

const ms = (d: Date | string) => (d instanceof Date ? d.getTime() : new Date(d).getTime());
const DAY = 86_400_000;

/** Liegt [s, e) im Fenster [from, to)? Termine ohne Dauer zählen, wenn ihr Beginn im Fenster liegt. */
const overlaps = (s: number, e: number, from: number, to: number) => (e > s ? s < to && e > from : s >= from && s < to);

/**
 * Expandiert einen (ggf. wiederkehrenden) Termin in alle Vorkommen, die das Fenster [from, to) berühren.
 * Wiederholungen laufen in Wanduhrzeit der Termin-Zeitzone (10 Uhr bleibt 10 Uhr, auch über die Zeitumstellung);
 * ganztägige Termine in UTC. Monatlich am 31. überspringt Monate ohne diesen Tag. `until` ist inklusiv.
 */
export function expandOccurrences(ev: SeriesInput, from: Date, to: Date, max = 1000): Occurrence[] {
  const s0 = ms(ev.start), e0 = ms(ev.end), f = from.getTime(), t = to.getTime();
  const dur = Math.max(0, e0 - s0);
  const rec = (ev.recurrence ?? "none") as Recurrence;
  if (!["daily", "weekly", "monthly"].includes(rec)) return overlaps(s0, e0, f, t) ? [{ start: new Date(s0), end: new Date(e0), index: 0 }] : [];
  const tz = ev.all_day ? "UTC" : safeTz(ev.tz, "UTC");
  const until = ev.recurrence_until ? ms(ev.recurrence_until) : Infinity;
  const ex = new Set((ev.exdates ?? []).map(ms));
  const w = wallClock(s0, tz);
  const at = (k: number): number | null => {
    if (rec === "monthly") {
      const probe = new Date(Date.UTC(w.y, w.m - 1 + k, w.d));
      if (probe.getUTCDate() !== w.d) return null; // z. B. 31. Februar → auslassen
      return zonedToUtc(probe.getUTCFullYear(), probe.getUTCMonth() + 1, w.d, w.h, w.mi, w.s, tz);
    }
    return zonedToUtc(w.y, w.m, w.d + k * (rec === "weekly" ? 7 : 1), w.h, w.mi, w.s, tz);
  };
  // Startindex schätzen, damit alte tägliche Serien nicht ab Anfang durchlaufen werden
  const period = rec === "daily" ? DAY : rec === "weekly" ? 7 * DAY : 28 * DAY;
  let k = Math.max(0, Math.floor((f - dur - s0) / period) - 2);
  if (rec === "monthly") k = Math.max(0, Math.floor((f - dur - s0) / (31 * DAY)) - 1);
  const out: Occurrence[] = [];
  for (let guard = 0; guard < 5000 && out.length < max; guard++, k++) {
    const s = at(k);
    if (s === null) continue;
    if (s >= t || s > until) break;
    if (ex.has(s)) continue;
    if (overlaps(s, s + dur, f, t)) out.push({ start: new Date(s), end: new Date(s + dur), index: k });
  }
  return out;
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
    const recurring = ["daily", "weekly", "monthly"].includes(rec);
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
    if (recurring) {
      let rr = `RRULE:FREQ=${rec.toUpperCase()}`;
      if (e.recurrence_until) rr += `;UNTIL=${e.all_day ? dateStamp(ms(e.recurrence_until)) : utcStamp(ms(e.recurrence_until))}`;
      L.push(rr);
      for (const x of e.exdates ?? []) {
        const v = ms(x);
        L.push(e.all_day ? `EXDATE;VALUE=DATE:${dateStamp(v)}` : tz !== "UTC" ? `EXDATE;TZID=${tz}:${localStamp(v, tz)}` : `EXDATE:${utcStamp(v)}`);
      }
    }
    L.push(`SUMMARY:${icsEscape(e.title || "(Ohne Titel)")}`);
    const desc = [e.description ?? "", e.url ? `Videocall: ${e.url}` : ""].filter(Boolean).join("\n\n");
    if (desc) L.push(`DESCRIPTION:${icsEscape(desc)}`);
    if (e.location) L.push(`LOCATION:${icsEscape(e.location)}`);
    if (e.url) L.push(`URL:${e.url}`);
    for (const a of e.external_attendees ?? []) L.push(`ATTENDEE;ROLE=REQ-PARTICIPANT:mailto:${a}`);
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
  const raw = p.params.TZID;
  const tz = raw ? (isValidTz(raw) ? raw : WIN_TZ[raw] ?? defTz) : defTz;
  return { date: new Date(zonedToUtc(y, mo, d, h, mi, s, tz)), allDay: false, tz };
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
      if (comp === "VEVENT" && cur) { const e = finishEvent(cur, alarm, defTz); if (e) out.push(e); cur = null; }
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
    if (top === "VEVENT" && !(p.name in cur)) cur[p.name] = p;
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
  let recurrence: Recurrence = "none", until: Date | null = null;
  if (c.RRULE) {
    const r: Record<string, string> = {};
    for (const kv of c.RRULE.value.split(";")) { const [k, v] = kv.split("="); if (k && v) r[k.toUpperCase()] = v; }
    const map: Record<string, Recurrence> = { DAILY: "daily", WEEKLY: "weekly", MONTHLY: "monthly" };
    if (map[r.FREQ?.toUpperCase()] && (!r.INTERVAL || r.INTERVAL === "1")) {
      recurrence = map[r.FREQ.toUpperCase()];
      if (r.UNTIL) until = parseIcsDate({ name: "UNTIL", params: {}, value: r.UNTIL }, st.tz)?.date ?? null;
      if (until && st.allDay) until = new Date(until.getTime() + DAY - 1000);
    }
  }
  return {
    uid: c.UID?.value.trim() || null,
    title: icsUnescape(c.SUMMARY?.value ?? "").trim() || "(Ohne Titel)",
    description: icsUnescape(c.DESCRIPTION?.value ?? "").trim(),
    location: icsUnescape(c.LOCATION?.value ?? "").trim(),
    start: st.date, end, all_day: st.allDay, tz: st.allDay ? defTz : st.tz,
    recurrence, recurrence_until: until, reminder_minutes: alarm,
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

/** CSV mit Semikolon (Excel DE), Anführungszeichen bei Bedarf, BOM für Umlaute. */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v);
    return /[;"\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : "") + s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}
