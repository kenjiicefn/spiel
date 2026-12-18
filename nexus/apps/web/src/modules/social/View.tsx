// Modul „Social-Planer“: Kalender (Monat/Woche), Board nach Status (Drag & Drop) und Liste; Editor in der Schublade.
import { t, getLocale } from "../../i18n";
import { useEffect, useMemo, useState, type DragEvent } from "react";
import { Megaphone, Flag, ImagePlus, BarChart3, Plus, ChevronLeft, ChevronRight, CalendarDays, Columns3, LayoutList, Image as ImageIcon, MessageSquare, Search, X, Inbox } from "lucide-react";
import { api } from "../../api";
import { useStore } from "../../store";
import { Button, Segmented, IconButton, Skeleton, toast, Avatar, Kbd, PageHeader, useIsMobile } from "../../components/ui";
import { HubEmpty, rise } from "../tasks/hubkit";
import { motion, AnimatePresence, spring } from "../../design/motion";
import { playUi } from "../../design/sounds";
import { usePosts, PLATFORMS, PLATFORM, STATUSES, STATUS, PlatformDot, StatusPill, cx, fmtWhen, type Post, type PlatformId, type StatusId } from "./shared";
import Editor from "./Editor";
import Campaigns from "./Campaigns";
import MediaLibrary from "./MediaLibrary";
import Insights from "./Insights";
import { installSocialReminders } from "./reminders";
import { MOBILE_HEADER } from "../crm/shared";
import { useDeepLink } from "../../deeplink";

