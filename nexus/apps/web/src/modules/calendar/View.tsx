// Kalender & Zeiterfassung (Modul „calendar“): Tag | Woche | Monat | Liste, Mini-Monat, Filter nach Person, Tab „Zeiten“.
import { t as tr, getLocale } from "../../i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarClock, CalendarDays, ChevronLeft, ChevronRight, Plus, Rss, Upload, Timer, Check } from "lucide-react";
import { Button, IconButton, Segmented, Kbd, Avatar, toast, Tooltip, PageHeader, useIsMobile } from "../../components/ui";
import { getSocket, api } from "../../api";
import { useStore } from "../../store";
import { motion, AnimatePresence } from "../../design/motion";
import {
  type CalEvent, type CalView, MODULE_COLOR, addDays, addMonths, calApi, cx, fmtClock, fmtMonthYear, isTyping, overlayOpen, personColor,
  startOfDay, startOfMonth, startOfWeek,
} from "./lib";
import TimeGrid from "./TimeGrid";
import { AgendaList, MiniMonth, MonthGrid } from "./Views";
import EventDialog, { type DialogInit } from "./EventDialog";
import { FeedDialog, ImportDialog } from "./FeedDialog";
import PlusDialog from "./PlusDialogs";
import TimeView from "./TimeView";
import { installCalendarReminders } from "./reminders";
import { MOBILE_HEADER } from "../crm/shared";
import { useDeepLink } from "../../deeplink";

type Tab = "calendar" | "time";
const LS = (k: string) => `nexus.cal.${k}`;

function rangeOf(view: CalView, cursor: Date): { from: Date; to: Date } {
  if (view === "day") { const f = startOfDay(cursor); return { from: f, to: addDays(f, 1) }; }
  if (view === "week") { const f = startOfWeek(cursor); return { from: f, to: addDays(f, 7) }; }
  if (view === "month") { const f = startOfWeek(startOfMonth(cursor)); return { from: f, to: addDays(f, 42) }; }
  const f = startOfDay(cursor); return { from: f, to: addDays(f, 60) };
}
const isoWeek = (d: Date) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - y.getTime()) / 86_400_000 + 1) / 7);
};

