// Gemeinsamer Chat-Zustand: Lesezeichen, Benachrichtigungs-Einstellungen, geplante Nachrichten, Erinnerungen, Sprung-Ziele.
import { t, getLocale } from "../i18n";
import { create } from "zustand";
import { api, getSocket } from "../api";
import { useStore } from "../store";

export type NotifyLevel = "all" | "mentions" | "none";
export type NotifyPref = { scope: "guild" | "channel"; level: NotifyLevel; until: string | null };

interface ChatState {
  bookmarks: Set<string>;
  notify: Record<string, NotifyPref>;
  scheduled: any[];
  /** Nachricht, zu der ChatView nach dem Kanalwechsel springen soll */
  pendingJump: { channelId: string; messageId: string } | null;
  /** Seitenpanel von außen öffnen (z. B. durch Slash-Befehle) */
  panelRequest: { kind: "search" | "pins" | "saved" | "scheduled"; q?: string; n: number } | null;
  /** Dialog, den der Composer öffnen soll (z. B. durch /umfrage) */
  dialog: "poll" | null;
}
export const useChat = create<ChatState>(() => ({ bookmarks: new Set(), notify: {}, scheduled: [], pendingJump: null, panelRequest: null, dialog: null }));

export const loadBookmarks = () => api<string[]>("/bookmarks/ids").then((ids) => useChat.setState({ bookmarks: new Set(ids) })).catch(() => {});
export const loadNotify = () => api("/notify-prefs").then((notify) => useChat.setState({ notify })).catch(() => {});
export const loadScheduled = () => api("/scheduled").then((scheduled) => useChat.setState({ scheduled })).catch(() => {});
export const requestPanel = (kind: "search" | "pins" | "saved" | "scheduled", q?: string) => useChat.setState({ panelRequest: { kind, q, n: Date.now() } });

export async function toggleBookmark(messageId: string) {
  const on = useChat.getState().bookmarks.has(messageId);
  const next = new Set(useChat.getState().bookmarks); on ? next.delete(messageId) : next.add(messageId);
  useChat.setState({ bookmarks: next });
  try { await api(`/messages/${messageId}/bookmark`, { method: on ? "DELETE" : "PUT", body: on ? undefined : {} }); }
  catch (e) { loadBookmarks(); throw e; }
  return !on;
}

export async function setNotify(target: string, level: NotifyLevel, until: string | null = null) {
  await api(`/notify-prefs/${target}`, { method: "PUT", body: { level, until } });
  await loadNotify();
}

/** Wirksame Stufe für einen Kanal (Kanal vor Server vor „alle“). */
export function levelFor(channelId: string, guildId: string | null | undefined, now = Date.now()): NotifyLevel {
  const n = useChat.getState().notify;
  for (const p of [n[channelId], guildId ? n[guildId] : undefined]) {
    if (!p) continue;
    if (p.until && new Date(p.until).getTime() <= now) continue;
    return p.level;
  }
  return "all";
}

export const roleIdsOf = (guildId: string | null | undefined, userId: string): string[] =>
  (guildId ? (useStore.getState().members[guildId] ?? []).find((m: any) => m.id === userId)?.role_ids : null) ?? [];

/** Wird der Nutzer von dieser Nachricht angesprochen (Erwähnung, @everyone, eigene Rolle, DM)? */
export function isMentioned(m: { content: string; channelId: string }, meId: string, guildId?: string | null): boolean {
  const c = m.content ?? "";
  if (c.includes(`<@${meId}>`) || /(^|\s)@(everyone|here)\b/.test(c)) return true;
  const ids = roleIdsOf(guildId, meId);
  return ids.some((r) => c.includes(`<@&${r}>`));
}

export function describeUntil(until: string | null) {
  if (!until) return t("chatchatState.bis_du_es_aenderst");
  const d = new Date(until);
  return `bis ${d.toLocaleString(getLocale(), { weekday: "short", hour: "2-digit", minute: "2-digit", ...(d.getTime() - Date.now() > 86_400_000 * 5 ? { day: "numeric", month: "short" } : {}) })}`;
}

// ---------------------------------------------------------------- Socket (einmal pro Verbindung)
let bound: any = null;
export function bindChatSocket() {
  const s = getSocket();
  if (bound === s) return;
  bound = s;
  s.on("bookmarks:update", ({ id, on }: any) => { const n = new Set(useChat.getState().bookmarks); on ? n.add(id) : n.delete(id); useChat.setState({ bookmarks: n }); });
  s.on("notify:update", () => loadNotify());
  s.on("scheduled:update", () => loadScheduled());
  s.on("unread:refresh", () => api("/unread").then((unread) => useStore.setState({ unread })).catch(() => {}));
  s.on("chat:reminder", (r: any) => showReminder(r));
  s.on("connect", () => { loadBookmarks(); loadNotify(); loadScheduled(); api("/reminders/pending").then((l: any[]) => l.forEach(showReminder)).catch(() => {}); });
  if (s.connected) { loadBookmarks(); loadNotify(); loadScheduled(); api("/reminders/pending").then((l: any[]) => l.forEach(showReminder)).catch(() => {}); }
}

const shown = new Set<string>();
async function showReminder(r: { id: string; text: string; channelId: string; messageId?: string | null }) {
  if (shown.has(r.id)) return; shown.add(r.id);
  const { toast } = await import("../components/ui");
  const { playUi } = await import("../design/sounds");
  playUi("notify");
  toast(`Erinnerung: ${r.text}`, { kind: "info", duration: 15000, action: r.channelId ? { label: t("chatchatState.oeffnen"), onClick: () => {
    const g = useStore.getState().guilds.find((x) => x.channels.some((c) => c.id === r.channelId));
    if (r.messageId) useChat.setState({ pendingJump: { channelId: r.channelId, messageId: r.messageId } });
    useStore.getState().select(g?.id ?? null, r.channelId);
  } } : undefined });
  if ("Notification" in window && Notification.permission === "granted") new Notification(t("chatchatState.erinnerung"), { body: r.text, silent: true });
  api(`/reminders/${r.id}`, { method: "DELETE" }).catch(() => {});
}
