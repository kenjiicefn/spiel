// Social-Planer-Benachrichtigungen: Socket-Event „social:notify“ (Planzeitpunkt erreicht, Freigabe angefragt/erteilt, Änderungswunsch)
// → Toast + Ton (+ System-Benachrichtigung im Hintergrund). Einmal beim App-Start aufrufen: installSocialReminders(). Mehrfachaufrufe sind unschädlich.
import { t as tr } from "../../i18n";
import { getSocket } from "../../api";
import { toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { useStore } from "../../store";

export type SocialNotify = { kind: "due" | "approval_request" | "approved" | "changes"; guildId: string; postId: string; title: string; by?: string; note?: string; platforms?: string[] };

/** Öffnet den Beitrag im Social-Planer (auch wenn die Ansicht erst geladen wird). */
export function openSocialPost(guildId: string, postId: string) {
  sessionStorage.setItem("nexus.social.open", postId);
  useStore.getState().select(guildId, "hub:social");
  window.dispatchEvent(new CustomEvent("nexus:social-open", { detail: { postId } }));
}

export function showSocialNotify(n: SocialNotify) {
  if (!n?.postId) return;
  const t = `„${n.title}“`;
  const text = n.kind === "due" ? tr("socialreminders.jetzt_veroeffentlichen_t", { t })
    : n.kind === "approval_request" ? `${n.by ?? tr("callLobby.jemand")} bittet um Freigabe: ${t}`
    : n.kind === "approved" ? `${n.by ?? tr("callLobby.jemand")} hat ${t} freigegeben ✓`
    : `${n.by ?? tr("callLobby.jemand")} wünscht Änderungen an ${t}${n.note ? `: ${n.note.slice(0, 80)}` : ""}`;
  playUi(n.kind === "approved" ? "complete" : "notify");
  toast(text, { kind: n.kind === "changes" ? "warn" : n.kind === "approved" ? "success" : "info", duration: 10000, action: { label: tr("chatchatState.oeffnen"), onClick: () => openSocialPost(n.guildId, n.postId) } });
  if (document.hidden && "Notification" in window && Notification.permission === "granted") {
    try { new Notification(tr("connectorsHealth.social_planer"), { body: text, tag: `social-${n.kind}-${n.postId}` }); } catch { /* */ }
  }
}

let installed: { socket: unknown; off: () => void } | null = null;
export function installSocialReminders(): () => void {
  const s = getSocket();
  if (installed?.socket === s) return installed.off;
  installed?.off();
  const h = (n: SocialNotify) => showSocialNotify(n);
  s.on("social:notify", h);
  installed = { socket: s, off: () => { s.off("social:notify", h); installed = null; } };
  return installed.off;
}