export default function View({ guild }: { guild: any }) {
  const [tab, setTab] = useState<Tab>(() => (localStorage.getItem(LS("tab")) as Tab) || "calendar");
  const [view, setView] = useState<CalView>(() => (localStorage.getItem(LS("view")) as CalView) || (window.matchMedia("(max-width: 767px)").matches ? "day" : "week"));
  const [cursor, setCursor] = useState(() => new Date());
  const [miniMonth, setMiniMonth] = useState(() => startOfMonth(new Date()));
  const [dir, setDir] = useState(0);
  const [events, setEvents] = useState<CalEvent[] | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [dialog, setDialog] = useState<DialogInit | null>(null);
  // Treffer/Benachrichtigung → Termin laden, Kalender dorthin blättern und Dialog öffnen
  useDeepLink({ hub: "calendar" }, (d) => {
    if (d.kind !== "event") return;
    setTab("calendar");
    api(`/guilds/${guild.id}/events/${encodeURIComponent(d.id)}`)
      .then((ev: CalEvent) => { setCursor(new Date(ev.start)); setDialog({ event: ev }); })
      .catch(() => toast(tr("deeplink.termin_nicht_gefunden"), { kind: "warn" }));
  });
  const [modal, setModal] = useState<"feed" | "import" | "plus" | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set(JSON.parse(localStorage.getItem(LS(`hidden.${guild.id}`)) ?? "[]")));
  const [timer, setTimer] = useState<{ start: string; description: string } | null>(null);
  const mobile = useIsMobile();
  const me = useStore((s) => s.me);
  const members = (useStore((s) => s.members[guild.id]) ?? []).filter((m: any) => !m.is_bot);
  const memberMap = useMemo(() => Object.fromEntries(members.map((m: any) => [m.id, m])), [members]);
  const colors = useMemo(() => Object.fromEntries(members.map((m: any, i: number) => [m.id, personColor(m, i)])), [members]);
  const voiceName = useCallback((id: string) => guild.channels?.find((c: any) => c.id === id)?.name, [guild]);

  useEffect(() => { localStorage.setItem(LS("tab"), tab); }, [tab]);
  useEffect(() => { localStorage.setItem(LS("view"), view); }, [view]);
  useEffect(() => { localStorage.setItem(LS(`hidden.${guild.id}`), JSON.stringify([...hidden])); }, [hidden]);
  useEffect(() => { installCalendarReminders(); }, []);
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(i); }, []);

  const { from, to } = rangeOf(view, cursor);
  const rangeKey = `${view}:${from.getTime()}`;
  const loadSeq = useRef(0);
  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    try { const list = await calApi.events(guild.id, from, to); if (seq === loadSeq.current) setEvents(list); }
    catch (e: any) { if (seq === loadSeq.current) { setEvents([]); toast(e.message, { kind: "error" }); } }
  }, [guild.id, rangeKey]);
  useEffect(() => { load(); }, [load]);
  const loadTimer = useCallback(() => api(`/guilds/${guild.id}/time/current`).then((r) => setTimer(r.entry)).catch(() => {}), [guild.id]);
  useEffect(() => { loadTimer(); }, [loadTimer, tab]);
  useEffect(() => {
    const s = getSocket(); let t: any;
    const h = (e: any) => { if (e?.guildId === guild.id && e?.module === "calendar") { clearTimeout(t); t = setTimeout(() => { load(); loadTimer(); }, 200); } };
    s.on("hub:update", h);
    return () => { s.off("hub:update", h); clearTimeout(t); };
  }, [load, loadTimer]);
  useEffect(() => { if (cursor.getMonth() !== miniMonth.getMonth() || cursor.getFullYear() !== miniMonth.getFullYear()) setMiniMonth(startOfMonth(cursor)); }, [cursor.getTime()]);

  const visible = useMemo(() => (events ?? []).filter((e) => {
    if (!hidden.size) return true;
    const people = [e.created_by, ...e.attendees].filter(Boolean) as string[];
    return !people.length || people.some((p) => !hidden.has(p));
  }), [events, hidden]);
  const busyDays = useMemo(() => {
    const s = new Set<string>();
    for (const e of visible) { const d = e.all_day ? new Date(new Date(e.start).getUTCFullYear(), new Date(e.start).getUTCMonth(), new Date(e.start).getUTCDate()) : new Date(e.start); s.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`); }
    return s;
  }, [visible]);

  const go = (n: number) => {
    setDir(n);
    setCursor((c) => (view === "day" ? addDays(c, n) : view === "week" ? addDays(c, 7 * n) : view === "month" ? addMonths(c, n) : addDays(c, 30 * n)));
  };
  const today = () => { const t = new Date(); setDir(t < cursor ? -1 : 1); setCursor(t); };
  const pick = (d: Date) => { setDir(d < cursor ? -1 : 1); setCursor(d); };
  const newEvent = (start?: Date, end?: Date, allDay = false) => {
    let s = start;
    if (!s) { s = new Date(view === "day" ? cursor : now); s.setMinutes(0, 0, 0); s.setHours(Math.max(8, Math.min(now.getHours() + 1, 20))); if (!(view === "day")) { const n = new Date(); if (!(n >= from && n < to)) { s = new Date(from); s.setHours(9); } } }
    setDialog({ start: s, end: end ?? new Date(s.getTime() + 3600_000), allDay });
  };

  // Tastatur: T = heute, ←/→, N = neu, D/W/M/L = Ansicht
  useEffect(() => {
    if (tab !== "calendar") return;
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e) || overlayOpen() || dialog || modal) return;
      const k = e.key.toLowerCase();
      if (k === "t") today();
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
      else if (k === "n") { e.preventDefault(); newEvent(); }
      else if (k === "d") setView("day"); else if (k === "w") setView("week"); else if (k === "m") setView("month"); else if (k === "l") setView("list");
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const change = async (ev: CalEvent, start: Date, end: Date) => {
    // optimistisch verschieben (alle Vorkommen der Serie um dieselbe Differenz)
    const shift = start.getTime() - new Date(ev.start).getTime();
    const dur = end.getTime() - start.getTime();
    setEvents((list) => (list ?? []).map((x) => (x.event_id === ev.event_id ? { ...x, start: new Date(new Date(x.start).getTime() + shift).toISOString(), end: new Date(new Date(x.start).getTime() + shift + dur).toISOString() } : x)));
    try {
      await calApi.update(guild.id, ev.event_id, { start: start.toISOString(), end: end.toISOString(), ...(ev.recurring ? { occurrence_start: ev.start } : {}) });
      if (ev.recurring) toast(tr("calendarView.ganze_serie_verschoben"), { kind: "info" });
      load();
    } catch (e: any) { toast(e.message, { kind: "error" }); load(); }
  };

  const days = view === "day" ? [startOfDay(cursor)] : Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(cursor), i));
  const title = view === "day"
    ? cursor.toLocaleDateString(getLocale(), { day: "numeric", month: "long", year: "numeric" })
    : view === "week"
      ? (() => { const a = days[0], b = days[6]; return a.getMonth() === b.getMonth() ? fmtMonthYear(a) : `${a.toLocaleDateString(getLocale(), { month: "short" })} – ${b.toLocaleDateString(getLocale(), { month: "short", year: "numeric" })}`; })()
      : view === "month" ? fmtMonthYear(cursor) : "Anstehende Termine";
  const toggleHidden = (id: string) => setHidden((h) => { const n = new Set(h); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0" style={{ ["--cal-accent" as any]: MODULE_COLOR }}>
      {/* Kopfzeile */}
      <PageHeader icon={CalendarDays} color={MODULE_COLOR} className={MOBILE_HEADER}
        title={<span className="inline-flex items-center gap-3">Kalender{!mobile && <span className="ml-1 inline-flex items-center gap-3 font-normal"><Segmented<Tab> size="sm" value={tab} onChange={setTab} options={[
            { value: "calendar", label: <span className="inline-flex items-center gap-1.5"><CalendarDays size={13} />{tr("calendarView.termine")}</span> },
            { value: "time", label: <span className="inline-flex items-center gap-1.5"><Timer size={13} />{tr("calendarView.zeiten")}</span> },
          ]} />{timer && tab === "calendar" && <RunningPill start={timer.start} label={timer.description} onClick={() => setTab("time")} />}</span>}</span>}
        tabs={mobile ? <div className="flex items-center gap-2 pr-3"><Segmented<Tab> size="sm" value={tab} onChange={setTab} options={[
            { value: "calendar", label: <span className="inline-flex items-center gap-1.5"><CalendarDays size={13} />{tr("calendarView.termine")}</span> },
            { value: "time", label: <span className="inline-flex items-center gap-1.5"><Timer size={13} />{tr("calendarView.zeiten")}</span> },
          ]} />{timer && tab === "calendar" && <RunningPill start={timer.start} label={timer.description} onClick={() => setTab("time")} />}
          <div className="flex-1" />
          {tab === "calendar" && <><IconButton label={tr("calendarView.kalender_importieren_ics")} onClick={() => setModal("import")}><Upload size={16} /></IconButton><IconButton label={tr("calendarFeedDialog.kalender_abonnieren")} onClick={() => setModal("feed")}><Rss size={16} /></IconButton><IconButton label={tr("calendarView.verfuegbarkeit_und_buchung")} onClick={() => setModal("plus")}><CalendarClock size={16} /></IconButton></>}
        </div> : undefined}
        actions={tab === "calendar" ? (
          <>
            {!mobile && <><IconButton label={tr("calendarView.kalender_importieren_ics")} onClick={() => setModal("import")}><Upload size={16} /></IconButton>
            <IconButton label={tr("calendarFeedDialog.kalender_abonnieren")} onClick={() => setModal("feed")}><Rss size={16} /></IconButton><IconButton label={tr("calendarView.verfuegbarkeit_und_buchung")} onClick={() => setModal("plus")}><CalendarClock size={16} /></IconButton></>}
            <Button size="sm" icon={<Plus size={14} />} onClick={() => newEvent()} aria-label={tr("calendarEventDialog.neuer_termin")} title={tr("calendarEventDialog.neuer_termin")}><span className="max-md:hidden">{tr("calendarEventDialog.neuer_termin")}</span></Button>
          </>
        ) : undefined} />

      {tab === "time" ? <TimeView guild={guild} /> : (
        <div className="flex-1 flex min-h-0">
          {/* Seitenleiste */}
          <aside className="w-[236px] shrink-0 border-r border-[var(--separator)] p-4 overflow-y-auto hidden md:flex flex-col gap-5">
            <MiniMonth month={miniMonth} selected={cursor} now={now} busyDays={busyDays} onPick={pick} onMonth={setMiniMonth} />
            <div>
              <div className="section-label mb-1.5 px-1">{tr("calendarView.meine_kalender")}</div>
              <div className="flex flex-col">
                {members.map((m: any) => {
                  const on = !hidden.has(m.id);
                  const c = colors[m.id];
                  return (
                    <button key={m.id} onClick={() => toggleHidden(m.id)} aria-pressed={on} className="flex items-center gap-2.5 h-8 px-1.5 rounded-lg hover:bg-bg-hover text-left group">
                      <span className="w-4 h-4 rounded-[5px] flex items-center justify-center shrink-0 transition-colors" style={{ background: on ? c : "transparent", boxShadow: `inset 0 0 0 1.5px ${c}` }}>
                        {on && <Check size={11} strokeWidth={3} className="text-white" />}
                      </span>
                      <Avatar user={m} size={20} />
                      <span className={cx("text-[13px] truncate flex-1", on ? "text-fg" : "text-fg-muted")}>{m.nick ?? m.display_name}{m.id === me?.id && <span className="text-fg-muted"> (ich)</span>}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="mt-auto text-[11.5px] text-fg-muted leading-relaxed px-1">
              <div className="flex items-center gap-1.5"><Kbd>T</Kbd> {tr("designMobileNav.heute")} <Kbd>←</Kbd><Kbd>→</Kbd> {tr("calendarView.blaettern")}</div>
              <div className="flex items-center gap-1.5 mt-1"><Kbd>N</Kbd> {tr("calendarView.neu")} <Kbd>D</Kbd><Kbd>W</Kbd><Kbd>M</Kbd><Kbd>L</Kbd> {tr("calendarView.ansicht")}</div>
            </div>
          </aside>

          <div className="flex-1 flex flex-col min-w-0">
            {/* Navigation */}
            <div className="min-h-12 px-3 md:px-4 max-md:py-2 flex items-center gap-2 max-md:flex-wrap shrink-0 border-b border-[var(--separator)]">
              <Button kind="secondary" size="sm" onClick={today}>{tr("designMobileNav.heute")}</Button>
              <div className="flex">
                <IconButton size="sm" label={tr("chatChatDialogs.zurueck")} onClick={() => go(-1)}><ChevronLeft size={16} /></IconButton>
                <IconButton size="sm" label={tr("calendarView.weiter")} onClick={() => go(1)}><ChevronRight size={16} /></IconButton>
              </div>
              <h2 className="text-[17px] max-md:text-[16px] font-semibold text-fg-strong tracking-tight capitalize truncate min-w-0" style={{ fontFamily: "var(--font-display)" }} data-testid="cal-title">{title}</h2>
              {view === "week" && <span className="text-[12px] text-fg-muted tabular-nums max-md:hidden">KW {isoWeek(days[0])}</span>}
              <div className="flex-1 max-md:hidden" />
              <div className="max-md:order-last max-md:w-full max-md:[&>*]:w-full max-md:[&_button]:flex-1"><Segmented<CalView> size="sm" value={view} onChange={setView} options={[
                { value: "day", label: tr("guildSettings.tag") }, { value: "week", label: tr("calendarTimeView.woche") }, { value: "month", label: tr("calendarView.monat") }, { value: "list", label: tr("calendarView.liste") },
              ]} /></div>
            </div>
            <div className="flex-1 flex min-h-0 overflow-hidden relative">
              <AnimatePresence mode="wait" initial={false} custom={dir}>
                <motion.div key={rangeKey} className="flex-1 flex flex-col min-w-0 min-h-0"
                  initial={{ opacity: 0, x: dir * 28 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -28 }} transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}>
                  {view === "month" ? (
                    <MonthGrid cursor={cursor} events={visible} colors={colors} now={now} onOpen={(e) => setDialog({ event: e })}
                      onCreateDay={(d) => { const s = new Date(d); s.setHours(9); newEvent(s, new Date(s.getTime() + 3600_000)); }}
                      onShowDay={(d) => { setCursor(d); setView("day"); }} />
                  ) : view === "list" ? (
                    <AgendaList guildId={guild.id} events={visible} colors={colors} now={now} from={from} onOpen={(e) => setDialog({ event: e })} onNew={() => newEvent()} members={memberMap} voiceName={voiceName} />
                  ) : (
                    <TimeGrid days={days} events={visible} colors={colors} now={now} onCreate={(s, e, a) => setDialog({ start: s, end: e, allDay: a })} onOpen={(e) => setDialog({ event: e })} onChange={change} />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      )}

      {dialog && <EventDialog guild={guild} init={dialog} onClose={() => setDialog(null)} onSaved={() => load()} />}
      {modal === "plus" && <PlusDialog guild={guild} onClose={() => setModal(null)} />}
      {modal === "feed" && <FeedDialog guild={guild} onClose={() => setModal(null)} />}
      {modal === "import" && <ImportDialog guild={guild} onClose={() => { setModal(null); load(); }} />}
    </div>
  );
}

function RunningPill({ start, label, onClick }: { start: string; label: string; onClick: () => void }) {
  const [t, setT] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setT(Date.now()), 1000); return () => clearInterval(i); }, []);
  return (
    <Tooltip label={tr("calendarView.zur_zeiterfassung")} side="bottom">
      <button onClick={onClick} className="press ml-1 flex items-center gap-2 h-7 pl-2 pr-2.5 rounded-full text-[12.5px] font-semibold tabular-nums text-fg-strong"
        style={{ background: "color-mix(in oklab, var(--cal-accent) 16%, transparent)" }}>
        <span className="relative w-2 h-2"><span className="absolute inset-0 rounded-full bg-[var(--cal-accent)] animate-ping opacity-60" /><span className="absolute inset-0 rounded-full bg-[var(--cal-accent)]" /></span>
        {fmtClock((t - new Date(start).getTime()) / 1000)}
        {label && <span className="font-normal text-fg-muted max-w-[140px] truncate">{label}</span>}
      </button>
    </Tooltip>
  );
}
