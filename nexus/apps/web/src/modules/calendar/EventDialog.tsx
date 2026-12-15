// Termin anlegen/bearbeiten: Titel, Ganztägig, Start/Ende, Wiederholung, Ort, Videocall in Nexus, Teilnehmer, Erinnerung, Farbe, Beschreibung, Verknüpfung.
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarPlus, Check, Clock, Link2, MapPin, Repeat, Trash2, Users, Video, Bell, AlignLeft, Palette, PhoneCall, Mail, DoorOpen, X, HelpCircle } from "lucide-react";
import { Modal, Button, Input, Switch, Avatar, toast, confirmDialog } from "../../components/ui";
import { api } from "../../api";
import { useStore } from "../../store";
import { type CalEvent, type Resource, type Rsvp, PALETTE, addDays, allDayDate, calApi, cx, hm, ymd } from "./lib";

export type DialogInit = { event?: CalEvent; start?: Date; end?: Date; allDay?: boolean };

const REMINDERS: { v: string; l: string }[] = [
  { v: "", l: "Keine" }, { v: "0", l: "Zum Beginn" }, { v: "5", l: "5 Minuten vorher" }, { v: "10", l: "10 Minuten vorher" }, { v: "15", l: "15 Minuten vorher" },
  { v: "30", l: "30 Minuten vorher" }, { v: "60", l: "1 Stunde vorher" }, { v: "120", l: "2 Stunden vorher" }, { v: "1440", l: "1 Tag vorher" },
];
const REC = [{ v: "none", l: "Nie" }, { v: "daily", l: "Täglich" }, { v: "weekly", l: "Wöchentlich" }, { v: "monthly", l: "Monatlich" }, { v: "yearly", l: "Jährlich" }];
const UNIT: Record<string, string> = { daily: "Tag(e)", weekly: "Woche(n)", monthly: "Monat(e)", yearly: "Jahr(e)" };
const WD = [{ d: 1, l: "Mo" }, { d: 2, l: "Di" }, { d: 3, l: "Mi" }, { d: 4, l: "Do" }, { d: 5, l: "Fr" }, { d: 6, l: "Sa" }, { d: 0, l: "So" }];
const WD_LONG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const nthOf = (d: Date) => { const n = Math.ceil(d.getDate() / 7); const last = d.getDate() + 7 > new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return { n: Math.min(n, 4), last }; };
const LINKS = [{ v: "", l: "Keine" }, { v: "task", l: "Aufgabe" }, { v: "deal", l: "Deal" }, { v: "contact", l: "Kontakt" }];

