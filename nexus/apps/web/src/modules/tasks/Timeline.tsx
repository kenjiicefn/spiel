// Zeitplan: Balken nach Start/Fälligkeit mit Heute-Linie, Abhängigkeits-Pfeilen und Drag zum Verschieben.
import { t as tr, getLocale } from "../../i18n";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CalendarRange, ChevronDown, Lock } from "lucide-react";
import { Segmented } from "../../components/ui";
import { HubEmpty } from "./hubkit";
import { type Task, type Project, STATUS_META, MemberAvatar, StatusIcon, addDays, today, cx, isOpen } from "./shared";

type Zoom = "week" | "month" | "quarter";
const PX: Record<Zoom, number> = { week: 38, month: 20, quarter: 9 };
const ROW = 38;
const dayNum = (d: string) => { const [y, m, dd] = d.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, dd) / 86400000); };
const fromNum = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10);

type Drag = { id: string; mode: "move" | "start" | "end"; x0: number; delta: number };

export default function Timeline({ tasks, projects, members, showProject, onOpen, onPatch }: {
  tasks: Task[]; projects: Project[]; members: any[]; showProject: boolean; onOpen: (id: string) => void; onPatch: (t: Task, p: Partial<Task>) => void;
}) {
  const [zoom, setZoom] = useState<Zoom>(() => (localStorage.getItem("nexus.tasks.zoom") as Zoom) || "month");
  const [showDone, setShowDone] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [undated, setUndated] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const px = PX[zoom];
  const t0 = dayNum(today());
  useEffect(() => { localStorage.setItem("nexus.tasks.zoom", zoom); }, [zoom]);

  const projMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const visible = useMemo(() => tasks.filter((t) => showDone || isOpen(t.status)), [tasks, showDone]);
  const dated = useMemo(() => visible.filter((t) => t.start_date || t.due_date).sort((a, b) =>
    (showProject ? (a.project_id ?? "~").localeCompare(b.project_id ?? "~") : 0) || (a.start_date ?? a.due_date!).localeCompare(b.start_date ?? b.due_date!) || a.number - b.number), [visible, showProject]);
  const undatedList = visible.filter((t) => !t.start_date && !t.due_date);

  const { from, days } = useMemo(() => {
    const all = dated.flatMap((t) => [t.start_date, t.due_date]).filter(Boolean).map((d) => dayNum(d!));
    const min = Math.min(t0 - 10, ...all) - 3, max = Math.max(t0 + 40, ...all) + 5;
    return { from: min, days: Math.max(max - min, 50) };
  }, [dated, t0]);

  const width = days * px;
  const x = (n: number) => (n - from) * px;
  useLayoutEffect(() => { if (scroller.current) scroller.current.scrollLeft = Math.max(0, x(t0) - scroller.current.clientWidth * 0.3); }, [zoom, dated.length === 0]);

  // Monate / Tage für die Kopfzeile
  const months = useMemo(() => {
    const out: { label: string; left: number; w: number }[] = [];
    for (let i = 0; i < days; ) {
      const d = new Date((from + i) * 86400000);
      const dim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
      const len = Math.min(dim - d.getUTCDate() + 1, days - i);
      out.push({ label: d.toLocaleDateString(getLocale(), { month: "long", year: "numeric", timeZone: "UTC" }), left: i * px, w: len * px });
      i += len;
    }
    return out;
  }, [from, days, px]);

  const span = (t: Task) => {
    let s = t.start_date ? dayNum(t.start_date) : null, e = t.due_date ? dayNum(t.due_date) : null;
    if (drag && drag.id === t.id && drag.delta) {
      if (drag.mode === "move") { s = s !== null ? s + drag.delta : s; e = e !== null ? e + drag.delta : e; }
      else if (drag.mode === "end") e = (e ?? s!) + drag.delta;
      else s = (s ?? e!) + drag.delta;
    }
    const a = s ?? e!, b = e ?? s!;
    return { s: Math.min(a, b), e: Math.max(a, b) };
  };

  const startDrag = (ev: React.PointerEvent, t: Task, mode: Drag["mode"]) => {
    if (ev.button !== 0) return;
    ev.stopPropagation(); ev.preventDefault();
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    setDrag({ id: t.id, mode, x0: ev.clientX, delta: 0 });
  };
  const moveDrag = (ev: React.PointerEvent) => { if (drag) { const d = Math.round((ev.clientX - drag.x0) / px); if (d !== drag.delta) setDrag({ ...drag, delta: d }); } };
  const endDrag = (t: Task) => {
    if (!drag) return;
    const { delta, mode } = drag;
    setDrag(null);
    if (!delta) { onOpen(t.id); return; }
    const sh = (d: string | null) => (d ? addDays(d, delta) : null);
    if (mode === "move") onPatch(t, { start_date: sh(t.start_date), due_date: sh(t.due_date) });
    else if (mode === "end") { const due = addDays(t.due_date ?? t.start_date!, delta); onPatch(t, { due_date: due, start_date: t.start_date && t.start_date > due ? due : t.start_date }); }
    else { const st = addDays(t.start_date ?? t.due_date!, delta); onPatch(t, { start_date: st, due_date: t.due_date && t.due_date < st ? st : t.due_date }); }
  };

  if (!tasks.length) return <HubEmpty icon={<CalendarRange size={28} />} color="#0a84ff" title={tr("tasksTimeline.noch_nichts_im_zeitplan")} text={tr("tasksTimeline.gib_aufgaben_ein_start_und")} />;

  const rowOf = new Map(dated.map((t, i) => [t.id, i]));
  const labelW = 232;
  const barColor = (t: Task) => {
    if (t.status === "done" || t.status === "canceled") return "var(--ok)";
    if (t.due_date && t.due_date < today()) return "var(--danger)";
    if (showProject && t.project_id) return projMap.get(t.project_id)?.color ?? "var(--brand)";
    return t.status === "in_progress" ? "var(--warn)" : t.status === "review" ? "var(--info)" : "var(--brand)";
  };

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="flex items-center gap-3 px-4 md:px-5 pb-2 shrink-0">
        <Segmented<Zoom> size="sm" value={zoom} onChange={setZoom} options={[{ value: "week", label: tr("calendarTimeView.woche") }, { value: "month", label: tr("calendarView.monat") }, { value: "quarter", label: tr("invoicesReports.quartal") }]} />
        <button className="h-7 px-2.5 rounded-lg text-[12.5px] text-fg-muted hover:text-fg-strong hover:bg-bg-hover border border-[var(--separator)]"
          onClick={() => scroller.current?.scrollTo({ left: Math.max(0, x(t0) - scroller.current.clientWidth * 0.3), behavior: "smooth" })}>{tr("designMobileNav.heute")}</button>
        <label className="flex items-center gap-1.5 text-[12.5px] text-fg-muted cursor-pointer select-none"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} className="accent-[var(--brand)]" /> {tr("tasksTimeline.erledigte_zeigen")}</label>
        <div className="flex-1" />
        <span className="text-[12px] text-fg-muted tabular-nums max-md:hidden">{dated.length} im Zeitplan{undatedList.length ? ` · ${undatedList.length} ohne Datum` : ""} · Balken ziehen verschiebt, Rand ziehen ändert die Dauer</span>
      </div>

      <div ref={scroller} className="flex-1 min-h-0 overflow-auto mx-4 md:mx-5 mb-3 rounded-2xl surface relative" data-timeline>
        <div className="relative" style={{ width: width + labelW, minHeight: "100%" }}>
          {/* Kopf */}
          <div className="sticky top-0 z-[5] flex" style={{ height: 50, background: "color-mix(in oklab, var(--bg-2, #222) 82%, transparent)", backdropFilter: "blur(12px)" }}>
            <div className="sticky left-0 z-[6] shrink-0 border-b border-r border-[var(--separator)] flex items-end px-3 pb-1.5 text-[12px] text-fg-muted" style={{ width: labelW, background: "color-mix(in oklab, var(--bg-2, #222) 92%, transparent)" }}>{tr("calendarEventDialog.aufgabe")}</div>
            <div className="relative border-b border-[var(--separator)]" style={{ width }}>
              {months.map((m) => <div key={m.left} className="absolute top-0 h-6 px-2 flex items-center text-[12px] font-semibold text-fg-strong border-l border-[var(--separator)] whitespace-nowrap overflow-hidden" style={{ left: m.left, width: m.w }}>{m.label}</div>)}
              {Array.from({ length: days }, (_, i) => {
                const d = new Date((from + i) * 86400000), wd = (d.getUTCDay() + 6) % 7, isT = from + i === t0;
                const show = zoom === "week" || (zoom === "month" && (wd === 0 || d.getUTCDate() === 1 || isT)) || (zoom === "quarter" && wd === 0 && d.getUTCDate() <= 7);
                return show ? <div key={i} className={cx("absolute top-6 h-6 flex items-center justify-center text-[11px] tabular-nums", isT ? "text-brand font-semibold" : "text-fg-muted")} style={{ left: i * px, width: zoom === "week" ? px : px * 2 }}>
                  {zoom === "week" ? <span className="flex flex-col items-center leading-[1]"><span>{d.getUTCDate()}</span></span> : d.getUTCDate()}
                </div> : null;
              })}
            </div>
          </div>

          {/* Raster: Wochenenden + Heute */}
          <div className="absolute pointer-events-none" style={{ left: labelW, top: 50, width, bottom: 0 }}>
            {px >= 9 && Array.from({ length: days }, (_, i) => { const wd = (new Date((from + i) * 86400000).getUTCDay() + 6) % 7; return wd >= 5 ? <div key={i} className="absolute top-0 bottom-0" style={{ left: i * px, width: px, background: "color-mix(in oklab, var(--fg-muted) 6%, transparent)" }} /> : null; })}
            <div className="absolute top-0 bottom-0 w-[2px] z-[3]" style={{ left: x(t0) + px / 2 - 1, background: "var(--brand)", boxShadow: "0 0 10px color-mix(in oklab, var(--brand) 60%, transparent)" }} data-today-line />
          </div>

          {/* Zeilen */}
          <div className="relative">
            {dated.map((t, i) => {
              const { s, e } = span(t);
              const left = x(s), w = Math.max((e - s + 1) * px, px * 0.9);
              const pr = showProject && t.project_id ? projMap.get(t.project_id) : null;
              const showGroup = showProject && (i === 0 || dated[i - 1].project_id !== t.project_id);
              const color = barColor(t);
              const dragging = drag?.id === t.id;
              const prog = t.subtasks_total ? t.subtasks_done / t.subtasks_total : t.status === "done" ? 1 : 0;
              return (
                <div key={t.id} className="relative flex group/row" style={{ height: ROW }} data-timeline-row={t.key}>
                  <div className="sticky left-0 z-[4] shrink-0 flex items-center gap-2 px-3 border-b border-r border-[var(--separator)] cursor-pointer hover:bg-bg-hover" style={{ width: labelW, background: "color-mix(in oklab, var(--bg-2, #222) 94%, transparent)" }} onClick={() => onOpen(t.id)}>
                    {showGroup && pr && <span className="absolute left-0 top-0 h-[2px] w-full" style={{ background: pr.color }} />}
                    <StatusIcon status={t.status} size={14} />
                    <span className="text-[13px] text-fg-strong truncate flex-1" title={t.title}>{t.title}</span>
                    {t.open_blockers > 0 && <Lock size={12} className="text-warn shrink-0" aria-label={tr("userSettings.blockiert")} />}
                    <MemberAvatar members={members} id={t.assignee_id} size={18} />
                  </div>
                  <div className="relative border-b border-[color-mix(in_oklab,var(--separator)_55%,transparent)]" style={{ width }}>
                    <div role="button" tabIndex={0} aria-label={`${t.key} ${t.title}`} data-bar={t.key}
                      onPointerDown={(ev) => startDrag(ev, t, "move")} onPointerMove={moveDrag} onPointerUp={() => endDrag(t)} onKeyDown={(ev) => ev.key === "Enter" && onOpen(t.id)}
                      className={cx("absolute top-[7px] h-6 rounded-lg flex items-center overflow-hidden touch-none select-none outline-none focus-visible:ring-2 ring-brand/60", dragging ? "cursor-grabbing shadow-2 z-[4]" : "cursor-grab hover:brightness-110")}
                      style={{ left, width: w, background: `color-mix(in oklab, ${color} ${t.status === "done" ? 32 : 80}%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${color} 70%, transparent)`, transition: dragging ? "none" : "left .15s, width .15s" }}>
                      {prog > 0 && prog < 1 && <span className="absolute inset-y-0 left-0 bg-white/25" style={{ width: `${prog * 100}%` }} />}
                      <span onPointerDown={(ev) => startDrag(ev, t, "start")} className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize" aria-hidden />
                      <span onPointerDown={(ev) => startDrag(ev, t, "end")} className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize" aria-hidden />
                      {w > 70 && <span className="relative px-2 text-[11.5px] font-medium text-white truncate drop-shadow-sm">{t.key}</span>}
                    </div>
                    {dragging && drag!.delta !== 0 && <div className="absolute z-[5] -top-0.5 text-[11px] px-1.5 py-0.5 rounded-md glass-strong shadow-2 whitespace-nowrap tabular-nums" style={{ left: left + w + 6 }}>{fromNum(s).slice(5).split("-").reverse().join(".")}. – {fromNum(e).slice(5).split("-").reverse().join(".")}.</div>}
                  </div>
                </div>
              );
            })}
            {/* Abhängigkeiten */}
            <svg className="absolute pointer-events-none overflow-visible" style={{ left: labelW, top: 0, width, height: dated.length * ROW }} aria-hidden>
              <defs><marker id="tl-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6z" fill="var(--fg-muted)" /></marker></defs>
              {dated.flatMap((t) => (t.blocked_by ?? []).map((bid) => {
                const bi = rowOf.get(bid), ti = rowOf.get(t.id);
                if (bi === undefined || ti === undefined) return null;
                const b = dated[bi], sb = span(b), st = span(t);
                const x1 = x(sb.e + 1), y1 = bi * ROW + ROW / 2, x2 = x(st.s), y2 = ti * ROW + ROW / 2;
                const mx = Math.max(x1 + 8, Math.min(x2 - 8, (x1 + x2) / 2));
                return <path key={t.id + bid} d={`M${x1} ${y1} H${mx} V${y2} H${x2 - 1}`} fill="none" stroke="var(--fg-muted)" strokeWidth="1.3" strokeDasharray={x2 < x1 ? "3 3" : undefined} opacity=".8" markerEnd="url(#tl-arrow)" />;
              }))}
            </svg>
          </div>

          {!dated.length && <div className="absolute inset-x-0 top-[90px] flex justify-center" style={{ left: labelW }}><div className="text-[13px] text-fg-muted">{tr("tasksTimeline.keine_aufgaben_mit_datum_in")}</div></div>}

          {/* Ohne Datum */}
          {undatedList.length > 0 && (
            <div className="sticky left-0 border-t border-[var(--separator)]" style={{ width: Math.min(width + labelW, 640) }}>
              <button className="w-full flex items-center gap-2 h-9 px-3 text-[12.5px] text-fg-muted hover:text-fg-strong" onClick={() => setUndated((u) => !u)} aria-expanded={undated}>
                <ChevronDown size={13} className={cx("transition-transform", !undated && "-rotate-90")} /> {tr("tasksTimeline.ohne_datum")} <span className="tabular-nums">{undatedList.length}</span>
              </button>
              {undated && undatedList.slice(0, 40).map((t) => (
                <div key={t.id} className="flex items-center gap-2 h-8 px-4 hover:bg-bg-hover cursor-pointer text-[13px]" onClick={() => onOpen(t.id)}>
                  <StatusIcon status={t.status} size={13} /><span className="font-mono text-[11.5px] text-fg-muted">{t.key}</span><span className="truncate text-fg">{t.title}</span>
                  <span className="ml-auto text-[11.5px] text-fg-muted">{STATUS_META[t.status].label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
