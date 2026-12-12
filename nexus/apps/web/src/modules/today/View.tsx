// Modul „Heute“: Startbildschirm des Unternehmens – KPIs, Umsatz, eigene Aufgaben, Termine, Pipeline, Team.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  LayoutDashboard, TrendingUp, TrendingDown, Receipt, Target, CheckSquare, CalendarDays, Users2, ArrowRight, UserPlus, FilePlus2, CalendarPlus, ListPlus, Sparkles, Clock, MapPin,
} from "lucide-react";
import { api, ApiError } from "../../api";
import { useStore } from "../../store";
import { Avatar, Skeleton, toast } from "../../components/ui";
import { motion, spring } from "../../design/motion";
import { type Task, CheckCircle, PriorityIcon, DueChip, cx, tz, useHubUpdates } from "../tasks/shared";

const COLOR = "#6865f5";
type Slot<T> = { state: "loading" } | { state: "ok"; data: T } | { state: "missing" } | { state: "error"; msg: string };

type TaskSummary = { open: number; overdue: number; dueToday: number; doneThisWeek: number; mine: Task[] };
type DealSummary = { openCount: number; pipelineCents: number; weightedCents: number; wonThisMonthCount: number; wonThisMonthCents: number; stages: { stage: string; count: number; cents: number }[] };
type InvoiceSummary = { revenueThisMonthCents: number; revenueLastMonthCents: number; outstandingCents: number; overdueCount: number; overdueCents: number; monthly: { month: string; cents: number }[] };
type Ev = { id: string; title: string; start: string; end: string; all_day: boolean; location?: string | null; color?: string | null };

const eur = (c: number, compact = false) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: compact || Math.abs(c) >= 100000 ? 0 : 2, ...(compact ? { notation: "compact" } : {}) }).format(c / 100);
const STAGE_LABEL: Record<string, string> = { lead: "Lead", qualifiziert: "Qualifiziert", angebot: "Angebot", verhandlung: "Verhandlung", gewonnen: "Gewonnen", verloren: "Verloren" };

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

