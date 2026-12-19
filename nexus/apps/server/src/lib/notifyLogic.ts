/** Reine Logik der Benachrichtigungszentrale (ohne Datenbank): Typen, Kategorien, Ruhezeiten, Fokus, Einstellungen, Zusammenfassung. */

export const NOTIFICATION_TYPES = ["mention", "assignment", "due", "reminder", "invite", "rsvp", "approval", "invoice", "system", "digest"] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const CATEGORIES = ["mentions", "assignments", "due", "commitments", "approvals", "system"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  mentions: "Erwähnungen", assignments: "Zuweisungen", due: "Fälligkeiten", commitments: "Zusagen", approvals: "Freigaben", system: "System",
};

export const TYPE_LABEL: Record<NotificationType, string> = {
  mention: "Erwähnungen", assignment: "Aufgaben-Zuweisungen", due: "Fällige Aufgaben", reminder: "Termin-Erinnerungen", invite: "Kalender-Einladungen",
  rsvp: "Zu- und Absagen", approval: "Freigaben", invoice: "Rechnungen & Mahnungen", system: "System & Hinweise", digest: "Tageszusammenfassung",
};

const CATEGORY_OF: Record<NotificationType, Category> = {
  mention: "mentions", assignment: "assignments", due: "due", reminder: "due", invoice: "due",
  invite: "commitments", rsvp: "commitments", approval: "approvals", system: "system", digest: "system",
};
export const categoryOf = (t: string): Category => CATEGORY_OF[t as NotificationType] ?? "system";
export const isType = (t: unknown): t is NotificationType => typeof t === "string" && (NOTIFICATION_TYPES as readonly string[]).includes(t);
export const isCategory = (c: unknown): c is Category => typeof c === "string" && (CATEGORIES as readonly string[]).includes(c);

// ---------------------------------------------------------------- Einstellungen
export interface TypePref { inApp: boolean; push: boolean; sound: boolean }
export interface Prefs {
  types: Record<NotificationType, TypePref>;
  dnd: { enabled: boolean; from: string; to: string; days: number[] };  // days: 0=So … 6=Sa; leer = jeden Tag
  focus: { allowMentions: boolean };
  digest: { enabled: boolean; time: string };
  tz: string;
}

export const DEFAULT_TYPE_PREF: TypePref = { inApp: true, push: true, sound: true };
export function defaultPrefs(): Prefs {
  const types = {} as Record<NotificationType, TypePref>;
  for (const t of NOTIFICATION_TYPES) types[t] = { ...DEFAULT_TYPE_PREF };
  types.digest = { inApp: true, push: false, sound: false };
  types.rsvp = { inApp: true, push: false, sound: true };
  return { types, dnd: { enabled: false, from: "22:00", to: "07:00", days: [] }, focus: { allowMentions: false }, digest: { enabled: false, time: "08:00" }, tz: "Europe/Berlin" };
}

export const isHHMM = (s: unknown): s is string => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const toMinutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
export function isValidTz(tz: unknown): tz is string {
  if (typeof tz !== "string" || !tz || tz.length > 64) return false;
  try { new Intl.DateTimeFormat("de-DE", { timeZone: tz }); return true; } catch { return false; }
}

/** Gespeicherte (evtl. unvollständige/fremde) Einstellungen auf einen gültigen Stand bringen. */
export function normalizePrefs(raw: any): Prefs {
  const d = defaultPrefs();
  if (!raw || typeof raw !== "object") return d;
  for (const t of NOTIFICATION_TYPES) {
    const r = raw.types?.[t];
    if (r && typeof r === "object") d.types[t] = { inApp: r.inApp !== undefined ? !!r.inApp : true, push: r.push !== undefined ? !!r.push : d.types[t].push, sound: r.sound !== undefined ? !!r.sound : d.types[t].sound };
  }
  const n = raw.dnd;
  if (n && typeof n === "object") {
    d.dnd = {
      enabled: !!n.enabled, from: isHHMM(n.from) ? n.from : d.dnd.from, to: isHHMM(n.to) ? n.to : d.dnd.to,
      days: Array.isArray(n.days) ? [...new Set<number>(n.days.map(Number).filter((x: number) => Number.isInteger(x) && x >= 0 && x <= 6))].sort() : [],
    };
  }
  if (raw.focus && typeof raw.focus === "object") d.focus.allowMentions = !!raw.focus.allowMentions;
  if (raw.digest && typeof raw.digest === "object") d.digest = { enabled: !!raw.digest.enabled, time: isHHMM(raw.digest.time) ? raw.digest.time : d.digest.time };
  if (isValidTz(raw.tz)) d.tz = raw.tz;
  return d;
}

