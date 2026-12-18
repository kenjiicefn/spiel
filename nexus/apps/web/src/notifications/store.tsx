// Zustand der Benachrichtigungszentrale (Posteingang, Zähler, Fokus) + Echtzeit-Anbindung.
import { openTarget, targetFromLink } from "../deeplink";
import { t, getLocale } from "../i18n";
import { create } from "zustand";
import { api, getSocket } from "../api";
import { toast } from "../components/ui";
import { playUi } from "../design/sounds";
import { useStore } from "../store";
import { emptyUnread, type Category, type NItem, type Unread } from "./types";

export type Filter = "all" | Category;
interface NState {
  items: NItem[]; unread: Unread; filter: Filter; onlyUnread: boolean;
  loading: boolean; loadingMore: boolean; error: string | null; hasMore: boolean; loaded: boolean;
  open: boolean; focusUntil: string | null;
}
export const useNotifications = create<NState>(() => ({
  items: [], unread: emptyUnread(), filter: "all", onlyUnread: false, loading: false, loadingMore: false, error: null, hasMore: false, loaded: false, open: false, focusUntil: null,
}));
const set = useNotifications.setState, get = useNotifications.getState;

const query = (before?: string) => {
  const s = get(); const q = new URLSearchParams({ limit: "30" });
  if (s.filter !== "all") q.set("category", s.filter);
  if (s.onlyUnread) q.set("unread", "1");
  if (before) q.set("before", before);
  return `/notifications?${q}`;
};

let reqSeq = 0;
export async function loadNotifications() {
  const seq = ++reqSeq;
  set({ loading: true, error: null });
  try {
    const r = await api<{ items: NItem[]; hasMore: boolean; unread: Unread }>(query());
    if (seq !== reqSeq) return;
    set({ items: r.items, hasMore: r.hasMore, unread: r.unread, loading: false, loaded: true });
  } catch (e: any) {
    if (seq === reqSeq) set({ loading: false, error: e?.message ?? t("todayView.konnte_nicht_geladen_werden") });
  }
}
export async function loadMoreNotifications() {
  const s = get(); if (s.loadingMore || !s.hasMore || !s.items.length) return;
  set({ loadingMore: true });
  try {
    const r = await api<{ items: NItem[]; hasMore: boolean; unread: Unread }>(query(s.items[s.items.length - 1].id));
    set((x) => ({ items: [...x.items, ...r.items.filter((n) => !x.items.some((y) => y.id === n.id))], hasMore: r.hasMore, unread: r.unread, loadingMore: false }));
  } catch { set({ loadingMore: false }); }
}
export const setFilter = (filter: Filter) => { set({ filter }); void loadNotifications(); };
export const setOnlyUnread = (onlyUnread: boolean) => { set({ onlyUnread }); void loadNotifications(); };
export const setPanelOpen = (open: boolean) => { set({ open }); if (open) void loadNotifications(); };

export async function refreshCount() {
  try {
    const [unread, prefs] = await Promise.all([api<Unread>("/notifications/count"), api<{ focusUntil: string | null }>("/notifications/prefs")]);
    set({ unread, focusUntil: prefs.focusUntil });
  } catch { /* offline o. Ä. */ }
}

const patchUnread = (unread?: Unread) => { if (unread) set({ unread }); };

export async function markRead(ids: string[]) {
  const now = new Date().toISOString();
  const before = get().items;
  set({ items: before.map((n) => (ids.includes(n.id) && !n.readAt ? { ...n, readAt: now } : n)) });
  try { patchUnread((await api<{ unread: Unread }>("/notifications/read", { body: { ids } })).unread); } catch { set({ items: before }); }
  if (get().onlyUnread) set((s) => ({ items: s.items.filter((n) => !ids.includes(n.id)) }));
}
export async function markAllRead() {
  const cat = get().filter === "all" ? undefined : get().filter;
  const now = new Date().toISOString();
  const before = get().items;
  set({ items: before.map((n) => (!n.readAt && (!cat || n.category === cat) ? { ...n, readAt: now } : n)) });
  try { patchUnread((await api<{ unread: Unread }>("/notifications/read-all", { body: cat ? { category: cat } : {} })).unread); } catch { set({ items: before }); }
  if (get().onlyUnread) set({ items: [] });
}
export async function toggleRead(n: NItem) {
  if (!n.readAt) return markRead([n.id]);
  set((s) => ({ items: s.items.map((x) => (x.id === n.id ? { ...x, readAt: null } : x)) }));
  try { patchUnread((await api<{ unread: Unread }>(`/notifications/${n.id}/unread`, { method: "POST", body: {} })).unread); } catch { /* */ }
}
export async function removeNotification(id: string) {
  const before = get().items;
  set({ items: before.filter((n) => n.id !== id) });
  try { patchUnread((await api<{ unread: Unread }>(`/notifications/${id}`, { method: "DELETE" })).unread); } catch { set({ items: before }); }
}
export async function clearReadNotifications() {
  await api("/notifications?read=1", { method: "DELETE" });
  set((s) => ({ items: s.items.filter((n) => !n.readAt) }));
  void refreshCount();
}