function Row({ icon, children, className = "" }: { icon: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cx("flex items-start gap-3 py-2", className)}>
      <div className="w-5 h-9 flex items-center justify-center text-fg-muted shrink-0">{icon}</div>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
const selCls = "field h-9 appearance-none pr-8 bg-no-repeat bg-[right_0.6rem_center] bg-[length:14px]";
const selBg = { backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2.4' stroke-linecap='round'><path d='m6 9 6 6 6-6'/></svg>\")" };

export default function EventDialog({ guild, init, onClose, onSaved }: { guild: any; init: DialogInit; onClose: () => void; onSaved?: (e: CalEvent) => void }) {
  const ev = init.event;
  const me = useStore((s) => s.me);
  const members = (useStore((s) => s.members[guild.id]) ?? []).filter((m: any) => !m.is_bot);
  const voice = (guild.channels ?? []).filter((c: any) => c.type === "voice" || c.type === "stage");

  const s0 = ev ? (ev.all_day ? allDayDate(ev.start) : new Date(ev.start)) : init.start ?? new Date();
  const e0 = ev ? (ev.all_day ? addDays(allDayDate(ev.end), -1) : new Date(ev.end)) : init.allDay ? addDays(init.end ?? addDays(s0, 1), -1) : init.end ?? new Date(s0.getTime() + 3600_000);
  const [title, setTitle] = useState(ev?.title ?? "");
  const [allDay, setAllDay] = useState(ev?.all_day ?? !!init.allDay);
  const [sd, setSd] = useState(ymd(s0)); const [st, setSt] = useState(init.allDay && !ev ? "09:00" : hm(s0));
  const [ed, setEd] = useState(ymd(e0)); const [et, setEt] = useState(init.allDay && !ev ? "10:00" : hm(e0));
  const [rec, setRec] = useState<string>(ev?.recurrence ?? "none");
  const [until, setUntil] = useState(ev?.recurrence_until ? ymd(new Date(ev.recurrence_until)) : "");
  const [interval, setInterval_] = useState(ev?.recurrence_interval ?? 1);
  const [byday, setByday] = useState<number[]>(ev?.recurrence !== "monthly" ? ev?.recurrence_byday ?? [] : []);
  const [monthMode, setMonthMode] = useState<"day" | "nth" | "last">(ev?.recurrence === "monthly" && ev.recurrence_nth ? (ev.recurrence_nth === -1 ? "last" : "nth") : "day");
  const [endMode, setEndMode] = useState<"never" | "until" | "count">(ev?.recurrence_count ? "count" : ev?.recurrence_until ? "until" : "never");
  const [count, setCount] = useState(ev?.recurrence_count ?? 10);
  const [resources, setResources] = useState<string[]>(ev?.resource_ids ?? []);
  const [resList, setResList] = useState<Resource[]>([]);
  const [myRsvp, setMyRsvp] = useState<Record<string, Rsvp>>(ev?.rsvp ?? {});
  const [askScope, setAskScope] = useState(false);
  const [location, setLocation] = useState(ev?.location ?? "");
  const [video, setVideo] = useState<string>(ev?.video_channel_id ?? "");
  const [attendees, setAttendees] = useState<string[]>(ev?.attendees ?? (me ? [me.id] : []));
  const [external, setExternal] = useState((ev?.external_attendees ?? []).join(", "));
  const [reminder, setReminder] = useState(ev?.reminder_minutes != null ? String(ev.reminder_minutes) : ev ? "" : "10");
  const [color, setColor] = useState<string | null>(ev?.color ?? null);
  const [desc, setDesc] = useState(ev?.description ?? "");
  const [linkType, setLinkType] = useState<string>(ev?.link_type ?? "");
  const [linkId, setLinkId] = useState(ev?.link_id ?? "");
  const [linkOpts, setLinkOpts] = useState<{ id: string; label: string }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [err, setErr] = useState("");
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setTimeout(() => titleRef.current?.focus(), 60); }, []);
  useEffect(() => { api<Resource[]>(`/guilds/${guild.id}/calendar/resources`).then((r) => setResList(r.filter((x) => x.active || resources.includes(x.id)))).catch(() => {}); }, [guild.id]);
  // Ende mitschieben, wenn der Beginn geändert wird (Dauer bleibt)
  const prevStart = useRef({ sd, st });
  useEffect(() => {
    const p = prevStart.current; prevStart.current = { sd, st };
    if (p.sd === sd && p.st === st) return;
    const oldS = new Date(`${p.sd}T${p.st || "00:00"}`), newS = new Date(`${sd}T${st || "00:00"}`);
    const oldE = new Date(`${ed}T${et || "00:00"}`);
    if (isNaN(oldS.getTime()) || isNaN(newS.getTime()) || isNaN(oldE.getTime())) return;
    const ne = new Date(oldE.getTime() + (newS.getTime() - oldS.getTime()));
    setEd(ymd(ne)); setEt(hm(ne));
  }, [sd, st]);

  useEffect(() => {
    if (!linkType) { setLinkOpts(null); return; }
    const path = linkType === "task" ? `/guilds/${guild.id}/tasks?limit=300` : linkType === "deal" ? `/guilds/${guild.id}/deals` : `/guilds/${guild.id}/contacts`;
    let alive = true;
    api<any>(path).then((r) => {
      if (!alive) return;
      const arr: any[] = Array.isArray(r) ? r : r?.items ?? r?.rows ?? r?.tasks ?? r?.deals ?? r?.contacts ?? [];
      setLinkOpts(arr.slice(0, 300).map((x) => ({ id: x.id, label: x.title ?? x.name ?? ([x.first_name, x.last_name].filter(Boolean).join(" ") || x.email || x.id) })));
    }).catch(() => alive && setLinkOpts([]));
    return () => { alive = false; };
  }, [linkType]);

  const startDate = allDay ? new Date(`${sd}T00:00`) : new Date(`${sd}T${st}`);
  const endDate = allDay ? new Date(`${ed}T00:00`) : new Date(`${ed}T${et}`);
  const invalid = !title.trim() ? "Gib dem Termin einen Titel." : isNaN(startDate.getTime()) || isNaN(endDate.getTime()) ? "Datum ungültig." : endDate < startDate ? "Das Ende liegt vor dem Beginn." : "";
  const durLabel = useMemo(() => {
    if (allDay || invalid) return "";
    const m = Math.round((endDate.getTime() - startDate.getTime()) / 60000);
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
  }, [allDay, sd, st, ed, et, invalid]);

  const startSave = () => {
    if (invalid) { setErr(invalid); return; }
    if (ev?.recurring) { setAskScope(true); return; }
    save("all");
  };
  const save = async (scope: "this" | "following" | "all" = "all") => {
    setAskScope(false);
    if (invalid) { setErr(invalid); return; }
    const ext = external.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
    const bad = ext.find((x) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
    if (bad) { setErr(`Ungültige E-Mail: ${bad}`); return; }
    const body: any = {
      title: title.trim(), all_day: allDay, recurrence: rec, recurrence_until: rec !== "none" && endMode === "until" && until ? until : null,
      recurrence_interval: rec === "none" ? 1 : Math.max(1, Math.min(99, Math.round(interval) || 1)), resource_ids: resources,
      recurrence_byday: rec === "weekly" ? byday : rec === "monthly" && monthMode !== "day" ? [startDate.getDay()] : [],
      recurrence_nth: rec === "monthly" ? (monthMode === "last" ? -1 : monthMode === "nth" ? nthOf(startDate).n : null) : null,
      recurrence_count: rec !== "none" && endMode === "count" ? Math.max(1, Math.min(1000, Math.round(count) || 1)) : null,
      location, video_channel_id: video || null, attendees, external_attendees: ext,
      reminder_minutes: reminder === "" ? null : Number(reminder), color, description: desc,
      link_type: linkType || null, link_id: linkType ? linkId || null : null,
    };
    const startStr = allDay ? sd : startDate.toISOString();
    const endStr = allDay ? ymd(addDays(new Date(`${ed}T00:00`), 1)) : endDate.toISOString();
    setBusy(true); setErr("");
    try {
      let out: CalEvent;
      if (ev) {
        const timeChanged = ymd(s0) !== sd || ymd(e0) !== ed || allDay !== ev.all_day || (!allDay && (hm(s0) !== st || hm(e0) !== et));
        if (timeChanged) { body.start = startStr; body.end = endStr; }
        if (ev.recurring) { body.occurrence_start = ev.start; body.scope = scope; }
        out = await calApi.update(guild.id, ev.event_id, body);
        toast("Termin aktualisiert");
      } else {
        out = await calApi.create(guild.id, { ...body, start: startStr, end: endStr });
        toast("Termin erstellt");
      }
      onSaved?.(out);
      onClose();
    } catch (e: any) { setErr(e.message ?? "Speichern fehlgeschlagen"); }
    finally { setBusy(false); }
  };

  const rsvpTo = async (status: Rsvp) => {
    if (!ev || !me) return;
    const prev = myRsvp;
    setMyRsvp({ ...myRsvp, [me.id]: status });
    try { await calApi.rsvp(guild.id, ev.event_id, status); toast(status === "accepted" ? "Zugesagt" : status === "declined" ? "Abgesagt" : "Mit „Vielleicht“ beantwortet"); onSaved?.(ev); }
    catch (e: any) { setMyRsvp(prev); toast(e.message, { kind: "error" }); }
  };
  const remove = async (scope: "series" | "occurrence" | "following") => {
    if (!ev) return;
    if (!ev.recurring) { if (!(await confirmDialog({ title: "Termin löschen?", text: `„${ev.title}“ wird für alle Teilnehmer entfernt.`, confirm: "Löschen", danger: true }))) return; }
    setBusy(true);
    try {
      await calApi.remove(guild.id, ev.id, scope, scope === "occurrence" ? ev.start : undefined);
      toast(scope === "occurrence" ? "Termin entfernt" : "Termin gelöscht", { kind: "success" });
      onClose();
    } catch (e: any) { setErr(e.message); setBusy(false); }
  };

  const joinCall = () => { onClose(); useStore.getState().select(guild.id, video); };
  const toggleAtt = (id: string) => setAttendees((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));

  const footer = askDelete && ev?.recurring ? (
    <>
      <span className="mr-auto self-center text-[13px] text-fg-muted">Wiederkehrenden Termin löschen:</span>
      <Button kind="secondary" onClick={() => setAskDelete(false)}>Abbrechen</Button>
      <Button kind="secondary" onClick={() => remove("occurrence")} loading={busy}>Nur diesen</Button>
      <Button kind="secondary" onClick={() => remove("following")} loading={busy}>Diesen und folgende</Button>
      <Button kind="danger" onClick={() => remove("series")} loading={busy}>Ganze Serie</Button>
    </>
  ) : askScope && ev?.recurring ? (
    <>
      <span className="mr-auto self-center text-[13px] text-fg-muted">Änderung anwenden auf:</span>
      <Button kind="secondary" onClick={() => setAskScope(false)}>Zurück</Button>
      <Button kind="secondary" onClick={() => save("this")} loading={busy}>Nur diesen Termin</Button>
      <Button kind="secondary" onClick={() => save("following")} loading={busy}>Diesen und folgende</Button>
      <Button onClick={() => save("all")} loading={busy}>Alle Termine</Button>
    </>
  ) : (
    <>
      {ev && <Button kind="ghost" className="mr-auto text-danger" icon={<Trash2 size={15} />} onClick={() => (ev.recurring ? setAskDelete(true) : remove("series"))}>Löschen</Button>}
      <Button kind="secondary" onClick={onClose}>Abbrechen</Button>
      <Button onClick={startSave} loading={busy} icon={<Check size={15} />}>{ev ? "Speichern" : "Termin anlegen"}</Button>
    </>
  );

  return (
    <Modal title={ev ? "Termin bearbeiten" : "Neuer Termin"} icon={<CalendarPlus size={18} />} size="lg" onClose={onClose} footer={footer}>
      <form onSubmit={(e) => { e.preventDefault(); startSave(); }} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) startSave(); }}>
        <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titel des Termins" aria-label="Titel"
          className="w-full bg-transparent outline-none text-[22px] font-semibold text-fg-strong placeholder:text-fg-subtle tracking-tight py-1 mb-1" style={{ fontFamily: "var(--font-display)" }} maxLength={300} />
        {ev?.video_channel_id && (
          <div className="mb-2"><Button type="button" kind="success" size="sm" icon={<PhoneCall size={13} />} onClick={joinCall}>Videocall beitreten</Button></div>
        )}
        <div className="grid md:grid-cols-[1fr_1fr] gap-x-6">
          <div>
            <Row icon={<Clock size={16} />}>
              <div className="flex items-center justify-between h-9">
                <span className="text-[13.5px] text-fg">Ganztägig</span>
                <Switch checked={allDay} onChange={setAllDay} label="Ganztägig" />
              </div>
              <div className="grid grid-cols-[1fr_auto] gap-2 mt-1.5 items-center">
                <input type="date" className="field h-9" value={sd} onChange={(e) => setSd(e.target.value)} aria-label="Startdatum" />
                {!allDay && <input type="time" step={900} className="field h-9 w-[132px] tabular-nums" value={st} onChange={(e) => setSt(e.target.value)} aria-label="Startzeit" />}
                <input type="date" className="field h-9" value={ed} onChange={(e) => setEd(e.target.value)} aria-label="Enddatum" />
                {!allDay && <input type="time" step={900} className="field h-9 w-[132px] tabular-nums" value={et} onChange={(e) => setEt(e.target.value)} aria-label="Endzeit" />}
              </div>
              {durLabel && <div className="text-[12px] text-fg-muted mt-1.5">Dauer {durLabel}</div>}
            </Row>
            <Row icon={<Repeat size={16} />}>
              <select className={selCls} style={selBg} value={rec} onChange={(e) => setRec(e.target.value)} aria-label="Wiederholung">
                {REC.map((r) => <option key={r.v} value={r.v}>{r.v === "none" ? "Keine Wiederholung" : r.l}</option>)}
              </select>
              {rec !== "none" && (
                <div className="mt-2 flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-[13px] text-fg-muted">
                    <span>Alle</span>
                    <input type="number" min={1} max={99} className="field h-9 w-[70px] tabular-nums" value={interval} onChange={(e) => setInterval_(Number(e.target.value))} aria-label="Intervall" />
                    <span>{UNIT[rec]}</span>
                  </div>
                  {rec === "weekly" && (
                    <div className="flex gap-1" role="group" aria-label="Wochentage">
                      {WD.map((w) => {
                        const on = byday.includes(w.d);
                        return <button type="button" key={w.d} aria-pressed={on} onClick={() => setByday((b) => (on ? b.filter((x) => x !== w.d) : [...b, w.d]))}
                          className={cx("press h-8 w-9 rounded-full text-[12px] font-medium border transition-colors", on ? "bg-[var(--cal-accent)] border-transparent text-white" : "border-[var(--separator)] text-fg-muted hover:bg-bg-hover")}>{w.l}</button>;
                      })}
                    </div>
                  )}
                  {rec === "monthly" && (
                    <select className={selCls} style={selBg} value={monthMode} onChange={(e) => setMonthMode(e.target.value as any)} aria-label="Monatliche Wiederholung">
                      <option value="day">am {startDate.getDate() || "…"}. des Monats</option>
                      <option value="nth">am {nthOf(startDate).n}. {WD_LONG[startDate.getDay()] ?? "Wochentag"} des Monats</option>
                      <option value="last">am letzten {WD_LONG[startDate.getDay()] ?? "Wochentag"} des Monats</option>
                    </select>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <select className={selCls} style={selBg} value={endMode} onChange={(e) => setEndMode(e.target.value as any)} aria-label="Serienende">
                      <option value="never">Endet nie</option><option value="until">Endet am …</option><option value="count">Endet nach …</option>
                    </select>
                    {endMode === "until" && <input type="date" className="field h-9" value={until} onChange={(e) => setUntil(e.target.value)} aria-label="Wiederholen bis" title="Wiederholen bis (einschließlich)" />}
                    {endMode === "count" && <div className="flex items-center gap-2 text-[13px] text-fg-muted"><input type="number" min={1} max={1000} className="field h-9 w-[80px] tabular-nums" value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="Anzahl Termine" />Terminen</div>}
                  </div>
                </div>
              )}
            </Row>
            <Row icon={<Bell size={16} />}>
              <select className={selCls} style={selBg} value={reminder} onChange={(e) => setReminder(e.target.value)} aria-label="Erinnerung">
                {REMINDERS.map((r) => <option key={r.v} value={r.v}>{r.v === "" ? "Keine Erinnerung" : `Erinnerung: ${r.l}`}</option>)}
              </select>
            </Row>
            <Row icon={<MapPin size={16} />}>
              <Input wrapClassName="!mb-0" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Ort hinzufügen" aria-label="Ort" />
            </Row>
            <Row icon={<Video size={16} />}>
              <select className={selCls} style={selBg} value={video} onChange={(e) => setVideo(e.target.value)} aria-label="Videocall in Nexus">
                <option value="">Kein Videocall</option>
                {voice.map((c: any) => <option key={c.id} value={c.id}>Videocall in Nexus: {c.name}</option>)}
              </select>
            </Row>
            <Row icon={<DoorOpen size={16} />}>
              {resList.length ? (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Räume und Geräte">
                  {resList.map((r) => {
                    const on = resources.includes(r.id);
                    return <button type="button" key={r.id} aria-pressed={on} onClick={() => setResources((x) => (on ? x.filter((i) => i !== r.id) : [...x, r.id]))}
                      className={cx("press h-8 px-3 rounded-full text-[12.5px] border transition-colors", on ? "bg-[color-mix(in_oklab,var(--cal-accent)_16%,transparent)] border-[color-mix(in_oklab,var(--cal-accent)_45%,transparent)] text-fg-strong" : "border-[var(--separator)] text-fg-muted hover:bg-bg-hover")}>
                      {r.name}{on && <Check size={12} className="inline ml-1.5 text-[var(--cal-accent)]" />}</button>;
                  })}
                </div>
              ) : <div className="text-[12.5px] text-fg-muted h-9 flex items-center">Keine Räume/Geräte angelegt – lege sie unter „Verfügbarkeit“ an.</div>}
            </Row>
          </div>
          <div>
            {ev && me && (ev.created_by === me.id || ev.attendees.includes(me.id)) && (
              <Row icon={<Users size={16} />}>
                <div className="text-[12.5px] font-medium text-fg-muted h-9 flex items-center">Deine Antwort</div>
                <div className="flex gap-1.5" role="group" aria-label="Zu- oder Absage">
                  {([["accepted", "Zusagen", <Check size={13} />], ["tentative", "Vielleicht", <HelpCircle size={13} />], ["declined", "Absagen", <X size={13} />]] as [Rsvp, string, React.ReactNode][]).map(([k, l, ic]) => {
                    const cur = myRsvp[me.id] ?? (ev.created_by === me.id ? "accepted" : undefined);
                    return <button type="button" key={k} aria-pressed={cur === k} onClick={() => rsvpTo(k)}
                      className={cx("press flex items-center gap-1.5 h-8 px-3 rounded-full text-[12.5px] border transition-colors", cur === k ? (k === "accepted" ? "bg-ok/15 border-ok/50 text-fg-strong" : k === "declined" ? "bg-danger/15 border-danger/50 text-fg-strong" : "bg-warn/15 border-warn/50 text-fg-strong") : "border-[var(--separator)] text-fg-muted hover:bg-bg-hover")}>{ic}{l}</button>;
                  })}
                </div>
              </Row>
            )}
            <Row icon={<Users size={16} />}>
              <div className="text-[12.5px] font-medium text-fg-muted h-9 flex items-center">Teilnehmer</div>
              <div className="flex flex-wrap gap-1.5">
                {members.map((m: any) => {
                  const on = attendees.includes(m.id);
                  return (
                    <button type="button" key={m.id} onClick={() => toggleAtt(m.id)} aria-pressed={on}
                      className={cx("press flex items-center gap-1.5 h-8 pl-1 pr-2.5 rounded-full text-[12.5px] border transition-colors",
                        on ? "bg-[color-mix(in_oklab,var(--cal-accent)_16%,transparent)] border-[color-mix(in_oklab,var(--cal-accent)_45%,transparent)] text-fg-strong" : "border-[var(--separator)] text-fg-muted hover:bg-bg-hover")}>
                      <Avatar user={m} size={22} />{m.nick ?? m.display_name}
                      {on && ev && (() => { const st = myRsvp[m.id] ?? (ev.created_by === m.id ? "accepted" : undefined);
                        return st === "accepted" ? <Check size={12} className="text-ok" aria-label="hat zugesagt" /> : st === "declined" ? <X size={12} className="text-danger" aria-label="hat abgesagt" /> : st === "tentative" ? <HelpCircle size={12} className="text-warn" aria-label="vielleicht" /> : <span className="text-[10.5px] text-fg-subtle">offen</span>; })()}
                      {on && !ev && <Check size={12} className="text-[var(--cal-accent)]" />}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 relative">
                <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
                <input className="field h-9 pl-9" value={external} onChange={(e) => setExternal(e.target.value)} placeholder="Externe Gäste (E-Mails, mit Komma)" aria-label="Externe Gäste" />
              </div>
            </Row>
            <Row icon={<Palette size={16} />}>
              <div className="flex items-center gap-1.5 h-9">
                <button type="button" onClick={() => setColor(null)} title="Farbe der Person" className={cx("w-6 h-6 rounded-full border border-dashed border-fg-subtle text-[10px] text-fg-muted flex items-center justify-center", color === null && "ring-2 ring-offset-2 ring-offset-transparent ring-fg-muted")}>A</button>
                {PALETTE.slice(0, 8).map((c) => (
                  <button type="button" key={c} onClick={() => setColor(c)} aria-label={`Farbe ${c}`}
                    className="w-6 h-6 rounded-full transition-transform hover:scale-110 flex items-center justify-center" style={{ background: c, boxShadow: color === c ? `0 0 0 2px var(--glass-strong), 0 0 0 4px ${c}` : undefined }}>
                    {color === c && <Check size={12} className="text-white" />}
                  </button>
                ))}
              </div>
            </Row>
            <Row icon={<Link2 size={16} />}>
              <div className={cx("grid gap-2", linkType ? "grid-cols-[130px_1fr]" : "grid-cols-1")}>
                <select className={selCls} style={selBg} value={linkType} onChange={(e) => { setLinkType(e.target.value); setLinkId(""); }} aria-label="Verknüpfung">
                  {LINKS.map((l) => <option key={l.v} value={l.v}>{l.v ? l.l : "Keine Verknüpfung"}</option>)}
                </select>
                {linkType && (linkOpts && linkOpts.length ? (
                  <select className={selCls} style={selBg} value={linkId} onChange={(e) => setLinkId(e.target.value)} aria-label="Verknüpfter Datensatz">
                    <option value="">Auswählen …</option>
                    {linkOpts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                ) : <input className="field h-9" value={linkId} onChange={(e) => setLinkId(e.target.value)} placeholder={linkOpts ? "ID eingeben" : "Lädt …"} aria-label="Verknüpfte ID" />)}
              </div>
            </Row>
            <Row icon={<AlignLeft size={16} />}>
              <textarea className="field resize-y min-h-[92px]" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Beschreibung, Agenda, Links …" aria-label="Beschreibung" />
            </Row>
          </div>
        </div>
        {err && <div className="text-[13px] text-danger mt-1">{err}</div>}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
