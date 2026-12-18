// Gemeinsame Bausteine für Aufgaben (auch vom Dashboard „Heute“ genutzt).
import { t as tr, getLocale } from "../../i18n";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, Search } from "lucide-react";
import { api, getSocket } from "../../api";
import { motion, AnimatePresence, springSnappy, springBouncy, tween, DUR } from "../../design/motion";
import { playUi } from "../../design/sounds";
import { Avatar } from "../../components/ui";

export const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");

export type Status = "backlog" | "todo" | "in_progress" | "review" | "done" | "canceled";
export type Task = {
  id: string; guild_id: string; project_id: string | null; number: number; key: string; title: string; description: string;
  status: Status; priority: number; assignee_id: string | null; due_date: string | null; start_date: string | null;
  estimate_minutes: number | null; labels: string[]; parent_id: string | null; position: number; link_type: string | null; link_id: string | null;
  created_by: string | null; created_at: string; updated_at: string; completed_at: string | null;
  subtasks_total: number; subtasks_done: number; comments_count: number;
  recurrence: Recurrence | null; tracked_minutes: number; blocked_by: string[]; open_blockers: number; blocking_count: number;
};
export type Recurrence = { freq: "daily" | "weekly" | "monthly" | "yearly"; interval: number; weekdays?: number[] };
export type LabelInfo = { label: string; count: number; color: string | null };
export type SavedView = { id: string; name: string; filter: ViewFilter };
export type ViewFilter = { project?: string; assignee?: string; priority?: string; label?: string; q?: string; due?: string; blocked?: boolean; mode?: string };

