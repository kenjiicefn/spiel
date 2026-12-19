// Globale Live-Region für Bildschirmleser: announce("Neue Nachricht von Anna: …").
import { useSyncExternalStore } from "react";

let state = { polite: "", assertive: "", n: 0 };
const subs = new Set<() => void>();
export function announce(text: string, mode: "polite" | "assertive" = "polite") {
  // abwechselnd ein Zero-Width-Zeichen anhängen, damit gleiche Texte erneut vorgelesen werden
  state = { ...state, [mode]: text + (state.n % 2 ? "​" : ""), n: state.n + 1 };
  subs.forEach((f) => f());
}
export function LiveRegion() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state);
  return (
    <>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" data-live="polite">{s.polite}</div>
      <div className="sr-only" role="alert" aria-live="assertive" aria-atomic="true" data-live="assertive">{s.assertive}</div>
    </>
  );
}
