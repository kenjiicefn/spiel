// Reiter „Meilensteine“: Zeitleiste (Punkte nach Datum), Liste mit Status, verknüpften Aufgaben und Fortschritt.
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, CheckCircle2, Circle, Flag, Link2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { t, fmtNumber } from "../../i18n";
import { api } from "../../api";
import { Badge, Button, IconButton, Input, Modal, Select, Spinner, Textarea, confirmDialog, toast } from "../../components/ui";
import { HubEmpty, rise } from "../tasks/hubkit";
import { playUi } from "../../design/sounds";
import { COLOR, day, fmtDay, type Goal, type Milestone, type MsTask } from "./shared";
import { Progress } from "./GoalsTab";

const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");
const STATE_LABEL = { done: () => t("goals.ms_done"), overdue: () => t("goals.ms_overdue"), soon: () => t("goals.ms_soon"), later: () => t("goals.ms_later") } as const;
const STATE_TONE = { done: "ok", overdue: "danger", soon: "warn", later: "neutral" } as const;
const TASK_DONE = new Set(["done"]);

/** Punkt in der Zeitleiste: Form trägt den Zustand (gefüllt+Haken = erledigt, Ausrufezeichen = überfällig, Ring = offen), nicht nur die Farbe. */
function Dot({ m }: { m: Milestone }) {
  const base = "w-[22px] h-[22px] rounded-full flex items-center justify-center border-2 bg-[var(--bg-2)]";
  if (m.state === "done") return <span className={base} style={{ borderColor: "var(--ok)", background: "var(--ok)", color: "#fff" }}><Check size={12} strokeWidth={3} /></span>;
  if (m.state === "overdue") return <span className={base} style={{ borderColor: "var(--danger)", color: "var(--danger)" }}><span className="text-[12px] font-bold leading-none">!</span></span>;
  if (m.status === "in_progress") return <span className={base} style={{ borderColor: "var(--brand)" }}><span className="w-2 h-2 rounded-full" style={{ background: "var(--brand)" }} /></span>;
  return <span className={base} style={{ borderColor: "var(--fg-muted)" }} />;
}