// ---------------------------------------------------------------- Zeit in Zeitzone
export function localParts(now: Date, tz: string): { minutes: number; day: number; date: string } {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short" });
  const p: Record<string, string> = {};
  for (const x of f.formatToParts(now)) p[x.type] = x.value;
  const h = Number(p.hour) % 24;
  return { minutes: h * 60 + Number(p.minute), day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday), date: `${p.year}-${p.month}-${p.day}` };
}

/** Liegt „jetzt“ in den Ruhezeiten? Fenster über Mitternacht (22:00–07:00) zählt zum Starttag. */
export function inQuietHours(dnd: Prefs["dnd"], now: Date, tz: string): boolean {
  if (!dnd.enabled) return false;
  const { minutes, day } = localParts(now, tz);
  const a = toMinutes(dnd.from), b = toMinutes(dnd.to);
  if (a === b) return true; // ganztägig
  const days = dnd.days;
  const on = (d: number) => !days.length || days.includes(d);
  if (a < b) return on(day) && minutes >= a && minutes < b;
  if (minutes >= a) return on(day);
  if (minutes < b) return on((day + 6) % 7);
  return false;
}

export interface Delivery { inApp: boolean; push: boolean; sound: boolean; silentReason: null | "dnd" | "focus" }

/** Wie wird eine Benachrichtigung zugestellt? Ruhezeiten und Fokus unterdrücken Push und Ton, nicht den Posteingang. */
export function decideDelivery(prefs: Prefs, type: NotificationType, now: Date, focusUntil: Date | null): Delivery {
  const p = prefs.types[type] ?? DEFAULT_TYPE_PREF;
  if (!p.inApp) return { inApp: false, push: false, sound: false, silentReason: null };
  const focus = !!focusUntil && focusUntil > now && !(prefs.focus.allowMentions && type === "mention");
  const dnd = inQuietHours(prefs.dnd, now, prefs.tz);
  if (focus) return { inApp: true, push: false, sound: false, silentReason: "focus" };
  if (dnd) return { inApp: true, push: false, sound: false, silentReason: "dnd" };
  return { inApp: true, push: p.push, sound: p.sound, silentReason: null };
}

/** Socket-Events der Module, die in der Oberfläche als Toast (+ Ton) erscheinen. Der Posteingang hat über `notify` jeweils einen eigenen Eintrag. */
export const TOAST_EVENTS = ["hub:reminder", "calendar:reminder", "calendar:invite", "calendar:rsvp", "calendar:booking", "calendar:timesheet", "social:notify"] as const;
export const isToastEvent = (ev: string) => (TOAST_EVENTS as readonly string[]).includes(ev);
/** Zu welchem Benachrichtigungstyp gehört ein Modul-Toast (bestimmt Einstellungen, Erwähnungs-Ausnahme im Fokus)? */
export function toastType(ev: string, data: any): NotificationType {
  const kind = typeof data?.kind === "string" ? data.kind : "";
  switch (ev) {
    case "hub:reminder": return kind === "mention" ? "mention" : kind === "assigned" ? "assignment" : "due";
    case "calendar:reminder": return "reminder";
    case "calendar:invite": return "invite";
    case "calendar:rsvp": return "rsvp";
    case "social:notify": return kind === "due" ? "reminder" : "approval";
    default: return "system";
  }
}
/** Soll dieser Modul-Toast jetzt unterdrückt werden (Ruhezeiten, Fokus oder Typ in der App abgeschaltet)? Der Posteingangs-Eintrag bleibt. */
export function toastSuppressed(prefs: Prefs, ev: string, data: unknown, now: Date, focusUntil: Date | null): boolean {
  if (!isToastEvent(ev)) return false;
  const d = decideDelivery(prefs, toastType(ev, data), now, focusUntil);
  return !d.inApp || !!d.silentReason;
}

