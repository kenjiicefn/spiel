// Socket-Event „hub:reminder“ (fällige/überfällige Aufgaben) → Toast mit Link + Ton. Wird aus store.ts lazy geladen.
import { t as tr } from "../../i18n";
import { toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { useStore } from "../../store";

export function showReminder(r: { kind?: "mention" | "assigned"; guildId: string; by?: string; key?: string; title?: string; tasks: { key: string; title: string; overdue: boolean }[] }) {
  if (r?.kind === "mention" || r?.kind === "assigned") {
    playUi("mention");
    toast(<span><b className="font-semibold">{r.by ?? tr("callLobby.jemand")}</b> {r.kind === "mention" ? tr("tasksreminders.hat_dich_erwaehnt") : tr("tasksreminders.hat_dir_eine_aufgabe_zugewiesen")}: {r.key ? `${r.key} ` : ""}{r.title}</span>,
      { kind: "info", duration: 8000, action: { label: tr("chatCodeCards.ansehen"), onClick: () => useStore.getState().select(r.guildId, "hub:tasks") } });
    return;
  }
  if (!r?.tasks?.length) return;
  const over = r.tasks.filter((t) => t.overdue).length;
  const first = r.tasks[0];
  const msg = r.tasks.length === 1
    ? <span><b className="font-semibold">{first.overdue ? tr("insights.ueberfaellig") : tr("tasksView.heute_faellig")}:</b> {first.key} {first.title}</span>
    : <span><b className="font-semibold">{tr("tasksreminders.length_aufgaben_faellig", { length: r.tasks.length })}</b>{over ? tr("tasksreminders.over_ueberfaellig", { over }) : ""}</span>;
  playUi("notify");
  toast(msg, { kind: over ? "warn" : "info", duration: 8000, action: { label: tr("chatCodeCards.ansehen"), onClick: () => useStore.getState().select(r.guildId, "hub:tasks") } });
}