export async function setFocus(minutes: number | null) {
  const r = await api<{ focusUntil: string | null }>("/notifications/focus", { body: { minutes } });
  set({ focusUntil: r.focusUntil });
  toast(r.focusUntil ? t("notificationsstore.fokus_modus_bis_v_kein", { v: new Date(r.focusUntil).toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" }) }) : t("notificationsstore.fokus_modus_beendet"), { kind: "success" });
}
export const focusActive = (until: string | null) => !!until && new Date(until).getTime() > Date.now();

// ---------------------------------------------------------------- Sprung zum Ziel
/** Öffnet das Ziel einer Benachrichtigung und markiert sie als gelesen. */
export function openNotification(n: NItem) {
  void markRead([n.id]);
  setPanelOpen(false);
  const st = useStore.getState();
  const l = n.link ?? {};
  const gid = l.guildId ?? n.guildId ?? null;
  const ch = l.channelId ?? (l.hub ? `hub:${l.hub}` : null);
  if (gid && !st.guilds.some((g) => g.id === gid)) { toast(t("notificationsstore.dieser_server_ist_fuer_dich"), { kind: "warn" }); return; }
  // Deep-Link: Aufgabe/Termin/Beitrag/Beleg/Nachricht direkt öffnen, sonst nur Modul bzw. Kanal
  const target = targetFromLink(l, gid);
  if (target) openTarget(target);
  else if (gid) st.select(gid, ch);
  else if (ch) st.select(null, ch);
  // Weiterhin als Fenster-Ereignis für Zuhörer außerhalb der Deep-Link-Schicht
  setTimeout(() => window.dispatchEvent(new CustomEvent("nexus:open", { detail: { ...l, notificationId: n.id } })), 50);
}

// ---------------------------------------------------------------- Echtzeit
const matches = (n: NItem) => { const s = get(); return (s.filter === "all" || s.filter === n.category) && !(s.onlyUnread && n.readAt); };
const SYSTEM_NOTIFY_SKIP = new Set(["reminder"]); // Termin-Erinnerungen zeigen schon ihre eigene Systemmeldung
let wiredSocket: unknown = null;

function showSystem(n: NItem) {
  if (!document.hidden || !("Notification" in window) || Notification.permission !== "granted" || SYSTEM_NOTIFY_SKIP.has(n.type)) return;
  const opts: NotificationOptions = { body: n.body.slice(0, 140), tag: `nx-${n.id}`, icon: "/icons/icon-192.png", badge: "/icons/badge-72.png", silent: true };
  navigator.serviceWorker?.getRegistration().then((r) => { if (r) return r.showNotification(n.title, { ...opts, data: { id: n.id } }); new Notification(n.title, opts); }).catch(() => { try { new Notification(n.title, opts); } catch { /* */ } });
}

function onNew(p: { item: NItem; unread: Unread; sound: boolean; silent: boolean }) {
  const { item } = p;
  set((s) => ({ unread: p.unread, items: matches(item) && !s.items.some((x) => x.id === item.id) ? [item, ...s.items] : s.items }));
  const me = useStore.getState().me;
  if (p.silent || me?.status === "dnd") return;
  const fromModule = item.data?.toast === false; // das Modul zeigt schon selbst einen Hinweis
  if (!fromModule) {
    if (p.sound) playUi("notify");
    toast(<span><b className="font-semibold">{item.title}</b>{item.body ? <span className="text-fg-muted"> · {item.body.slice(0, 90)}</span> : null}</span>,
      { kind: "info", duration: 8000, action: { label: t("chatchatState.oeffnen"), onClick: () => openNotification(item) } });
  }
  showSystem(item);
}

function updateBadges() {
  const n = get().unread.total;
  const base = document.title.replace(/^\(\d+\+?\)\s*/, "");
  document.title = n > 0 ? `(${n > 99 ? "99+" : n}) ${base}` : base;
  try { if (n > 0) (navigator as any).setAppBadge?.(n); else (navigator as any).clearAppBadge?.(); } catch { /* */ }
}
let badgeWired = false;

export function installNotificationRealtime() {
  const s = getSocket();
  if (!badgeWired) { badgeWired = true; useNotifications.subscribe((st, prev) => { if (st.unread.total !== prev.unread.total) updateBadges(); }); }
  void refreshCount();
  if (wiredSocket === s) return;
  wiredSocket = s;
  s.on("notification:new", onNew);
  s.on("notification:sync", (p: { unread?: Unread; focusUntil?: string | null }) => {
    if (p.unread) set({ unread: p.unread });
    if (p.focusUntil !== undefined) set({ focusUntil: p.focusUntil });
    if (p.unread && get().open) void loadNotifications();
  });
  s.on("connect", () => { void refreshCount(); if (get().open) void loadNotifications(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void refreshCount(); });
}

/** Aus dem Service Worker (Klick auf Push) bzw. aus dem Link `#nx-notification=<id>`. */
export async function openById(id: string) {
  if (!id || id === "test") { setPanelOpen(true); return; }
  try {
    const r = await api<{ items: NItem[] }>("/notifications?limit=100");
    const n = r.items.find((x) => x.id === id);
    if (n) openNotification(n); else setPanelOpen(true);
  } catch { setPanelOpen(true); }
}
