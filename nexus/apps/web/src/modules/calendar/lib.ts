// Gemeinsame Helfer für Kalender + Zeiterfassung (Datum, Farben, Layout überlappender Termine).
import { t as tr, getLocale } from "../../i18n";
import { api } from "../../api";

export const MODULE_COLOR = "#d6224a";
export const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin";
export const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");

export type CalEvent = {
  id: string; event_id: string; title: string; description: string; start: string; end: string; all_day: boolean; tz: string;
  location: string | null; color: string | null; link_type: "deal" | "contact" | "task" | null; link_id: string | null;
  video_channel_id: string | null; video_url: string | null; attendees: string[]; external_attendees: string[];
  recurrence: "none" | "daily" | "weekly" | "monthly" | "yearly"; recurrence_until: string | null; reminder_minutes: number | null;
  recurring: boolean; series_start: string; created_by: string | null;
  recurrence_interval?: number; recurrence_byday?: number[]; recurrence_nth?: number | null; recurrence_count?: number | null;
  resource_ids?: string[]; rsvp?: Record<string, "accepted" | "declined" | "tentative">; exception?: boolean; booked?: boolean;
};
export type Rsvp = "accepted" | "declined" | "tentative";
export type Resource = { id: string; name: string; kind: "room" | "device"; capacity: number | null; note: string; active: boolean };
export type TimeEntry = {
  id: string; user_id: string; description: string; project: string; task_id: string | null; start: string; end: string | null;
  billable: boolean; rate_cents: number | null; running: boolean; company_id?: string | null; company_name?: string | null; user?: { id: string; display_name: string; username: string; avatar_url: string | null; accent_color: string | null };
};
export type CalView = "day" | "week" | "month" | "list";

// ------------------------------------------------------------------ Datum
export const DAY_MS = 86_400_000;
export const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const addMonths = (d: Date, n: number) => { const x = new Date(d); x.setDate(1); x.setMonth(x.getMonth() + n); return x; };
export const startOfWeek = (d: Date) => { const x = startOfDay(d); const wd = (x.getDay() + 6) % 7; return addDays(x, -wd); };
export const startOfMonth = (d: Date) => { const x = startOfDay(d); x.setDate(1); return x; };
export const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export const minutesOfDay = (d: Date) => d.getHours() * 60 + d.getMinutes();
export const pad = (n: number) => String(n).padStart(2, "0");
/** lokales Datum als YYYY-MM-DD */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
/** Ganztägige Termine liegen als UTC-Mitternacht vor → als lokales Datum interpretieren. */
export const allDayDate = (iso: string) => { const d = new Date(iso); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };
export const utcYmd = (d: Date) => ymd(d);

/** Start/Ende eines Termins für die Anzeige (ganztägig: lokale Tage, Ende exklusiv). */
export function evRange(e: CalEvent): { s: Date; e: Date } {
  if (e.all_day) return { s: allDayDate(e.start), e: allDayDate(e.end) };
  return { s: new Date(e.start), e: new Date(e.end) };
}
export function eventsOnDay(list: CalEvent[], day: Date) {
  const ds = startOfDay(day).getTime(), de = addDays(startOfDay(day), 1).getTime();
  return list.filter((ev) => { const r = evRange(ev); const s = r.s.getTime(), e = r.e.getTime(); return e > s ? s < de && e > ds : s >= ds && s < de; });
}

