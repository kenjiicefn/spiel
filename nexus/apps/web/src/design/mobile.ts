// Mobil-Hilfen: Breakpoint-Hook + kleiner Zustand für die Schubladen.
// Breakpoint: unter 768 px (Tailwind `md`) gilt das Handy-Layout.
import { useSyncExternalStore } from "react";
import { create } from "zustand";

const MQ = "(max-width: 767px)";
const sub = (cb: () => void) => {
  const m = window.matchMedia(MQ);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
/** true unter 768 px Breite (Handy-Layout). */
export const isMobileNow = () => typeof window !== "undefined" && window.matchMedia(MQ).matches;
export function useIsMobile() {
  return useSyncExternalStore(sub, isMobileNow, () => false);
}

/** Zustand der Mitglieder-Schublade und des Anrufe-Sheets (die Seitenleisten-Schublade lebt in components/Shortcuts → useNavUi.drawer). */
export const useMobileUi = create<{ calls: boolean }>(() => ({ calls: false }));
export const setCallsSheet = (calls: boolean) => useMobileUi.setState({ calls });
