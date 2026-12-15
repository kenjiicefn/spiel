import { Building2, CalendarDays, CheckSquare, FileText, Handshake, Hash, MessageSquare, Paperclip, Receipt, Table2, UserRound, AtSign, type LucideIcon } from "lucide-react";
import type { SearchType } from "./parse";

export type { SearchType };
export type Seg = { t: string; h?: boolean };
export interface SearchHit {
  id: string; type: SearchType; title: Seg[]; subtitle: string; snippet: Seg[]; at: string | null; score: number;
  nav: { channelId?: string | null; messageId?: string; module?: string; entityId?: string; docId?: string; tableId?: string; rowId?: string; userId?: string; folder?: string };
  preview: { text: string; fields: { label: string; value: string }[] };
}
export interface SearchResponse { q: string; tokens: string[]; types: SearchType[]; tookMs: number; counts: Partial<Record<SearchType, number>>; results: SearchHit[]; skipped: SearchType[] }

export const TYPE_META: Record<SearchType, { group: string; single: string; icon: LucideIcon; color: string }> = {
  message: { group: "Nachrichten", single: "Nachricht", icon: MessageSquare, color: "#6865f5" },
  task: { group: "Aufgaben", single: "Aufgabe", icon: CheckSquare, color: "#30d158" },
  company: { group: "Firmen", single: "Firma", icon: Building2, color: "#0a84ff" },
  contact: { group: "Kontakte", single: "Kontakt", icon: UserRound, color: "#5ac8fa" },
  deal: { group: "Deals", single: "Deal", icon: Handshake, color: "#0a84ff" },
  document: { group: "Rechnungen & Angebote", single: "Beleg", icon: Receipt, color: "#ff9f0a" },
  event: { group: "Termine", single: "Termin", icon: CalendarDays, color: "#ff375f" },
  wiki: { group: "Wiki", single: "Wiki-Seite", icon: FileText, color: "#bf5af2" },
  file: { group: "Dateien", single: "Datei", icon: Paperclip, color: "#64d2ff" },
  row: { group: "Datenbankzeilen", single: "Zeile", icon: Table2, color: "#ffd60a" },
  member: { group: "Personen", single: "Person", icon: AtSign, color: "#8e8cf8" },
  channel: { group: "Kanäle", single: "Kanal", icon: Hash, color: "#7d8590" },
};

/** Reihenfolge der Filter-Chips (Tab) */
export const FILTER_ORDER: SearchType[] = ["message", "task", "company", "contact", "deal", "document", "event", "wiki", "file", "row", "member", "channel"];
