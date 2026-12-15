// „Zuletzt geöffnet“: lokal pro Nutzergerät, nur IDs und Anzeigetexte (keine Inhalte).
import type { SearchHit } from "./types";

export type RecentEntry =
  | { kind: "local"; id: string; at: number }
  | { kind: "hit"; id: string; at: number; hit: Pick<SearchHit, "id" | "type" | "title" | "subtitle" | "nav" | "snippet" | "at" | "score" | "preview">; guildId: string };

const KEY = "nexus.search.recent.v1";
const MAX = 8;

export function loadRecent(): RecentEntry[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((e) => e && typeof e.id === "string" && (e.kind === "local" || e.kind === "hit")).slice(0, MAX) : [];
  } catch { return []; }
}
export function pushRecent(e: RecentEntry) {
  try {
    const list = [e, ...loadRecent().filter((x) => !(x.kind === e.kind && x.id === e.id))].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch { /* Speicher voll/gesperrt: egal */ }
}
export function clearRecent() { try { localStorage.removeItem(KEY); } catch { /* egal */ } }
