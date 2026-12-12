// Termin-Erinnerungen: Socket-Event „calendar:reminder“ → Toast + Ton (+ System-Benachrichtigung, wenn der Tab im Hintergrund ist).
// Einmal beim App-Start aufrufen (App.tsx): installCalendarReminders(). Mehrfachaufrufe sind unschädlich.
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
  const when = r.all_day ? "heute" : mins <= 0 ? "jetzt" : mins < 60 ? `in ${mins} Min.` : `um ${start.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}`;
  return `${r.title} – ${when}${r.location ? ` · ${r.location}` : ""}`;
}

export function showCalendarReminder(r: CalendarReminder) {
  if (!r?.title) return;
  const text = reminderText(r);
  playUi("notify");
  const sel = useStore.getState().select;
  toast(`Termin: ${text}`, {
    kind: "info", duration: 10000,
    action: r.video_channel_id ? { label: "Beitreten", onClick: () => sel(r.guildId, r.video_channel_id!) } : { label: "Öffnen", onClick: () => sel(r.guildId, "hub:calendar") },
  });
  if (document.hidden && "Notification" in window && Notification.permission === "granted") {
    try { new Notification("Termin", { body: text, tag: `cal-${r.eventId}-${r.start}` }); } catch { /* */ }
  }
}

/** Registriert den Listener am aktuellen Socket. Gibt eine Abmelde-Funktion zurück. */
export function installCalendarReminders(): () => void {
  const s = getSocket();
  if (installed?.socket === s) return installed.off;
  installed?.off();
  const h = (r: CalendarReminder) => showCalendarReminder(r);
  s.on("calendar:reminder", h);
  const off = () => { s.off("calendar:reminder", h); if (installed?.socket === s) installed = null; };
  installed = { socket: s, off };
  return off;
}
