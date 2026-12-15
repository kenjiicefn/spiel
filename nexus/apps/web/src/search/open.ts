import { useStore } from "../store";
import { useChat } from "../chat/chatState";
import type { SearchHit } from "./types";

/**
 * Öffnet einen Treffer. Nachrichten springen zur Stelle; Module bekommen die Objekt-ID über sessionStorage
 * (`nexus.<modul>.open`, Rechnungen lösen das bereits auf) und das Fenster-Ereignis `nexus:open-entity`.
 */
export function openHit(hit: Pick<SearchHit, "type" | "id" | "nav">, guildId: string) {
  const { select, openModal } = useStore.getState();
  const n = hit.nav;
  if (hit.type === "member") { openModal("profile", { userId: n.userId ?? hit.id, guildId }); return; }
  if (hit.type === "message" && n.channelId) {
    useChat.setState({ pendingJump: { channelId: n.channelId, messageId: n.messageId ?? hit.id } });
    select(guildId, n.channelId);
    return;
  }
  if (n.module) {
    if (n.entityId) { try { sessionStorage.setItem(`nexus.${n.module}.open`, n.entityId); } catch { /* egal */ } }
    select(guildId, `hub:${n.module}`);
    setTimeout(() => window.dispatchEvent(new CustomEvent("nexus:open-entity", { detail: { module: n.module, type: hit.type, id: n.entityId ?? hit.id } })), 120);
    return;
  }
  if (n.channelId) {
    const detail = { type: hit.type, id: n.docId ?? n.rowId ?? n.entityId ?? hit.id, tableId: n.tableId, folder: n.folder };
    select(guildId, n.channelId);
    setTimeout(() => window.dispatchEvent(new CustomEvent("nexus:open-entity", { detail: { channelId: n.channelId, ...detail } })), 150);
    return;
  }
  select(guildId, null);
}
