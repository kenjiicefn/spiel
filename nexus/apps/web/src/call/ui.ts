import { create } from "zustand";

export type Layout = "grid" | "speaker" | "side";
interface CallUi { layout: Layout; panel: "" | "chat" | "people" | "meeting"; help: boolean }
export const useCallUi = create<CallUi>(() => ({
  layout: (localStorage.getItem("nexus.callLayout") as Layout) || "grid", panel: "", help: false,
}));
export const setLayout = (layout: Layout) => { localStorage.setItem("nexus.callLayout", layout); useCallUi.setState({ layout }); };
export const setPanel = (panel: CallUi["panel"]) => useCallUi.setState({ panel });
export const togglePanel = (p: "chat" | "people" | "meeting") => useCallUi.setState((s) => ({ panel: s.panel === p ? "" : p }));
export const setHelp = (help: boolean) => useCallUi.setState({ help });

export function fmtDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(sec).padStart(2, "0")}`;
}
