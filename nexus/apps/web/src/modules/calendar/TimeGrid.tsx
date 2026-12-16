// Tages-/Wochenansicht: Zeitraster mit Jetzt-Linie, Ziehen zum Anlegen, Verschieben und Größe ändern (Raster 15 min).
import { t, getLocale } from "../../i18n";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Repeat, Video, MapPin } from "lucide-react";
import {
  type CalEvent, addDays, cx, evRange, eventColor, eventsOnDay, fmtTime, layoutDay, minutesOfDay, pad, sameDay, startOfDay, WEEKDAYS_SHORT,
} from "./lib";

export const HOUR_H = 48;
const SNAP = 15;
const snap = (m: number) => Math.round(m / SNAP) * SNAP;
let lastScroll: number | null = null;

type Drag =
  | { kind: "create"; day: number; a: number; b: number }
  | { kind: "move" | "resize"; ev: CalEvent; dy: number; dd: number; moved: boolean };

export default function TimeGrid({ days, events, colors, now, onCreate, onOpen, onChange }: {
  days: Date[];
  events: CalEvent[];
  colors: Record<string, string>;
  now: Date;
  onCreate: (start: Date, end: Date, allDay: boolean) => void;
  onOpen: (ev: CalEvent) => void;
  onChange: (ev: CalEvent, start: Date, end: Date) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const cols = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const setD = (d: Drag | null) => { dragRef.current = d; setDrag(d); };

  useLayoutEffect(() => {
    const el = scroller.current; if (!el) return;
    el.scrollTop = lastScroll ?? Math.max(0, (now.getHours() >= 19 ? now.getHours() - 8 : 7.5) * HOUR_H);
    const h = () => { lastScroll = el.scrollTop; };
    el.addEventListener("scroll", h, { passive: true });
    return () => el.removeEventListener("scroll", h);
  }, []);

  const timed = useMemo(() => events.filter((e) => !e.all_day), [events]);
  const allDay = useMemo(() => events.filter((e) => e.all_day), [events]);

  // ------------------------------------------------ ganztägige Leiste: Balken über mehrere Tage, Zeilen gierig vergeben
  const bars = useMemo(() => {
    const d0 = startOfDay(days[0]).getTime();
    const rows: number[][] = [];
    return allDay.map((ev) => {
      const r = evRange(ev);
      const a = Math.max(0, Math.round((r.s.getTime() - d0) / 86_400_000));
      const b = Math.min(days.length, Math.max(a + 1, Math.round((r.e.getTime() - d0) / 86_400_000)));
      let row = 0;
      while ((rows[row] ?? []).some((x, i) => i >= a && i < b && x)) row++;
      rows[row] = rows[row] ?? [];
      for (let i = a; i < b; i++) rows[row][i] = 1;
      return { ev, a, b, row };
    }).filter((x) => x.b > x.a);
  }, [allDay, days]);
  const laneRows = Math.max(1, ...bars.map((b) => b.row + 1));

  // ------------------------------------------------ Zeiger-Logik
  const colWidth = () => (cols.current ? cols.current.getBoundingClientRect().width / days.length : 1);
  const minuteAt = (clientY: number) => {
    const r = cols.current!.getBoundingClientRect();
    return Math.max(0, Math.min(24 * 60, ((clientY - r.top) / HOUR_H) * 60));
  };

  const startCreate = (e: React.PointerEvent, day: number) => {
    if (e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const m = Math.floor(minuteAt(e.clientY) / SNAP) * SNAP;
    setD({ kind: "create", day, a: m, b: m + SNAP });
  };
  const startEvent = (e: React.PointerEvent, ev: CalEvent, kind: "move" | "resize") => {
    if (e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const sx = e.clientX, sy = e.clientY;
    const d: Drag = { kind, ev, dy: 0, dd: 0, moved: false };
    setD(d);
    const move = (p: PointerEvent) => {
      const cur = dragRef.current; if (!cur || cur.kind === "create") return;
      const dy = snap(((p.clientY - sy) / HOUR_H) * 60);
      const dd = kind === "move" ? Math.round((p.clientX - sx) / colWidth()) : 0;
      const moved = cur.moved || Math.abs(p.clientX - sx) > 4 || Math.abs(p.clientY - sy) > 4;
      if (dy !== cur.dy || dd !== cur.dd || moved !== cur.moved) setD({ ...cur, dy, dd, moved });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const cur = dragRef.current; setD(null);
      if (!cur || cur.kind === "create") return;
      if (!cur.moved) { onOpen(ev); return; }
      if (!cur.dy && !cur.dd) return;
      const s = new Date(ev.start), en = new Date(ev.end);
      if (kind === "move") {
        const ns = new Date(addDays(s, cur.dd).getTime() + cur.dy * 60000);
        onChange(ev, ns, new Date(ns.getTime() + (en.getTime() - s.getTime())));
      } else {
        const ne = new Date(Math.max(s.getTime() + SNAP * 60000, en.getTime() + cur.dy * 60000));
        onChange(ev, s, ne);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const onColMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (d?.kind !== "create") return;
    const m = minuteAt(e.clientY);
    const b = m >= d.a ? Math.max(d.a + SNAP, Math.round(m / SNAP) * SNAP) : Math.round(m / SNAP) * SNAP;
    if (b !== d.b) setD({ ...d, b });
  };
  const onColUp = () => {
    const d = dragRef.current;
    if (d?.kind !== "create") return;
    setD(null);
    let a = Math.min(d.a, d.b), b = Math.max(d.a, d.b);
    if (b - a <= SNAP) b = a + 60; // Klick → 1 Stunde
    if (b > 24 * 60) { a = Math.max(0, 24 * 60 - (b - a)); b = 24 * 60; }
    const day = startOfDay(days[d.day]);
    onCreate(new Date(day.getTime() + a * 60000), new Date(day.getTime() + b * 60000), false);
  };

  const todayIdx = days.findIndex((d) => sameDay(d, now));
  const nowMin = minutesOfDay(now);
  const gridCols = `64px repeat(${days.length}, minmax(0, 1fr))`;
  const single = days.length === 1;

  return (
    <div className="flex-1 flex flex-col min-h-0 select-none">
      {/* Kopf: Wochentage + ganztägige Leiste */}
      <div className="shrink-0 border-b border-[var(--separator)]" style={{ display: "grid", gridTemplateColumns: gridCols }}>
        <div />
        {days.map((d, i) => {
          const today = sameDay(d, now);
          return (
            <div key={i} className={cx("h-12 flex items-center gap-2 px-2.5", single ? "justify-start" : "justify-center")}>
              <span className={cx("text-[12.5px] font-medium", today ? "text-[color-mix(in_oklab,var(--cal-accent)_62%,var(--fg-strong))]" : "text-fg-muted")}>{single ? d.toLocaleDateString(getLocale(), { weekday: "long" }) : WEEKDAYS_SHORT[(d.getDay() + 6) % 7]}</span>
              <span className={cx("min-w-[28px] h-7 px-1 rounded-full flex items-center justify-center text-[15px] font-semibold tabular-nums",
                today ? "text-white bg-[var(--cal-accent)] shadow-1" : (d.getDay() % 6 === 0 ? "text-fg-muted" : "text-fg-strong"))}>{d.getDate()}</span>
            </div>
          );
        })}
        <div className="text-[10px] text-fg-muted text-right pr-1.5 pt-1.5 whitespace-nowrap overflow-hidden">{t("calendarTimeGrid.ganztaegig")}</div>
        <div className="relative" style={{ gridColumn: `2 / span ${days.length}`, height: laneRows * 24 + 8 }}>
          <div className="absolute inset-0 flex">
            {days.map((d, i) => (
              <div key={i} className="flex-1 border-l border-[var(--separator)] hover:bg-bg-hover/60 cursor-copy transition-colors"
                onClick={() => onCreate(startOfDay(d), addDays(startOfDay(d), 1), true)} title={t("calendarTimeGrid.ganztaegigen_termin_anlegen")} />
            ))}
          </div>
          {bars.map(({ ev, a, b, row }) => {
            const c = eventColor(ev, colors);
            return (
              <button key={ev.id} onClick={() => onOpen(ev)} data-event-id={ev.event_id}
                className="absolute h-[21px] rounded-md px-2 text-left text-[12px] font-medium truncate press"
                style={{ left: `calc(${(a / days.length) * 100}% + 3px)`, width: `calc(${((b - a) / days.length) * 100}% - 6px)`, top: 4 + row * 24,
                  background: `color-mix(in oklab, ${c} 26%, transparent)`, color: `color-mix(in oklab, ${c} 55%, var(--fg-strong))`, boxShadow: `inset 3px 0 0 ${c}` }}>
                {ev.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Raster */}
      <div ref={scroller} className="flex-1 overflow-y-auto overflow-x-hidden relative" data-testid="cal-scroller">
        <div className="relative" style={{ display: "grid", gridTemplateColumns: gridCols, height: 24 * HOUR_H }}>
          <div className="relative">
            {Array.from({ length: 24 }, (_, h) => (
              <div key={h} className="absolute right-2 text-[10.5px] text-fg tabular-nums -translate-y-1/2" style={{ top: h * HOUR_H }}>{h === 0 ? "" : `${pad(h)}:00`}</div>
            ))}
            {todayIdx >= 0 && (
              <div className="absolute right-1.5 -translate-y-1/2 text-[10.5px] font-semibold tabular-nums px-1 rounded text-[color-mix(in_oklab,var(--cal-accent)_62%,var(--fg-strong))] z-[3]" style={{ top: (nowMin / 60) * HOUR_H, background: "var(--glass-strong)" }}>{fmtTime(now)}</div>
            )}
          </div>
          <div ref={cols} className="relative" style={{ gridColumn: `2 / span ${days.length}` }}>
            {/* Stundenlinien */}
            {Array.from({ length: 24 }, (_, h) => (
              <div key={h} className="absolute left-0 right-0 border-t border-[var(--separator)] pointer-events-none" style={{ top: h * HOUR_H }}>
                <div className="absolute left-0 right-0 border-t border-dashed border-[var(--separator)] opacity-40" style={{ top: HOUR_H / 2 }} />
              </div>
            ))}
            <div className="absolute inset-0 flex">
              {days.map((d, i) => {
                const list = eventsOnDay(timed, d);
                const ds = startOfDay(d).getTime();
                const placed = layoutDay(list, (ev) => {
                  const r = evRange(ev);
                  return { s: Math.max(0, (r.s.getTime() - ds) / 60000), e: Math.min(24 * 60, (r.e.getTime() - ds) / 60000) };
                }, 20);
                const weekend = d.getDay() % 6 === 0;
                return (
                  <div key={i} className={cx("relative flex-1 border-l border-[var(--separator)] cursor-cell", weekend && "bg-bg-1")}
                    data-day={i} onPointerDown={(e) => startCreate(e, i)} onPointerMove={onColMove} onPointerUp={onColUp}>
                    {placed.map((p) => {
                      const dg = drag && drag.kind !== "create" && drag.ev.id === p.item.id ? drag : null;
                      return <Block key={p.item.id} p={p} color={eventColor(p.item, colors)} past={new Date(p.item.end) < now} hidden={!!dg?.moved && drag?.kind === "move"}
                        ghost={false} onOpen={onOpen} onPointerDown={startEvent} resizeDy={dg?.moved && dg.kind === "resize" ? dg.dy : 0} />;
                    })}
                    {/* Vorschau beim Anlegen */}
                    {drag?.kind === "create" && drag.day === i && (() => {
                      const a = Math.min(drag.a, drag.b), b = Math.max(drag.a, drag.b);
                      return (
                        <div className="absolute left-1 right-1 rounded-[8px] px-2 py-1 text-[11.5px] font-semibold pointer-events-none z-[4]"
                          style={{ top: (a / 60) * HOUR_H, height: Math.max(12, ((b - a) / 60) * HOUR_H - 2), background: "color-mix(in oklab, var(--cal-accent) 30%, transparent)", color: "var(--fg-strong)", boxShadow: "inset 3px 0 0 var(--cal-accent), var(--shadow-2)" }}>
                          {pad(Math.floor(a / 60))}:{pad(a % 60)} – {pad(Math.floor(b / 60) % 24)}:{pad(b % 60)}
                        </div>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
            {/* Vorschau beim Verschieben */}
            {drag && drag.kind === "move" && drag.moved && (() => {
              const r = evRange(drag.ev);
              const s = new Date(addDays(r.s, drag.dd).getTime() + drag.dy * 60000);
              const dur = (r.e.getTime() - r.s.getTime()) / 60000;
              const idx = days.findIndex((d) => sameDay(d, s));
              if (idx < 0) return null;
              const c = eventColor(drag.ev, colors);
              const top = (minutesOfDay(s) / 60) * HOUR_H;
              return (
                <div className="absolute rounded-[8px] px-2 py-1 pointer-events-none z-[5] text-[12px]"
                  style={{ left: `calc(${(idx / days.length) * 100}% + 3px)`, width: `calc(${100 / days.length}% - 6px)`, top, height: Math.max(20, (dur / 60) * HOUR_H - 2),
                    background: `color-mix(in oklab, ${c} 42%, var(--glass-strong))`, boxShadow: `inset 3px 0 0 ${c}, var(--shadow-3)`, color: "var(--fg-strong)" }}>
                  <div className="font-semibold truncate">{drag.ev.title}</div>
                  <div className="text-[11px] opacity-80 tabular-nums">{fmtTime(s)} – {fmtTime(new Date(s.getTime() + dur * 60000))}</div>
                </div>
              );
            })()}
            {/* Jetzt-Linie */}
            {todayIdx >= 0 && (
              <div className="absolute pointer-events-none z-[6]" style={{ top: (nowMin / 60) * HOUR_H, left: `${(todayIdx / days.length) * 100}%`, width: `${100 / days.length}%` }}>
                <div className="absolute -left-[5px] -top-[5px] w-[10px] h-[10px] rounded-full bg-[var(--cal-accent)]" />
                <div className="h-[2px] -mt-px bg-[var(--cal-accent)] rounded-full" />
              </div>
            )}
            {todayIdx >= 0 && days.length > 1 && (
              <div className="absolute left-0 right-0 h-px pointer-events-none opacity-40 bg-[var(--cal-accent)] z-[2]" style={{ top: (nowMin / 60) * HOUR_H }} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Block({ p, color, past, hidden, onPointerDown, resizeDy, onOpen }: {
  onOpen: (ev: CalEvent) => void;
  p: ReturnType<typeof layoutDay<CalEvent>>[number]; color: string; past: boolean; hidden: boolean; ghost: boolean; resizeDy: number;
  onPointerDown: (e: React.PointerEvent, ev: CalEvent, kind: "move" | "resize") => void;
}) {
  const ev = p.item;
  const h = Math.max(20, ((p.height + resizeDy) / 60) * HOUR_H - 2);
  const r = evRange(ev);
  const compact = h < 38;
  const gap = 2;
  return (
    <div role="button" tabIndex={0} data-event-id={ev.event_id} aria-label={`${ev.title}, ${fmtTime(r.s)} bis ${fmtTime(r.e)}`}
      onPointerDown={(e) => onPointerDown(e, ev, "move")}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(ev); } }}
      className={cx("cal-event @container absolute rounded-[8px] overflow-hidden cursor-grab active:cursor-grabbing group transition-[opacity,box-shadow] duration-150 hover:z-[3]", hidden && "opacity-30")}
      style={{
        top: (p.top / 60) * HOUR_H + 1, height: h,
        left: `calc(${(p.col / p.cols) * 100}% + ${gap}px)`, width: `calc(${100 / p.cols}% - ${gap * 2}px)`,
        background: `color-mix(in oklab, ${color} ${past ? 14 : 24}%, var(--glass-strong))`,
        boxShadow: `inset 3px 0 0 ${color}, 0 0 0 0.5px color-mix(in oklab, ${color} 35%, transparent)`,
        color: `color-mix(in oklab, ${color} ${past ? 35 : 50}%, var(--fg-strong))`,
      }}>
      <div className={cx("pl-2.5 pr-1.5", compact ? "py-0.5 flex items-baseline gap-1.5" : "py-1")}>
        <div className={cx("font-semibold text-[12px] leading-tight truncate flex items-center gap-1", past && "opacity-75")}>
          {!compact && ev.recurring && <Repeat size={10} className="shrink-0 opacity-70" />}{!compact && ev.video_channel_id && <Video size={11} className="shrink-0 opacity-80" />}
          <span className="truncate">{ev.title}</span>
        </div>
        <div className={cx("text-[11px] tabular-nums leading-tight opacity-80 truncate", compact ? "shrink-0 hidden @[90px]:block" : "mt-0.5")}>{fmtTime(r.s)}{compact ? "" : ` – ${fmtTime(r.e)}`}</div>
        {!compact && h > 64 && ev.location && <div className="text-[11px] opacity-70 truncate flex items-center gap-1 mt-0.5"><MapPin size={10} />{ev.location}</div>}
      </div>
      <div className="absolute left-0 right-0 bottom-0 h-2 cursor-ns-resize opacity-0 group-hover:opacity-100 flex justify-center items-end pb-0.5"
        onPointerDown={(e) => onPointerDown(e, ev, "resize")} title={t("calendarTimeGrid.dauer_aendern")}>
        <div className="w-6 h-[3px] rounded-full" style={{ background: color }} />
      </div>
    </div>
  );
}
