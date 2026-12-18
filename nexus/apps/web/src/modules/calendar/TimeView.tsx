// Zeiterfassung: großer Timer, Wochenbalken, Übersicht pro Person, Einträge nach Tag, manuelle Einträge, CSV-Export.
import { t as tr, getLocale } from "../../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Euro, Pause, Play, Plus, Timer, Trash2, Pencil, Clock } from "lucide-react";
import { Avatar, Button, EmptyState, IconButton, Input, Modal, Segmented, Skeleton, Switch, Tooltip, toast, confirmDialog } from "../../components/ui";
import { api, BASE, getSocket } from "../../api";
import { useStore } from "../../store";
import { playUi } from "../../design/sounds";
import { motion, AnimatePresence, springSoft } from "../../design/motion";
import { SheetBar, ReportView, useCompanies } from "./TimeExtras";
import { type TimeEntry, TZ, WEEKDAYS_SHORT, addDays, cx, fmtClock, fmtEUR, fmtHM, fmtHours, hm, sameDay, startOfDay, startOfWeek, ymd } from "./lib";

const minutesIn = (e: TimeEntry, from: number, to: number, now: number) => {
  const s = Math.max(new Date(e.start).getTime(), from), en = Math.min(e.end ? new Date(e.end).getTime() : now, to);
  return en > s ? (en - s) / 60000 : 0;
};

