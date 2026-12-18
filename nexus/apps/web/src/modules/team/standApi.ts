// Team-Stand: Typen, Freigaben (Cache) und kleine Helfer. Nur Metadaten – nie Inhalte, Prompts oder Geheimnisse.
import { useEffect, useState } from "react";
import { api, getSocket } from "../../api";
import { t, getLocale } from "../../i18n";

export type Prefs = { tasks: boolean; presence: boolean; recent: boolean; claude: boolean; activity: boolean };
export const DEFAULT_PREFS: Prefs = { tasks: true, presence: false, recent: false, claude: false, activity: false };
export const PREF_KEYS = ["tasks", "presence", "recent", "claude", "activity"] as const;

export type Category = "tasks" | "invoices" | "customers" | "mail" | "wiki" | "automation" | "agents" | "claude";
export const CATEGORIES: Category[] = ["tasks", "invoices", "customers", "mail", "wiki", "automation", "agents", "claude"];
export type RangeId = "today" | "yesterday" | "week" | "last_week" | "7d" | "30d" | "custom";
export const RANGE_IDS: RangeId[] = ["today", "yesterday", "week", "last_week", "7d", "30d", "custom"];

export type Link = { kind: string; id: string; hub?: string; channelId?: string } | null;
export type FeedEvent = { id: string; at: string; actorId: string | null; actor: string | null; category: Category; kind: string; title: string; detail?: string; link: Link };
export type Person = { id: string; name: string; avatar_url: string | null; accent_color: string | null; isMe: boolean };
export type FeedResult = { events: FeedEvent[]; hasMore: boolean; next: string | null; counts: Partial<Record<Category, number>>; hiddenPeople: number; people: Person[]; range: { id: string; from: string; to: string } };

export type PresenceInfo = { state: "offline" | "online" | "call" | "focus"; call: { id: string; name: string | null } | null; focusUntil: string | null; lastSeenAt: string | null; view: string | null };
export type RecentItem = { kind: string; id: string; title: string; at: string; link: NonNullable<Link> };
export type BoardPerson = { id: string; sharing: Prefs; presence: PresenceInfo | null; recent: RecentItem[] | null };
export type Board = { people: BoardPerson[]; generatedAt: string };

export type ClaudeItem = { id: string; at: string; kind: "run" | "agent_tool" | "agent_run" | "approval" | "blocked" | "handover"; label: string; detail?: string; ok: boolean; count?: number; agent?: string | null };
export type ClaudeSummary = { runs: number; toolCalls: number; failed: number; agentActions: number; last: string | null } | null;
export type ClaudePerson = Person & { shared: boolean; sharedByPerson: boolean; summary: ClaudeSummary; items: ClaudeItem[] };

export type Digest = { id: string; kind: "day" | "week" | "handover"; state: "running" | "ready" | "error" | "posted" | "discarded"; text: string; sources: string[]; error: string | null; channelId: string | null; from: string; to: string; createdAt: string; postedAt: string | null };
export type Handover = { id: string; author: { id: string; name: string }; recipient: { id: string; name: string } | null; day: string; text: string; createdAt: string; mine: boolean };

export const HUB_OF_KIND: Record<string, string> = { task: "tasks", company: "crm", contact: "crm", deal: "crm", document: "invoices", mail: "mail", automation: "automations", agent: "agents" };

/** Zeitpunkt für Anzeige: Tageszeit heute, sonst Datum + Zeit. */
export function fmtClock(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" });
}
export function dayLabel(iso: string, now = new Date()) {
  const d = new Date(iso);
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const b = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((a - b) / 86400000);
  if (diff === 0) return t("teamstand.day.today");
  if (diff === 1) return t("teamstand.day.yesterday");
  return d.toLocaleDateString(getLocale(), { weekday: "long", day: "numeric", month: "long" });
}

// ---- Eigene Freigaben: kleiner Cache je Server, damit Anwesenheit/Zuletzt-geöffnet nichts senden, was nicht geteilt ist
const cache = new Map<string, Prefs>();
export async function loadMyPrefs(gid: string, force = false): Promise<Prefs> {
  if (!force && cache.has(gid)) return cache.get(gid)!;
  const p = await api<Prefs>(`/guilds/${gid}/team/stand/prefs`);
  cache.set(gid, p);
  return p;
}
export const cachedPrefs = (gid: string) => cache.get(gid) ?? null;
export async function saveMyPrefs(gid: string, patch: Partial<Prefs>): Promise<Prefs> {
  const p = await api<Prefs>(`/guilds/${gid}/team/stand/prefs`, { method: "PUT", body: patch });
  cache.set(gid, p);
  return p;
}

/** Eigene Freigaben laden und bei Änderungen (auch von einem anderen Gerät) aktuell halten. */
export function useMyPrefs(gid: string | null | undefined) {
  const [prefs, setPrefs] = useState<Prefs | null>(gid ? cachedPrefs(gid) : null);
  useEffect(() => {
    if (!gid) return;
    let alive = true;
    const load = (force: boolean) => loadMyPrefs(gid, force).then((p) => alive && setPrefs(p)).catch(() => {});
    load(false);
    const s = getSocket();
    const h = (e: any) => { if (e?.guildId === gid && e.module === "team" && e.prefs) load(true); };
    s.on("hub:update", h);
    return () => { alive = false; s.off("hub:update", h); };
  }, [gid]);
  return { prefs, setPrefs: (p: Prefs) => { if (gid) cache.set(gid, p); setPrefs(p); } };
}
