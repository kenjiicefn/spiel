// Gemeinsame Typen und Helfer der Besprechungen (Hub-Seite, Dialoge, Call-Panel).
import { t, fmtDateTime } from "../../i18n";

export type Consent = "granted" | "declined" | "withdrawn";
export interface MeetingParticipant { user_id: string; display_name: string; avatar_url?: string | null; consent: Consent }
export interface TaskSuggestion { title: string; assignee_id: string | null; assignee_name: string | null; due_date: string | null; priority: number; notes: string; task_id: string | null }
export interface MeetingSummary { summary: string; decisions: string[]; open_questions: string[]; tasks: TaskSuggestion[] }
export interface Meeting {
  id: string; guild_id: string; channel_id: string | null; title: string; status: "live" | "ended"; created_by: string | null; creator_name: string | null;
  started_at: string; ended_at: string | null; event: { id: string; title: string; start: string; end: string } | null;
  participants: MeetingParticipant[]; restricted: boolean; can_delete: boolean; can_contribute: boolean; is_creator: boolean; my_consent: Consent | null;
  summary_status: "none" | "pending" | "done" | "error"; summary_error: string | null; summary: MeetingSummary | null; summary_at: string | null;
  wiki_doc_id: string | null; message_id: string | null; published_at: string | null; segment_count: number;
}
export interface Segment { id: string; user_id: string | null; speaker: string; source: "speech" | "upload" | "note"; text: string; at: string; offset_ms: number | null; mine: boolean }
export interface MeetingDetail extends Meeting { segments: Segment[] }

export const COLOR = "#e0527a";

export function fmtClock(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return "";
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(r)}` : `${p(m)}:${p(r)}`;
}
export function fmtSpan(m: { started_at: string; ended_at: string | null }): string {
  const a = new Date(m.started_at);
  if (!m.ended_at) return fmtDateTime(a);
  const min = Math.max(1, Math.round((new Date(m.ended_at).getTime() - a.getTime()) / 60_000));
  return `${fmtDateTime(a)} · ${min >= 60 ? `${Math.floor(min / 60)} h ${min % 60 ? `${min % 60} min` : ""}`.trim() : `${min} min`}`;
}
export const consentLabel = (c: Consent | null) => c === "granted" ? t("meetings.consent_granted") : c === "declined" ? t("meetings.consent_declined") : c === "withdrawn" ? t("meetings.consent_withdrawn") : t("meetings.consent_open");
export const PRIO_LABELS = () => [t("meetings.prio0"), t("meetings.prio1"), t("meetings.prio2"), t("meetings.prio3"), t("meetings.prio4")];

/** Treffer in Text hervorheben (für die Suche im Transkript). */
export function splitHits(text: string, q: string): { t: string; h?: boolean }[] {
  const words = q.split(/\s+/).map((w) => w.trim()).filter(Boolean);
  if (!words.length) return [{ t: text }];
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "ig");
  return text.split(re).map((x, i) => ({ t: x, h: i % 2 === 1 })).filter((x) => x.t);
}
