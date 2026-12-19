// Termin-Erinnerungen: Socket-Event „calendar:reminder“ → Toast + Ton (+ System-Benachrichtigung, wenn der Tab im Hintergrund ist).
// Einmal beim App-Start aufrufen (App.tsx): installCalendarReminders(). Mehrfachaufrufe sind unschädlich.
import { t, getLocale } from "../../i18n";
import { getSocket } from "../../api";
import { toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { useStore } from "../../store";

export type CalendarReminder = {
  guildId: string; guildName?: string; eventId: string; title: string; start: string; end: string; all_day: boolean;
  minutes: number; location: string | null; video_channel_id: string | null;
};

let installed: { socket: unknown; off: () => void } | null = null;

export function reminderText(r: CalendarReminder, now = Date.now()) {
  const start = new Date(r.start);
  const mins = Math.round((start.getTime() - now) / 60000);
  const when = r.all_day ? "heute" : mins <= 0 ? "jetzt" : mins < 60 ? t("calendarreminders.in_mins_min", { mins }) : `um ${start.toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" })}`;
  return `${r.title} – ${when}${r.location ? ` · ${r.location}` : ""}`;
}

export function showCalendarReminder(r: CalendarReminder) {
  if (!r?.title) return;
  const text = reminderText(r);
  playUi("notify");
  const sel = useStore.getState().select;
  toast(`Termin: ${text}`, {
    kind: "info", duration: 10000,
    action: r.video_channel_id ? { label: t("guildSettings.beitreten"), onClick: () => sel(r.guildId, r.video_channel_id!) } : { label: t("chatchatState.oeffnen"), onClick: () => sel(r.guildId, "hub:calendar") },
  });
  if (document.hidden && "Notification" in window && Notification.permission === "granted") {
    try { new Notification(t("calendarreminders.termin"), { body: text, tag: `cal-${r.eventId}-${r.start}` }); } catch { /* */ }
  }
}

const fmtWhen = (iso: string, allDay?: boolean) => new Date(iso).toLocaleString(getLocale(), allDay ? { weekday: "short", day: "2-digit", month: "2-digit" } : { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const STATUS: Record<string, string> = { accepted: "hat zugesagt", declined: "hat abgesagt", tentative: t("calendarreminders.hat_mit_vielleicht_geantwortet") };

/** Weitere Kalender-Ereignisse: Einladung, Zu-/Absage, neue Buchung, Stundenzettel. */
function installExtra(s: ReturnType<typeof getSocket>) {
  const sel = useStore.getState().select;
  const open = (g: string) => () => sel(g, "hub:calendar");
  const hs: [string, (p: any) => void][] = [
    ["calendar:invite", (p) => { playUi("notify"); toast(t("calendarreminders.by_hat_dich_zu_title", { by: p.by, title: p.title, v: fmtWhen(p.start, p.all_day) }), { kind: "info", duration: 9000, action: { label: t("chatCodeCards.ansehen"), onClick: open(p.guildId) } }); }],
    ["calendar:rsvp", (p) => { playUi("notify"); toast(`${p.name} ${STATUS[p.status] ?? "hat geantwortet"}: ${p.title}`, { kind: p.status === "declined" ? "info" : "success", action: { label: t("chatchatState.oeffnen"), onClick: open(p.guildId) } }); }],
    ["calendar:booking", (p) => { playUi("notify"); toast(p.kind === "cancelled" ? t("calendarreminders.name_hat_title_am_v", { name: p.name, title: p.title, v: fmtWhen(p.start) }) : `${p.name} hat „${p.title}“ gebucht · ${fmtWhen(p.start)}`, { kind: "info", duration: 10000, action: { label: t("chatchatState.oeffnen"), onClick: open(p.guildId) } }); }],
    ["calendar:timesheet", (p) => { playUi("notify"); toast(p.status === "submitted" ? t("calendarreminders.name_hat_einen_stundenzettel_eingereicht", { name: p.name }) : p.status === "approved" ? t("calendarreminders.name_hat_deinen_stundenzettel_freigegeben", { name: p.name }) : p.status === "rejected" ? `${p.name} hat deinen Stundenzettel abgelehnt${p.note ? `: ${p.note}` : ""}` : `${p.name} hat deine Woche wieder geöffnet`, { kind: "info", duration: 9000, action: { label: t("chatchatState.oeffnen"), onClick: open(p.guildId) } }); }],
  ];
  for (const [e, h] of hs) s.on(e, h);
  return () => { for (const [e, h] of hs) s.off(e, h); };
}

/** Registriert den Listener am aktuellen Socket. Gibt eine Abmelde-Funktion zurück. */
export function installCalendarReminders(): () => void {
  const s = getSocket();
  if (installed?.socket === s) return installed.off;
  installed?.off();
  const h = (r: CalendarReminder) => showCalendarReminder(r);
  s.on("calendar:reminder", h);
  const offExtra = installExtra(s);
  const off = () => { s.off("calendar:reminder", h); offExtra(); if (installed?.socket === s) installed = null; };
  installed = { socket: s, off };
  return off;
}
