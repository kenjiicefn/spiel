import { t } from "../i18n";
import { Building2, CalendarDays, CheckSquare, FileText, Handshake, Hash, MessageSquare, Paperclip, Receipt, Table2, UserRound, AtSign, NotebookPen, type LucideIcon } from "lucide-react";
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
  message: { group: t("insights.nachrichten"), single: t("chatMessageItem.nachricht"), icon: MessageSquare, color: "#6865f5" },
  task: { group: t("crmDetail.aufgaben"), single: t("calendarEventDialog.aufgabe"), icon: CheckSquare, color: "#30d158" },
  company: { group: t("crmView.firmen"), single: t("crmDetail.firma"), icon: Building2, color: "#0a84ff" },
  contact: { group: t("crmView.kontakte"), single: t("calendarEventDialog.kontakt"), icon: UserRound, color: "#5ac8fa" },
  deal: { group: "Deals", single: "Deal", icon: Handshake, color: "#0a84ff" },
  document: { group: t("searchparse.rechnungen_angebote"), single: t("searchtypes.beleg"), icon: Receipt, color: "#ff9f0a" },
  event: { group: t("calendarView.termine"), single: t("calendarreminders.termin"), icon: CalendarDays, color: "#ff375f" },
  wiki: { group: "Wiki", single: t("searchtypes.wiki_seite"), icon: FileText, color: "#bf5af2" },
  file: { group: t("chatCodeCards.dateien"), single: t("chatChatPanel.datei"), icon: Paperclip, color: "#64d2ff" },
  row: { group: t("searchparse.datenbankzeilen"), single: t("searchtypes.zeile"), icon: Table2, color: "#ffd60a" },
  member: { group: t("guildSettings.personen"), single: "Person", icon: AtSign, color: "#8e8cf8" },
  meeting: { group: t("meetings.title"), single: t("meetings.single"), icon: NotebookPen, color: "#e0527a" },
  channel: { group: t("chatComposer.kanaele"), single: t("connectorsProviderSheet.kanal"), icon: Hash, color: "#7d8590" },
};

/** Reihenfolge der Filter-Chips (Tab) */
export const FILTER_ORDER: SearchType[] = ["message", "task", "company", "contact", "deal", "document", "event", "wiki", "file", "row", "member", "channel", "meeting"];
