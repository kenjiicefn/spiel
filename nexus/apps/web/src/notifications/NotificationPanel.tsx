import { t as tr, getLocale } from "../i18n";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { BellOff, Check, CheckCheck, Eye, EyeOff, Inbox, Moon, Settings, Trash2, X, BellRing } from "lucide-react";
import { motion, springSnappy, spring, tween, DUR } from "../design/motion";
import { Avatar, Button, Chip, EmptyState, IconButton, Skeleton } from "../components/ui";
import { useIsMobile } from "../design/mobile";
import { useStore } from "../store";
import {
  useNotifications, setFilter, setOnlyUnread, setPanelOpen, markAllRead, toggleRead, removeNotification, openNotification, loadNotifications, loadMoreNotifications,
  clearReadNotifications, setFocus, focusActive,
} from "./store";
import { CAT, CATEGORIES, TYPE_ICON, dayLabel, timeAgo, type NItem } from "./types";
import { pushSupport, permissionState, currentSubscription, enablePush } from "./pwa";
import { toast } from "../components/ui";

const FOCUS_OPTIONS = [{ m: 30, l: tr("notificationsNotificationPanel.30_minuten") }, { m: 60, l: "1 Stunde" }, { m: 120, l: tr("notificationsNotificationPanel.2_stunden") }, { m: -1, l: tr("notificationsNotificationPanel.bis_morgen_frueh") }];
function untilTomorrow() { const d = new Date(); d.setDate(d.getDate() + (d.getHours() >= 7 ? 1 : 0)); d.setHours(7, 0, 0, 0); return Math.max(1, Math.round((d.getTime() - Date.now()) / 60000)); }

