import { useStore } from "../store";
import { openTarget, targetFromHit } from "../deeplink";
import type { SearchHit } from "./types";

/**
 * Öffnet einen Treffer über das einheitliche Deep-Link-Muster (`deeplink.ts`): Nachrichten springen zur Stelle,
 * Aufgaben/Termine/Kunden/Belege öffnen im Modul ihr Detail, Wiki-Seiten/Dateien/Datenbankzeilen im jeweiligen Kanal.
 */
export function openHit(hit: Pick<SearchHit, "type" | "id" | "nav">, guildId: string) {
  const { select, openModal } = useStore.getState();
  const n = hit.nav;
  if (hit.type === "member") { openModal("profile", { userId: n.userId ?? hit.id, guildId }); return; }
  const target = targetFromHit(hit, guildId);
  if (target) { openTarget(target); return; }
  if (n.module) { select(guildId, `hub:${n.module}`); return; }
  if (n.channelId) { select(guildId, n.channelId); return; }
  select(guildId, null);
}
