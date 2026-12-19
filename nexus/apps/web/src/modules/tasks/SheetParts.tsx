// Bausteine der Aufgaben-Schublade: Unteraufgaben-Baum, Wiederholung, Abhängigkeiten, Zeit, Labels, @Erwähnungen.
import { t as tr, getLocale } from "../../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Clock, Lock, Plus, Repeat, Trash2, ArrowUpRight, Link2, Tag } from "lucide-react";
import { api } from "../../api";
import { Button, Modal, Input, Select, toast, Avatar } from "../../components/ui";
import { motion, AnimatePresence, spring } from "../../design/motion";
import {
  type Task, type Recurrence, type LabelInfo, CheckCircle, DueChip, MemberAvatar, Picker, StatusIcon, LabelChip, labelColor, cx, describeRecurrence, fmtMinutes, isOpen,
} from "./shared";

// ------------------------------------------------------------------ Unteraufgaben-Baum
export function SubTree({ guildId, parentId, members, depth = 0, onOpen, onToggled, seed }: {
  guildId: string; parentId: string; members: any[]; depth?: number; onOpen: (id: string) => void; onToggled: () => void; seed?: Task[];
}) {
  const [items, setItems] = useState<Task[] | null>(seed ?? null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  useEffect(() => { if (seed) setItems(seed); }, [seed]);
  useEffect(() => { if (!seed) api<Task[]>(`/guilds/${guildId}/tasks/${parentId}/subtasks`).then(setItems).catch(() => setItems([])); }, [parentId, guildId, seed]);
  const toggle = async (s: Task, done: boolean) => {
    setItems((l) => l && l.map((y) => (y.id === s.id ? { ...y, status: done ? "done" : "todo" } : y)));
    await api(`/guilds/${guildId}/tasks/${s.id}`, { method: "PATCH", body: { status: done ? "done" : "todo" } }).catch((e) => toast(e.message, { kind: "error" }));
    onToggled();
  };
  if (!items) return null;
  return (
    <div className={depth ? "ml-5 border-l border-[var(--separator)] pl-1.5" : ""}>
      <AnimatePresence initial={false}>
        {items.map((s) => (
          <motion.div key={s.id} layout="position" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="flex items-center gap-2 h-9 px-2 -mx-2 rounded-lg hover:bg-bg-hover cursor-pointer group" onClick={() => onOpen(s.id)} data-subtask={s.key}>
              {s.subtasks_total > 0
                ? <button className="w-4 h-4 flex items-center justify-center text-fg-subtle hover:text-fg-strong" aria-label={open[s.id] ? tr("tasksSheetParts.zuklappen") : tr("tasksSheetParts.aufklappen")} aria-expanded={!!open[s.id]} onClick={(e) => { e.stopPropagation(); setOpen((o) => ({ ...o, [s.id]: !o[s.id] })); }}><ChevronRight size={13} className={cx("transition-transform", open[s.id] && "rotate-90")} /></button>
                : <span className="w-4" />}
              <CheckCircle size={16} checked={s.status === "done"} onChange={(v) => toggle(s, v)} />
              <span className="text-[11.5px] font-mono text-fg-muted max-sm:hidden">{s.key}</span>
              <span className={cx("flex-1 truncate text-[13.5px]", s.status === "done" ? "text-fg-muted line-through" : "text-fg")}>{s.title}</span>
              {s.open_blockers > 0 && <Lock size={12} className="text-warn shrink-0" aria-label={tr("userSettings.blockiert")} />}
              {s.subtasks_total > 0 && <span className="text-[11.5px] text-fg-muted tabular-nums">{s.subtasks_done}/{s.subtasks_total}</span>}
              <DueChip due={s.due_date} done={s.status === "done"} />
              <MemberAvatar members={members} id={s.assignee_id} size={20} />
              <ArrowUpRight size={14} className="text-fg-subtle opacity-0 group-hover:opacity-100 max-md:hidden" />
            </div>
            {open[s.id] && <SubTree guildId={guildId} parentId={s.id} members={members} depth={depth + 1} onOpen={onOpen} onToggled={onToggled} />}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// ------------------------------------------------------------------ Wiederholung
const PRESETS: { value: string; label: string; rec: Recurrence | null }[] = [
  { value: "none", label: tr("calendarEventDialog.keine_wiederholung"), rec: null },
  { value: "daily", label: tr("calendarEventDialog.taeglich"), rec: { freq: "daily", interval: 1 } },
  { value: "weekdays", label: tr("tasksSheetParts.werktags_mo_fr"), rec: { freq: "weekly", interval: 1, weekdays: [0, 1, 2, 3, 4] } },
  { value: "weekly", label: tr("calendarEventDialog.woechentlich"), rec: { freq: "weekly", interval: 1 } },
  { value: "biweekly", label: tr("tasksSheetParts.alle_2_wochen"), rec: { freq: "weekly", interval: 2 } },
  { value: "monthly", label: tr("calendarEventDialog.monatlich"), rec: { freq: "monthly", interval: 1 } },
  { value: "yearly", label: tr("calendarEventDialog.jaehrlich"), rec: { freq: "yearly", interval: 1 } },
];
const DAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

export function RecurrenceProp({ value, onChange }: { value: Recurrence | null; onChange: (r: Recurrence | null) => void }) {
  const [custom, setCustom] = useState(false);
  const cur = PRESETS.find((p) => JSON.stringify(p.rec) === JSON.stringify(value))?.value ?? (value ? "custom" : "none");
  return (
    <>
      <Picker block search={false} width={230} value={cur}
        items={[...PRESETS.map((p) => ({ value: p.value, label: p.label })), { value: "custom", label: tr("tasksSheetParts.benutzerdefiniert") }]}
        onSelect={(v) => { if (v === "custom") setCustom(true); else onChange(PRESETS.find((p) => p.value === v)!.rec); }}
        trigger={() => (
          <button className="w-full flex items-center gap-2 h-8 px-2 -mx-2 rounded-lg hover:bg-bg-hover text-[13px] text-fg-strong text-left min-w-0 whitespace-nowrap overflow-hidden" aria-label={tr("tasksSheetParts.wiederholung_aendern")}>
            <Repeat size={15} className="text-fg-subtle shrink-0" /><span className={cx("truncate", !value && "text-fg-muted")}>{value ? describeRecurrence(value) : tr("calendarEventDialog.keine")}</span>
          </button>
        )} />
      {custom && <CustomRecurrence initial={value} onClose={() => setCustom(false)} onSave={(r) => { onChange(r); setCustom(false); }} />}
    </>
  );
}

function CustomRecurrence({ initial, onClose, onSave }: { initial: Recurrence | null; onClose: () => void; onSave: (r: Recurrence) => void }) {
  const [freq, setFreq] = useState<Recurrence["freq"]>(initial?.freq ?? "weekly");
  const [interval, setIntervalN] = useState(initial?.interval ?? 1);
  const [wd, setWd] = useState<number[]>(initial?.weekdays ?? []);
  const unit = { daily: tr("calendarEventDialog.tag_e"), weekly: tr("calendarEventDialog.woche_n"), monthly: tr("calendarEventDialog.monat_e"), yearly: tr("calendarEventDialog.jahr_e") }[freq];
  return (
    <Modal size="sm" title={tr("calendarEventDialog.wiederholung")} subtitle={tr("tasksSheetParts.beim_erledigen_entsteht_automatisch_die")} onClose={onClose}>
      <div className="flex items-end gap-2 mb-3">
        <Input label={tr("commandPalette.alle")} type="number" min={1} max={365} value={interval} onChange={(e) => setIntervalN(Math.max(1, Math.min(365, Number(e.target.value) || 1)))} wrapClassName="w-24" />
        <Select label={tr("invoicesCatalog.einheit")} value={freq} onChange={(e: any) => setFreq(e.target.value)} className="flex-1">
          <option value="daily">{tr("userSettings.tage")}</option><option value="weekly">{tr("tasksSheetParts.wochen")}</option><option value="monthly">{tr("tasksSheetParts.monate")}</option><option value="yearly">{tr("tasksSheetParts.jahre")}</option>
        </Select>
      </div>
      {freq === "weekly" && (
        <div className="mb-3">
          <div className="section-label mb-1.5">{tr("tasksSheetParts.an_diesen_wochentagen")}</div>
          <div className="flex gap-1">
            {DAYS.map((d, i) => (
              <button key={d} type="button" aria-pressed={wd.includes(i)} onClick={() => setWd((w) => (w.includes(i) ? w.filter((x) => x !== i) : [...w, i].sort()))}
                className={cx("flex-1 h-9 rounded-lg text-[12.5px] font-medium press border", wd.includes(i) ? "bg-brand text-white border-transparent" : "border-[var(--separator)] text-fg-muted hover:bg-bg-hover")}>{d}</button>
            ))}
          </div>
        </div>
      )}
      <div className="text-[12.5px] text-fg-muted mb-4">{tr("tasksSheetParts.wiederholt_sich")} <b className="text-fg-strong font-medium">{describeRecurrence({ freq, interval, weekdays: freq === "weekly" && wd.length ? wd : undefined })}</b> ({interval} {unit})</div>
      <div className="flex justify-end gap-2"><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={() => onSave({ freq, interval, ...(freq === "weekly" && wd.length ? { weekdays: wd } : {}) })} sound={false}>{tr("chatClaudeSessions.uebernehmen")}</Button></div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Abhängigkeiten
export function DepsSection({ guildId, task, blockers, blocking, onOpen, onChange }: {
  guildId: string; task: Task; blockers: Task[]; blocking: Task[]; onOpen: (id: string) => void; onChange: (ids: string[]) => void;
}) {
  const [cands, setCands] = useState<Task[] | null>(null);
  const loadCands = () => { if (!cands) api<Task[]>(`/guilds/${guildId}/tasks?parent=any&status=open&limit=500`).then(setCands).catch(() => setCands([])); };
  const ids = blockers.map((b) => b.id);
  const items = (cands ?? []).filter((c) => c.id !== task.id && !ids.includes(c.id) && !blocking.some((x) => x.id === c.id)).map((c) => ({ value: c.id, label: <span className="truncate"><span className="font-mono text-[11.5px] text-fg-muted mr-1.5">{c.key}</span>{c.title}</span>, keywords: `${c.key} ${c.title}` }));
  const waiting = blockers.filter((b) => isOpen(b.status));
  return (
    <section className="mt-7" data-section="deps">
      <div className="flex items-center justify-between mb-2">
        <div className="section-label flex items-center gap-2"><Link2 size={13} /> Abhängigkeiten {blockers.length > 0 && <span className="tabular-nums text-fg-muted">{blockers.length - waiting.length}/{blockers.length} erledigt</span>}</div>
        <Picker items={items} value={null} onSelect={(v) => onChange([...ids, v])} placeholder={tr("tasksSheetParts.aufgabe_suchen")} width={320} align="right"
          trigger={() => <button className="h-7 px-2 rounded-lg text-[12.5px] text-fg-muted hover:text-fg-strong hover:bg-bg-hover inline-flex items-center gap-1.5" onMouseEnter={loadCands} onFocus={loadCands} onClick={loadCands} aria-label={tr("tasksSheetParts.blockierende_aufgabe_hinzufuegen")}><Plus size={13} /> {tr("tasksSheetParts.blockiert_von")}</button>} />
      </div>
      {waiting.length > 0 && (
        <div className="flex items-center gap-2 rounded-lg px-3 py-2 mb-2 text-[12.5px] bg-warn/10 text-fg"><Lock size={13} className="text-warn shrink-0" />Wartet auf {waiting.length === 1 ? tr("tasksSheetParts.eine_offene_aufgabe") : `${waiting.length} offene Aufgaben`}.</div>
      )}
      {blockers.length === 0 && blocking.length === 0 && <div className="text-[13px] text-fg-muted">{tr("tasksSheetParts.keine_abhaengigkeiten_fuege_aufgaben_hinzu")}</div>}
      {blockers.map((b) => (
        <div key={b.id} className="flex items-center gap-2.5 h-9 px-2 -mx-2 rounded-lg hover:bg-bg-hover cursor-pointer group" onClick={() => onOpen(b.id)}>
          <StatusIcon status={b.status} size={15} /><span className="text-[11.5px] font-mono text-fg-muted">{b.key}</span>
          <span className={cx("flex-1 truncate text-[13.5px]", !isOpen(b.status) ? "text-fg-muted line-through" : "text-fg")}>{b.title}</span>
          <span className="text-[11.5px] text-fg-muted">{tr("tasksSheetParts.blockiert_diese")}</span>
          <button className="text-fg-muted hover:text-danger md:opacity-0 group-hover:opacity-100 p-1" aria-label={`${b.key} als Blocker entfernen`} onClick={(e) => { e.stopPropagation(); onChange(ids.filter((x) => x !== b.id)); }}><Trash2 size={13} /></button>
        </div>
      ))}
      {blocking.map((b) => (
        <div key={b.id} className="flex items-center gap-2.5 h-9 px-2 -mx-2 rounded-lg hover:bg-bg-hover cursor-pointer" onClick={() => onOpen(b.id)}>
          <StatusIcon status={b.status} size={15} /><span className="text-[11.5px] font-mono text-fg-muted">{b.key}</span>
          <span className="flex-1 truncate text-[13.5px] text-fg">{b.title}</span><span className="text-[11.5px] text-fg-muted">{tr("tasksSheetParts.wartet_auf_diese")}</span>
        </div>
      ))}
    </section>
  );
}

// ------------------------------------------------------------------ Zeit
export function parseDur(s: string): number | null {
  const t = s.trim().toLowerCase().replace(",", ".");
  let m = t.match(/^(\d+(?:\.\d+)?)\s*(?:h|std)\s*(?:(\d+)\s*(?:m|min)?)?$/);
  if (m) return Math.round(+m[1] * 60 + (m[2] ? +m[2] : 0)) || null;
  m = t.match(/^(\d+)\s*(?:m|min)?$/); if (m) return +m[1] || null;
  m = t.match(/^(\d+):(\d{2})$/); if (m) return +m[1] * 60 + +m[2] || null;
  return null;
}

export function TimeSection({ guildId, task, entries, members, meId, onChanged }: { guildId: string; task: Task; entries: any[]; members: any[]; meId?: string; onChanged: () => void }) {
  const [dur, setDur] = useState(""); const [note, setNote] = useState("");
  const est = task.estimate_minutes, tracked = task.tracked_minutes ?? 0;
  const over = est != null && est > 0 && tracked > est;
  const pct = est ? Math.min(100, (tracked / est) * 100) : tracked ? 100 : 0;
  const add = async (m: number | null, n = note) => {
    if (!m) { toast(tr("tasksSheetParts.zeit_nicht_verstanden_z_b"), { kind: "error" }); return; }
    try { await api(`/guilds/${guildId}/tasks/${task.id}/time`, { body: { minutes: m, note: n } }); setDur(""); setNote(""); onChanged(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const del = async (id: string) => { await api(`/guilds/${guildId}/tasks/${task.id}/time/${id}`, { method: "DELETE" }).catch((e) => toast(e.message, { kind: "error" })); onChanged(); };
  const name = (id: string | null) => members.find((m) => m.id === id)?.display_name ?? "Jemand";
  return (
    <section className="mt-7" data-section="time">
      <div className="flex items-center justify-between mb-2">
        <div className="section-label flex items-center gap-2"><Clock size={13} /> {tr("tasksSheetParts.zeit")}</div>
        <div className="text-[12.5px] tabular-nums text-fg-muted"><b className={cx("font-semibold", over ? "text-danger" : "text-fg-strong")}>{fmtMinutes(tracked)}</b>{est != null && <> von {fmtMinutes(est)} geschätzt</>}</div>
      </div>
      {(est != null || tracked > 0) && (
        <div className="h-1.5 rounded-full bg-bg-3 overflow-hidden mb-2.5" role="progressbar" aria-valuenow={Math.round(pct)} aria-label={tr("tasksSheetParts.gebuchte_zeit_im_verhaeltnis_zur")}>
          <motion.div className={cx("h-full rounded-full", over ? "bg-danger" : "bg-brand")} initial={false} animate={{ width: `${pct}%` }} transition={spring} />
        </div>
      )}
      {over && <div className="text-[12.5px] text-danger mb-2">{fmtMinutes(tracked - est!)} über der Schätzung.</div>}
      <div className="flex items-center gap-1.5 flex-wrap">
        <input value={dur} onChange={(e) => setDur(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add(parseDur(dur))} placeholder="z. B. 1h 30m" aria-label={tr("tasksSheetParts.zeit_buchen")}
          className="h-8 w-[110px] px-2.5 rounded-lg bg-bg-3 border border-[var(--separator)] text-[13px] text-fg-strong outline-none focus:ring-2 ring-brand/40 placeholder:text-fg-subtle" />
        <input value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add(parseDur(dur))} placeholder={tr("tasksSheetParts.notiz_optional")} aria-label={tr("tasksSheetParts.notiz_zur_zeit")}
          className="h-8 flex-1 min-w-[100px] px-2.5 rounded-lg bg-bg-3 border border-[var(--separator)] text-[13px] text-fg-strong outline-none focus:ring-2 ring-brand/40 placeholder:text-fg-subtle" />
        <Button size="sm" kind="secondary" onClick={() => add(parseDur(dur))} disabled={!dur.trim()} sound={false}>{tr("tasksSheetParts.buchen")}</Button>
      </div>
      <div className="flex gap-1.5 mt-1.5">{[15, 30, 60].map((m) => <button key={m} className="h-7 px-2 rounded-md text-[12px] text-fg-muted hover:text-fg-strong hover:bg-bg-hover border border-[var(--separator)]" onClick={() => add(m, "")}>+{fmtMinutes(m)}</button>)}</div>
      {entries.length > 0 && (
        <div className="mt-2 space-y-0.5">
          {entries.slice(0, 8).map((e) => (
            <div key={e.id} className="flex items-center gap-2 h-8 px-2 -mx-2 rounded-lg hover:bg-bg-hover group text-[12.5px]">
              <span className="tabular-nums font-medium text-fg-strong w-[70px]">{fmtMinutes(e.minutes)}</span>
              <span className="text-fg-muted truncate flex-1">{name(e.user_id)} · {new Date(e.day + "T12:00").toLocaleDateString(getLocale(), { day: "numeric", month: "short" })}{e.note ? ` · ${e.note}` : ""}</span>
              {e.user_id === meId && <button className="text-fg-muted hover:text-danger md:opacity-0 group-hover:opacity-100 p-1" aria-label={tr("tasksSheetParts.zeiteintrag_loeschen")} onClick={() => del(e.id)}><Trash2 size={13} /></button>}
            </div>
          ))}
          {entries.length > 8 && <div className="text-[12px] text-fg-muted px-0.5">… und {entries.length - 8} weitere Einträge</div>}
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ Labels
export function LabelPicker({ labels, value, onChange, all }: { labels: string[]; value?: never; onChange: (l: string[]) => void; all: LabelInfo[] }) {
  const [draft, setDraft] = useState("");
  const add = (l: string) => { const t = l.trim(); if (t && !labels.some((x) => x.toLowerCase() === t.toLowerCase())) onChange([...labels, t]); setDraft(""); };
  const sug = all.filter((l) => !labels.includes(l.label) && (!draft || l.label.toLowerCase().includes(draft.toLowerCase()))).slice(0, 6);
  return (
    <div>
      <div className="text-[12px] text-fg-muted mb-1.5 flex items-center gap-1.5"><Tag size={12} /> Labels</div>
      <div className="flex flex-wrap gap-1">{labels.map((l) => <LabelChip key={l} label={l} onRemove={() => onChange(labels.filter((x) => x !== l))} />)}</div>
      <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="+ Label" aria-label={tr("tasksSheetParts.label_hinzufuegen")}
        onKeyDown={(e) => { if (e.key === "Enter" && draft.trim()) add(draft); }}
        className="mt-1.5 w-full h-7 px-2 rounded-lg bg-transparent hover:bg-bg-hover focus:bg-bg-hover outline-none text-[12.5px] text-fg-strong placeholder:text-fg-subtle" />
      {(draft || labels.length === 0) && sug.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1">{sug.map((l) => (
          <button key={l.label} onClick={() => add(l.label)} className="inline-flex items-center gap-1 h-6 px-1.5 rounded-md text-[11.5px] text-fg-muted hover:text-fg-strong hover:bg-bg-hover border border-dashed border-[var(--separator)]">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: l.color ?? labelColor(l.label) }} />{l.label}
          </button>
        ))}</div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Kommentar mit @Erwähnung
export function MentionBox({ value, onChange, onSubmit, members, placeholder, rows }: { value: string; onChange: (v: string) => void; onSubmit: () => void; members: any[]; placeholder: string; rows: number }) {
  const [hi, setHi] = useState(0);
  const ref = useRef<HTMLTextAreaElement>(null);
  const m = value.match(/(?:^|\s)@([\p{L}\p{N}_.-]*)$/u);
  const cands = useMemo(() => {
    if (!m) return [];
    const q = m[1].toLowerCase();
    return members.filter((x) => !x.is_bot || x.username === "claude").filter((x) => !q || [x.username, x.display_name, x.nick].some((v) => v && v.toLowerCase().includes(q))).slice(0, 5);
  }, [value, members]);
  useEffect(() => setHi(0), [m?.[1]]);
  const pick = (u: any) => { onChange(value.replace(/@([\p{L}\p{N}_.-]*)$/u, `@${u.username} `)); ref.current?.focus(); };
  return (
    <div className="relative">
      <AnimatePresence>
        {cands.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} role="listbox" aria-label={tr("tasksSheetParts.erwaehnen")}
            className="absolute bottom-full left-0 mb-1.5 z-20 glass-strong rounded-xl p-1 shadow-2 w-[260px]">
            {cands.map((u, i) => (
              <button key={u.id} role="option" aria-selected={i === hi} onMouseEnter={() => setHi(i)} onMouseDown={(e) => { e.preventDefault(); pick(u); }}
                className={cx("w-full flex items-center gap-2 h-9 px-2 rounded-lg text-[13px] text-left", i === hi ? "bg-bg-hover text-fg-strong" : "text-fg")}>
                <Avatar user={u} size={20} /><span className="flex-1 truncate">{u.nick ?? u.display_name}</span><span className="text-[11.5px] text-fg-muted">@{u.username}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <textarea ref={ref} value={value} onChange={(e) => onChange(e.target.value)} rows={rows} placeholder={placeholder} aria-label={tr("chatChatDialogs.kommentar")}
        onKeyDown={(e) => {
          if (cands.length) {
            if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => (h + 1) % cands.length); return; }
            if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => (h - 1 + cands.length) % cands.length); return; }
            if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(cands[hi]); return; }
            if (e.key === "Escape") { e.stopPropagation(); onChange(value.replace(/@[\p{L}\p{N}_.-]*$/u, "")); return; }
          }
          if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onSubmit(); }
        }}
        className="w-full resize-none bg-transparent outline-none text-[13.5px] text-fg-strong placeholder:text-fg-subtle px-2 py-1.5" />
    </div>
  );
}