export default function TimeView({ guild }: { guild: any }) {
  const me = useStore((s) => s.me);
  const members = useStore((s) => s.members[guild.id]) ?? [];
  const byId = useMemo(() => Object.fromEntries(members.map((m: any) => [m.id, m])), [members]);
  const [week, setWeek] = useState(() => startOfWeek(new Date()));
  const [person, setPerson] = useState<string>("");
  const [entries, setEntries] = useState<TimeEntry[] | null>(null);
  const [running, setRunning] = useState<TimeEntry | null>(null);
  const [now, setNow] = useState(Date.now());
  const [desc, setDesc] = useState("");
  const [project, setProject] = useState("");
  const [billable, setBillable] = useState(true);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<TimeEntry | "new" | null>(null);
  const [mode, setMode] = useState<"week" | "report">("week");
  const [company, setCompany] = useState("");
  const [sheetKey, setSheetKey] = useState(0);
  const companies = useCompanies(guild.id);
  const from = week, to = addDays(week, 7);

  const load = async () => {
    const q = `from=${from.toISOString()}&to=${to.toISOString()}${person ? `&user=${person}` : ""}`;
    const [list, cur] = await Promise.all([api<TimeEntry[]>(`/guilds/${guild.id}/time?${q}`), api<{ entry: TimeEntry | null }>(`/guilds/${guild.id}/time/current`)]);
    setEntries(list); setRunning(cur.entry);
    if (cur.entry) { setDesc(cur.entry.description); setProject(cur.entry.project); setBillable(cur.entry.billable); setCompany(cur.entry.company_id ?? ""); }
    setSheetKey((k) => k + 1);
  };
  useEffect(() => { setEntries(null); load().catch((e) => toast(e.message, { kind: "error" })); }, [guild.id, week.getTime(), person]);
  useEffect(() => {
    const s = getSocket(); let t: any;
    const h = (e: any) => { if (e?.guildId === guild.id && e?.module === "calendar") { clearTimeout(t); t = setTimeout(() => load().catch(() => {}), 250); } };
    s.on("hub:update", h);
    return () => { s.off("hub:update", h); clearTimeout(t); };
  }, [guild.id, week.getTime(), person]);
  useEffect(() => { if (!running) return; const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, [running?.id]);

  const projects = useMemo(() => [...new Set((entries ?? []).map((e) => e.project).filter(Boolean))].slice(0, 30), [entries]);
  const elapsed = running ? Math.max(0, (now - new Date(running.start).getTime()) / 1000) : 0;

  const start = async () => {
    setBusy(true);
    try { const r = await api(`/guilds/${guild.id}/time/start`, { method: "POST", body: { description: desc, project, billable, company_id: company || null } }); setRunning(r.entry); setNow(Date.now()); playUi("toggleOn"); await load(); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const stop = async () => {
    setBusy(true);
    try {
      if (running && (running.description !== desc || running.project !== project || running.billable !== billable))
        await api(`/guilds/${guild.id}/time/${running.id}`, { method: "PATCH", body: { description: desc, project, billable } });
      const r = await api(`/guilds/${guild.id}/time/stop`, { method: "POST", body: {} });
      playUi("complete");
      if (r.entry) toast(`${fmtHM((new Date(r.entry.end).getTime() - new Date(r.entry.start).getTime()) / 60000)} h erfasst${r.entry.project ? ` · ${r.entry.project}` : ""}`, { kind: "info" });
      setRunning(null); setDesc(""); await load();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const resume = async (e: TimeEntry) => { setDesc(e.description); setProject(e.project); setBillable(e.billable);
    setBusy(true);
    try { const r = await api(`/guilds/${guild.id}/time/start`, { method: "POST", body: { description: e.description, project: e.project, billable: e.billable, rate_cents: e.rate_cents } }); setRunning(r.entry); playUi("toggleOn"); await load(); }
    catch (er: any) { toast(er.message, { kind: "error" }); } finally { setBusy(false); } };
  const del = async (e: TimeEntry) => {
    if (!(await confirmDialog({ title: "Eintrag löschen?", text: e.description || e.project || tr("calendarTimeView.zeiteintrag"), confirm: tr("chatChatPanel.loeschen"), danger: true }))) return;
    try { await api(`/guilds/${guild.id}/time/${e.id}`, { method: "DELETE" }); toast(tr("calendarTimeView.eintrag_geloescht"), { kind: "success" }); load(); } catch (er: any) { toast(er.message, { kind: "error" }); }
  };

  // Auswertung (live inkl. laufendem Timer)
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const stats = useMemo(() => {
    const list = entries ?? [];
    const perDay = days.map((d) => {
      const a = startOfDay(d).getTime(), b = addDays(startOfDay(d), 1).getTime();
      let total = 0, bill = 0;
      for (const e of list) { const m = minutesIn(e, a, b, now); total += m; if (e.billable) bill += m; }
      return { total, bill };
    });
    const users = new Map<string, number[]>();
    let cents = 0;
    for (const e of list) {
      const row = users.get(e.user_id) ?? Array(8).fill(0);
      days.forEach((d, i) => { const m = minutesIn(e, startOfDay(d).getTime(), addDays(startOfDay(d), 1).getTime(), now); row[i] += m; row[7] += 0; });
      if (e.billable && e.rate_cents) cents += (minutesIn(e, from.getTime(), to.getTime(), now) / 60) * e.rate_cents;
      users.set(e.user_id, row);
    }
    const billByUser = new Map<string, number>();
    for (const e of list) if (e.billable) billByUser.set(e.user_id, (billByUser.get(e.user_id) ?? 0) + minutesIn(e, from.getTime(), to.getTime(), now));
    const total = perDay.reduce((a, b) => a + b.total, 0), bill = perDay.reduce((a, b) => a + b.bill, 0);
    const proj = new Map<string, number>();
    for (const e of list) proj.set(e.project || tr("calendarTimeView.ohne_projekt"), (proj.get(e.project || tr("calendarTimeView.ohne_projekt")) ?? 0) + minutesIn(e, from.getTime(), to.getTime(), now));
    return { perDay, users: [...users], billByUser, total, bill, cents, projects: [...proj].sort((a, b) => b[1] - a[1]) };
  }, [entries, now, week.getTime()]);
  const maxDay = Math.max(60, ...stats.perDay.map((d) => d.total));

  const groups = useMemo(() => {
    const m = new Map<string, TimeEntry[]>();
    for (const e of entries ?? []) { const k = ymd(new Date(e.start)); if (!m.has(k)) m.set(k, []); m.get(k)!.push(e); }
    return [...m].sort((a, b) => b[0].localeCompare(a[0]));
  }, [entries]);

  const thisWeek = sameDay(week, startOfWeek(new Date()));
  const csv = `${BASE}/api/guilds/${guild.id}/time/export.csv?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&tz=${encodeURIComponent(TZ)}${person ? `&user=${person}` : ""}`;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-[1100px] mx-auto px-6 py-6 flex flex-col gap-5">
        {/* Timer */}
        <div className={cx("surface p-5 flex items-center gap-5 transition-shadow", running && "shadow-2")} style={running ? { boxShadow: "0 0 0 1px color-mix(in oklab, var(--cal-accent) 40%, transparent), var(--shadow-2)" } : undefined}>
          <div className="flex-1 min-w-0 flex flex-col gap-2">
            <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={tr("profile.workingOn")} aria-label={tr("guildSettings.beschreibung")}
              onKeyDown={(e) => { if (e.key === "Enter") (running ? stop() : start()); }}
              className="w-full bg-transparent outline-none text-[18px] font-medium text-fg-strong placeholder:text-fg-subtle" />
            <div className="flex items-center gap-3 flex-wrap">
              <input list="nx-time-projects" value={project} onChange={(e) => setProject(e.target.value)} placeholder={tr("calendarTimeView.projekt_kunde")} aria-label={tr("calendarTimeExtras.projekt")}
                className="field h-8 w-[220px] text-[13px]" />
              <datalist id="nx-time-projects">{projects.map((p) => <option key={p} value={p} />)}</datalist>
              <select className="field h-8 w-[170px] text-[13px]" value={company} onChange={(e) => setCompany(e.target.value)} aria-label={tr("calendarTimeExtras.kunde")} disabled={!!running}><option value="">{tr("calendarTimeView.kein_kunde")}</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              <label className="flex items-center gap-2 text-[13px] text-fg-muted"><Switch checked={billable} onChange={setBillable} label={tr("calendarTimeExtras.abrechenbar")} /><Euro size={13} />{tr("calendarTimeExtras.abrechenbar")}</label>
            </div>
          </div>
          <div className={cx("text-[44px] font-semibold tabular-nums tracking-tight leading-none", running ? "text-fg-strong" : "text-fg-muted")} style={{ fontFamily: "var(--font-display)" }} data-testid="timer-clock">
            {fmtClock(elapsed)}
          </div>
          <motion.button whileTap={{ scale: 0.92 }} transition={springSoft} onClick={running ? stop : start} disabled={busy}
            aria-label={running ? tr("calendarTimeView.timer_stoppen") : tr("calendarTimeView.timer_starten")} title={running ? tr("calendarTimeView.timer_stoppen") : tr("calendarTimeView.timer_starten")}
            className="w-14 h-14 rounded-full flex items-center justify-center text-white shrink-0 disabled:opacity-60"
            style={{ background: running ? "linear-gradient(180deg, color-mix(in oklab, var(--danger) 85%, white), var(--danger))" : "linear-gradient(180deg, color-mix(in oklab, var(--cal-accent) 85%, white), var(--cal-accent))",
              boxShadow: "inset 0 1px 0 rgb(255 255 255 / .25), 0 8px 22px -8px color-mix(in oklab, var(--cal-accent) 80%, transparent)" }}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={running ? "stop" : "play"} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={{ duration: 0.12 }}>
                {running ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" className="translate-x-[1px]" />}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </div>

        {/* Woche + Filter */}
        <div className="flex items-center gap-2">
          <IconButton label={tr("calendarTimeView.vorherige_woche")} onClick={() => setWeek(addDays(week, -7))}><ChevronLeft size={17} /></IconButton>
          <IconButton label={tr("calendarTimeView.naechste_woche")} onClick={() => setWeek(addDays(week, 7))}><ChevronRight size={17} /></IconButton>
          <div className="text-[15px] font-semibold text-fg-strong ml-1 tabular-nums">
            {week.toLocaleDateString(getLocale(), { day: "numeric", month: "short" })} – {addDays(week, 6).toLocaleDateString(getLocale(), { day: "numeric", month: "short", year: "numeric" })}
          </div>
          {!thisWeek && <Button kind="ghost" size="sm" onClick={() => setWeek(startOfWeek(new Date()))}>{tr("calendarTimeView.diese_woche")}</Button>}
          <div className="flex-1" />
          <Segmented size="sm" value={mode} onChange={setMode} options={[{ value: "week", label: tr("calendarTimeView.woche") }, { value: "report", label: tr("calendarTimeView.auswertung") }]} />
          <select className="field h-8 w-[180px] text-[13px]" value={person} onChange={(e) => setPerson(e.target.value)} aria-label="Person">
            <option value="">{tr("calendarTimeView.alle_personen")}</option>
            {members.filter((m: any) => !m.is_bot).map((m: any) => <option key={m.id} value={m.id}>{m.id === me?.id ? `${m.display_name} (ich)` : m.display_name}</option>)}
          </select>
          <a href={csv} download className="press inline-flex items-center gap-2 h-8 px-3 text-[12.5px] rounded-lg font-medium bg-bg-3 text-fg-strong hover:bg-bg-active border border-[var(--separator)]"><Download size={14} />CSV</a>
          <Button size="sm" icon={<Plus size={14} />} onClick={() => setEdit("new")}>{tr("calendarTimeView.eintrag")}</Button>
        </div>

        <SheetBar guild={guild} week={week} reloadKey={sheetKey} onChanged={() => load().catch(() => {})} />

        {mode === "report" ? <ReportView guild={guild} /> : <>
        {/* Kennzahlen + Wochenbalken */}
        <div className="grid md:grid-cols-[260px_1fr] gap-5">
          <div className="grid grid-cols-2 md:grid-cols-1 gap-3">
            <Kpi label={tr("calendarTimeView.gesamt")} value={`${fmtHM(stats.total)} h`} />
            <Kpi label={tr("calendarTimeExtras.abrechenbar")} value={`${fmtHM(stats.bill)} h`} sub={stats.total ? `${Math.round((stats.bill / stats.total) * 100)} %` : undefined} />
            <Kpi label={tr("calendarTimeExtras.betrag")} value={fmtEUR(Math.round(stats.cents))} sub={stats.cents ? tr("calendarTimeView.nach_stundensaetzen") : tr("calendarTimeView.stundensatz_am_eintrag_hinterlegen")} />
          </div>
          <div className="surface p-4 flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <div className="font-semibold text-fg-strong text-[14px]">{tr("calendarTimeView.diese_woche")}</div>
              <div className="flex items-center gap-3 text-[11.5px] text-fg-muted">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: "var(--cal-accent)" }} />abrechenbar</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-fg-subtle/50" />intern</span>
              </div>
            </div>
            <div className="flex-1 grid grid-cols-7 gap-3 items-end min-h-[150px]" data-testid="week-bars">
              {stats.perDay.map((d, i) => {
                const today = sameDay(days[i], new Date());
                return (
                  <Tooltip key={i} label={`${days[i].toLocaleDateString(getLocale(), { weekday: "long" })}: ${fmtHM(d.total)} h`}>
                    <div className="w-full flex flex-col items-center gap-1.5">
                      <div className="text-[11px] text-fg-muted tabular-nums h-4">{d.total >= 1 ? fmtHours(d.total) : ""}</div>
                      <div className="w-full max-w-[44px] h-[110px] rounded-lg flex flex-col justify-end overflow-hidden" style={{ background: "color-mix(in oklab, var(--fg-muted) 12%, transparent)" }}>
                        <motion.div className="w-full bg-fg-subtle/45" initial={{ height: 0 }} animate={{ height: `${((d.total - d.bill) / maxDay) * 100}%` }} transition={springSoft} />
                        <motion.div className="w-full" style={{ background: "var(--cal-accent)" }} initial={{ height: 0 }} animate={{ height: `${(d.bill / maxDay) * 100}%` }} transition={springSoft} />
                      </div>
                      <div className={cx("text-[11.5px] font-medium", today ? "text-[color-mix(in_oklab,var(--cal-accent)_62%,var(--fg-strong))]" : "text-fg-muted")}>{WEEKDAYS_SHORT[i]} {days[i].getDate()}.</div>
                    </div>
                  </Tooltip>
                );
              })}
            </div>
          </div>
        </div>

        {/* pro Person */}
        {stats.users.length > 0 && (
          <div className="surface overflow-hidden">
            <div className="px-4 pt-3.5 pb-2 font-semibold text-fg-strong text-[14px]">{tr("calendarTimeView.wochenuebersicht_pro_person")}</div>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] tabular-nums">
                <thead><tr className="text-fg-muted text-[12px]">
                  <th className="text-left font-medium px-4 py-2">Person</th>
                  {days.map((d, i) => <th key={i} className="text-right font-medium px-2 py-2">{WEEKDAYS_SHORT[i]}</th>)}
                  <th className="text-right font-medium px-3 py-2">{tr("calendarTimeExtras.summe")}</th><th className="text-right font-medium px-4 py-2">{tr("calendarTimeExtras.abrechenbar")}</th>
                </tr></thead>
                <tbody>
                  {stats.users.map(([uid, row]) => {
                    const sum = row.slice(0, 7).reduce((a, b) => a + b, 0);
                    const m = byId[uid] ?? (entries ?? []).find((e) => e.user_id === uid)?.user;
                    return (
                      <tr key={uid} className="border-t border-[var(--separator)]">
                        <td className="px-4 py-2"><div className="flex items-center gap-2"><Avatar user={m} size={22} /><span className="text-fg-strong font-medium truncate">{m?.display_name ?? "?"}</span></div></td>
                        {row.slice(0, 7).map((v, i) => <td key={i} className={cx("text-right px-2 py-2", v ? "text-fg" : "text-fg-muted")}>{v ? fmtHM(v) : "–"}</td>)}
                        <td className="text-right px-3 py-2 font-semibold text-fg-strong">{fmtHM(sum)}</td>
                        <td className="text-right px-4 py-2 text-fg-muted">{fmtHM(stats.billByUser.get(uid) ?? 0)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Einträge */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="section-label">{tr("calendarTimeView.eintraege")}</div>
            {stats.projects.length > 0 && <div className="flex gap-1.5 flex-wrap justify-end">{stats.projects.slice(0, 4).map(([p, m]) => <span key={p} className="text-[11.5px] px-2 h-6 inline-flex items-center rounded-md bg-bg-3 text-fg-muted">{p} <b className="ml-1.5 text-fg tabular-nums">{fmtHM(m)}</b></span>)}</div>}
          </div>
          {!entries ? (
            <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
          ) : !groups.length ? (
            <div className="surface"><EmptyState icon={<Timer size={26} />} title={tr("calendarTimeView.noch_keine_zeiten_in_dieser")} text={tr("calendarTimeView.starte_oben_den_timer_oder")} action={<Button onClick={() => setEdit("new")} icon={<Plus size={14} />}>{tr("calendarTimeView.eintrag_hinzufuegen")}</Button>} /></div>
          ) : (
            <div className="flex flex-col gap-4">
              {groups.map(([day, list]) => {
                const d = new Date(day + "T00:00");
                const sum = list.reduce((a, e) => a + minutesIn(e, 0, Infinity, now), 0);
                return (
                  <div key={day} className="surface overflow-hidden">
                    <div className="flex items-center justify-between px-4 h-10 border-b border-[var(--separator)]">
                      <div className="text-[13px] font-semibold text-fg-strong">{sameDay(d, new Date()) ? tr("designMobileNav.heute") : sameDay(d, addDays(new Date(), -1)) ? tr("calendarTimeView.gestern") : d.toLocaleDateString(getLocale(), { weekday: "long", day: "numeric", month: "long" })}</div>
                      <div className="text-[13px] font-semibold tabular-nums text-fg-muted">{fmtHM(sum)} h</div>
                    </div>
                    {list.map((e) => {
                      const mins = minutesIn(e, 0, Infinity, now);
                      const u = e.user ?? byId[e.user_id];
                      const mine = e.user_id === me?.id;
                      return (
                        <div key={e.id} className="group flex items-center gap-3 px-4 h-12 border-t border-[var(--separator)] first:border-t-0 hover:bg-bg-hover/60 transition-colors">
                          {!person && <Avatar user={u} size={22} />}
                          <div className="min-w-0 flex-1 flex items-center gap-2">
                            <span className={cx("truncate text-[13.5px]", e.description ? "text-fg-strong" : "text-fg-muted")}>{e.description || tr("calendarTimeView.ohne_beschreibung")}</span>
                            {e.company_name && <span className="shrink-0 text-[11.5px] text-fg-muted">{e.company_name}</span>}
                            {e.project && <span className="shrink-0 text-[11.5px] font-medium px-1.5 h-5 inline-flex items-center rounded-md" style={{ background: "color-mix(in oklab, var(--cal-accent) 14%, transparent)", color: "color-mix(in oklab, var(--cal-accent) 60%, var(--fg-strong))" }}>{e.project}</span>}
                          </div>
                          {e.billable ? <Euro size={13} className="text-ok shrink-0" aria-label="abrechenbar" /> : <Euro size={13} className="text-fg-subtle/50 shrink-0" aria-label={tr("calendarTimeView.nicht_abrechenbar")} />}
                          <div className="text-[12.5px] text-fg-muted tabular-nums w-[104px] text-right">{hm(new Date(e.start))} – {e.end ? hm(new Date(e.end)) : <span className="text-[color-mix(in_oklab,var(--cal-accent)_62%,var(--fg-strong))] font-semibold">{tr("calendarTimeView.laeuft")}</span>}</div>
                          <div className="text-[13.5px] font-semibold text-fg-strong tabular-nums w-[56px] text-right">{fmtHM(mins)}</div>
                          <div className="flex opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            {mine && !e.running && <IconButton size="sm" label={tr("calendarTimeView.weiterarbeiten")} onClick={() => resume(e)}><Play size={13} /></IconButton>}
                            {(mine || can(guild)) && <IconButton size="sm" label={tr("chatMessageItem.bearbeiten")} onClick={() => setEdit(e)}><Pencil size={13} /></IconButton>}
                            {(mine || can(guild)) && !e.running && <IconButton size="sm" tone="danger" label={tr("chatChatPanel.loeschen")} onClick={() => del(e)}><Trash2 size={13} /></IconButton>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        </>}
      </div>
      {edit && <EntryDialog guild={guild} entry={edit === "new" ? null : edit} projects={projects} onClose={() => setEdit(null)} onSaved={load} />}
    </div>
  );
}

const can = (guild: any) => ((guild.permissions ?? 0) & (1 << 5)) === 1 << 5; // MANAGE_GUILD

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="surface px-4 py-3">
      <div className="text-[12px] text-fg-muted">{label}</div>
      <div className="text-[22px] font-semibold text-fg-strong tabular-nums tracking-tight mt-0.5" style={{ fontFamily: "var(--font-display)" }}>{value}</div>
      {sub && <div className="text-[11.5px] text-fg-muted mt-0.5 truncate">{sub}</div>}
    </div>
  );
}

function EntryDialog({ guild, entry, projects, onClose, onSaved }: { guild: any; entry: TimeEntry | null; projects: string[]; onClose: () => void; onSaved: () => void }) {
  const s0 = entry ? new Date(entry.start) : (() => { const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() - 1); return d; })();
  const e0 = entry?.end ? new Date(entry.end) : entry ? new Date() : new Date(s0.getTime() + 3600_000);
  const [date, setDate] = useState(ymd(s0));
  const [st, setSt] = useState(hm(s0));
  const [et, setEt] = useState(hm(e0));
  const [desc, setDesc] = useState(entry?.description ?? "");
  const [project, setProject] = useState(entry?.project ?? "");
  const [billable, setBillable] = useState(entry?.billable ?? true);
  const [rate, setRate] = useState(entry?.rate_cents != null ? String(entry.rate_cents / 100).replace(".", ",") : "");
  const [companyId, setCompanyId] = useState(entry?.company_id ?? "");
  const companies = useCompanies(guild.id);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => { setTimeout(() => first.current?.focus(), 60); }, []);
  const s = new Date(`${date}T${st}`); let e = new Date(`${date}T${et}`);
  if (e < s) e = addDays(e, 1); // über Mitternacht
  const mins = (e.getTime() - s.getTime()) / 60000;
  const save = async () => {
    if (isNaN(s.getTime()) || isNaN(e.getTime())) { setErr(tr("calendarTimeView.datum_oder_uhrzeit_ungueltig")); return; }
    const rc = rate.trim() ? Math.round(Number(rate.replace(",", ".")) * 100) : null;
    if (rc !== null && (isNaN(rc) || rc < 0)) { setErr(tr("calendarTimeView.stundensatz_ungueltig")); return; }
    const body: any = { description: desc, project, billable, rate_cents: rc, start: s.toISOString(), company_id: companyId || null };
    if (!entry?.running) body.end = e.toISOString();
    setBusy(true); setErr("");
    try {
      if (entry) await api(`/guilds/${guild.id}/time/${entry.id}`, { method: "PATCH", body });
      else await api(`/guilds/${guild.id}/time`, { method: "POST", body });
      toast(entry ? tr("calendarTimeView.eintrag_aktualisiert") : tr("calendarTimeView.eintrag_hinzugefuegt"));
      onSaved(); onClose();
    } catch (er: any) { setErr(er.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={entry ? tr("calendarTimeView.zeiteintrag_bearbeiten") : tr("calendarTimeView.zeit_nachtragen")} icon={<Clock size={18} />} onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={save} loading={busy}>{entry ? tr("chatMessageItem.speichern") : tr("guildSettings.hinzufuegen")}</Button></>}>
      <form onSubmit={(ev) => { ev.preventDefault(); save(); }}>
        <Input ref={first} label={tr("guildSettings.beschreibung")} value={desc} onChange={(ev) => setDesc(ev.target.value)} placeholder={tr("calendarTimeView.z_b_konzept_startseite")} />
        <Input label={tr("calendarTimeView.projekt_kunde")} list="nx-time-projects-dlg" value={project} onChange={(ev) => setProject(ev.target.value)} placeholder={tr("calendarTimeView.freitext")} />
        <label className="block text-[12.5px] font-medium text-fg-muted mb-3">{tr("calendarTimeExtras.kunde")}<select className="field h-9 mt-1.5" value={companyId} onChange={(ev) => setCompanyId(ev.target.value)}><option value="">{tr("calendarTimeView.kein_kunde")}</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <datalist id="nx-time-projects-dlg">{projects.map((p) => <option key={p} value={p} />)}</datalist>
        <div className="grid grid-cols-[1fr_96px_96px] gap-2 mb-1">
          <label className="text-[12.5px] font-medium text-fg-muted">{tr("calendarTimeView.datum")}<input type="date" className="field h-9 mt-1.5" value={date} onChange={(ev) => setDate(ev.target.value)} /></label>
          <label className="text-[12.5px] font-medium text-fg-muted">{tr("calendarTimeExtras.von")}<input type="time" className="field h-9 mt-1.5 tabular-nums" value={st} onChange={(ev) => setSt(ev.target.value)} /></label>
          <label className="text-[12.5px] font-medium text-fg-muted">{tr("calendarTimeExtras.bis")}<input type="time" className="field h-9 mt-1.5 tabular-nums" value={et} disabled={entry?.running} onChange={(ev) => setEt(ev.target.value)} /></label>
        </div>
        <div className="text-[12px] text-fg-muted mb-3 tabular-nums">{entry?.running ? tr("calendarTimeView.timer_laeuft_noch") : `Dauer ${fmtHM(Math.max(0, mins))} h`}</div>
        <div className="grid grid-cols-2 gap-3 items-end">
          <Input label={tr("calendarTimeView.stundensatz")} inputMode="decimal" value={rate} onChange={(ev) => setRate(ev.target.value)} placeholder="optional" wrapClassName="!mb-0" />
          <div className="flex items-center justify-between h-9"><span className="text-[13.5px] text-fg">{tr("calendarTimeExtras.abrechenbar")}</span><Switch checked={billable} onChange={setBillable} label={tr("calendarTimeExtras.abrechenbar")} /></div>
        </div>
        {err && <div className="text-[13px] text-danger mt-3">{err}</div>}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