function greeting(h: number) { return h < 5 ? "Gute Nacht" : h < 11 ? "Guten Morgen" : h < 14 ? "Hallo" : h < 18 ? "Guten Tag" : "Guten Abend"; }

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
    setTimeout(() => setTasks((s) => s.state === "ok" ? { state: "ok", data: { ...s.data, open: s.data.open - 1, doneThisWeek: s.data.doneThisWeek + 1, mine: s.data.mine.filter((x) => x.id !== t.id) } } : s), 420);
    try { await api(`/guilds/${gid}/tasks/${t.id}`, { method: "PATCH", body: { status: "done" } }); }
    catch (e: any) { toast(e.message, { kind: "error" }); loadTasks(); }
  };

  let i = 0; // Staffel-Index
  const tile = () => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { ...spring, delay: 0.04 * i++ } });

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0">
      <div className="h-14 px-5 flex items-center gap-3 shrink-0 border-b border-[var(--separator)]">
        <div className="w-8 h-8 rounded-[9px] flex items-center justify-center text-white shrink-0" style={{ background: `linear-gradient(135deg, ${COLOR}, color-mix(in oklab, ${COLOR} 65%, #000))` }}><LayoutDashboard size={17} /></div>
        <h1 className="text-[17px] font-semibold text-fg-strong tracking-tight" style={{ fontFamily: "var(--font-display)" }}>Heute</h1>
        <div className="flex-1" />
        <span className="text-[13px] text-fg-muted hidden sm:block">{guild.name}</span>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1240px] mx-auto p-6 space-y-5">
          {/* Begrüßung + Schnellaktionen */}
          <motion.div {...tile()} className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-[13px] text-fg-muted tabular-nums">{now.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
              <h2 className="text-[28px] font-semibold tracking-tight text-fg-strong mt-0.5" style={{ fontFamily: "var(--font-display)" }}>{greeting(now.getHours())}{firstName ? `, ${firstName}` : ""}</h2>
              <p className="text-[14px] text-fg-muted mt-1">{tasks.state === "ok" ? dayLine(tasks.data, events.state === "ok" ? events.data.length : null) : "Hier ist dein Überblick für heute."}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <QuickAction icon={<ListPlus size={13} />} label="Aufgabe" onClick={() => go("tasks")} />
              <QuickAction icon={<UserPlus size={13} />} label="Kontakt" onClick={() => go("crm")} />
              <QuickAction icon={<FilePlus2 size={13} />} label="Rechnung" onClick={() => go("invoices")} />
              <QuickAction icon={<CalendarPlus size={13} />} label="Termin" onClick={() => go("calendar")} />
            </div>
          </motion.div>

          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <motion.div {...tile()}><Kpi icon={<TrendingUp size={16} />} color="#30d158" label="Umsatz diesen Monat" slot={inv} module="invoices" go={go}
              render={(d) => {
                const diff = d.revenueLastMonthCents ? ((d.revenueThisMonthCents - d.revenueLastMonthCents) / d.revenueLastMonthCents) * 100 : null;
                return <><Big>{eur(d.revenueThisMonthCents)}</Big><Sub>{diff === null ? "Vormonat: kein Umsatz" : <Trend pct={diff} />} <span className="text-fg-subtle">vs. Vormonat</span></Sub></>;
              }} /></motion.div>
            <motion.div {...tile()}><Kpi icon={<Receipt size={16} />} color="#ff9f0a" label="Offene Rechnungen" slot={inv} module="invoices" go={go}
              render={(d) => <><Big>{eur(d.outstandingCents)}</Big><Sub>{d.overdueCount ? <span className="text-danger font-medium">{d.overdueCount} überfällig · {eur(d.overdueCents)}</span> : <span className="text-ok">Nichts überfällig</span>}</Sub></>} /></motion.div>
            <motion.div {...tile()}><Kpi icon={<Target size={16} />} color="#0a84ff" label="Pipeline (gewichtet)" slot={deals} module="crm" go={go}
              render={(d) => <><Big>{eur(d.weightedCents)}</Big><Sub><span className="tabular-nums">{d.openCount} offene Deals · {eur(d.pipelineCents, true)} gesamt</span></Sub></>} /></motion.div>
            <motion.div {...tile()}><Kpi icon={<CheckSquare size={16} />} color="#30d158" label="Offene Aufgaben" slot={tasks} module="tasks" go={go}
              render={(d) => <><Big>{d.open}</Big><Sub>{d.overdue ? <span className="text-danger font-medium tabular-nums">{d.overdue} überfällig</span> : <span className="text-ok">Nichts überfällig</span>}<span className="text-fg-subtle tabular-nums"> · {d.doneThisWeek} diese Woche erledigt</span></Sub></>} /></motion.div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Umsatz-Chart */}
            <motion.div {...tile()} className="lg:col-span-2">
              <Panel title="Umsatz der letzten 12 Monate" icon={<TrendingUp size={15} />} action={inv.state === "ok" ? <Link onClick={() => go("invoices")}>Rechnungen</Link> : null}>
                {inv.state === "loading" ? <Skeleton className="h-[220px] w-full" /> : inv.state === "ok" ? <RevenueChart monthly={inv.data.monthly} /> :
                  <Placeholder icon={<Receipt size={20} />} text="Sobald du Rechnungen stellst, siehst du hier deine Umsatzentwicklung." cta="Zu Angebote & Rechnungen" onClick={() => go("invoices")} error={inv.state === "error" ? inv.msg : undefined} />}
              </Panel>
            </motion.div>

            {/* Meine Aufgaben */}
            <motion.div {...tile()} className="lg:row-span-2">
              <Panel title="Meine Aufgaben" icon={<CheckSquare size={15} />} action={<Link onClick={() => go("tasks")}>Alle</Link>} className="h-full">
                {tasks.state === "loading" ? <div className="space-y-3">{[0, 1, 2, 3].map((k) => <Skeleton key={k} className="h-9 w-full" />)}</div>
                  : tasks.state !== "ok" ? <Placeholder icon={<CheckSquare size={20} />} text="Aufgaben konnten nicht geladen werden." cta="Zu Aufgaben" onClick={() => go("tasks")} />
                  : tasks.data.mine.length === 0 ? (
                    <div className="flex flex-col items-center text-center py-8">
                      <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3 text-ok" style={{ background: "color-mix(in oklab, var(--ok) 14%, transparent)" }}><Sparkles size={22} /></div>
                      <div className="font-semibold text-fg-strong">Alles erledigt</div>
                      <div className="text-[13px] text-fg-muted mt-1 max-w-[220px]">Dir ist gerade keine offene Aufgabe zugewiesen.</div>
                      <button className="mt-4 text-[13px] text-brand font-medium hover:underline" onClick={() => go("tasks")}>Aufgabe anlegen</button>
                    </div>
                  ) : (
                    <div className="-mx-2">
                      {tasks.data.mine.map((t) => <MyTask key={t.id} t={t} onDone={() => complete(t)} onOpen={() => go("tasks")} />)}
                    </div>
                  )}
              </Panel>
            </motion.div>

            {/* Kalender */}
            <motion.div {...tile()}>
              <Panel title="Heute im Kalender" icon={<CalendarDays size={15} />} action={events.state === "ok" ? <Link onClick={() => go("calendar")}>Kalender</Link> : null} className="h-full">
                {events.state === "loading" ? <div className="space-y-2">{[0, 1, 2].map((k) => <Skeleton key={k} className="h-10 w-full" />)}</div>
                  : events.state !== "ok" ? <Placeholder icon={<CalendarDays size={20} />} text="Verbinde deinen Kalender, um deine Termine hier zu sehen." cta="Zum Kalender" onClick={() => go("calendar")} error={events.state === "error" ? events.msg : undefined} />
                  : events.data.length === 0 ? <div className="text-[13px] text-fg-muted py-6 text-center">Keine Termine heute – Zeit für Fokusarbeit.</div>
                  : <div className="space-y-1.5">{[...events.data].sort((a, b) => Number(b.all_day) - Number(a.all_day) || a.start.localeCompare(b.start)).map((e) => <EventRow key={e.id} e={e} />)}</div>}
              </Panel>
            </motion.div>

            {/* Pipeline */}
            <motion.div {...tile()}>
              <Panel title="Deal-Pipeline" icon={<Target size={15} />} action={deals.state === "ok" ? <Link onClick={() => go("crm")}>Deals</Link> : null} className="h-full">
                {deals.state === "loading" ? <div className="space-y-2">{[0, 1, 2, 3].map((k) => <Skeleton key={k} className="h-6 w-full" />)}</div>
                  : deals.state !== "ok" ? <Placeholder icon={<Target size={20} />} text="Pflege Kunden und Deals, um deine Pipeline zu sehen." cta="Zu Kunden & Deals" onClick={() => go("crm")} error={deals.state === "error" ? deals.msg : undefined} />
                  : <Pipeline d={deals.data} />}
              </Panel>
            </motion.div>
          </div>

          {/* Team */}
          <motion.div {...tile()}>
            <Panel title="Online im Team" icon={<Users2 size={15} />} action={<span className="text-[12px] text-fg-subtle tabular-nums">{online.length} von {members.length}</span>}>
              {members.length === 0 ? <Skeleton className="h-10 w-1/2" /> : online.length === 0 ? <div className="text-[13px] text-fg-muted">Gerade ist niemand online.</div> : (
                <div className="flex flex-wrap gap-2">
                  {online.map((m: any) => (
                    <div key={m.id} className="flex items-center gap-2.5 pl-1.5 pr-3.5 h-11 rounded-full glass-subtle">
                      <Avatar user={m} size={30} status={presence[m.id] ?? m.status} />
                      <div className="leading-tight"><div className="text-[13px] font-medium text-fg-strong">{m.nick ?? m.display_name}{m.id === me?.id && <span className="text-fg-subtle font-normal"> (du)</span>}</div>
                        {m.custom_status?.text ? <div className="text-[11.5px] text-fg-subtle truncate max-w-[160px]">{m.custom_status.text}</div> : m.is_bot ? <div className="text-[11.5px] text-fg-subtle">KI-Mitarbeiter</div> : null}</div>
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
  if (t.dueToday) parts.push(`${t.dueToday} ${t.dueToday === 1 ? "Aufgabe ist" : "Aufgaben sind"} heute fällig`);
  if (t.overdue) parts.push(`${t.overdue} überfällig`);
  if (ev) parts.push(`${ev} ${ev === 1 ? "Termin" : "Termine"} im Kalender`);
  return parts.length ? parts.join(" · ") + "." : "Keine fälligen Aufgaben heute – stark!";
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
  return <span className={cx("inline-flex items-center gap-0.5 font-semibold tabular-nums", up ? "text-ok" : "text-danger")}>{up ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{up ? "+" : "−"}{Math.abs(pct).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %</span>;
}

function Kpi<T>({ icon, color, label, slot, render, module, go }: { icon: ReactNode; color: string; label: string; slot: Slot<T>; render: (d: T) => ReactNode; module: string; go: (m: string) => void }) {
  return (
    <div className="surface p-4 h-full lift" data-kpi={label}>
      <div className="flex items-center gap-2 mb-2.5">
        <span className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ color, background: `color-mix(in oklab, ${color} 16%, transparent)` }}>{icon}</span>
        <span className="text-[13px] text-fg-muted font-medium">{label}</span>
      </div>
      {slot.state === "loading" ? <><Skeleton className="h-7 w-32" /><Skeleton className="h-3.5 w-40 mt-2" /></>
        : slot.state === "ok" ? render(slot.data)
        : (
          <div>
            <div className="text-[26px] font-semibold text-fg-subtle leading-tight">—</div>
            <button onClick={() => go(module)} className="text-[12.5px] text-brand font-medium hover:underline mt-1 inline-flex items-center gap-1">{slot.state === "missing" ? "Modul einrichten" : "Erneut versuchen"} <ArrowRight size={12} /></button>
          </div>
        )}
    </div>
  );
}

function Placeholder({ icon, text, cta, onClick, error }: { icon: ReactNode; text: string; cta: string; onClick: () => void; error?: string }) {
  return (
    <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-center rounded-xl border border-dashed border-[var(--separator)] px-6 py-6">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center text-brand mb-2.5" style={{ background: "color-mix(in oklab, var(--brand) 12%, transparent)" }}>{icon}</div>
      <div className="text-[13px] text-fg-muted max-w-[300px]">{error ? `Konnte nicht geladen werden: ${error}` : text}</div>
      <button onClick={onClick} className="mt-3 text-[13px] text-brand font-medium hover:underline inline-flex items-center gap-1">{cta} <ArrowRight size={13} /></button>
    </div>
  );
}

function QuickAction({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="press lift inline-flex items-center gap-2 h-9 pl-2.5 pr-3.5 rounded-[10px] glass-subtle hover:bg-bg-hover text-[13px] font-medium text-fg-strong">
      <span className="w-5 h-5 rounded-md flex items-center justify-center bg-brand/15 text-brand">{icon}</span>{label}
    </button>
  );
}

function MyTask({ t, onDone, onOpen }: { t: Task; onDone: () => void; onOpen: () => void }) {
  const [done, setDone] = useState(false);
  return (
    <motion.div layout initial={{ opacity: 0 }} animate={{ opacity: done ? 0.5 : 1 }} className="flex items-center gap-2.5 h-10 px-2 rounded-lg hover:bg-bg-hover cursor-pointer" onClick={onOpen}>
      <CheckCircle size={17} checked={done} onChange={(v) => { if (v) { setDone(true); onDone(); } }} />
      <PriorityIcon priority={t.priority} size={13} />
      <span className={cx("flex-1 truncate text-[13.5px]", done ? "line-through text-fg-subtle" : "text-fg-strong")}>{t.title}</span>
      <DueChip due={t.due_date} />
    </motion.div>
  );
}

function EventRow({ e }: { e: Ev }) {
  const t = (d: string) => new Date(d).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  const nowTs = Date.now();
  const live = !e.all_day && new Date(e.start).getTime() <= nowTs && new Date(e.end).getTime() > nowTs;
  return (
    <div className="flex items-stretch gap-3 px-2 py-1.5 rounded-lg hover:bg-bg-hover">
      <span className="w-1 rounded-full shrink-0" style={{ background: e.color || "var(--brand)" }} />
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-medium text-fg-strong truncate flex items-center gap-2">{e.title}{live && <span className="text-[10.5px] font-semibold text-ok px-1.5 rounded bg-ok/15">jetzt</span>}</div>
        <div className="text-[12px] text-fg-muted flex items-center gap-2 tabular-nums">
          <span className="inline-flex items-center gap-1"><Clock size={11} />{e.all_day ? "Ganztägig" : `${t(e.start)} – ${t(e.end)}`}</span>
          {e.location && <span className="inline-flex items-center gap-1 truncate"><MapPin size={11} />{e.location}</span>}
        </div>
      </div>
    </div>
  );
}

function Pipeline({ d }: { d: DealSummary }) {
  const stages = d.stages.filter((s) => s.stage !== "verloren");
  const max = Math.max(1, ...stages.map((s) => s.cents));
  if (!stages.some((s) => s.count)) return <div className="text-[13px] text-fg-muted py-6 text-center">Noch keine Deals in der Pipeline.</div>;
  return (
    <div className="space-y-2.5">
      {stages.map((s, i) => (
        <div key={s.stage} className="group" title={`${STAGE_LABEL[s.stage] ?? s.stage}: ${s.count} Deals · ${eur(s.cents)}`}>
          <div className="flex items-center justify-between text-[12.5px] mb-1">
            <span className="text-fg">{STAGE_LABEL[s.stage] ?? s.stage} <span className="text-fg-subtle tabular-nums">{s.count}</span></span>
            <span className="text-fg-muted tabular-nums">{eur(s.cents, true)}</span>
          </div>
          <div className="h-2 rounded-full bg-bg-3 overflow-hidden">
            <motion.div className="h-full rounded-full" style={{ background: s.stage === "gewonnen" ? "var(--ok)" : "#0a84ff" }}
              initial={{ width: 0 }} animate={{ width: `${(s.cents / max) * 100}%` }} transition={{ ...spring, delay: 0.05 * i }} />
          </div>
        </div>
      ))}
      {d.wonThisMonthCount > 0 && <div className="text-[12.5px] text-fg-muted pt-1">Diesen Monat gewonnen: <b className="text-ok tabular-nums">{d.wonThisMonthCount} · {eur(d.wonThisMonthCents)}</b></div>}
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
      Noch keine bezahlten Rechnungen in den letzten 12 Monaten.
    </div>
  );
  const label = (m: string, long = false) => new Date(m + "-15").toLocaleDateString("de-DE", long ? { month: "long", year: "numeric" } : { month: "short" }).replace(".", "");
  return (
    <div>
      <div className="flex items-baseline gap-2 mb-3"><span className="text-[13px] text-fg-muted">Summe 12 Monate</span><span className="text-[15px] font-semibold text-fg-strong tabular-nums">{eur(total)}</span></div>
      <div className="flex gap-2">
        <div className="relative w-12 shrink-0" style={{ height: H }}>
          {ticks.map((t) => <span key={t} className="absolute right-0 text-[11px] text-fg-subtle tabular-nums -translate-y-1/2" style={{ top: H - (t / top) * H }}>{eur(t, true)}</span>)}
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
        {data.map((m, i) => <span key={m.month} className={cx("flex-1 text-center text-[11px] tabular-nums", hover === i ? "text-fg-strong" : "text-fg-subtle")}>{label(m.month)}</span>)}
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