export const WEEKDAYS_SHORT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
export const fmtDayLong = (d: Date) => d.toLocaleDateString(getLocale(), { weekday: "long", day: "numeric", month: "long" });
export const fmtMonthYear = (d: Date) => d.toLocaleDateString(getLocale(), { month: "long", year: "numeric" });
export const fmtTime = (d: Date) => d.toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" });
export function fmtEventWhen(e: CalEvent) {
  const r = evRange(e);
  if (e.all_day) {
    const last = addDays(r.e, -1);
    return sameDay(r.s, last) ? tr("calendarEventDialog.ganztaegig") : `${r.s.toLocaleDateString(getLocale(), { day: "numeric", month: "short" })} – ${last.toLocaleDateString(getLocale(), { day: "numeric", month: "short" })}`;
  }
  return `${fmtTime(r.s)} – ${fmtTime(r.e)}`;
}
/** Minuten → „1:05 h“ bzw. „0:45“ */
export const fmtHM = (min: number) => `${Math.floor(min / 60)}:${pad(Math.floor(min % 60))}`;
export const fmtHours = (min: number) => (min / 60).toLocaleString(getLocale(), { maximumFractionDigits: 1, minimumFractionDigits: min % 60 ? 1 : 0 });
export const fmtClock = (sec: number) => `${pad(Math.floor(sec / 3600))}:${pad(Math.floor((sec % 3600) / 60))}:${pad(Math.floor(sec % 60))}`;
export const fmtEUR = (cents: number) => (cents / 100).toLocaleString(getLocale(), { style: "currency", currency: "EUR" });

// ------------------------------------------------------------------ Farben
export const PALETTE = ["#0a84ff", "#ff375f", "#30d158", "#ff9f0a", "#bf5af2", "#64d2ff", "#ffd60a", "#ac8e68", "#5e5ce6", "#ff6482"];
export function personColor(member: any, index: number) {
  return member?.accent_color && /^#[0-9a-f]{6}$/i.test(member.accent_color) ? member.accent_color : PALETTE[index % PALETTE.length];
}
export function eventColor(e: CalEvent, colors: Record<string, string>) {
  return e.color ?? (e.created_by && colors[e.created_by]) ?? MODULE_COLOR;
}

// ------------------------------------------------------------------ Layout überlappender Termine
export type Placed<T> = { item: T; col: number; cols: number; top: number; height: number };
/** Teilt sich überschneidende Termine auf Spalten auf (wie Apple/Google Kalender). */
export function layoutDay<T>(items: T[], range: (t: T) => { s: number; e: number }, minLen = 20): Placed<T>[] {
  const sorted = items.map((item) => { const r = range(item); return { item, s: r.s, e: Math.max(r.e, r.s + minLen) }; })
    .sort((a, b) => a.s - b.s || b.e - a.e);
  const out: Placed<T>[] = [];
  let cluster: { item: T; s: number; e: number; col: number }[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const cols = Math.max(1, ...cluster.map((c) => c.col + 1));
    for (const c of cluster) out.push({ item: c.item, col: c.col, cols, top: c.s, height: c.e - c.s });
    cluster = [];
  };
  for (const x of sorted) {
    if (cluster.length && x.s >= clusterEnd) { flush(); clusterEnd = -1; }
    const used = new Set(cluster.filter((c) => c.e > x.s).map((c) => c.col));
    let col = 0; while (used.has(col)) col++;
    cluster.push({ ...x, col });
    clusterEnd = Math.max(clusterEnd, x.e);
  }
  if (cluster.length) flush();
  return out;
}

// ------------------------------------------------------------------ API
export const calApi = {
  events: (gid: string, from: Date, to: Date) => api<CalEvent[]>(`/guilds/${gid}/events?from=${from.toISOString()}&to=${to.toISOString()}`),
  create: (gid: string, body: any) => api<CalEvent>(`/guilds/${gid}/events`, { method: "POST", body: { tz: TZ, ...body } }),
  update: (gid: string, id: string, body: any) => api<CalEvent>(`/guilds/${gid}/events/${encodeURIComponent(id)}`, { method: "PATCH", body: { tz: TZ, ...body } }),
  rsvp: (gid: string, id: string, status: Rsvp | "needs-action") => api<CalEvent>(`/guilds/${gid}/events/${encodeURIComponent(id)}/rsvp`, { method: "PUT", body: { status } }),
  remove: (gid: string, id: string, scope: "series" | "occurrence" | "following", occurrence?: string) =>
    api(`/guilds/${gid}/events/${encodeURIComponent(id)}?scope=${scope}${occurrence ? `&occurrence=${encodeURIComponent(occurrence)}` : ""}`, { method: "DELETE" }),
};

export const isTyping = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
};
export const overlayOpen = () => !!document.querySelector('[role="dialog"]');
