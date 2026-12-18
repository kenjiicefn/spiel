// Anwesenheit und „zuletzt geöffnet“: wird nur gesendet, wenn die Person es in den Team-Stand-Freigaben erlaubt hat.
import { useEffect } from "react";
import { api } from "../../api";
import { useStore } from "../../store";
import { useVoice } from "../../voice";
import type { DeepTarget } from "../../deeplink";
import { loadMyPrefs, cachedPrefs, useMyPrefs } from "./standApi";

const BEAT_MS = 45_000;
const RECENT_KINDS = new Set(["task", "company", "contact", "deal", "document", "wiki"]);

/** Einmal in App eingehängt: sendet alle 45 s, in welchem Bereich du gerade bist – nur bei Freigabe „Status“. */
export function useTeamPresence() {
  const guildId = useStore((s) => s.guildId);
  const channelId = useStore((s) => s.channelId);
  const inCall = useVoice((s) => !!s.channelId);
  const { prefs } = useMyPrefs(guildId);
  const view = inCall ? "call" : channelId?.startsWith("hub:") ? channelId.slice(4) : channelId ? "chat" : null;
  const on = !!guildId && !!prefs?.presence;
  useEffect(() => {
    if (!on || !guildId) return;
    let stop = false;
    const beat = () => { if (!stop && !document.hidden) api(`/guilds/${guildId}/team/presence`, { body: { view } }).catch(() => {}); };
    beat();
    const t = setInterval(beat, BEAT_MS);
    document.addEventListener("visibilitychange", beat);
    return () => { stop = true; clearInterval(t); document.removeEventListener("visibilitychange", beat); };
  }, [on, guildId, view]);
}

/** Öffnen über Deep-Link (Suche, Benachrichtigung, Team-Stand): merkt das Objekt, aber nur bei Freigabe „Zuletzt geöffnet“. */
export function trackOpen(t: DeepTarget) {
  const gid = t.guildId;
  if (!gid || !RECENT_KINDS.has(t.kind)) return;
  const go = (p: { recent: boolean } | null) => { if (p?.recent) api(`/guilds/${gid}/team/recent`, { body: { kind: t.kind, id: t.id } }).catch(() => {}); };
  const c = cachedPrefs(gid);
  if (c) go(c); else loadMyPrefs(gid).then(go).catch(() => {});
}
