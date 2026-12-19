import { t, getLocale } from "../i18n";
import { AtSign, ClipboardCheck, Clock, CalendarCheck, ShieldCheck, Info, Receipt, Bell, Sunrise, CalendarClock, type LucideIcon } from "lucide-react";

export type Category = "mentions" | "assignments" | "due" | "commitments" | "approvals" | "system";
export const CATEGORIES: { id: Category; label: string; color: string; icon: LucideIcon }[] = [
  { id: "mentions", label: t("notificationstypes.erwaehnungen"), color: "#0a84ff", icon: AtSign },
  { id: "assignments", label: t("notificationstypes.zuweisungen"), color: "#30d158", icon: ClipboardCheck },
  { id: "due", label: t("notificationstypes.faelligkeiten"), color: "#ff9f0a", icon: Clock },
  { id: "commitments", label: t("notificationstypes.zusagen"), color: "#ff375f", icon: CalendarCheck },
  { id: "approvals", label: t("notificationstypes.freigaben"), color: "#bf5af2", icon: ShieldCheck },
  { id: "system", label: "System", color: "#8e8e93", icon: Info },
];
export const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<Category, (typeof CATEGORIES)[number]>;

/** Symbol je Typ (fällt auf das der Kategorie zurück). */
export const TYPE_ICON: Record<string, LucideIcon> = { invoice: Receipt, reminder: CalendarClock, digest: Sunrise, system: Bell };

export const TYPES: { id: string; label: string; hint: string }[] = [
  { id: "mention", label: t("notificationstypes.erwaehnungen"), hint: t("notificationstypes.jemand_erwaehnt_dich_im_chat") },
  { id: "assignment", label: t("notificationstypes.aufgaben_zuweisungen"), hint: t("notificationstypes.dir_wird_eine_aufgabe_zugewiesen") },
  { id: "due", label: t("notificationstypes.faellige_aufgaben_beitraege"), hint: t("notificationstypes.heute_faellig_oder_ueberfaellig") },
  { id: "reminder", label: t("notificationstypes.termin_erinnerungen"), hint: t("notificationstypes.kurz_vor_deinen_terminen") },
  { id: "invite", label: t("notificationstypes.kalender_einladungen"), hint: t("notificationstypes.du_wirst_zu_einem_termin") },
  { id: "rsvp", label: t("notificationstypes.zu_und_absagen"), hint: t("notificationstypes.antworten_auf_deine_termine") },
  { id: "approval", label: t("notificationstypes.freigaben"), hint: t("notificationstypes.freigabe_anfragen_im_social_planer") },
  { id: "invoice", label: t("notificationstypes.rechnungen_mahnungen"), hint: t("notificationstypes.ueberfaellige_rechnungen") },
  { id: "system", label: t("notificationstypes.system_hinweise"), hint: t("notificationstypes.wichtige_meldungen_von_nexus") },
  { id: "digest", label: t("notificationstypes.tageszusammenfassung"), hint: t("notificationstypes.dein_ueberblick_am_morgen") },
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
  return d.toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" });
}
/** Tagesüberschrift für die Gruppierung der Liste. */
export function dayLabel(iso: string, now = Date.now()): string {
  const d = new Date(iso), n = new Date(now);
  if (d.toDateString() === n.toDateString()) return "Heute";
  if (d.toDateString() === new Date(now - DAY).toDateString()) return "Gestern";
  return d.toLocaleDateString(getLocale(), { weekday: "long", day: "numeric", month: "long", ...(d.getFullYear() !== n.getFullYear() ? { year: "numeric" } : {}) });
}