/** Query-Boolean: z.coerce.boolean() macht aus "false" true – hier zählen nur 1/true/yes/on als wahr. */
export const queryBool = (v: unknown): boolean | undefined => {
  if (v === undefined || v === null || v === "") return undefined;
  if (typeof v === "boolean") return v;
  return ["1", "true", "yes", "on"].includes(String(v).toLowerCase());
};

// ---------------------------------------------------------------- Inhalte bereinigen
export const clip = (s: unknown, n: number) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, n);

/** Sprungziel (Link) bereinigen: nur bekannte Felder, kurze Strings. */
export function cleanLink(l: any): Record<string, string> {
  const out: Record<string, string> = {};
  if (!l || typeof l !== "object") return out;
  for (const k of ["guildId", "channelId", "messageId", "taskId", "eventId", "postId", "documentId", "approvalId", "hub", "module"]) {
    if (typeof l[k] === "string" && l[k]) out[k] = l[k].slice(0, 80);
  }
  return out;
}

/** Push-Text ohne sensible Inhalte: nur Titel (gekürzt) und Typ-Kennung. */
export function pushPayload(n: { id: string; type: string; title: string }) {
  return { id: n.id, type: n.type, title: clip(n.title, 80), tag: `nx-${n.type}` };
}

// ---------------------------------------------------------------- Tageszusammenfassung
export function digestText(opts: { unread: Partial<Record<Category, number>>; dueToday: number; overdue: number }): { title: string; body: string } | null {
  const total = Object.values(opts.unread).reduce((a, b) => a + (b ?? 0), 0);
  if (!total && !opts.dueToday && !opts.overdue) return null;
  const parts: string[] = [];
  if (opts.overdue) parts.push(`${opts.overdue} überfällige Aufgabe${opts.overdue === 1 ? "" : "n"}`);
  if (opts.dueToday) parts.push(`${opts.dueToday} heute fällig`);
  const ONE: Record<string, string> = { mentions: "Erwähnung", assignments: "Zuweisung", due: "Fälligkeit", commitments: "Zusage", approvals: "Freigabe", system: "Systemhinweis" };
  const MANY: Record<string, string> = { mentions: "Erwähnungen", assignments: "Zuweisungen", due: "Fälligkeiten", commitments: "Zusagen", approvals: "Freigaben", system: "Systemhinweise" };
  for (const c of CATEGORIES) { const n = opts.unread[c] ?? 0; if (n) parts.push(`${n} ${n === 1 ? (ONE[c] ?? CATEGORY_LABEL[c]) : (MANY[c] ?? CATEGORY_LABEL[c])}`); }
  return { title: "Deine Tageszusammenfassung", body: parts.join(" · ") };
}

/** Ist die Tageszusammenfassung jetzt fällig? (Uhrzeit erreicht, heute noch nicht gesendet.) */
export function digestDue(prefs: Prefs, now: Date, lastDigestOn: string | null): boolean {
  if (!prefs.digest.enabled) return false;
  const lp = localParts(now, prefs.tz);
  return lp.date !== lastDigestOn && lp.minutes >= toMinutes(prefs.digest.time);
}

/** Zugehörigen Link-Text (Sprungziel) für Anzeige/Claude kurz beschreiben. */
export function describeLink(link: Record<string, string>): string {
  if (link.taskId) return `Aufgabe ${link.taskId}`;
  if (link.eventId) return `Termin ${link.eventId}`;
  if (link.postId) return `Social-Beitrag ${link.postId}`;
  if (link.documentId) return `Dokument ${link.documentId}`;
  if (link.channelId) return `Kanal ${link.channelId}`;
  if (link.hub) return `Modul ${link.hub}`;
  return "";
}
