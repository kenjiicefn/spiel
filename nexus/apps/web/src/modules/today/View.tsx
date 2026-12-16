// Modul „Heute“: Startbildschirm des Unternehmens – KPIs, Umsatz, eigene Aufgaben, Termine, Pipeline, Team.
import { t as tr, getLocale } from "../../i18n";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  LayoutDashboard, TrendingUp, TrendingDown, Receipt, Target, CheckSquare, CalendarDays, Users2, ArrowRight, UserPlus, FilePlus2, CalendarPlus, ListPlus, Sparkles, Clock, MapPin, AlertTriangle, Flame, Lock, Repeat,
} from "lucide-react";
import { api, ApiError } from "../../api";
import { useStore } from "../../store";
import { Avatar, Skeleton, toast, PageHeader, Stat, StatGrid, ScrollRow } from "../../components/ui";
import { HubEmpty, CountUp, rise } from "../tasks/hubkit";
import { motion, spring } from "../../design/motion";
import { playUi } from "../../design/sounds";
import { type Task, CheckCircle, PriorityIcon, DueChip, MemberAvatar, cx, tz, useHubUpdates, fmtMinutes } from "../tasks/shared";
import { MOBILE_HEADER } from "../crm/shared";

const COLOR = "#6865f5";
type Slot<T> = { state: "loading" } | { state: "ok"; data: T } | { state: "missing" } | { state: "error"; msg: string };

type WeekDay = { day: string; open: number; mine: number; done: number };
type TaskSummary = { open: number; overdue: number; dueToday: number; doneThisWeek: number; mine: Task[]; focus?: Task[]; overdueList?: Task[]; week?: WeekDay[]; trackedThisWeekMinutes?: number; today?: string };
type DealSummary = { openCount: number; pipelineCents: number; weightedCents: number; wonThisMonthCount: number; wonThisMonthCents: number; stages: { stage: string; count: number; cents: number }[] };
type InvoiceSummary = { revenueThisMonthCents: number; revenueLastMonthCents: number; outstandingCents: number; overdueCount: number; overdueCents: number; monthly: { month: string; cents: number }[] };
type Ev = { id: string; title: string; start: string; end: string; all_day: boolean; location?: string | null; color?: string | null };

const eur = (c: number, compact = false) => new Intl.NumberFormat(getLocale(), { style: "currency", currency: "EUR", maximumFractionDigits: compact || Math.abs(c) >= 100000 ? 0 : 2, ...(compact ? { notation: "compact" } : {}) }).format(c / 100);
const STAGE_LABEL: Record<string, string> = { lead: "Lead", qualifiziert: tr("crmshared.qualifiziert"), angebot: tr("crmPlus.angebot"), verhandlung: tr("crmshared.verhandlung"), gewonnen: tr("crmPlus.gewonnen"), verloren: tr("crmPlus.verloren") };

function useSlot<T>(path: string | null, deps: unknown[] = []) {
  const [slot, setSlot] = useState<Slot<T>>({ state: "loading" });
  const load = useCallback(async () => {
    if (!path) return;
    try { setSlot({ state: "ok", data: await api<T>(path) }); }
    catch (e: any) { setSlot(e instanceof ApiError && e.status === 404 ? { state: "missing" } : { state: "error", msg: e.message }); }
  }, [path, ...deps]);
  useEffect(() => { load(); }, [load]);
  return [slot, load, setSlot] as const;
}

function greeting(h: number) { return h < 5 ? tr("todayView.gute_nacht") : h < 11 ? tr("todayView.guten_morgen") : h < 14 ? tr("todayView.hallo") : h < 18 ? tr("invoicesWorkspace.guten_tag") : "Guten Abend"; }

