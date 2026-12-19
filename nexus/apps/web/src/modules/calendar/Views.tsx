// Monatsraster, Mini-Monat (Seitenleiste) und Listenansicht.
import { t as tr, getLocale } from "../../i18n";
import { useMemo } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, MapPin, Repeat, Video } from "lucide-react";
import { EmptyState, Button, IconButton } from "../../components/ui";
import { useStore } from "../../store";
import {
  type CalEvent, addDays, addMonths, cx, evRange, eventColor, eventsOnDay, fmtEventWhen, fmtTime, sameDay, startOfDay, startOfMonth, startOfWeek, WEEKDAYS_SHORT,
} from "./lib";

const MAX_PILLS = 3;

export function MonthGrid({ cursor, events, colors, now, onOpen, onCreateDay, onShowDay }: {
  cursor: Date; events: CalEvent[]; colors: Record<string, string>; now: Date;
  onOpen: (e: CalEvent) => void; onCreateDay: (d: Date) => void; onShowDay: (d: Date) => void;
}) {
  const first = startOfWeek(startOfMonth(cursor));
  const weeks = Math.ceil(((startOfMonth(addMonths(cursor, 1)).getTime() - first.getTime()) / 86_400_000) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(first, i));
  return (
    <div className="flex-1 flex flex-col min-h-0 select-none">
      <div className="grid grid-cols-7 shrink-0 border-b border-[var(--separator)]">
        {WEEKDAYS_SHORT.map((w, i) => <div key={w} className={cx("h-9 flex items-center justify-end px-3 text-[12px] font-medium", i >= 5 ? "text-fg-muted" : "text-fg-muted")}>{w}</div>)}
      </div>
      <div className="flex-1 grid grid-cols-7 min-h-0" style={{ gridTemplateRows: `repeat(${weeks}, minmax(0, 1fr))` }}>
        {days.map((d, i) => {
          const inMonth = d.getMonth() === cursor.getMonth();
          const today = sameDay(d, now);
          const list = eventsOnDay(events, d).sort((a, b) => Number(b.all_day) - Number(a.all_day) || a.start.localeCompare(b.start));
          const extra = list.length - MAX_PILLS;
          return (
            <div key={i} className={cx("min-h-0 overflow-hidden border-[var(--separator)] px-1.5 pt-1 pb-1 flex flex-col gap-[3px] cursor-cell transition-colors hover:bg-bg-hover/50",
              i % 7 !== 0 && "border-l", i >= 7 && "border-t", !inMonth && "bg-bg-1", d.getDay() % 6 === 0 && inMonth && "bg-bg-1/60")}
              onClick={(e) => { if (e.target === e.currentTarget) onCreateDay(d); }}>
              <div className="flex justify-end pointer-events-none">
                <button className={cx("pointer-events-auto min-w-[24px] h-6 px-1 rounded-full text-[12.5px] font-semibold tabular-nums transition-colors",
                  today ? "bg-[var(--cal-accent)] text-white shadow-1" : inMonth ? "text-fg-strong hover:bg-bg-hover" : "text-fg-muted hover:bg-bg-hover")}
                  onClick={() => onShowDay(d)} title={tr("calendarViews.tag_anzeigen")}>{d.getDate() === 1 && !today ? d.toLocaleDateString(getLocale(), { day: "numeric", month: "short" }) : d.getDate()}</button>
              </div>
              {list.slice(0, MAX_PILLS).map((ev) => {
                const c = eventColor(ev, colors);
                return ev.all_day ? (
                  <button key={ev.id} onClick={() => onOpen(ev)} data-event-id={ev.event_id} className="h-[20px] shrink-0 rounded-[6px] px-1.5 text-left text-[11.5px] font-medium truncate press"
                    style={{ background: `color-mix(in oklab, ${c} 26%, transparent)`, color: `color-mix(in oklab, ${c} 55%, var(--fg-strong))` }}>{ev.title}</button>
                ) : (
                  <button key={ev.id} onClick={() => onOpen(ev)} data-event-id={ev.event_id} className="h-[20px] shrink-0 rounded-[6px] px-1.5 text-left text-[11.5px] flex items-center gap-1.5 hover:bg-bg-hover min-w-0">
                    <span className="w-[7px] h-[7px] rounded-full shrink-0" style={{ background: c }} />
                    <span className="text-fg-muted tabular-nums shrink-0">{fmtTime(new Date(ev.start))}</span>
                    <span className="text-fg-strong font-medium truncate">{ev.title}</span>
                  </button>
                );
              })}
              {extra > 0 && <button className="h-[18px] shrink-0 text-left px-1.5 text-[11.5px] font-semibold text-fg-muted hover:text-fg-strong" onClick={() => onShowDay(d)}>{tr("calendarViews.extra_weitere", { extra })}</button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MiniMonth({ month, selected, now, busyDays, onPick, onMonth }: {
  month: Date; selected: Date; now: Date; busyDays: Set<string>; onPick: (d: Date) => void; onMonth: (d: Date) => void;
}) {
  const first = startOfWeek(startOfMonth(month));
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const selWeek = startOfWeek(selected).getTime();
  return (
    <div className="select-none">
      <div className="flex items-center justify-between mb-1.5 pl-1">
        <div className="text-[13.5px] font-semibold text-fg-strong capitalize">{month.toLocaleDateString(getLocale(), { month: "long", year: "numeric" })}</div>
        <div className="flex">
          <IconButton size="sm" label={tr("calendarViews.vorheriger_monat")} onClick={() => onMonth(addMonths(month, -1))}><ChevronLeft size={15} /></IconButton>
          <IconButton size="sm" label={tr("calendarViews.naechster_monat")} onClick={() => onMonth(addMonths(month, 1))}><ChevronRight size={15} /></IconButton>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center">
        {WEEKDAYS_SHORT.map((w) => <div key={w} className="text-[10.5px] font-medium text-fg-muted h-6 leading-6">{w.slice(0, 2)}</div>)}
        {days.map((d, i) => {
          const inMonth = d.getMonth() === month.getMonth();
          const today = sameDay(d, now), sel = sameDay(d, selected);
          const inWeek = startOfWeek(d).getTime() === selWeek;
          const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
          return (
            <button key={i} onClick={() => onPick(d)}
              className={cx("relative h-7 text-[12px] tabular-nums transition-colors", inWeek && "bg-bg-hover", inWeek && i % 7 === 0 && "rounded-l-lg", inWeek && i % 7 === 6 && "rounded-r-lg")}>
              <span className={cx("mx-auto w-6 h-6 rounded-full flex items-center justify-center",
                today ? "bg-[var(--cal-accent)] text-white font-semibold" : sel ? "bg-bg-active text-fg-strong font-semibold" : inMonth ? "text-fg hover:bg-bg-hover" : "text-fg-muted hover:bg-bg-hover")}>{d.getDate()}</span>
              {busyDays.has(key) && !today && <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-fg-subtle" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function AgendaList({ events, colors, now, from, onOpen, onNew, members, voiceName, guildId }: {
  guildId?: string;
  events: CalEvent[]; colors: Record<string, string>; now: Date; from: Date; onOpen: (e: CalEvent) => void; onNew: () => void;
  members: Record<string, any>; voiceName: (id: string) => string | undefined;
}) {
  const groups = useMemo(() => {
    const m = new Map<number, CalEvent[]>();
    for (let i = 0; i < 60; i++) {
      const d = addDays(startOfDay(from), i);
      const list = eventsOnDay(events, d).sort((a, b) => Number(b.all_day) - Number(a.all_day) || a.start.localeCompare(b.start));
      if (list.length) m.set(d.getTime(), list);
    }
    return [...m];
  }, [events, from]);
  if (!groups.length) return (
    <div className="flex-1 flex items-center justify-center">
      <EmptyState icon={<CalendarDays size={26} />} title={tr("calendarViews.keine_termine_in_den_naechsten")} text={tr("calendarViews.lege_einen_termin_an_oder")}
        action={<Button onClick={onNew}>{tr("calendarEventDialog.termin_anlegen")}</Button>} />
    </div>
  );
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-3xl mx-auto px-6 py-5">
        {groups.map(([t, list]) => {
          const d = new Date(t);
          const today = sameDay(d, now);
          return (
            <div key={t} className="flex gap-5 py-3 border-b border-[var(--separator)] last:border-0">
              <div className="w-[92px] shrink-0 pt-1">
                <div className={cx("text-[22px] font-semibold tabular-nums leading-none tracking-tight", today ? "text-[color-mix(in_oklab,var(--cal-accent)_62%,var(--fg-strong))]" : "text-fg-strong")} style={{ fontFamily: "var(--font-display)" }}>{d.getDate()}</div>
                <div className="text-[12px] text-fg-muted mt-1">{today ? tr("designMobileNav.heute") : sameDay(d, addDays(now, 1)) ? tr("calendarViews.morgen") : d.toLocaleDateString(getLocale(), { weekday: "long" })}</div>
                <div className="text-[11px] text-fg-muted">{d.toLocaleDateString(getLocale(), { month: "short", year: d.getFullYear() !== now.getFullYear() ? "numeric" : undefined })}</div>
              </div>
              <div className="flex-1 min-w-0 flex flex-col gap-1">
                {list.map((ev) => {
                  const c = eventColor(ev, colors);
                  const past = evRange(ev).e < now;
                  return (
                    <button key={ev.id} onClick={() => onOpen(ev)} data-event-id={ev.event_id}
                      className={cx("w-full text-left flex items-start gap-3 px-3 py-2 rounded-xl hover:bg-bg-hover transition-colors", past && "opacity-60")}>
                      <span className="w-1 self-stretch rounded-full shrink-0" style={{ background: c }} />
                      <div className="w-[104px] shrink-0 text-[12.5px] text-fg-muted tabular-nums pt-px">{fmtEventWhen(ev)}</div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[14px] font-medium text-fg-strong truncate flex items-center gap-1.5">{ev.title}{ev.recurring && <Repeat size={12} className="text-fg-subtle" />}</div>
                        <div className="flex items-center gap-3 text-[12px] text-fg-muted mt-0.5 min-w-0">
                          {ev.location && <span className="flex items-center gap-1 truncate"><MapPin size={11} />{ev.location}</span>}
                          {ev.video_channel_id && <span className="flex items-center gap-1 truncate"><Video size={11} />{voiceName(ev.video_channel_id) ?? tr("calendarViews.videocall")}</span>}
                          {ev.attendees.length > 1 && <span className="truncate">{ev.attendees.map((a) => members[a]?.display_name).filter(Boolean).join(", ")}</span>}
                        </div>
                      </div>
                      {ev.video_channel_id && guildId && !past && (() => { const s = new Date(ev.start).getTime(); return s - now.getTime() < 15 * 60_000; })() && (
                        <span role="button" tabIndex={0} title={tr("calendarViews.dem_videocall_beitreten")} className="press shrink-0 self-center h-7 px-3 rounded-full text-[12px] font-semibold bg-ok/15 text-ok inline-flex items-center gap-1.5 hover:bg-ok/25"
                          onClick={(e) => { e.stopPropagation(); useStore.getState().select(guildId, ev.video_channel_id!); }}
                          onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); useStore.getState().select(guildId, ev.video_channel_id!); } }}><Video size={12} />{tr("guildSettings.beitreten")}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
