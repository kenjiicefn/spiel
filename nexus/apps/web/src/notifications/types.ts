import { AtSign, ClipboardCheck, Clock, CalendarCheck, ShieldCheck, Info, Receipt, Bell, Sunrise, CalendarClock, type LucideIcon } from "lucide-react";

export type Category = "mentions" | "assignments" | "due" | "commitments" | "approvals" | "system";
export const CATEGORIES: { id: Category; label: string; color: string; icon: LucideIcon }[] = [
  { id: "mentions", label: "Erwähnungen", color: "#0a84ff", icon: AtSign },
  { id: "assignments", label: "Zuweisungen", color: "#30d158", icon: ClipboardCheck },
  { id: "due", label: "Fälligkeiten", color: "#ff9f0a", icon: Clock },
  { id: "commitments", label: "Zusagen", color: "#ff375f", icon: CalendarCheck },
  { id: "approvals", label: "Freigaben", color: "#bf5af2", icon: ShieldCheck },
  { id: "system", label: "System", color: "#8e8e93", icon: Info },
];
export const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<Category, (typeof CATEGORIES)[number]>;

/** Symbol je Typ (fällt auf das der Kategorie zurück). */
export const TYPE_ICON: Record<string, LucideIcon> = { invoice: Receipt, reminder: CalendarClock, digest: Sunrise, system: Bell };

export const TYPES: { id: string; label: string; hint: string }[] = [
  { id: "mention", label: "Erwähnungen", hint: "Jemand erwähnt dich im Chat oder in einem Kommentar" },
  { id: "assignment", label: "Aufgaben-Zuweisungen", hint: "Dir wird eine Aufgabe zugewiesen" },
  { id: "due", label: "Fällige Aufgaben & Beiträge", hint: "Heute fällig oder überfällig" },
  { id: "reminder", label: "Termin-Erinnerungen", hint: "Kurz vor deinen Terminen" },
  { id: "invite", label: "Kalender-Einladungen", hint: "Du wirst zu einem Termin eingeladen" },
  { id: "rsvp", label: "Zu- und Absagen", hint: "Antworten auf deine Termine" },
  { id: "approval", label: "Freigaben", hint: "Freigabe-Anfragen im Social-Planer und von Claude" },
  { id: "invoice", label: "Rechnungen & Mahnungen", hint: "Überfällige Rechnungen" },
  { id: "system", label: "System & Hinweise", hint: "Wichtige Meldungen von Nexus" },
  { id: "digest", label: "Tageszusammenfassung", hint: "Dein Überblick am Morgen" },
];

export interface NItem {
  id: string; type: string; category: Category; title: string; body: string; guildId: string | null; link: Record<string, string>;
  data: Record<string, any>; silent: boolean; createdAt: string; readAt: string | null;
  actor: { id: string; display_name: string; avatar_url: string | null } | null;
}
export interface Unread { total: number; byCategory: Record<Category, number> }
export interface TypePref { inApp: boolean; push: boolean; sound: boolean }
export interface Prefs {
  types: Record<string, TypePref>;
  dnd: { enabled: boolean; from: string; to: string; days: number[] };
  focus: { allowMentions: boolean };
  digest: { enabled: boolean; time: string };
  tz: string;
}

export const emptyUnread = (): Unread => ({ total: 0, byCategory: { mentions: 0, assignments: 0, due: 0, commitments: 0, approvals: 0, system: 0 } });

const DAY = 86_400_000;
export function timeAgo(iso: string, now = Date.now()): string {
  const d = new Date(iso), s = Math.max(0, Math.round((now - d.getTime()) / 1000));
  if (s < 45) return "gerade eben";
  const m = Math.round(s / 60); if (m < 60) return `vor ${m} Min.`;
  const h = Math.round(m / 60); if (h < 24 && new Date(now).toDateString() === d.toDateString()) return `vor ${h} Std.`;
  return d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}
/** Tagesüberschrift für die Gruppierung der Liste. */
export function dayLabel(iso: string, now = Date.now()): string {
  const d = new Date(iso), n = new Date(now);
  if (d.toDateString() === n.toDateString()) return "Heute";
  if (d.toDateString() === new Date(now - DAY).toDateString()) return "Gestern";
  return d.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", ...(d.getFullYear() !== n.getFullYear() ? { year: "numeric" } : {}) });
}