function Row({ n, onOpen }: { n: NItem; onOpen: () => void }) {
  const cat = CAT[n.category] ?? CAT.system;
  const Icon = TYPE_ICON[n.type] ?? cat.icon;
  const unread = !n.readAt;
  return (
    <li className="group relative" data-nrow>
      <button data-nitem onClick={onOpen}
        className={`w-full text-left flex items-start gap-3 pl-4 pr-3 py-3 rounded-[14px] transition-colors hover:bg-bg-hover focus-visible:bg-bg-hover ${unread ? "" : "opacity-75"}`}>
        <span className="relative shrink-0 mt-0.5">
          {n.actor ? <Avatar user={n.actor} size={36} /> : (
            <span className="w-9 h-9 rounded-full flex items-center justify-center text-white" style={{ background: `linear-gradient(135deg, ${cat.color}, color-mix(in oklab, ${cat.color} 62%, #000))` }}><Icon size={17} /></span>
          )}
          {n.actor && <span className="absolute -bottom-1 -right-1 w-[18px] h-[18px] rounded-full flex items-center justify-center text-white" style={{ background: cat.color, boxShadow: "0 0 0 2px var(--status-ring)" }}><Icon size={10} /></span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block text-[13.5px] leading-snug ${unread ? "font-semibold text-fg-strong" : "font-medium text-fg"}`}>{n.title}</span>
          {n.body && <span className="block text-[12.5px] text-fg-muted leading-snug mt-0.5 line-clamp-2">{n.body}</span>}
          <span className="block text-[11.5px] text-fg-subtle mt-1">{cat.label} · {timeAgo(n.createdAt)}{n.silent ? " · still" : ""}</span>
        </span>
        {unread && <span aria-label="ungelesen" className="w-2 h-2 rounded-full bg-brand shrink-0 mt-2" />}
      </button>
      <span className="absolute right-2 top-2 flex gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 max-md:opacity-100 transition-opacity bg-[var(--glass-strong)] rounded-lg">
        <IconButton label={unread ? tr("notificationsNotificationPanel.als_gelesen_markieren") : tr("notificationsNotificationPanel.als_ungelesen_markieren")} size="sm" onClick={() => toggleRead(n)}>{unread ? <Eye size={14} /> : <EyeOff size={14} />}</IconButton>
        <IconButton label={tr("callRoster.entfernen")} size="sm" onClick={() => removeNotification(n.id)}><X size={14} /></IconButton>
      </span>
    </li>
  );
}

function PushNudge() {
  const [state, setState] = useState<"hidden" | "offer">("hidden");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (localStorage.getItem("nexus.pushNudge") === "off") return;
    const s = pushSupport();
    if (!s.ok || permissionState() === "denied") return;
    currentSubscription().then((sub) => { if (!sub) setState("offer"); }).catch(() => {});
  }, []);
  if (state === "hidden") return null;
  return (
    <div className="mx-3 mb-3 p-3 rounded-xl glass-subtle flex items-center gap-3 text-[12.5px]">
      <BellRing size={18} className="text-brand shrink-0" />
      <span className="flex-1 min-w-0 text-fg-muted">{tr("notificationsNotificationPanel.push_aktivieren_damit_du_auch")}</span>
      <Button size="sm" loading={busy} onClick={async () => { setBusy(true); try { await enablePush(); toast(tr("notificationsNotificationPanel.push_ist_auf_diesem_geraet"), { kind: "success" }); setState("hidden"); } catch (e: any) { toast(e.message, { kind: "error" }); } setBusy(false); }}>{tr("notificationsNotificationPanel.aktivieren")}</Button>
      <IconButton label={tr("notificationsNotificationPanel.hinweis_ausblenden")} size="sm" onClick={() => { localStorage.setItem("nexus.pushNudge", "off"); setState("hidden"); }}><X size={14} /></IconButton>
    </div>
  );
}

export default function NotificationPanel() {
  const s = useNotifications();
  const mobile = useIsMobile();
  const openModal = useStore((x) => x.openModal);
  const [focusMenu, setFocusMenu] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const focus = focusActive(s.focusUntil);
  const close = () => setPanelOpen(false);

  useEffect(() => {
    const h = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") { if (focusMenu) setFocusMenu(false); else close(); } };
    window.addEventListener("keydown", h);
    panelRef.current?.querySelector<HTMLElement>("[data-first]")?.focus();
    return () => window.removeEventListener("keydown", h);
  }, [focusMenu]);

  // Zeit-Anzeige alle 30 s auffrischen
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30_000); return () => clearInterval(t); }, []);

  const groups = useMemo(() => {
    const out: { label: string; items: NItem[] }[] = [];
    for (const n of s.items) {
      const label = dayLabel(n.createdAt);
      const last = out[out.length - 1];
      if (last?.label === label) last.items.push(n); else out.push({ label, items: [n] });
    }
    return out;
  }, [s.items, tickKey()]);

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const els = [...(listRef.current?.querySelectorAll<HTMLElement>("[data-nitem]") ?? [])];
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (i < 0 && e.key === "ArrowUp") return;
    e.preventDefault();
    els[Math.max(0, Math.min(els.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
  };

  const filterUnread = s.filter === "all" ? s.unread.total : s.unread.byCategory[s.filter];
  const hasRead = s.items.some((n) => n.readAt);

  const panel = (
    <motion.div ref={panelRef} role="dialog" aria-label={tr("chatChatDialogs.benachrichtigungen")} data-testid="notification-panel"
      className={`glass-strong flex flex-col ${mobile ? "sheet-panel max-h-[88dvh] min-h-[60dvh] w-full" : "fixed z-50 rounded-2xl overflow-hidden"}`}
      style={mobile ? undefined : { left: 76, bottom: 12, width: 420, height: "min(680px, calc(100dvh - 24px))" }}
      initial={mobile ? { y: "100%" } : { opacity: 0, scale: 0.95, x: -8 }} animate={mobile ? { y: 0 } : { opacity: 1, scale: 1, x: 0 }}
      exit={mobile ? { y: "100%", transition: tween(DUR.fast) } : { opacity: 0, scale: 0.97, x: -4, transition: tween(DUR.fast) }} transition={spring} onKeyDown={onKey}>
      <div className="flex items-center gap-1 px-4 h-14 shrink-0" style={{ borderBottom: "1px solid var(--separator)" }}>
        <h2 className="font-semibold text-fg-strong tracking-tight text-[16px] flex-1 truncate" style={{ fontFamily: "var(--font-display)" }}>{tr("chatChatDialogs.benachrichtigungen")}</h2>
        <div className="relative">
          <IconButton label={focus ? tr("notificationsNotificationPanel.fokus_modus_beenden_oder_aendern") : tr("notificationsNotificationPanel.fokus_modus_starten")} size="sm" active={focus} onClick={() => setFocusMenu((v) => !v)} aria-haspopup="menu" aria-expanded={focusMenu}><Moon size={16} /></IconButton>
          {focusMenu && (
            <>
              <div className="fixed inset-0 z-[1]" onMouseDown={() => setFocusMenu(false)} />
              <motion.div role="menu" className="absolute right-0 top-9 z-[2] glass-strong rounded-xl p-1.5 w-52 text-[13px] origin-top-right" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={springSnappy}>
                <div className="px-2 py-1 text-[11.5px] text-fg-subtle">{tr("notificationsNotificationPanel.fokus_kein_ton_kein_push")}</div>
                {FOCUS_OPTIONS.map((o) => (
                  <button key={o.m} role="menuitem" className="w-full text-left h-8 px-2 rounded-lg hover:bg-bg-hover text-fg" onClick={() => { setFocusMenu(false); setFocus(o.m === -1 ? untilTomorrow() : o.m).catch((e) => toast(e.message, { kind: "error" })); }}>{o.l}</button>
                ))}
                {focus && <button role="menuitem" className="w-full text-left h-8 px-2 rounded-lg hover:bg-danger/12 text-danger" onClick={() => { setFocusMenu(false); setFocus(null); }}>{tr("notificationsNotificationPanel.fokus_beenden")}</button>}
              </motion.div>
            </>
          )}
        </div>
        <IconButton label={tr("notificationsNotificationPanel.alle_als_gelesen_markieren")} size="sm" disabled={!filterUnread} onClick={() => markAllRead()} data-first><CheckCheck size={16} /></IconButton>
        <IconButton label={tr("notificationsNotificationPanel.einstellungen_fuer_benachrichtigungen")} size="sm" onClick={() => { close(); openModal("userSettings", { tab: "notify-center" }); }}><Settings size={16} /></IconButton>
        {mobile && <IconButton label={tr("callRoster.schliessen")} size="sm" onClick={close}><X size={16} /></IconButton>}
      </div>

      {focus && (
        <div className="mx-3 mt-3 px-3 py-2 rounded-xl text-[12.5px] flex items-center gap-2 bg-[color-mix(in_oklab,var(--brand)_14%,transparent)] text-fg" role="status">
          <BellOff size={14} className="text-brand shrink-0" />
          <span className="flex-1">Fokus-Modus bis {new Date(s.focusUntil!).toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" })} – nichts klingelt, alles bleibt hier.</span>
          <button className="font-semibold text-brand hover:underline" onClick={() => setFocus(null)}>{tr("chatMessageItem.beenden")}</button>
        </div>
      )}

      <div className="px-3 pt-3 pb-2 flex items-center gap-1.5 overflow-x-auto shrink-0 [scrollbar-width:none]" role="group" aria-label="Filter">
        <Chip active={s.filter === "all"} onClick={() => setFilter("all")} count={s.unread.total || undefined}>{tr("commandPalette.alle")}</Chip>
        {CATEGORIES.map((c) => <Chip key={c.id} active={s.filter === c.id} onClick={() => setFilter(c.id)} count={s.unread.byCategory[c.id] || undefined}>{c.label}</Chip>)}
      </div>
      <div className="px-4 pb-2 flex items-center justify-between text-[12.5px] text-fg-muted shrink-0">
        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <input type="checkbox" className="accent-[var(--brand)] w-4 h-4" checked={s.onlyUnread} onChange={(e) => setOnlyUnread(e.target.checked)} />{tr("notificationsNotificationPanel.nur_ungelesene")}
        </label>
        {hasRead && <button className="hover:text-fg hover:underline inline-flex items-center gap-1" onClick={() => clearReadNotifications().catch((e) => toast(e.message, { kind: "error" }))}><Trash2 size={12} />{tr("notificationsNotificationPanel.gelesene_loeschen")}</button>}
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-2" aria-busy={s.loading}>
        {s.loading && !s.items.length ? (
          <div className="px-2 space-y-3 pt-1">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex gap-3"><Skeleton className="w-9 h-9 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-3/4" /><Skeleton className="h-3 w-1/2" /></div></div>)}</div>
        ) : s.error && !s.items.length ? (
          <EmptyState icon={<Inbox size={22} />} title={tr("todayView.konnte_nicht_geladen_werden")} text={s.error} action={<Button size="sm" kind="secondary" onClick={() => loadNotifications()}>{tr("commandPalette.erneut_versuchen")}</Button>} />
        ) : !s.items.length ? (
          <EmptyState icon={<Check size={22} />} title={s.onlyUnread ? tr("notificationsNotificationPanel.alles_gelesen") : s.filter === "all" ? tr("notificationsNotificationPanel.noch_nichts_los") : `Keine ${CAT[s.filter].label}`}
            text={s.onlyUnread ? tr("notificationsNotificationPanel.du_bist_auf_dem_neuesten") : tr("notificationsNotificationPanel.hier_sammeln_sich_erwaehnungen_zuweisungen")} />
        ) : (
          <ul ref={listRef} className="space-y-0.5">
            {groups.map((g) => (
              <li key={g.label} role="presentation">
                <div className="section-label px-4 pt-3 pb-1">{g.label}</div>
                <ul>{g.items.map((n) => <Row key={n.id} n={n} onOpen={() => openNotification(n)} />)}</ul>
              </li>
            ))}
            {s.hasMore && <li className="p-2 flex justify-center"><Button size="sm" kind="ghost" loading={s.loadingMore} onClick={() => loadMoreNotifications()}>{tr("notificationsNotificationPanel.aeltere_laden")}</Button></li>}
          </ul>
        )}
      </div>
      <PushNudge />
    </motion.div>
  );

  return mobile ? (
    <motion.div className="fixed inset-0 z-50 flex justify-end sheet-backdrop" style={{ background: "var(--overlay)", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)" }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && close()}>{panel}</motion.div>
  ) : (
    <>
      <div className="fixed inset-0 z-40" onMouseDown={close} aria-hidden />
      {panel}
    </>
  );
}

const tickKey = () => Math.floor(Date.now() / 30_000);
