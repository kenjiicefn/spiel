// Globaler Einstiegspunkt: öffnet den Assist-Dialog per Ereignis (z. B. aus der Befehlspalette).
import { lazy, Suspense, useEffect, useState } from "react";
import type { AssistItem } from "./shared";

const Runner = lazy(() => import("./AssistMenu").then((m) => ({ default: m.AssistRunner })));

/** Aus Code heraus eine Schnellaktion starten (Dialog erscheint, sobald `AssistHost` gemountet ist). */
export function openAssist(guildId: string, item: AssistItem) {
  window.dispatchEvent(new CustomEvent("nexus:assist", { detail: { guildId, item } }));
}

export default function AssistHost() {
  const [run, setRun] = useState<{ guildId: string; item: AssistItem; key: number } | null>(null);
  useEffect(() => {
    const h = (e: Event) => { const d = (e as CustomEvent).detail; if (d?.guildId && d?.item?.action) setRun({ guildId: d.guildId, item: d.item, key: Date.now() }); };
    window.addEventListener("nexus:assist", h);
    return () => window.removeEventListener("nexus:assist", h);
  }, []);
  if (!run) return null;
  return <Suspense fallback={null}><Runner key={run.key} guildId={run.guildId} item={run.item} onClose={() => setRun(null)} /></Suspense>;
}
