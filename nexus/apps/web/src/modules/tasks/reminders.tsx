// Socket-Event „hub:reminder“ (fällige/überfällige Aufgaben) → Toast mit Link + Ton. Wird aus store.ts lazy geladen.
import { toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { useStore } from "../../store";

export function showReminder(r: { guildId: string; tasks: { key: string; title: string; overdue: boolean }[] }) {
  if (!r?.tasks?.length) return;
  const over = r.tasks.filter((t) => t.overdue).length;
  const first = r.tasks[0];
  const msg = r.tasks.length === 1
    ? <span><b className="font-semibold">{first.overdue ? "Überfällig" : "Heute fällig"}:</b> {first.key} {first.title}</span>
    : <span><b className="font-semibold">{r.tasks.length} Aufgaben fällig</b>{over ? ` (${over} überfällig)` : ""}</span>;
  playUi("notify");
  toast(msg, { kind: over ? "warn" : "info", duration: 8000, action: { label: "Ansehen", onClick: () => useStore.getState().select(r.guildId, "hub:tasks") } });
}