function Strip({ items, onPick }: { items: Milestone[]; onPick: (m: Milestone) => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const all = [...items.map((m) => m.due_date), today].sort();
  const a = day(all[0]).getTime() - 7 * 864e5, b = day(all[all.length - 1]).getTime() + 7 * 864e5;
  const pos = (d: string) => `${((day(d).getTime() - a) / (b - a)) * 100}%`;
  const n = items.length;
  return (
    <div className="surface px-5 pt-6 pb-4 overflow-x-auto" aria-label={t("goals.timeline")}>
      <div className="relative h-[54px]" style={{ minWidth: Math.max(520, n * 70) }}>
        <div className="absolute left-0 right-0 top-[11px] h-[2px] rounded-full" style={{ background: "color-mix(in oklab, var(--fg-muted) 30%, transparent)" }} />
        <div className="absolute top-0 bottom-0 w-px" style={{ left: pos(today), background: "var(--brand)" }} aria-hidden>
          <span className="absolute -top-0.5 left-1 text-[10.5px] font-semibold text-brand whitespace-nowrap translate-y-[26px]">{t("goals.today")}</span>
        </div>
        {items.map((m) => (
          <button key={m.id} type="button" onClick={() => onPick(m)} title={`${m.title} · ${fmtDay(m.due_date)}`} aria-label={`${m.title}, ${fmtDay(m.due_date)}, ${STATE_LABEL[m.state]()}`}
            className="absolute -translate-x-1/2 rounded-full press focus-visible:outline-2 focus-visible:outline-offset-2 max-md:p-2 max-md:-m-2" style={{ left: pos(m.due_date), top: 0 }} data-ms-dot={m.id}><Dot m={m} /></button>
        ))}
      </div>
      <div className="flex items-center gap-4 text-[11.5px] text-fg-subtle" aria-hidden>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2" style={{ borderColor: "var(--fg-muted)" }} />{t("goals.ms_open")}</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2 flex items-center justify-center" style={{ borderColor: "var(--brand)" }}><span className="w-1 h-1 rounded-full bg-brand" /></span>{t("goals.ms_progress")}</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full" style={{ background: "var(--ok)" }} />{t("goals.ms_done")}</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2 text-[8px] font-bold flex items-center justify-center" style={{ borderColor: "var(--danger)", color: "var(--danger)" }}>!</span>{t("goals.ms_overdue")}</span>
      </div>
    </div>
  );
}

function TaskLine({ tk }: { tk: MsTask }) {
  const done = TASK_DONE.has(tk.status);
  return (
    <li className="flex items-center gap-2 text-[12.5px] min-w-0">
      {done ? <CheckCircle2 size={14} className="text-ok shrink-0" aria-label={t("goals.task_done")} /> : <Circle size={14} className="text-fg-subtle shrink-0" aria-label={t("goals.task_open")} />}
      <span className="text-fg-subtle tabular-nums shrink-0">{tk.key}</span>
      <span className={cx("truncate", done && "line-through text-fg-subtle")}>{tk.title}</span>
      {tk.assignee_name && <span className="ml-auto text-fg-subtle shrink-0 max-sm:hidden">{tk.assignee_name}</span>}
    </li>
  );
}

function MsCard({ m, i, canWrite, onEdit, onToggle, onDelete }: { m: Milestone; i: number; canWrite: boolean; onEdit: () => void; onToggle: () => void; onDelete: () => void }) {
  const total = m.tasks.length;
  return (
    <li id={`ms-${m.id}`} className={cx("surface p-4 min-w-0 flex gap-3", rise(i).className)} style={rise(i).style} data-milestone={m.id}>
      <button type="button" onClick={onToggle} disabled={!canWrite} aria-pressed={m.status === "done"} aria-label={m.status === "done" ? t("goals.ms_reopen", { title: m.title }) : t("goals.ms_complete", { title: m.title })}
        className="mt-0.5 shrink-0 rounded-full max-md:p-2.5 max-md:-m-2.5 disabled:opacity-60"><Dot m={m} /></button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className={cx("text-[14.5px] font-semibold tracking-tight", m.status === "done" ? "text-fg-muted line-through decoration-1" : "text-fg-strong")}>{m.title}</h3>
          <Badge tone={STATE_TONE[m.state]}>{m.state === "overdue" && <AlertTriangle size={11} aria-hidden />}{STATE_LABEL[m.state]()}</Badge>
          {m.status === "in_progress" && m.state !== "done" && <Badge tone="info">{t("goals.ms_progress")}</Badge>}
        </div>
        <div className="mt-0.5 text-[12.5px] text-fg-muted flex flex-wrap items-center gap-x-3">
          <span className="tabular-nums">{fmtDay(m.due_date, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}</span>
          {m.goal_title && <span className="inline-flex items-center gap-1"><Flag size={12} aria-hidden />{m.goal_title}</span>}
        </div>
        {m.description && <p className="mt-1.5 text-[12.5px] text-fg-muted whitespace-pre-wrap">{m.description}</p>}
        {total > 0 && (
          <div className="mt-3">
            <div className="flex items-center gap-2 text-[12px] text-fg-muted mb-1.5"><Link2 size={12} aria-hidden />{t("goals.tasks_progress", { done: m.tasks_done, total })}</div>
            <Progress value={total ? m.tasks_done / total : 0} label={t("goals.tasks_progress", { done: m.tasks_done, total })} h={5} />
            <ul className="mt-2.5 space-y-1.5">{m.tasks.map((tk) => <TaskLine key={tk.id} tk={tk} />)}</ul>
          </div>
        )}
      </div>
      {canWrite && <div className="flex flex-col sm:flex-row items-start gap-0.5 shrink-0"><IconButton label={t("goals.ms_edit")} onClick={onEdit}><Pencil size={15} /></IconButton><IconButton label={t("goals.ms_delete")} tone="danger" onClick={onDelete}><Trash2 size={15} /></IconButton></div>}
    </li>
  );
}

export function MilestoneDialog({ gid, ms, goals, onClose, onSaved }: { gid: string; ms: Milestone | null; goals: Goal[]; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(ms?.title ?? "");
  const [description, setDescription] = useState(ms?.description ?? "");
  const [due, setDue] = useState(ms?.due_date ?? new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10));
  const [status, setStatus] = useState<Milestone["status"]>(ms?.status ?? "open");
  const [goalId, setGoalId] = useState(ms?.goal_id ?? "");
  const [tasks, setTasks] = useState<MsTask[]>(ms?.tasks ?? []);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<MsTask[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const my = ++seq.current;
    setFound(null);
    const h = setTimeout(async () => {
      try {
        const r = await api<any[]>(`/guilds/${gid}/tasks?limit=12&status=open${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`);
        if (my === seq.current) setFound(r.map((x) => ({ id: x.id, key: x.key, title: x.title, status: x.status, due_date: x.due_date, assignee_name: null })));
      } catch { if (my === seq.current) setFound([]); }
    }, q ? 250 : 0);
    return () => clearTimeout(h);
  }, [q, gid]);

  const save = async () => {
    setTried(true);
    if (!title.trim() || !due) return;
    setBusy(true);
    try {
      const body = { title: title.trim(), description: description.trim(), due_date: due, status, goal_id: goalId || null, task_ids: tasks.map((x) => x.id) };
      if (ms) await api(`/guilds/${gid}/goals/milestones/${ms.id}`, { method: "PATCH", body }); else await api(`/guilds/${gid}/goals/milestones`, { body });
      playUi("success"); toast(ms ? t("goals.ms_saved") : t("goals.ms_created")); onSaved(); onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const addable = (found ?? []).filter((x) => !tasks.some((y) => y.id === x.id));
  return (
    <Modal title={ms ? t("goals.ms_edit") : t("goals.ms_new")} size="md" onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("goals.cancel")}</Button><Button loading={busy} onClick={save}>{ms ? t("goals.save") : t("goals.ms_create")}</Button></>}>
      <div data-testid="milestone-dialog">
        <Input autoFocus label={t("goals.title")} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} placeholder={t("goals.ms_title_ph")} error={tried && !title.trim() ? t("goals.err_title") : undefined} />
        <div className="grid sm:grid-cols-2 gap-x-3">
          <Input label={t("goals.ms_due")} type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          <Select label={t("goals.status")} value={status} onChange={(e: any) => setStatus(e.target.value)}>
            <option value="open">{t("goals.ms_open")}</option><option value="in_progress">{t("goals.ms_progress")}</option><option value="done">{t("goals.ms_done")}</option>
          </Select>
        </div>
        <Select label={t("goals.ms_goal")} value={goalId} onChange={(e: any) => setGoalId(e.target.value)}>
          <option value="">{t("goals.ms_no_goal")}</option>
          {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
        </Select>
        <Textarea label={t("goals.description")} value={description} onChange={(e: any) => setDescription(e.target.value)} rows={2} maxLength={4000} />

        <div className="text-[12.5px] font-medium text-fg-muted mb-1.5">{t("goals.ms_tasks")}</div>
        {tasks.length > 0 && <ul className="flex flex-wrap gap-1.5 mb-2" aria-label={t("goals.ms_tasks")}>
          {tasks.map((x) => <li key={x.id} className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-full bg-bg-3 text-[12px] max-w-full"><span className="text-fg-subtle tabular-nums">{x.key}</span><span className="truncate max-w-[160px]">{x.title}</span>
            <button type="button" aria-label={t("goals.ms_task_remove", { title: x.title })} className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-bg-hover" onClick={() => setTasks((l) => l.filter((y) => y.id !== x.id))}><X size={12} /></button></li>)}
        </ul>}
        <Input icon={<Search size={14} />} aria-label={t("goals.ms_task_search")} placeholder={t("goals.ms_task_search")} value={q} onChange={(e) => setQ(e.target.value)} wrapClassName="!mb-1" />
        <div className="rounded-xl border border-[var(--separator)] max-h-[180px] overflow-y-auto" data-testid="milestone-task-results">
          {found == null ? <div className="p-3 flex justify-center"><Spinner /></div> : addable.length === 0 ? <div className="p-3 text-[12.5px] text-fg-subtle">{t("goals.ms_task_none")}</div> : addable.map((x) => (
            <button key={x.id} type="button" onClick={() => setTasks((l) => [...l, x])} className="w-full text-left px-3 min-h-9 max-md:min-h-11 flex items-center gap-2 text-[13px] hover:bg-bg-hover border-b last:border-0 border-[var(--separator)]">
              <Plus size={13} className="text-fg-subtle shrink-0" aria-hidden /><span className="text-fg-subtle tabular-nums shrink-0">{x.key}</span><span className="truncate">{x.title}</span>
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}

export default function MilestonesTab({ gid, milestones, canWrite, onNew, onEdit, reload }: { gid: string; milestones: Milestone[] | null; canWrite: boolean; onNew: () => void; onEdit: (m: Milestone) => void; reload: () => void }) {
  const [show, setShow] = useState<"open" | "all">("open");
  const list = useMemo(() => (milestones ?? []).filter((m) => show === "all" || m.status !== "done"), [milestones, show]);
  const doneCount = (milestones ?? []).filter((m) => m.status === "done").length;
  const toggle = async (m: Milestone) => {
    try { await api(`/guilds/${gid}/goals/milestones/${m.id}`, { method: "PATCH", body: { status: m.status === "done" ? "open" : "done" } }); if (m.status !== "done") playUi("complete"); reload(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const remove = async (m: Milestone) => {
    if (!(await confirmDialog({ title: t("goals.ms_delete_title"), text: t("goals.ms_delete_text", { title: m.title }), danger: true, confirm: t("goals.delete") }))) return;
    try { await api(`/guilds/${gid}/goals/milestones/${m.id}`, { method: "DELETE" }); toast(t("goals.deleted")); reload(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const pick = (m: Milestone) => { const el = document.getElementById(`ms-${m.id}`); if (el) { setShow("all"); el.scrollIntoView({ block: "center", behavior: "smooth" }); el.classList.add("ring-2", "ring-[var(--brand)]"); setTimeout(() => el.classList.remove("ring-2", "ring-[var(--brand)]"), 1400); } };

  if (milestones && milestones.length === 0) return <HubEmpty icon={<Flag size={30} />} color={COLOR} title={t("goals.ms_empty_title")} text={t("goals.ms_empty_text")} actions={canWrite ? <Button icon={<Plus size={15} />} onClick={onNew}>{t("goals.ms_first")}</Button> : undefined} />;
  if (!milestones) return <div className="surface h-[180px] skeleton" aria-busy="true" />;
  const sorted = [...milestones].sort((a, b) => a.due_date.localeCompare(b.due_date));
  return (
    <>
      <Strip items={sorted} onPick={pick} />
      <div className="flex items-center gap-2 text-[12.5px] text-fg-muted">
        <button type="button" className={cx("underline-offset-2 hover:underline", show === "open" && "text-fg-strong font-medium")} onClick={() => setShow("open")} aria-pressed={show === "open"}>{t("goals.ms_show_open")}</button>·
        <button type="button" className={cx("underline-offset-2 hover:underline", show === "all" && "text-fg-strong font-medium")} onClick={() => setShow("all")} aria-pressed={show === "all"}>{t("goals.ms_show_all", { count: fmtNumber(milestones.length) })}</button>
        {doneCount > 0 && show === "open" && <span className="text-fg-subtle">({t("goals.ms_hidden_done", { count: doneCount })})</span>}
      </div>
      {list.length === 0 ? <div className="text-[13px] text-fg-muted text-center py-8">{t("goals.ms_all_done")}</div> : (
        <ol className="grid gap-3 lg:grid-cols-2 items-start" aria-label={t("goals.milestones")}>
          {list.map((m, i) => <MsCard key={m.id} m={m} i={i} canWrite={canWrite} onEdit={() => onEdit(m)} onToggle={() => toggle(m)} onDelete={() => remove(m)} />)}
        </ol>
      )}
    </>
  );
}