export function describeRecurrence(r: Recurrence | null | undefined) {
  if (!r) return "Keine Wiederholung";
  const n = r.interval, names = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  if (r.freq === "daily") return n === 1 ? tr("calendarEventDialog.taeglich") : tr("tasksshared.alle_n_tage", { n });
  if (r.freq === "weekly") return (n === 1 ? tr("calendarEventDialog.woechentlich") : `Alle ${n} Wochen`) + (r.weekdays?.length ? ` (${r.weekdays.map((d) => names[d]).join(", ")})` : "");
  if (r.freq === "monthly") return n === 1 ? tr("calendarEventDialog.monatlich") : `Alle ${n} Monate`;
  return n === 1 ? tr("calendarEventDialog.jaehrlich") : `Alle ${n} Jahre`;
}
export const fmtMinutes = (m: number | null | undefined) => (m == null ? "—" : m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`);
export type Project = {
  id: string; name: string; color: string; icon: string | null; description: string; status: "active" | "archived";
  task_count: number; done_count: number; open_count: number; created_by: string | null; position: number;
};

export const STATUS_ORDER: Status[] = ["in_progress", "review", "todo", "backlog", "done", "canceled"];
export const BOARD_STATUSES: Status[] = ["backlog", "todo", "in_progress", "review", "done"];
export const STATUS_META: Record<Status, { label: string; color: string }> = {
  backlog: { label: "Backlog", color: "var(--fg-subtle)" },
  todo: { label: tr("tasksshared.zu_erledigen"), color: "var(--fg-muted)" },
  in_progress: { label: tr("tasksshared.in_arbeit"), color: "var(--warn)" },
  review: { label: tr("connectorsHealth.pruefung"), color: "var(--info)" },
  done: { label: tr("insights.erledigt"), color: "var(--ok)" },
  canceled: { label: tr("chatClaudeAbo.abgebrochen"), color: "var(--fg-subtle)" },
};
export const PRIORITIES = [
  { value: 0, label: tr("tasksshared.keine_prioritaet") }, { value: 4, label: tr("tasksshared.dringend") }, { value: 3, label: tr("tasksshared.hoch") }, { value: 2, label: tr("tasksshared.mittel") }, { value: 1, label: tr("tasksshared.niedrig") },
];
export const PRIORITY_LABEL = ["Keine", "Niedrig", "Mittel", "Hoch", "Dringend"];
export const PROJECT_COLORS = ["#6865f5", "#0a84ff", "#30d158", "#ff9f0a", "#ff375f", "#bf5af2", "#64d2ff", "#ffd60a", "#ac8e68", "#8e8e93"];
export const isOpen = (s: Status) => s !== "done" && s !== "canceled";

// ------------------------------------------------------------------ Datum
const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ymd(new Date());
export const addDays = (day: string, n: number) => { const d = new Date(day + "T12:00:00"); d.setDate(d.getDate() + n); return ymd(d); };
export function fmtDue(day: string) {
  const t = today();
  if (day === t) return "Heute";
  if (day === addDays(t, 1)) return "Morgen";
  if (day === addDays(t, -1)) return "Gestern";
  const d = new Date(day + "T12:00:00");
  const diff = Math.round((d.getTime() - new Date(t + "T12:00:00").getTime()) / 86400000);
  if (diff > 1 && diff < 7) return d.toLocaleDateString(getLocale(), { weekday: "long" });
  return d.toLocaleDateString(getLocale(), { day: "numeric", month: "short", ...(d.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) });
}
export const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

// ------------------------------------------------------------------ Icons
/** Status-Kreis im Linear-Stil. */
export function StatusIcon({ status, size = 15 }: { status: Status; size?: number }) {
  const c = STATUS_META[status].color;
  const r = 6;
  const C = 2 * Math.PI * 3;
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-label={STATUS_META[status].label} className="shrink-0">
      {status === "backlog" && <circle cx="8" cy="8" r={r} stroke={c} strokeWidth="1.6" strokeDasharray="2.2 2.2" />}
      {status === "todo" && <circle cx="8" cy="8" r={r} stroke={c} strokeWidth="1.6" />}
      {(status === "in_progress" || status === "review") && (
        <>
          <circle cx="8" cy="8" r={r} stroke={c} strokeWidth="1.6" />
          <circle cx="8" cy="8" r="3" stroke={c} strokeWidth="6" strokeDasharray={`${C * (status === "review" ? 0.75 : 0.5)} ${C}`} transform="rotate(-90 8 8)" />
        </>
      )}
      {status === "done" && (<><circle cx="8" cy="8" r="7" fill={c} /><path d="M5 8.2l2 2 4-4.2" stroke="white" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></>)}
      {status === "canceled" && (<><circle cx="8" cy="8" r="7" fill={c} /><path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4" stroke="var(--bg-1, #fff)" strokeWidth="1.6" strokeLinecap="round" /></>)}
    </svg>
  );
}

/** Prioritäts-Balken; „dringend“ als Ausrufezeichen-Kachel. */
export function PriorityIcon({ priority, size = 15 }: { priority: number; size?: number }) {
  if (priority === 4) return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-label={tr("tasksshared.dringend")} className="shrink-0">
      <rect x="1" y="1" width="14" height="14" rx="4" fill="var(--danger)" />
      <path d="M8 4.2v4.6" stroke="white" strokeWidth="1.9" strokeLinecap="round" /><circle cx="8" cy="11.4" r="1.1" fill="white" />
    </svg>
  );
  if (priority === 0) return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-label={tr("tasksshared.keine_prioritaet")} className="shrink-0">
      {[3, 7, 11].map((x) => <rect key={x} x={x} y="7.2" width="2.2" height="1.6" rx=".8" fill="var(--fg-subtle)" />)}
    </svg>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-label={PRIORITY_LABEL[priority]} className="shrink-0">
      {[0, 1, 2].map((i) => <rect key={i} x={2.5 + i * 4} y={10 - i * 3} width="2.6" height={4 + i * 3} rx="1" fill={i < priority ? "var(--fg-strong)" : "color-mix(in oklab, var(--fg-muted) 35%, transparent)"} />)}
    </svg>
  );
}

/** Fälligkeits-Chip (rot bei überfällig, orange bei heute). */
export function DueChip({ due, done, className = "" }: { due: string | null; done?: boolean; className?: string }) {
  if (!due) return null;
  const t = today();
  const tone = done ? "var(--fg-subtle)" : due < t ? "var(--danger)" : due === t ? "var(--warn)" : "var(--fg-muted)";
  const strong = !done && due <= t;
  return (
    <span className={cx("inline-flex items-center gap-1 h-[22px] px-1.5 rounded-md text-[12px] font-medium tabular-nums whitespace-nowrap", className)}
      style={{ color: tone, background: strong ? `color-mix(in oklab, ${tone} 14%, transparent)` : undefined }}>
      <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="2" y="3" width="12" height="11" rx="2.5" /><path d="M2 6.5h12M5.5 1.8v2.4M10.5 1.8v2.4" strokeLinecap="round" /></svg>
      {fmtDue(due)}
    </span>
  );
}

/** Runde Abhak-Checkbox mit Feder + Häkchen-Animation und Ton. */
export function CheckCircle({ checked, onChange, size = 18, color = "var(--ok)" }: { checked: boolean; onChange: (v: boolean) => void; size?: number; color?: string }) {
  return (
    <motion.button type="button" role="checkbox" aria-checked={checked} aria-label={checked ? tr("tasksshared.als_offen_markieren") : tr("tasksshared.als_erledigt_markieren")}
      onClick={(e) => { e.stopPropagation(); if (!checked) playUi("complete"); else playUi("tap"); onChange(!checked); }}
      whileTap={{ scale: 0.82 }} transition={springBouncy}
      className="relative shrink-0 rounded-full flex items-center justify-center group/check"
      style={{ width: size, height: size, border: `1.6px solid ${checked ? color : "color-mix(in oklab, var(--fg-muted) 60%, transparent)"}`, background: checked ? color : "transparent", transition: "background .18s, border-color .18s" }}>
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 12 12" fill="none">
        <motion.path d="M2.5 6.3l2.3 2.3 4.7-5" stroke={checked ? "white" : color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
          initial={false} animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      {!checked && <span className="absolute inset-0 rounded-full opacity-0 group-hover/check:opacity-100 transition-opacity flex items-center justify-center"><Check size={size * 0.55} style={{ color }} strokeWidth={2.6} /></span>}
    </motion.button>
  );
}

export function ProjectBadge({ p, className = "" }: { p: Project | undefined; className?: string }) {
  if (!p) return null;
  return (
    <span className={cx("inline-flex items-center gap-1.5 h-[22px] px-2 rounded-md text-[12px] font-medium text-fg-muted max-w-[160px] glass-subtle", className)}>
      {p.icon ? <span className="text-[12px] leading-none">{p.icon}</span> : <span className="w-2 h-2 rounded-full shrink-0" style={{ background: p.color }} />}
      <span className="truncate">{p.name}</span>
    </span>
  );
}

/** Label-Farben des Servers (wird von useTasksData gefüllt; Fallback: Farbe aus dem Namen). */
const labelColors = new Map<string, string>();
export const setLabelColors = (list: LabelInfo[]) => { labelColors.clear(); for (const l of list) if (l.color) labelColors.set(l.label, l.color); };
export const labelColor = (label: string) => {
  const c = labelColors.get(label);
  if (c) return c;
  let h = 0; for (const ch of label) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PROJECT_COLORS[h % 8];
};

export function LabelChip({ label, onRemove }: { label: string; onRemove?: () => void }) {
  const color = labelColor(label);
  return (
    <span className="inline-flex items-center gap-1 h-[22px] px-1.5 rounded-md text-[11.5px] font-medium text-fg border whitespace-nowrap"
      style={{ borderColor: `color-mix(in oklab, ${color} 45%, transparent)`, background: `color-mix(in oklab, ${color} 13%, transparent)` }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />{label}
      {onRemove && <button onClick={onRemove} className="text-fg-muted hover:text-fg-strong ml-0.5" aria-label={`Label ${label} entfernen`}>×</button>}
    </span>
  );
}

export function MemberAvatar({ members, id, size = 22 }: { members: any[]; id: string | null; size?: number }) {
  if (!id) return (
    <span className="rounded-full border border-dashed border-[color-mix(in_oklab,var(--fg-muted)_55%,transparent)] shrink-0 inline-block" style={{ width: size, height: size }} title={tr("tasksshared.nicht_zugewiesen")} />
  );
  const m = members.find((x) => x.id === id);
  return <span title={m?.nick ?? m?.display_name ?? tr("callcalls.unbekannt")} className="inline-flex"><Avatar user={m ?? { display_name: "?" }} size={size} /></span>;
}
export const memberName = (members: any[], id: string | null) => {
  if (!id) return "Niemand";
  const m = members.find((x) => x.id === id);
  return m?.nick ?? m?.display_name ?? m?.username ?? "Unbekannt";
};

// ------------------------------------------------------------------ Popover-Menü
export type MenuItem = { value: string; label: ReactNode; icon?: ReactNode; hint?: ReactNode; keywords?: string };

/** Auswahl-Popover mit Suche und Tastatur (↑/↓/Enter). Wird per Portal positioniert. */
export function Picker({ trigger, items, value, onSelect, search = true, width = 240, placeholder = "Suchen …", align = "left", multi, footer, block }: {
  trigger: (open: boolean) => ReactNode; items: MenuItem[]; value?: string | string[] | null; onSelect: (v: string) => void;
  search?: boolean; width?: number; placeholder?: string; align?: "left" | "right"; multi?: boolean; footer?: ReactNode; block?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const filtered = items.filter((i) => !q || `${typeof i.label === "string" ? i.label : ""} ${i.keywords ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const selected = (v: string) => Array.isArray(value) ? value.includes(v) : value === v;

  useLayoutEffect(() => {
    if (!open || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const up = r.bottom + 320 > window.innerHeight && r.top > 320;
    const left = align === "right" ? Math.max(8, r.right - width) : Math.min(r.left, window.innerWidth - width - 8);
    setPos({ top: up ? r.top - 6 : r.bottom + 6, left, up });
  }, [open, align, width]);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!pop.current?.contains(e.target as Node) && !ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    document.addEventListener("mousedown", h); window.addEventListener("keydown", k, true);
    return () => { document.removeEventListener("mousedown", h); window.removeEventListener("keydown", k, true); };
  }, [open]);
  useEffect(() => { if (open) { setQ(""); setHi(0); } }, [open]);

  const choose = (v: string) => { onSelect(v); if (!multi) setOpen(false); };
  return (
    <>
      <span ref={ref} className={block ? "flex w-full min-w-0" : "inline-flex min-w-0"} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}>{trigger(open)}</span>
      {createPortal(
        <AnimatePresence>
          {open && pos && (
            <motion.div ref={pop} role="listbox" className="fixed z-[70] glass-strong rounded-xl p-1 shadow-2"
              style={{ top: pos.up ? undefined : pos.top, bottom: pos.up ? window.innerHeight - pos.top : undefined, left: pos.left, width, transformOrigin: pos.up ? "bottom left" : "top left" }}
              initial={{ opacity: 0, scale: 0.95, y: pos.up ? 4 : -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, transition: tween(DUR.instant) }} transition={springSnappy}
              onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
              {search && (
                <div className="relative mb-1">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle" />
                  <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setHi(0); }} placeholder={placeholder}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, filtered.length - 1)); }
                      if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
                      if (e.key === "Enter" && filtered[hi]) { e.preventDefault(); choose(filtered[hi].value); }
                    }}
                    className="w-full h-8 pl-8 pr-2 rounded-lg bg-transparent text-[13px] text-fg-strong outline-none placeholder:text-fg-subtle border-b border-[var(--separator)] rounded-b-none" />
                </div>
              )}
              <div className="max-h-[280px] overflow-y-auto">
                {filtered.map((i, idx) => (
                  <button key={i.value} role="option" aria-selected={selected(i.value)} onMouseEnter={() => setHi(idx)} onClick={() => choose(i.value)}
                    className={cx("w-full flex items-center gap-2.5 h-8 px-2 rounded-lg text-[13px] text-left", idx === hi ? "bg-bg-hover text-fg-strong" : "text-fg")}>
                    {i.icon && <span className="w-4 flex items-center justify-center shrink-0">{i.icon}</span>}
                    <span className="flex-1 truncate">{i.label}</span>
                    {i.hint && <span className="text-[11.5px] text-fg-muted tabular-nums">{i.hint}</span>}
                    {selected(i.value) && <Check size={14} className="text-brand shrink-0" />}
                  </button>
                ))}
                {!filtered.length && <div className="px-2 py-3 text-[12.5px] text-fg-muted text-center">{tr("chatChatPanel.keine_treffer")}</div>}
              </div>
              {footer && <div className="border-t border-[var(--separator)] mt-1 pt-1" onClick={(e) => { if ((e.target as HTMLElement).closest("button")) setOpen(false); }}>{footer}</div>}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}