const COLOR = "#bf5af2";
type View = "calendar" | "board" | "list" | "campaigns" | "media" | "insights";
const DAY = 86400000;
const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const startOfWeek = (d: Date) => { const x = startOfDay(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
function useWide() {
  const [w, setW] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  useEffect(() => { const m = window.matchMedia("(min-width: 1024px)"); const h = () => setW(m.matches); m.addEventListener("change", h); return () => m.removeEventListener("change", h); }, []);
  return w;
}
const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

export default function SocialView({ guild }: { guild: any }) {
  const gid = guild.id;
  const mobile = useIsMobile();
  const wide = useWide();
  const { posts, setPosts, load } = usePosts(gid);
  const [view, setView] = useState<View>(() => (localStorage.getItem(`nexus.social.${gid}.view`) as View) ?? "calendar");
  const [mode, setMode] = useState<"month" | "week">("month");
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const [platform, setPlatform] = useState<PlatformId | "all">("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<{ id?: string; date?: Date } | null>(null);
  useDeepLink({ hub: "social" }, (d) => { if (d.kind === "post") setEditing({ id: d.id }); });

  useEffect(() => { installSocialReminders(); }, []);
  useEffect(() => { localStorage.setItem(`nexus.social.${gid}.view`, view); }, [view, gid]);
  // Beitrag aus Benachrichtigung öffnen
  useEffect(() => {
    const pending = sessionStorage.getItem("nexus.social.open");
    if (pending) { sessionStorage.removeItem("nexus.social.open"); setEditing({ id: pending }); }
    const h = (e: any) => { sessionStorage.removeItem("nexus.social.open"); setEditing({ id: e.detail.postId }); };
    window.addEventListener("nexus:social-open", h);
    return () => window.removeEventListener("nexus:social-open", h);
  }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || editing || el.closest("input, textarea, select, [contenteditable=true]") || document.querySelector("[role=dialog]")) return;
      if (e.key === "n" || e.key === "N") { e.preventDefault(); setEditing({}); }
      if (view === "calendar" && e.key === "ArrowLeft") nav(-1);
      if (view === "calendar" && e.key === "ArrowRight") nav(1);
      if (e.key === "t" || e.key === "T") setCursor(startOfDay(new Date()));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const filtered = useMemo(() => (posts ?? []).filter((p) => {
    if (platform !== "all" && !p.platforms.includes(platform)) return false;
    const s = q.trim().toLowerCase();
    return !s || [p.title, p.body, p.campaign, ...p.tags].join(" ").toLowerCase().includes(s);
  }), [posts, platform, q]);

  const nav = (dir: number) => {
    const d = new Date(cursor);
    if (mode === "month") { d.setDate(1); d.setMonth(d.getMonth() + dir); } else d.setDate(d.getDate() + 7 * dir);
    setCursor(d);
  };

  /** Optimistisch ändern, dann speichern. */
  const patch = async (p: Post, body: Partial<Post>) => {
    setPosts((ps) => ps?.map((x) => (x.id === p.id ? { ...x, ...body } : x)) ?? ps);
    try { await api(`/social/posts/${p.id}`, { method: "PATCH", body }); } catch (e: any) { toast(e.message, { kind: "error" }); load(); }
  };
  const reschedule = (p: Post, day: Date) => {
    const base = p.scheduled_at ? new Date(p.scheduled_at) : null;
    const d = new Date(day); d.setHours(base?.getHours() ?? 10, base?.getMinutes() ?? 0, 0, 0);
    if (base && d.getTime() === base.getTime()) return;
    playUi("tap");
    patch(p, { scheduled_at: d.toISOString() });
    toast(t("socialView.verschoben_auf_v", { v: fmtWhen(d.toISOString()) }), { kind: "success" });
  };
  const moveStatus = async (p: Post, s: StatusId) => {
    if (p.status === s) return;
    try {
      if (s === "in_pruefung") { await api(`/social/posts/${p.id}/approval`, { body: { action: "request" } }); playUi("send"); toast(t("socialView.freigabe_angefordert"), { kind: "success" }); }
      else if (s === "freigegeben" || (s === "geplant" && p.status === "in_pruefung")) {
        if (p.status !== "in_pruefung") { toast(t("socialView.erst_freigabe_anfordern_dann_gibt"), { kind: "warn" }); return; }
        await api(`/social/posts/${p.id}/approval`, { body: { action: "approve" } }); playUi("complete"); toast(t("socialEditor.freigegeben"), { kind: "success" });
      } else if (s === "veroeffentlicht") { setEditing({ id: p.id }); toast(t("socialView.markiere_die_plattformen_im_editor"), { kind: "info" }); return; }
      else { await patch(p, { status: s }); if (s === "geplant") playUi("success"); }
      load();
    } catch (e: any) { toast(e.message, { kind: "error" }); load(); }
  };

  const title = mode === "month" ? cursor.toLocaleDateString(getLocale(), { month: "long", year: "numeric" })
    : (() => { const s = startOfWeek(cursor), e = new Date(s.getTime() + 6 * DAY); return `${s.toLocaleDateString(getLocale(), { day: "numeric", month: "short" })} – ${e.toLocaleDateString(getLocale(), { day: "numeric", month: "short", year: "numeric" })}`; })();

  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0">
      <PageHeader icon={Megaphone} color={COLOR} className={MOBILE_HEADER}
        title={t("connectorsHealth.social_planer")}
        tabs={<div className="pr-3 max-w-full overflow-x-auto [scrollbar-width:none]"><Segmented value={view} onChange={setView} options={[
          { value: "calendar", label: <span className="flex items-center gap-1.5"><CalendarDays size={13} />{t("modulesindex.kalender")}</span> },
          { value: "board", label: <span className="flex items-center gap-1.5"><Columns3 size={13} />Board</span> },
          { value: "list", label: <span className="flex items-center gap-1.5"><LayoutList size={13} />{t("calendarView.liste")}</span> },
          { value: "campaigns", label: <span className="flex items-center gap-1.5"><Flag size={13} />{t("socialView.kampagnen")}</span> },
          { value: "media", label: <span className="flex items-center gap-1.5"><ImagePlus size={13} />{t("connectorsHealth.medien")}</span> },
          { value: "insights", label: <span className="flex items-center gap-1.5"><BarChart3 size={13} />{t("calendarTimeView.auswertung")}</span> },
        ]} /></div>}
        actions={<>
          {wide && <div className="w-[200px]"><div className="relative w-full lg:w-[200px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("socialView.beitraege_suchen_2")} className="field h-10 md:h-8 pl-8 pr-7 text-[13px]" aria-label={t("socialView.beitraege_suchen")} />
          {q && <button className="absolute right-2 top-1/2 -translate-y-1/2 text-fg-muted" onClick={() => setQ("")} aria-label={t("chatChatPanel.suche_leeren")}><X size={13} /></button>}
        </div></div>}
          <Button icon={<Plus size={15} />} onClick={() => setEditing({})} title={t("socialView.neuer_beitrag_n")} aria-label={t("socialView.beitrag_erstellen")}><span className="max-md:hidden">{t("socialView.beitrag_erstellen")}</span></Button>
        </>} />

      {/* Plattform-Filter */}
      {["calendar", "board", "list"].includes(view) && <div className="px-4 md:px-5 py-2.5 flex flex-col gap-2 md:flex-row md:items-center md:flex-wrap border-b border-[var(--separator)]">
        {!wide && <div><div className="relative w-full lg:w-[200px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("socialView.beitraege_suchen_2")} className="field h-10 md:h-8 pl-8 pr-7 text-[13px]" aria-label={t("socialView.beitraege_suchen")} />
          {q && <button className="absolute right-2 top-1/2 -translate-y-1/2 text-fg-muted" onClick={() => setQ("")} aria-label={t("chatChatPanel.suche_leeren")}><X size={13} /></button>}
        </div></div>}
        <div className="flex items-center gap-1.5 max-md:overflow-x-auto max-md:[scrollbar-width:none] md:flex-wrap max-md:[&>*]:shrink-0 -mx-1 px-1">
          <FilterChip active={platform === "all"} onClick={() => setPlatform("all")}>{t("socialView.alle_plattformen")}</FilterChip>
          {PLATFORMS.map((p) => (
            <FilterChip key={p.id} active={platform === p.id} onClick={() => setPlatform(p.id)}><PlatformDot id={p.id} size={15} />{p.label}</FilterChip>
          ))}
        </div>
        {view === "calendar" && (
          <div className="md:ml-auto flex items-center gap-1.5 flex-wrap">
            <Segmented size="sm" value={mode} onChange={setMode} options={[{ value: "month", label: t("calendarView.monat") }, { value: "week", label: t("calendarTimeView.woche") }]} />
            <Button size="sm" kind="secondary" onClick={() => setCursor(startOfDay(new Date()))}>{t("designMobileNav.heute")}</Button>
            <IconButton size="sm" label={t("chatChatDialogs.zurueck")} onClick={() => nav(-1)}><ChevronLeft size={16} /></IconButton>
            <IconButton size="sm" label={t("calendarView.weiter")} onClick={() => nav(1)}><ChevronRight size={16} /></IconButton>
            <div className="text-[14px] font-semibold text-fg-strong md:min-w-[150px] md:text-right tabular-nums max-md:flex-1 max-md:text-right" data-testid="cal-title">{title}</div>
          </div>
        )}
      </div>}

      <div className="flex-1 min-h-0 overflow-hidden flex">
        {!posts ? (
          <div className="flex-1 p-3 md:p-5 grid grid-cols-7 gap-1.5 md:gap-2 content-start">{Array.from({ length: 35 }).map((_, i) => <Skeleton key={i} className="h-12 md:h-24 !rounded-xl" style={{ animationDelay: `${(i % 7) * 60 + Math.floor(i / 7) * 40}ms` }} />)}</div>
        ) : view === "calendar" ? (
          <CalendarView posts={filtered} cursor={cursor} mode={mode} onOpen={(id) => setEditing({ id })} onNew={(date) => setEditing({ date })} onDrop={reschedule} />
        ) : view === "campaigns" ? (
          <Campaigns gid={gid} onOpen={(name) => { setQ(name); setView("list"); }} />
        ) : view === "media" ? (
          <MediaLibrary gid={gid} onOpenPost={(id) => setEditing({ id })} />
        ) : view === "insights" ? (
          <Insights gid={gid} onOpenPost={(id) => setEditing({ id })} />
        ) : view === "board" ? (
          <BoardView posts={filtered} onOpen={(id) => setEditing({ id })} onMove={moveStatus} />
        ) : (
          <ListView posts={filtered} guild={guild} onOpen={(id) => setEditing({ id })} onNew={() => setEditing({})} />
        )}
      </div>

      <AnimatePresence>
        {editing && <Editor key={editing.id ?? "new"} guild={guild} postId={editing.id} initialDate={editing.date} onClose={() => setEditing(null)} onSaved={load} />}
      </AnimatePresence>
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={() => { playUi("tap"); onClick(); }} aria-pressed={active}
      className={cx("press inline-flex items-center gap-1.5 h-9 md:h-7 px-3 md:px-2.5 rounded-full whitespace-nowrap text-[12.5px] font-medium border transition-colors",
        active ? "bg-bg-active text-fg-strong border-[var(--separator)]" : "border-transparent text-fg-muted hover:text-fg hover:bg-bg-hover")}>{children}</button>
  );
}

// ------------------------------------------------------------------ Karte
function PostChip({ p, onOpen, compact }: { p: Post; onOpen: () => void; compact?: boolean }) {
  const color = p.platforms[0] ? PLATFORM[p.platforms[0]].color : STATUS[p.status].color;
  const time = p.scheduled_at ? new Date(p.scheduled_at).toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" }) : null;
  return (
    <motion.div layout="position" draggable onDragStart={(e: any) => { e.dataTransfer.setData("text/post", p.id); e.dataTransfer.effectAllowed = "move"; }}
      onClick={(e) => { e.stopPropagation(); onOpen(); }} data-testid="post-chip"
      className={cx("group cursor-pointer rounded-lg pl-2 pr-1.5 text-left relative overflow-hidden hover:brightness-110 transition-[filter]", compact ? "py-1" : "py-1.5")}
      style={{ background: `color-mix(in oklab, ${color} 16%, var(--bg-2))`, boxShadow: `inset 2.5px 0 0 ${color}` }}
      title={`${p.title || p.body.slice(0, 80)} · ${STATUS[p.status].label}`}>
      {compact ? (
        <div className="min-w-0">
          {time && <div className="text-[10px] font-semibold tabular-nums text-fg-muted leading-tight">{time}</div>}
          <div className="text-[11.5px] font-medium text-fg-strong leading-snug line-clamp-2 break-words">{p.title || p.body || t("socialMediaLibrary.ohne_titel")}</div>
        </div>
      ) : (
        <div className="flex items-center gap-1 min-w-0">
          {time && <span className="text-[10.5px] font-semibold tabular-nums text-fg-muted shrink-0">{time}</span>}
          <span className="text-[12px] font-medium text-fg-strong truncate">{p.title || p.body || t("socialMediaLibrary.ohne_titel")}</span>
        </div>
      )}
      {!compact && (
        <div className="flex items-center gap-1 mt-1">
          {p.platforms.slice(0, 4).map((pl) => <PlatformDot key={pl} id={pl} size={13} />)}
          <span className="ml-auto w-1.5 h-1.5 rounded-full shrink-0" style={{ background: STATUS[p.status].color }} title={STATUS[p.status].label} />
        </div>
      )}
    </motion.div>
  );
}

// ------------------------------------------------------------------ Kalender
function CalendarView({ posts, cursor, mode, onOpen, onNew, onDrop }: { posts: Post[]; cursor: Date; mode: "month" | "week"; onOpen: (id: string) => void; onNew: (d: Date) => void; onDrop: (p: Post, d: Date) => void }) {
  const [over, setOver] = useState<string | null>(null);
  const days = useMemo(() => {
    if (mode === "week") { const s = startOfWeek(cursor); return Array.from({ length: 7 }, (_, i) => new Date(s.getTime() + i * DAY + 3600000)).map(startOfDay); }
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const s = startOfWeek(first);
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    const n = Math.ceil(((last.getTime() - s.getTime()) / DAY + 1) / 7) * 7;
    return Array.from({ length: n }, (_, i) => { const d = new Date(s); d.setDate(s.getDate() + i); return d; });
  }, [cursor, mode]);
  const byDay = useMemo(() => {
    const m = new Map<string, Post[]>();
    for (const p of posts) if (p.scheduled_at) { const k = new Date(p.scheduled_at).toDateString(); m.set(k, [...(m.get(k) ?? []), p]); }
    for (const l of m.values()) l.sort((a, b) => a.scheduled_at!.localeCompare(b.scheduled_at!));
    return m;
  }, [posts]);
  const unscheduled = posts.filter((p) => !p.scheduled_at && p.status !== "veroeffentlicht");
  const today = new Date();
  const drop = (e: DragEvent, d: Date) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData("text/post"); const p = posts.find((x) => x.id === id); if (p) onDrop(p, d); };
  const rows = days.length / 7;
  const mobile = useIsMobile();
  const [sel, setSel] = useState(() => startOfDay(new Date()));
  if (mobile) {
    const dayList = byDay.get(sel.toDateString()) ?? [];
    return (
      <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-3">
        <div className="grid grid-cols-7 gap-1 mb-1">{WEEKDAYS.map((w) => <div key={w} className="text-[11.5px] font-medium text-fg-muted text-center">{w}</div>)}</div>
        <div className="grid grid-cols-7 gap-1" data-testid="cal-mobile-grid">
          {days.map((d) => {
            const k = d.toDateString(); const list = byDay.get(k) ?? [];
            const inMonth = mode === "week" || d.getMonth() === cursor.getMonth();
            const isSel = sameDay(d, sel), isToday = sameDay(d, today);
            return (
              <button key={k} onClick={() => { playUi("tap"); setSel(d); }} data-testid="cal-day" data-date={`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`}
                className={cx("press relative h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 border transition-colors", isSel ? "border-brand bg-brand/12" : "border-[var(--separator)] bg-bg-1/40", !inMonth && "opacity-45")}>
                <span className={cx("text-[13px] tabular-nums w-6 h-6 rounded-full flex items-center justify-center", isToday ? "bg-brand text-brand-fg font-semibold" : "text-fg")}>{d.getDate()}</span>
                <span className="flex gap-0.5 h-1.5">{list.slice(0, 3).map((p) => <span key={p.id} className="w-1.5 h-1.5 rounded-full" style={{ background: p.platforms[0] ? PLATFORM[p.platforms[0]].color : STATUS[p.status].color }} />)}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex items-center gap-2 px-1">
          <span className="text-[14px] font-semibold text-fg-strong flex-1 capitalize">{sel.toLocaleDateString(getLocale(), { weekday: "long", day: "numeric", month: "long" })}</span>
          <Button size="sm" kind="secondary" icon={<Plus size={14} />} onClick={() => onNew(sel)}>{t("socialInsights.beitrag")}</Button>
        </div>
        <div className="mt-2 flex flex-col gap-2">
          {dayList.length ? dayList.map((p, i) => <div key={p.id} {...rise(i)}><PostChip p={p} onOpen={() => onOpen(p.id)} /></div>)
            : <div className="rounded-xl border border-dashed border-[var(--separator)] text-[12.5px] text-fg-muted text-center py-5">{t("socialView.kein_beitrag_an_diesem_tag")}</div>}
        </div>
        <div className="mt-5 flex items-center gap-2 px-1"><Inbox size={14} className="text-fg-muted" /><span className="section-label">{t("crmPlus.ohne_termin")}</span><span className="text-[12px] text-fg-muted tabular-nums">{unscheduled.length}</span></div>
        <div className="mt-2 flex flex-col gap-2 pb-4">
          {unscheduled.length ? unscheduled.map((p) => <PostChip key={p.id} p={p} onOpen={() => onOpen(p.id)} />) : <div className="rounded-xl border border-dashed border-[var(--separator)] text-[12.5px] text-fg-muted text-center py-5 px-3">{t("socialView.ideen_ohne_datum_landen_hier_2")}</div>}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex-1 min-w-0 flex flex-col p-4 pr-2">
        <div className="grid grid-cols-7 gap-1.5 mb-1.5">{WEEKDAYS.map((w) => <div key={w} className="text-[12px] font-medium text-fg-muted px-2">{w}</div>)}</div>
        <div className="flex-1 grid grid-cols-7 gap-1.5 min-h-0" style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
          {days.map((d) => {
            const k = d.toDateString();
            const list = byDay.get(k) ?? [];
            const inMonth = mode === "week" || d.getMonth() === cursor.getMonth();
            const isToday = sameDay(d, today);
            return (
              <div key={k} onDragOver={(e) => { e.preventDefault(); setOver(k); }} onDragLeave={() => setOver((o) => (o === k ? null : o))} onDrop={(e) => drop(e, d)}
                onDoubleClick={() => onNew(d)} data-testid="cal-day" data-date={`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`}
                className={cx("group relative rounded-xl p-1.5 flex flex-col gap-1 min-h-0 overflow-hidden transition-colors border",
                  over === k ? "border-brand bg-brand/10" : "border-[var(--separator)]", inMonth ? "bg-bg-1/40" : "opacity-[.86]")}>
                <div className="flex items-center justify-between px-0.5">
                  <span className={cx("text-[12px] tabular-nums w-6 h-6 rounded-full flex items-center justify-center", isToday ? "bg-brand text-brand-fg font-semibold" : "text-fg-muted")}>{d.getDate()}</span>
                  <button onClick={() => onNew(d)} className="opacity-0 group-hover:opacity-100 focus:opacity-100 w-5 h-5 rounded-md flex items-center justify-center text-fg-muted hover:bg-bg-hover hover:text-fg-strong transition-opacity" aria-label={t("socialView.beitrag_am_v_erstellen", { v: d.toLocaleDateString(getLocale()) })}><Plus size={13} /></button>
                </div>
                <div className={cx("flex flex-col gap-1 min-h-0", mode === "month" ? "overflow-hidden" : "overflow-y-auto")}>
                  {(mode === "month" ? list.slice(0, 2) : list).map((p) => <PostChip key={p.id} p={p} compact={mode === "month"} onOpen={() => onOpen(p.id)} />)}
                  {mode === "month" && list.length > 2 && <button className="text-[11px] text-fg-muted text-left px-1 hover:text-fg shrink-0" onClick={() => onOpen(list[2].id)}>+{list.length - 2} weitere</button>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <aside className="w-[240px] shrink-0 p-4 pl-2 flex flex-col min-h-0" onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/post"); const p = posts.find((x) => x.id === id); if (p?.scheduled_at) api(`/social/posts/${p.id}`, { method: "PATCH", body: { scheduled_at: null } }).catch((er) => toast(er.message)); }}>
        <div className="flex items-center gap-2 mb-2"><Inbox size={14} className="text-fg-muted" /><span className="section-label">{t("crmPlus.ohne_termin")}</span><span className="text-[12px] text-fg-muted tabular-nums">{unscheduled.length}</span></div>
        <div className="flex-1 overflow-y-auto flex flex-col gap-1.5 rounded-xl p-1.5 border border-dashed border-[var(--separator)]">
          {unscheduled.length ? unscheduled.map((p) => <PostChip key={p.id} p={p} onOpen={() => onOpen(p.id)} />)
            : <div className="text-[12px] text-fg-muted text-center px-3 py-6">{t("socialView.ideen_ohne_datum_landen_hier")}</div>}
        </div>
      </aside>
    </>
  );
}

// ------------------------------------------------------------------ Board
function BoardView({ posts, onOpen, onMove }: { posts: Post[]; onOpen: (id: string) => void; onMove: (p: Post, s: StatusId) => void }) {
  const [over, setOver] = useState<string | null>(null);
  const members = useStore((s) => s.members);
  return (
    <div className="flex-1 overflow-x-auto p-4 flex gap-3 max-md:snap-x max-md:snap-mandatory">
      {STATUSES.map((s) => {
        const list = posts.filter((p) => p.status === s.id).sort((a, b) => (a.scheduled_at ?? "9").localeCompare(b.scheduled_at ?? "9"));
        return (
          <div key={s.id} data-testid={`col-${s.id}`} onDragOver={(e) => { e.preventDefault(); setOver(s.id); }} onDragLeave={() => setOver((o) => (o === s.id ? null : o))}
            onDrop={(e) => { e.preventDefault(); setOver(null); const p = posts.find((x) => x.id === e.dataTransfer.getData("text/post")); if (p) onMove(p, s.id); }}
            className={cx("w-[84vw] max-w-[300px] md:w-[260px] max-md:snap-start shrink-0 rounded-2xl flex flex-col min-h-0 transition-colors border", over === s.id ? "border-brand bg-brand/8" : "border-transparent bg-bg-1/35")}>
            <div className="flex items-center gap-2 px-3 h-10">
              <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
              <span className="text-[13px] font-semibold text-fg-strong">{s.label}</span>
              <span className="text-[12px] text-fg-muted tabular-nums">{list.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto px-2 pb-2 flex flex-col gap-2">
              <AnimatePresence initial={false}>
                {list.map((p) => (
                  <motion.div key={p.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={spring}
                    draggable onDragStart={(e: any) => { e.dataTransfer.setData("text/post", p.id); e.dataTransfer.effectAllowed = "move"; }}
                    onClick={() => onOpen(p.id)} data-testid="board-card"
                    className="surface lift spotlight cursor-pointer p-3">
                    {p.media[0] && p.media[0].mime?.startsWith("image/") && <img src={`/api/files/${p.media[0].id}`} alt="" className="w-full h-24 object-cover rounded-lg mb-2" />}
                    <div className="text-[13px] font-medium text-fg-strong line-clamp-2">{p.title || p.body || t("socialMediaLibrary.ohne_titel")}</div>
                    {p.title && p.body && <div className="text-[12px] text-fg-muted line-clamp-2 mt-0.5">{p.body}</div>}
                    <div className="flex items-center gap-1 mt-2">
                      {p.platforms.map((pl) => <PlatformDot key={pl} id={pl} size={15} />)}
                      <span className="ml-auto text-[11.5px] text-fg-muted tabular-nums">{p.scheduled_at ? fmtWhen(p.scheduled_at) : ""}</span>
                    </div>
                    {(p.comment_count > 0 || p.assignee_id || p.media.length > 0) && (
                      <div className="flex items-center gap-2 mt-2 text-[11.5px] text-fg-muted">
                        {p.media.length > 0 && <span className="flex items-center gap-1"><ImageIcon size={12} />{p.media.length}</span>}
                        {p.comment_count > 0 && <span className="flex items-center gap-1"><MessageSquare size={12} />{p.comment_count}</span>}
                        {p.assignee_id && <span className="ml-auto"><Avatar user={members[p.guild_id]?.find((m: any) => m.id === p.assignee_id)} size={18} /></span>}
                      </div>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
              {!list.length && <div className="text-[12px] text-fg-muted text-center py-6">{t("socialView.hierher_ziehen")}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ Liste
function ListView({ posts, guild, onOpen, onNew }: { posts: Post[]; guild: any; onOpen: (id: string) => void; onNew: () => void }) {
  const mobile = useIsMobile();
  const members = useStore((s) => s.members[guild.id]) ?? [];
  const name = (id: string | null) => { if (!id) return null; return members.find((x: any) => x.id === id); };
  const sorted = [...posts].sort((a, b) => (a.scheduled_at ?? "9999").localeCompare(b.scheduled_at ?? "9999"));
  if (!posts.length) return <div className="flex-1 flex items-center justify-center"><HubEmpty icon={<Megaphone size={28} />} color={COLOR} title={t("socialView.noch_keine_beitraege")} text={t("socialView.plane_deine_posts_fuer_instagram")} actions={<Button icon={<Plus size={15} />} onClick={onNew}>{t("socialView.ersten_beitrag_erstellen")}</Button>} /></div>;
  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-5">
      {mobile ? (
        <div className="surface overflow-hidden">
          {sorted.map((p, i) => (
            <button key={p.id} onClick={() => onOpen(p.id)} data-testid="list-row" style={rise(i).style} className={`${rise(i).className} row-interactive w-full min-h-[64px] px-3.5 py-2.5 text-left border-b border-[var(--separator)] last:border-0`}>
              <div className="flex items-center gap-2"><span className="text-[14px] font-medium text-fg-strong truncate flex-1">{p.title || p.body || t("socialMediaLibrary.ohne_titel")}</span><StatusPill s={p.status} /></div>
              <div className="flex items-center gap-2 mt-1"><span className="flex gap-1">{p.platforms.map((pl) => <PlatformDot key={pl} id={pl} size={15} />)}</span><span className="text-[12px] text-fg-muted tabular-nums ml-auto">{fmtWhen(p.scheduled_at)}</span></div>
            </button>
          ))}
        </div>
      ) : (
      <div className="surface overflow-hidden">
        <table className="w-full text-[13px]">
          <thead><tr className="text-left text-[12px] text-fg-muted border-b border-[var(--separator)]">
            <th className="font-medium px-4 py-2.5">{t("socialInsights.beitrag")}</th><th className="font-medium px-3">{t("socialEditor.plattformen")}</th><th className="font-medium px-3">Status</th><th className="font-medium px-3">{t("calendarreminders.termin")}</th><th className="font-medium px-3">{t("socialEditor.zustaendig")}</th><th className="font-medium px-3">{t("socialEditor.kampagne")}</th>
          </tr></thead>
          <tbody>
            {sorted.map((p) => {
              const a = name(p.assignee_id);
              return (
                <tr key={p.id} onClick={() => onOpen(p.id)} className="cursor-pointer border-b last:border-0 border-[var(--separator)] hover:bg-bg-hover transition-colors" data-testid="list-row">
                  <td className="px-4 py-2.5 max-w-[360px]"><div className="font-medium text-fg-strong truncate">{p.title || p.body || t("socialMediaLibrary.ohne_titel")}</div>{p.title && <div className="text-[12px] text-fg-muted truncate">{p.body}</div>}</td>
                  <td className="px-3"><div className="flex gap-1">{p.platforms.map((pl) => <PlatformDot key={pl} id={pl} size={16} />)}</div></td>
                  <td className="px-3"><StatusPill s={p.status} /></td>
                  <td className="px-3 tabular-nums text-fg-muted whitespace-nowrap">{fmtWhen(p.scheduled_at)}</td>
                  <td className="px-3">{a ? <span className="flex items-center gap-1.5"><Avatar user={a} size={20} /><span className="truncate max-w-[110px]">{a.display_name}</span></span> : <span className="text-fg-muted">–</span>}</td>
                  <td className="px-3 text-fg-muted">{p.campaign || "–"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      )}
      <p className="text-[12px] text-fg-muted mt-3 text-center max-md:hidden">{t("socialView.tipp")} <Kbd>N</Kbd> {t("socialView.erstellt_einen_neuen_beitrag")}</p>
    </div>
  );
}