export default function TodayView({ guild }: { guild: any }) {
  const gid = guild.id;
  const me = useStore((s) => s.me);
  const members = useStore((s) => s.members[gid]) ?? [];
  const presence = useStore((s) => s.presence);
  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayEnd = new Date(dayStart.getTime() + 86400000);
  const [tasks, loadTasks, setTasks] = useSlot<TaskSummary>(`/guilds/${gid}/tasks/summary?tz=${encodeURIComponent(tz())}`);
  const [deals, loadDeals] = useSlot<DealSummary>(`/guilds/${gid}/deals/summary`);
  const [inv, loadInv] = useSlot<InvoiceSummary>(`/guilds/${gid}/invoices/summary`);
  const [events, loadEvents] = useSlot<Ev[]>(`/guilds/${gid}/events?from=${encodeURIComponent(dayStart.toISOString())}&to=${encodeURIComponent(dayEnd.toISOString())}`);

  useHubUpdates(gid, null, () => { loadTasks(); loadDeals(); loadInv(); loadEvents(); });

  const go = (id: string) => useStore.getState().select(gid, `hub:${id}`);
  const online = members.filter((m: any) => (presence[m.id] ?? m.status) !== "offline" && (presence[m.id] ?? m.status) !== "invisible")
    .sort((a: any, b: any) => (a.is_bot ? 1 : 0) - (b.is_bot ? 1 : 0));
  const firstName = (me?.display_name ?? "").split(" ")[0];

  const complete = async (t: Task) => {
    setTimeout(() => setTasks((s) => s.state === "ok" ? { state: "ok", data: { ...s.data, open: s.data.open - 1, doneThisWeek: s.data.doneThisWeek + 1, mine: s.data.mine.filter((x) => x.id !== t.id), focus: s.data.focus?.filter((x) => x.id !== t.id), overdueList: s.data.overdueList?.filter((x) => x.id !== t.id),
      overdue: t.due_date && s.data.today && t.due_date < s.data.today ? Math.max(0, s.data.overdue - 1) : s.data.overdue } } : s), 420);
    try { await api(`/guilds/${gid}/tasks/${t.id}`, { method: "PATCH", body: { status: "done" } }); playUi("complete"); setTimeout(loadTasks, 900); }
    catch (e: any) { toast(e.message, { kind: "error" }); loadTasks(); }
  };

  let i = 0; // Staffel-Index
  const tile = () => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { ...spring, delay: 0.04 * i++ } });

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0">
      <PageHeader title={tr("designMobileNav.heute")} className={MOBILE_HEADER} icon={LayoutDashboard} color={COLOR} actions={<span className="text-[13px] text-fg-muted hidden sm:block truncate">{guild.name}</span>} />

      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        <div className="max-w-[1240px] mx-auto p-4 md:p-6 space-y-4 md:space-y-5">
          {/* Begrüßung + Schnellaktionen */}
          <motion.div {...tile()} className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-[13px] text-fg-muted tabular-nums">{now.toLocaleDateString(getLocale(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
              <h2 className="text-[28px] font-semibold tracking-tight text-fg-strong mt-0.5" style={{ fontFamily: "var(--font-display)" }}>{greeting(now.getHours())}{firstName ? `, ${firstName}` : ""}</h2>
              <p className="text-[14px] text-fg-muted mt-1">{tasks.state === "ok" ? dayLine(tasks.data, events.state === "ok" ? events.data.length : null) : tr("todayView.hier_ist_dein_ueberblick_fuer")}</p>
            </div>
            <ScrollRow className="w-full md:w-auto md:max-w-full">
              <QuickAction icon={<ListPlus size={13} />} label={tr("calendarEventDialog.aufgabe")} onClick={() => go("tasks")} />
              <QuickAction icon={<UserPlus size={13} />} label={tr("calendarEventDialog.kontakt")} onClick={() => go("crm")} />
              <QuickAction icon={<FilePlus2 size={13} />} label={tr("invoicesDunning.rechnung")} onClick={() => go("invoices")} />
              <QuickAction icon={<CalendarPlus size={13} />} label={tr("calendarreminders.termin")} onClick={() => go("calendar")} />
            </ScrollRow>
          </motion.div>

          {/* KPIs */}
          <StatGrid min={150}>
            <div {...rise(1)}><Kpi icon={TrendingUp} color="#30d158" label={tr("todayView.umsatz_diesen_monat")} slot={inv} module="invoices" go={go}
              value={(d) => <CountUp value={d.revenueThisMonthCents} format={(n) => eur(n)} />}
              delta={(d) => (d.revenueLastMonthCents ? ((d.revenueThisMonthCents - d.revenueLastMonthCents) / d.revenueLastMonthCents) * 100 : null)}
              hint={(d) => (d.revenueLastMonthCents ? "vs. Vormonat" : tr("todayView.vormonat_kein_umsatz"))}
              spark={(d) => { const v = d.monthly.slice(-6).map((m) => m.cents); return v.filter(Boolean).length >= 2 ? v : []; }} /></div>
            <div {...rise(2)}><Kpi icon={Receipt} color="#ff9f0a" label={tr("todayView.offene_rechnungen")} slot={inv} module="invoices" go={go}
              value={(d) => <CountUp value={d.outstandingCents} format={(n) => eur(n)} />}
              hint={(d) => (d.overdueCount ? <span className="text-danger font-medium">{d.overdueCount} überfällig · {eur(d.overdueCents)}</span> : <span className="text-ok">{tr("todayView.nichts_ueberfaellig")}</span>)} /></div>
            <div {...rise(3)}><Kpi icon={Target} color="#0a84ff" label={tr("todayView.pipeline_gewichtet")} slot={deals} module="crm" go={go}
              value={(d) => <CountUp value={d.weightedCents} format={(n) => eur(n)} />}
              hint={(d) => <span className="tabular-nums">{tr("todayView.openDealsTotal", { count: d.openCount, total: eur(d.pipelineCents, true) })}</span>} /></div>
            <div {...rise(4)}><Kpi icon={CheckSquare} color="#30d158" label={tr("todayView.offene_aufgaben")} slot={tasks} module="tasks" go={go}
              value={(d) => <CountUp value={d.open} />}
              hint={(d) => <>{d.overdue ? <span className="text-danger font-medium tabular-nums">{tr("todayView.overdue_ueberfaellig", { overdue: d.overdue })}</span> : <span className="text-ok">{tr("todayView.nichts_ueberfaellig")}</span>}<span className="tabular-nums"> {tr("todayView.donethisweek_diese_woche_erledigt", { doneThisWeek: d.doneThisWeek })}</span></>} /></div>
          </StatGrid>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Umsatz-Chart */}
            <motion.div {...tile()} className="lg:col-span-2">
              <Panel title={tr("todayView.umsatz_der_letzten_12_monate")} icon={<TrendingUp size={15} />} action={inv.state === "ok" ? <Link onClick={() => go("invoices")}>{tr("invoicesDunning.rechnungen")}</Link> : null}>
                {inv.state === "loading" ? <Skeleton className="h-[220px] w-full" /> : inv.state === "ok" ? <RevenueChart monthly={inv.data.monthly} /> :
                  <Placeholder icon={<Receipt size={26} />} text={tr("todayView.sobald_du_rechnungen_stellst_siehst")} cta={tr("todayView.zu_angebote_rechnungen")} onClick={() => go("invoices")} error={inv.state === "error" ? inv.msg : undefined} />}
              </Panel>
            </motion.div>

            {/* Meine Aufgaben */}
            <motion.div {...tile()} className="lg:row-span-2">
              <Panel title={tr("tasksView.meine_aufgaben")} icon={<CheckSquare size={15} />} action={<Link onClick={() => go("tasks")}>{tr("commandPalette.alle")}</Link>} className="h-full">
                {tasks.state === "loading" ? <div className="space-y-3">{[0, 1, 2, 3].map((k) => <Skeleton key={k} className="h-9 w-full" />)}</div>
                  : tasks.state !== "ok" ? <Placeholder icon={<CheckSquare size={26} />} text={tr("todayView.aufgaben_konnten_nicht_geladen_werden")} cta={tr("todayView.zu_aufgaben")} onClick={() => go("tasks")} />
                  : (tasks.data.focus?.length ?? 0) + tasks.data.mine.length === 0 ? (
                    <div className="flex flex-col items-center text-center py-8">
                      <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3 text-ok" style={{ background: "color-mix(in oklab, var(--ok) 14%, transparent)" }}><Sparkles size={22} /></div>
                      <div className="font-semibold text-fg-strong">{tr("todayView.alles_erledigt")}</div>
                      <div className="text-[13px] text-fg-muted mt-1 max-w-[220px]">{tr("todayView.dir_ist_gerade_keine_offene")}</div>
                      <button className="mt-4 text-[13px] text-brand font-medium hover:underline" onClick={() => go("tasks")}>{tr("tasksExtras.aufgabe_anlegen")}</button>
                    </div>
                  ) : (() => {
                    const focus = tasks.data.focus ?? [];
                    const rest = tasks.data.mine.filter((m) => !focus.some((f) => f.id === m.id)).slice(0, 4);
                    return (
                      <div className="-mx-2" data-section="focus">
                        {focus.length > 0 && <div className="section-label px-2 mb-1 flex items-center gap-1.5"><Flame size={12} className="text-warn" /> {tr("todayView.fokus_fuer_heute")}</div>}
                        {focus.map((t) => <MyTask key={t.id} t={t} onDone={() => complete(t)} onOpen={() => go("tasks")} />)}
                        {rest.length > 0 && <div className="section-label px-2 mt-3 mb-1">{focus.length ? tr("todayView.als_naechstes") : tr("todayView.deine_aufgaben")}</div>}
                        {rest.map((t) => <MyTask key={t.id} t={t} onDone={() => complete(t)} onOpen={() => go("tasks")} />)}
                      </div>
                    );
                  })()}
              </Panel>
            </motion.div>

            {/* Kalender */}
            <motion.div {...tile()}>
              <Panel title={tr("todayView.heute_im_kalender")} icon={<CalendarDays size={15} />} action={events.state === "ok" ? <Link onClick={() => go("calendar")}>{tr("modulesindex.kalender")}</Link> : null} className="h-full">
                {events.state === "loading" ? <div className="space-y-2">{[0, 1, 2].map((k) => <Skeleton key={k} className="h-10 w-full" />)}</div>
                  : events.state !== "ok" ? <Placeholder icon={<CalendarDays size={26} />} text={tr("todayView.verbinde_deinen_kalender_um_deine")} cta={tr("todayView.zum_kalender")} onClick={() => go("calendar")} error={events.state === "error" ? events.msg : undefined} />
                  : events.data.length === 0 ? <HubEmpty compact icon={<CalendarDays size={24} />} color="#ff375f" title={tr("todayView.keine_termine_heute")} text={tr("todayView.zeit_fuer_fokusarbeit_oder_plane")} actions={<button onClick={() => go("calendar")} className="text-[13px] text-brand font-medium hover:underline">{tr("calendarEventDialog.termin_anlegen")}</button>} />
                  : <div className="space-y-1.5">{[...events.data].sort((a, b) => Number(b.all_day) - Number(a.all_day) || a.start.localeCompare(b.start)).map((e) => <EventRow key={e.id} e={e} />)}</div>}
              </Panel>
            </motion.div>

            {/* Pipeline */}
            <motion.div {...tile()}>
              <Panel title={tr("todayView.deal_pipeline")} icon={<Target size={15} />} action={deals.state === "ok" ? <Link onClick={() => go("crm")}>Deals</Link> : null} className="h-full">
                {deals.state === "loading" ? <div className="space-y-2">{[0, 1, 2, 3].map((k) => <Skeleton key={k} className="h-6 w-full" />)}</div>
                  : deals.state !== "ok" ? <Placeholder icon={<Target size={26} />} text={tr("todayView.pflege_kunden_und_deals_um")} cta={tr("todayView.zu_kunden_deals")} onClick={() => go("crm")} error={deals.state === "error" ? deals.msg : undefined} />
                  : <Pipeline d={deals.data} />}
              </Panel>
            </motion.div>
          </div>

          {/* Überfälliges + Wochenüberblick */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <motion.div {...tile()}>
              <Panel title={tr("insights.ueberfaellig")} icon={<AlertTriangle size={15} />} action={<Link onClick={() => go("tasks")}>{tr("todayView.zu_den_aufgaben")}</Link>} className="h-full">
                {tasks.state === "loading" ? <div className="space-y-2">{[0, 1, 2].map((k) => <Skeleton key={k} className="h-9 w-full" />)}</div>
                  : tasks.state !== "ok" || !(tasks.data.overdueList?.length) ? (
                    <div className="flex items-center gap-3 py-4 text-[13.5px] text-fg-muted" data-section="overdue-empty"><span className="w-9 h-9 rounded-xl flex items-center justify-center text-ok bg-ok/12"><Sparkles size={17} /></span>{tr("todayView.nichts_ueberfaellig_alles_im_plan")}</div>
                  ) : (
                    <div className="-mx-2" data-section="overdue">
                      {tasks.data.overdueList.map((t) => <MyTask key={t.id} t={t} members={members} onDone={() => complete(t)} onOpen={() => go("tasks")} />)}
                      {tasks.data.overdue > tasks.data.overdueList.length && <div className="px-2 pt-1.5 text-[12.5px] text-fg-muted">… und {tasks.data.overdue - tasks.data.overdueList.length} weitere</div>}
                    </div>
                  )}
              </Panel>
            </motion.div>
            <motion.div {...tile()}>
              <Panel title={tr("calendarTimeView.diese_woche")} icon={<CalendarDays size={15} />} className="h-full"
                action={tasks.state === "ok" && tasks.data.trackedThisWeekMinutes ? <span className="text-[12px] text-fg-muted tabular-nums inline-flex items-center gap-1"><Clock size={12} />{fmtMinutes(tasks.data.trackedThisWeekMinutes)} gebucht</span> : <Link onClick={() => go("tasks")}>{tr("tasksView.zeitplan")}</Link>}>
                {tasks.state === "loading" ? <Skeleton className="h-[150px] w-full" /> : tasks.state !== "ok" || !tasks.data.week ? <Placeholder icon={<CalendarDays size={26} />} text={tr("todayView.der_wochenueberblick_erscheint_sobald_aufgaben")} cta={tr("todayView.zu_aufgaben")} onClick={() => go("tasks")} /> : <WeekStrip week={tasks.data.week} today={tasks.data.today} onClick={() => go("tasks")} />}
              </Panel>
            </motion.div>
          </div>

          {/* Team */}
          <motion.div {...tile()}>
            <Panel title={tr("todayView.online_im_team")} icon={<Users2 size={15} />} action={<span className="text-[12px] text-fg-muted tabular-nums">{tr("todayView.length_von_length", { length: members.length })}</span>}>
              {members.length === 0 ? <Skeleton className="h-10 w-1/2" /> : online.length === 0 ? <div className="text-[13px] text-fg-muted">{tr("todayView.gerade_ist_niemand_online")}</div> : (
                <div className="flex flex-wrap gap-2">
                  {online.map((m: any) => (
                    <div key={m.id} className="flex items-center gap-2.5 pl-1.5 pr-3.5 h-11 rounded-full glass-subtle">
                      <Avatar user={m} size={30} status={presence[m.id] ?? m.status} />
                      <div className="leading-tight"><div className="text-[13px] font-medium text-fg-strong">{m.nick ?? m.display_name}{m.id === me?.id && <span className="text-fg-muted font-normal"> (du)</span>}</div>
                        {m.custom_status?.text ? <div className="text-[11.5px] text-fg-muted truncate max-w-[160px]">{m.custom_status.text}</div> : m.is_bot ? <div className="text-[11.5px] text-fg-muted">{tr("todayView.ki_mitarbeiter")}</div> : null}</div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

function dayLine(t: TaskSummary, ev: number | null) {
  const parts: string[] = [];
  if (t.dueToday) parts.push(tr("todayView.duetoday_v_heute_faellig", { dueToday: t.dueToday, v: t.dueToday === 1 ? tr("todayView.aufgabe_ist") : tr("todayView.aufgaben_sind") }));
  if (t.overdue) parts.push(tr("todayView.overdue_ueberfaellig", { overdue: t.overdue }));
  if (ev) parts.push(tr("todayView.ev_v_im_kalender", { ev, v: ev === 1 ? tr("calendarreminders.termin") : tr("calendarView.termine") }));
  return parts.length ? parts.join(" · ") + "." : tr("todayView.keine_faelligen_aufgaben_heute_stark");
}

// ------------------------------------------------------------------ Bausteine
function Panel({ title, icon, action, children, className = "" }: { title: string; icon: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("surface p-4 flex flex-col", className)}>
      <div className="flex items-center gap-2 mb-3.5"><span className="text-fg-muted">{icon}</span><h3 className="text-[14px] font-semibold text-fg-strong tracking-tight">{title}</h3><div className="flex-1" />{action}</div>
      <div className="flex-1 min-h-0">{children}</div>
    </section>
  );
}
const Link = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
  <button onClick={onClick} className="inline-flex items-center gap-1 text-[12.5px] text-fg-muted hover:text-brand font-medium group">{children}<ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" /></button>
);
const Big = ({ children }: { children: ReactNode }) => <div className="text-[26px] font-semibold tracking-tight text-fg-strong tabular-nums leading-tight" style={{ fontFamily: "var(--font-display)" }}>{children}</div>;
const Sub = ({ children }: { children: ReactNode }) => <div className="text-[12.5px] text-fg-muted mt-1 flex items-center gap-1 flex-wrap">{children}</div>;
function Trend({ pct }: { pct: number }) {
  const up = pct >= 0;
  return <span className={cx("inline-flex items-center gap-0.5 font-semibold tabular-nums", up ? "text-ok" : "text-danger")}>{up ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{up ? "+" : "−"}{Math.abs(pct).toLocaleString(getLocale(), { maximumFractionDigits: 1 })} %</span>;
}

function Kpi<T>({ icon, color, label, slot, value, delta, hint, spark, module, go }: {
  icon: any; color: string; label: string; slot: Slot<T>; value: (d: T) => ReactNode; delta?: (d: T) => number | null; hint?: (d: T) => ReactNode; spark?: (d: T) => number[]; module: string; go: (m: string) => void;
}) {
  const ok = slot.state === "ok";
  return (
    <div data-kpi={label} className="h-full">
      <Stat className="h-full" icon={icon} color={color} label={label} loading={slot.state === "loading"}
        onClick={() => go(module)}
        value={ok ? value(slot.data) : <span className="text-fg-muted">—</span>}
        delta={ok && delta ? delta(slot.data) : null}
        spark={ok && spark ? spark(slot.data) : undefined}
        hint={ok ? (hint ? hint(slot.data) : undefined) : <span className="text-brand font-medium">{slot.state === "missing" ? tr("todayView.modul_einrichten") : slot.state === "error" ? tr("commandPalette.erneut_versuchen") : ""}</span>} />
    </div>
  );
}

function Placeholder({ icon, text, cta, onClick, error }: { icon: ReactNode; text: string; cta: string; onClick: () => void; error?: string }) {
  return (
    <HubEmpty compact icon={icon} color="var(--brand)" title={error ? tr("todayView.konnte_nicht_geladen_werden") : tr("todayView.noch_nichts_zu_sehen")} text={error ?? text}
      actions={<button onClick={onClick} className="press h-10 px-3.5 rounded-[10px] glass-subtle hover:bg-bg-hover text-[13px] text-brand font-medium inline-flex items-center gap-1.5">{cta} <ArrowRight size={13} /></button>} />
  );
}

function QuickAction({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="press spotlight inline-flex items-center gap-2 h-11 md:h-9 pl-2.5 pr-3.5 rounded-[10px] glass-subtle hover:bg-bg-hover text-[13px] font-medium text-fg-strong whitespace-nowrap">
      <span className="w-5 h-5 rounded-md flex items-center justify-center bg-brand/15 text-brand">{icon}</span>{label}
    </button>
  );
}

function WeekStrip({ week, today, onClick }: { week: WeekDay[]; today?: string; onClick: () => void }) {
  const max = Math.max(3, ...week.map((d) => d.open + d.done));
  const total = week.reduce((a, d) => a + d.open, 0), done = week.reduce((a, d) => a + d.done, 0);
  const H = 96;
  return (
    <div data-section="week">
      <div className="flex items-baseline gap-4 mb-3 text-[13px] text-fg-muted"><span><b className="text-fg-strong text-[15px] tabular-nums">{total}</b> {tr("todayView.faellig")}</span><span><b className="text-ok text-[15px] tabular-nums">{done}</b> erledigt</span></div>
      <div className="grid grid-cols-7 gap-1.5">
        {week.map((d, i) => {
          const isT = d.day === today, past = !!today && d.day < today;
          const wd = new Date(d.day + "T12:00").toLocaleDateString(getLocale(), { weekday: "short" }).replace(".", "");
          return (
            <button key={d.day} onClick={onClick} title={tr("todayView.v_open_faellig_done_erledigt", { v: new Date(d.day + "T12:00").toLocaleDateString(getLocale(), { weekday: "long", day: "numeric", month: "long" }), open: d.open, done: d.done })}
              className={cx("flex flex-col items-center gap-1.5 rounded-xl py-2 px-1 hover:bg-bg-hover press", isT && "bg-brand/10 ring-1 ring-brand/40")}>
              <div className="w-full flex flex-col justify-end items-center gap-[2px]" style={{ height: H }}>
                <motion.div className="w-[55%] max-w-[22px] rounded-[4px]" style={{ background: past && d.open ? "var(--danger)" : "var(--brand)", opacity: d.open ? 1 : 0.15 }} initial={{ height: 0 }} animate={{ height: Math.max(d.open ? 4 : 2, (d.open / max) * (H - 4)) }} transition={{ ...spring, delay: i * 0.03 }} />
                {d.done > 0 && <motion.div className="w-[55%] max-w-[22px] rounded-[4px] bg-ok" initial={{ height: 0 }} animate={{ height: Math.max(4, (d.done / max) * (H - 4)) }} transition={{ ...spring, delay: i * 0.03 + 0.05 }} />}
              </div>
              <div className={cx("text-[11.5px] leading-none", isT ? "text-brand font-semibold" : "text-fg-muted")}>{wd}</div>
              <div className={cx("text-[12.5px] tabular-nums font-medium leading-none", isT ? "text-brand" : "text-fg-strong")}>{d.open || "·"}</div>
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-4 mt-3 text-[11.5px] text-fg-muted"><span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-brand" />{tr("todayView.faellig")}</span><span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-ok" />erledigt</span></div>
    </div>
  );
}

function MyTask({ t, onDone, onOpen, members }: { t: Task; onDone: () => void; onOpen: () => void; members?: any[] }) {
  const [done, setDone] = useState(false);
  return (
    <motion.div layout initial={{ opacity: 0 }} animate={{ opacity: done ? 0.5 : 1 }} className="flex items-center gap-2.5 h-10 px-2 rounded-lg hover:bg-bg-hover cursor-pointer" onClick={onOpen}>
      <CheckCircle size={17} checked={done} onChange={(v) => { if (v) { setDone(true); onDone(); } }} />
      <PriorityIcon priority={t.priority} size={13} />
      <span className={cx("flex-1 truncate text-[13.5px]", done ? "line-through text-fg-muted" : "text-fg-strong")}>{t.title}</span>
      {t.open_blockers > 0 && <Lock size={12} className="text-warn shrink-0" aria-label={tr("userSettings.blockiert")} />}
      {t.recurrence && <Repeat size={12} className="text-fg-muted shrink-0" aria-label={tr("tasksView.wiederholt_sich")} />}
      {members && <MemberAvatar members={members} id={t.assignee_id} size={20} />}
      <DueChip due={t.due_date} />
    </motion.div>
  );
}

function EventRow({ e }: { e: Ev }) {
  const t = (d: string) => new Date(d).toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" });
  const nowTs = Date.now();
  const live = !e.all_day && new Date(e.start).getTime() <= nowTs && new Date(e.end).getTime() > nowTs;
  return (
    <div className="flex items-stretch gap-3 px-2 py-1.5 rounded-lg hover:bg-bg-hover">
      <span className="w-1 rounded-full shrink-0" style={{ background: e.color || "var(--brand)" }} />
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-medium text-fg-strong truncate flex items-center gap-2">{e.title}{live && <span className="text-[10.5px] font-semibold text-ok px-1.5 rounded bg-ok/15">jetzt</span>}</div>
        <div className="text-[12px] text-fg-muted flex items-center gap-2 tabular-nums">
          <span className="inline-flex items-center gap-1"><Clock size={11} />{e.all_day ? tr("calendarEventDialog.ganztaegig") : `${t(e.start)} – ${t(e.end)}`}</span>
          {e.location && <span className="inline-flex items-center gap-1 truncate"><MapPin size={11} />{e.location}</span>}
        </div>
      </div>
    </div>
  );
}

function Pipeline({ d }: { d: DealSummary }) {
  const stages = d.stages.filter((s) => s.stage !== "verloren");
  const max = Math.max(1, ...stages.map((s) => s.cents));
  if (!stages.some((s) => s.count)) return <HubEmpty compact icon={<Target size={24} />} color="#0a84ff" title={tr("todayView.noch_keine_deals")} text={tr("todayView.sobald_du_deals_anlegst_siehst")} />;
  return (
    <div className="space-y-2.5">
      {stages.map((s, i) => (
        <div key={s.stage} className="group" title={`${STAGE_LABEL[s.stage] ?? s.stage}: ${s.count} Deals · ${eur(s.cents)}`}>
          <div className="flex items-center justify-between text-[12.5px] mb-1">
            <span className="text-fg">{STAGE_LABEL[s.stage] ?? s.stage} <span className="text-fg-muted tabular-nums">{s.count}</span></span>
            <span className="text-fg-muted tabular-nums">{eur(s.cents, true)}</span>
          </div>
          <div className="h-2 rounded-full bg-bg-3 overflow-hidden">
            <motion.div className="h-full rounded-full" style={{ background: s.stage === "gewonnen" ? "var(--ok)" : "#0a84ff" }}
              initial={{ width: 0 }} animate={{ width: `${(s.cents / max) * 100}%` }} transition={{ ...spring, delay: 0.05 * i }} />
          </div>
        </div>
      ))}
      {d.wonThisMonthCount > 0 && <div className="text-[12.5px] text-fg-muted pt-1">{tr("todayView.diesen_monat_gewonnen")} <b className="text-ok tabular-nums">{d.wonThisMonthCount} · {eur(d.wonThisMonthCents)}</b></div>}
    </div>
  );
}

/** Ruhiges Balkendiagramm, eine Serie, eine Achse, Tooltip pro Balken. */
function RevenueChart({ monthly }: { monthly: { month: string; cents: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const data = useMemo(() => monthly.slice(-12), [monthly]);
  const max = Math.max(...data.map((m) => m.cents), 0);
  const ticks = useMemo(() => niceTicks(max), [max]);
  const top = ticks[ticks.length - 1] || 1;
  const H = 200;
  const total = data.reduce((a, m) => a + m.cents, 0);
  if (!data.length || max === 0) return (
    <div className="h-[220px] flex flex-col items-center justify-center text-center text-[13px] text-fg-muted rounded-xl border border-dashed border-[var(--separator)]">
      {tr("todayView.noch_keine_bezahlten_rechnungen_in")}
    </div>
  );
  const label = (m: string, long = false) => new Date(m + "-15").toLocaleDateString(getLocale(), long ? { month: "long", year: "numeric" } : { month: "short" }).replace(".", "");
  return (
    <div>
      <div className="flex items-baseline gap-2 mb-3"><span className="text-[13px] text-fg-muted">{tr("todayView.summe_12_monate")}</span><span className="text-[15px] font-semibold text-fg-strong tabular-nums">{eur(total)}</span></div>
      <div className="flex gap-2">
        <div className="relative w-12 shrink-0" style={{ height: H }}>
          {ticks.map((t) => <span key={t} className="absolute right-0 text-[11px] text-fg-muted tabular-nums -translate-y-1/2" style={{ top: H - (t / top) * H }}>{eur(t, true)}</span>)}
        </div>
        <div className="relative flex-1" style={{ height: H }} onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => <div key={t} className="absolute left-0 right-0 border-t" style={{ top: H - (t / top) * H, borderColor: t === 0 ? "var(--separator)" : "color-mix(in oklab, var(--separator) 55%, transparent)" }} />)}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {data.map((m, i) => {
              const h = (m.cents / top) * H;
              const cur = i === data.length - 1;
              return (
                <div key={m.month} className="relative flex-1 h-full flex items-end justify-center cursor-default" onMouseEnter={() => setHover(i)}>
                  <motion.div className="w-[62%] max-w-[34px] rounded-t-[4px]" initial={{ height: 0 }} animate={{ height: Math.max(m.cents ? 2 : 0, h) }} transition={{ ...spring, delay: 0.02 * i }}
                    style={{ background: "var(--brand)", opacity: hover === null ? (cur ? 1 : 0.72) : hover === i ? 1 : 0.4, transition: "opacity .15s" }} />
                  {hover === i && (
                    <div className="absolute z-10 pointer-events-none glass-strong rounded-lg px-2.5 py-1.5 text-[12px] whitespace-nowrap shadow-2" style={{ bottom: Math.min(h + 8, H - 30), left: "50%", transform: `translateX(${i > data.length - 3 ? "-90%" : i < 2 ? "-10%" : "-50%"})` }}>
                      <div className="text-fg-muted">{label(m.month, true)}</div>
                      <div className="font-semibold text-fg-strong tabular-nums">{eur(m.cents)}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="flex gap-[2px] ml-14 mt-1.5">
        {data.map((m, i) => <span key={m.month} className={cx("flex-1 text-center text-[11px] tabular-nums", hover === i ? "text-fg-strong" : "text-fg-muted")}>{label(m.month)}</span>)}
      </div>
    </div>
  );
}

function niceTicks(max: number): number[] {
  if (max <= 0) return [0];
  const raw = max / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= raw) ?? 10 * mag;
  const out: number[] = [];
  for (let v = 0; v <= max + step * 0.999; v += step) out.push(v);
  if (out[out.length - 1] < max) out.push(out[out.length - 1] + step);
  return out;
}