export const statusItems = (): MenuItem[] => STATUS_ORDER.map((s) => ({ value: s, label: STATUS_META[s].label, icon: <StatusIcon status={s} size={14} /> }));
export const priorityItems = (): MenuItem[] => PRIORITIES.map((p) => ({ value: String(p.value), label: p.label, icon: <PriorityIcon priority={p.value} size={14} /> }));
export const memberItems = (members: any[], meId?: string): MenuItem[] => [
  { value: "", label: tr("socialEditor.niemand"), icon: <MemberAvatar members={members} id={null} size={16} /> },
  ...[...members].sort((a, b) => (a.id === meId ? -1 : b.id === meId ? 1 : (a.is_bot ? 1 : 0) - (b.is_bot ? 1 : 0))).map((m) => ({
    value: m.id, label: (m.nick ?? m.display_name ?? m.username) + (m.id === meId ? " (ich)" : ""), keywords: m.username, icon: <Avatar user={m} size={16} />,
  })),
];

// ------------------------------------------------------------------ Daten
/** Lädt bei „hub:update“ (Modul tasks) entprellt neu. */
export function useHubUpdates(guildId: string, modules: string[] | null, fn: () => void) {
  const ref = useRef(fn); ref.current = fn;
  useEffect(() => {
    const s = getSocket();
    let t: any;
    const h = (e: any) => {
      if (e?.guildId !== guildId || (modules && !modules.includes(e.module))) return;
      clearTimeout(t); t = setTimeout(() => ref.current(), 150);
    };
    s.on("hub:update", h);
    return () => { s.off("hub:update", h); clearTimeout(t); };
  }, [guildId, modules?.join(",")]);
}

export function useTasksData(guildId: string) {
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [labels, setLabels] = useState<LabelInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const [t, p, l] = await Promise.all([
        api<Task[]>(`/guilds/${guildId}/tasks?parent=any`), api<Project[]>(`/guilds/${guildId}/projects?archived=1`),
        api<LabelInfo[]>(`/guilds/${guildId}/tasks/labels`).catch(() => [] as LabelInfo[]),
      ]);
      setLabelColors(l);
      setTasks(t); setProjects(p); setLabels(l); setError(null);
    } catch (e: any) { setError(e.message); setTasks((x) => x ?? []); }
  }, [guildId]);
  useEffect(() => { setTasks(null); load(); }, [load]);
  useHubUpdates(guildId, ["tasks"], load);
  return { tasks, setTasks, projects, setProjects, labels, load, error };
}
