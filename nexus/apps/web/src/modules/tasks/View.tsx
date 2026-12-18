// Modul „Aufgaben“: Liste & Board mit Projekten, Filtern, Schnell-Anlegen, Drag & Drop und Detail-Schublade.
import { t as tr } from "../../i18n";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import {
  CheckSquare, CalendarClock, AlertTriangle, CircleCheck, ChevronDown, ChevronRight, CornerDownLeft, FolderKanban, LayoutList, Columns3, Plus, Search, Settings2, Tag, User2, X, MessageSquare, GitBranch, Flag,
  CalendarRange, Repeat, Lock, Clock, MoreHorizontal, Bookmark, FileUp, LayoutTemplate, Workflow, Trash2, CalendarDays,
} from "lucide-react";
import { api } from "../../api";
import { useStore } from "../../store";
import { Button, Segmented, Kbd, toast, IconButton, PageHeader, Stat, StatGrid, useIsMobile, confirmDialog, Modal, Input } from "../../components/ui";
import { HubEmpty, SkelRows, CountUp, rise } from "./hubkit";
import { motion, AnimatePresence, spring, springSoft, Collapse } from "../../design/motion";
import { playUi } from "../../design/sounds";
import {
  type Task, type Project, type Status, type SavedView, type ViewFilter, STATUS_ORDER, BOARD_STATUSES, STATUS_META, StatusIcon, PriorityIcon, DueChip, CheckCircle, LabelChip, MemberAvatar,
  ProjectBadge, Picker, today, addDays, statusItems, priorityItems, memberItems, memberName, cx, useTasksData, isOpen, fmtMinutes, describeRecurrence, useHubUpdates,
} from "./shared";
import TaskSheet from "./TaskSheet";
import { AssistMenu } from "../assist/AssistMenu";
import ProjectsModal, { ProgressBar } from "./Projects";
import Timeline from "./Timeline";
import BulkBar, { type BulkPatch } from "./BulkBar";
import { LabelsModal, TemplatesModal, RulesModal, CsvModal } from "./Extras";
import { MOBILE_HEADER } from "../crm/shared";
import { useDeepLink } from "../../deeplink";

type View = "list" | "board" | "timeline";
const COLOR = "#30d158";

function positionBetween(b: number | null | undefined, a: number | null | undefined) {
  if (b == null && a == null) return 0;
  if (b == null) return (a as number) - 1024;
  if (a == null) return b + 1024;
  return (b + a) / 2;
}

const DUE_OPTS = [{ value: "overdue", label: tr("insights.ueberfaellig") }, { value: "today", label: tr("designMobileNav.heute") }, { value: "week", label: tr("calendarTimeView.diese_woche") }, { value: "none", label: tr("tasksTimeline.ohne_datum") }];
const sameFilter = (a: ViewFilter, b: ViewFilter) => (["project", "assignee", "priority", "label", "q", "due", "mode"] as const).every((k) => (a[k] ?? "") === (b[k] ?? "")) && !!a.blocked === !!b.blocked;

export default function TasksView({ guild }: { guild: any }) {
  const gid = guild.id;
  const mobile = useIsMobile();
  const members = useStore((s) => s.members[gid]) ?? [];
  const me = useStore((s) => s.me);
  const { tasks, setTasks, projects, labels, load } = useTasksData(gid);
  const ls = (k: string, d: string) => localStorage.getItem(`nexus.tasks.${gid}.${k}`) ?? d;
  const [view, setView] = useState<View>(() => ls("view", "list") as View);
  const [project, setProject] = useState<string>(() => ls("project", "all"));
  const [assignee, setAssignee] = useState<string>("all");
  const [priority, setPriority] = useState<string>("all");
  const [label, setLabel] = useState<string>("all");
  const [due, setDue] = useState<string>("all");
  const [blocked, setBlocked] = useState(false);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  useDeepLink({ hub: "tasks" }, (d) => { if (d.kind === "task") setOpen(d.id); }); // Treffer/Benachrichtigung → Aufgabe öffnen
  const [modal, setModal] = useState<null | "projects" | "newProject" | "labels" | "templates" | "rules" | "csv" | "saveView">(null);
  const [quick, setQuick] = useState("");
  const [quickStatus, setQuickStatus] = useState<Status>("todo");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({ done: true, canceled: true });
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [cursor, setCursor] = useState<string | null>(null);
  const [views, setViews] = useState<SavedView[]>([]);
  const [viewName, setViewName] = useState("");
  const quickRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => { localStorage.setItem(`nexus.tasks.${gid}.view`, view); }, [view, gid]);
  useEffect(() => { localStorage.setItem(`nexus.tasks.${gid}.project`, project); }, [project, gid]);
  useEffect(() => { if (project !== "all" && project !== "none" && projects.length && !projects.some((p) => p.id === project)) setProject("all"); }, [projects, project]);
  const loadViews = () => api<SavedView[]>(`/guilds/${gid}/tasks/views`).then(setViews).catch(() => {});
  useEffect(() => { loadViews(); }, [gid]);

  const projMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const filtered = useMemo(() => {
    if (!tasks) return [];
    const ql = q.trim().toLowerCase();
    const td = today(), weekEnd = addDays(td, 7);
    return tasks.filter((t) =>
      (project === "all" || (project === "none" ? !t.project_id : t.project_id === project)) &&
      (assignee === "all" || (assignee === "me" ? t.assignee_id === me?.id : assignee === "none" ? !t.assignee_id : t.assignee_id === assignee)) &&
      (priority === "all" || String(t.priority) === priority) &&
      (label === "all" || t.labels.includes(label)) &&
      (due === "all" || (due === "none" ? !t.due_date : !!t.due_date && isOpen(t.status) && (due === "overdue" ? t.due_date < td : due === "today" ? t.due_date === td : t.due_date >= td && t.due_date <= weekEnd))) &&
      (!blocked || (t.open_blockers > 0 && isOpen(t.status))) &&
      (!ql || t.title.toLowerCase().includes(ql) || t.key.toLowerCase() === ql || t.key.toLowerCase().includes(ql) || t.description.toLowerCase().includes(ql)),
    ).sort((a, b) => a.position - b.position || b.number - a.number);
  }, [tasks, project, assignee, priority, label, due, blocked, q, me?.id]);
  // Baum: Wurzeln = ohne Eltern oder deren Eltern nicht im Filter; Kinder hängen unter ihrer Aufgabe
  const { roots, kids } = useMemo(() => {
    const ids = new Set(filtered.map((t) => t.id));
    const kids = new Map<string, Task[]>();
    const roots: Task[] = [];
    for (const t of filtered) {
      if (t.parent_id && ids.has(t.parent_id)) { const l = kids.get(t.parent_id) ?? []; l.push(t); kids.set(t.parent_id, l); } else roots.push(t);
    }
    return { roots, kids };
  }, [filtered]);
  const boardTasks = useMemo(() => roots.filter((t) => !t.parent_id), [roots]);
  const stats = useMemo(() => {
    const td = today();
    const wk = Date.now() - 7 * 86400000;
    let open = 0, dueToday = 0, overdue = 0, doneWeek = 0;
    for (const t of filtered) {
      if (t.parent_id) continue;
      if (isOpen(t.status)) { open++; if (t.due_date === td) dueToday++; else if (t.due_date && t.due_date < td) overdue++; }
      else if (t.status === "done" && t.completed_at && new Date(t.completed_at).getTime() >= wk) doneWeek++;
    }
    return { open, dueToday, overdue, doneWeek };
  }, [filtered]);
  const curProject = projMap.get(project);
  const hasFilter = assignee !== "all" || priority !== "all" || label !== "all" || due !== "all" || blocked || !!q;
  const filterNow: ViewFilter = { project, assignee, priority, label, q, due, blocked, mode: view };
  const activeView = views.find((v) => sameFilter({ project: "all", assignee: "all", priority: "all", label: "all", due: "all", q: "", ...v.filter }, filterNow));

  // Reihenfolge für die Tastatur (sichtbare Zeilen)
  const order = useMemo(() => {
    if (view === "board") return BOARD_STATUSES.flatMap((s) => boardTasks.filter((t) => t.status === s).map((t) => t.id));
    if (view === "timeline") return [...filtered].filter((t) => t.start_date || t.due_date).map((t) => t.id);
    const out: string[] = [];
    const walk = (t: Task) => { out.push(t.id); if (expanded[t.id]) (kids.get(t.id) ?? []).forEach(walk); };
    for (const s of STATUS_ORDER) if (!collapsed[s]) roots.filter((t) => t.status === s).forEach(walk);
    return out;
  }, [view, roots, kids, boardTasks, expanded, collapsed, filtered]);
  useEffect(() => { if (tasks) { setSel((s) => { const ids = new Set(tasks.map((t) => t.id)); const n = new Set([...s].filter((x) => ids.has(x))); return n.size === s.size ? s : n; }); } }, [tasks]);

  const patchLocal = (id: string, p: Partial<Task>) => setTasks((ts) => ts && ts.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const patch = async (t: Task, p: Partial<Task>) => {
    patchLocal(t.id, p);
    try { await api(`/guilds/${gid}/tasks/${t.id}`, { method: "PATCH", body: p }); if (p.status || p.recurrence !== undefined) load(); }
    catch (e: any) { toast(e.message, { kind: "error" }); load(); }
  };
  const toggleDone = (t: Task, done: boolean) => {
    // kurz warten, damit das Häkchen sichtbar animiert, bevor die Zeile in „Erledigt“ wandert
    setTimeout(() => patch(t, { status: done ? "done" : "todo", completed_at: done ? new Date().toISOString() : null }), done ? 380 : 0);
    if (done && t.recurrence) setTimeout(() => toast(tr("tasksView.naechste_wiederholung_angelegt_v", { v: describeRecurrence(t.recurrence) }), { kind: "info" }), 700);
  };
  const create = async () => {
    const title = quick.trim();
    if (!title) return;
    setQuick("");
    const body: any = { title, status: quickStatus };
    if (project !== "all" && project !== "none") body.project_id = project;
    if (assignee === "me") body.assignee_id = me?.id; else if (assignee !== "all" && assignee !== "none") body.assignee_id = assignee;
    if (priority !== "all") body.priority = Number(priority);
    if (label !== "all") body.labels = [label];
    try {
      const t = await api<Task>(`/guilds/${gid}/tasks`, { body });
      setTasks((ts) => (ts && !ts.some((x) => x.id === t.id) ? [t, ...ts] : ts));
      playUi("success");
      if (view === "list") setCollapsed((c) => ({ ...c, [t.status]: false }));
    } catch (e: any) { toast(e.message, { kind: "error" }); setQuick(title); }
  };
  const startQuick = (s: Status) => { setQuickStatus(s); quickRef.current?.focus(); };

  // Auswahl & Sammelbearbeitung
  const toggleSel = (id: string, on?: boolean) => setSel((s) => { const n = new Set(s); (on ?? !n.has(id)) ? n.add(id) : n.delete(id); return n; });
  const clearSel = () => setSel(new Set());
  const bulk = async (p: BulkPatch) => {
    const ids = [...sel];
    try {
      const r = await api<{ updated: number; errors: string[] }>(`/guilds/${gid}/tasks/bulk`, { body: { ids, patch: p } });
      toast(r.errors.length ? tr("tasksView.updated_geaendert_length_fehlgeschlagen", { updated: r.updated, length: r.errors.length }) : tr("tasksView.updated_v_geaendert", { updated: r.updated, v: r.updated === 1 ? tr("calendarEventDialog.aufgabe") : tr("crmDetail.aufgaben") }), { kind: r.errors.length ? "warn" : "success" });
      playUi("success"); load();
    } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const bulkDelete = async () => {
    const n = sel.size;
    if (!(await confirmDialog({ title: tr("tasksView.n_v_loeschen", { n, v: n === 1 ? tr("calendarEventDialog.aufgabe") : tr("crmDetail.aufgaben") }), text: tr("tasksView.sie_werden_mit_unteraufgaben_und"), confirm: tr("chatChatPanel.loeschen"), danger: true }))) return;
    try { await api(`/guilds/${gid}/tasks/bulk`, { body: { ids: [...sel], delete: true } }); toast(tr("tasksView.n_geloescht", { n }), { kind: "info" }); clearSel(); load(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };

  // Ansichten
  const applyFilter = (f: ViewFilter) => {
    setProject(f.project ?? "all"); setAssignee(f.assignee ?? "all"); setPriority(f.priority ?? "all"); setLabel(f.label ?? "all"); setDue(f.due ?? "all"); setBlocked(!!f.blocked); setQ(f.q ?? "");
    if (f.mode === "list" || f.mode === "board" || f.mode === "timeline") setView(f.mode);
  };
  const BUILTIN: { id: string; name: string; filter: ViewFilter }[] = [
    { id: "b:mine", name: tr("tasksView.meine_aufgaben"), filter: { assignee: "me" } },
    { id: "b:overdue", name: tr("insights.ueberfaellig"), filter: { due: "overdue" } },
    { id: "b:week", name: tr("tasksView.diese_woche_faellig"), filter: { due: "week" } },
    { id: "b:unassigned", name: tr("tasksView.ohne_zuweisung"), filter: { assignee: "none" } },
    { id: "b:blocked", name: tr("userSettings.blockiert"), filter: { blocked: true } },
  ];
  const saveView = async () => {
    const name = viewName.trim();
    if (!name) return;
    try {
      const v = await api<SavedView>(`/guilds/${gid}/tasks/views`, { body: { name, filter: { ...filterNow, mode: view } } });
      setViews((l) => [...l, v]); setModal(null); setViewName(""); toast(`Ansicht „${name}“ gespeichert`, { kind: "success" });
    } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const deleteView = async (v: SavedView) => {
    await api(`/guilds/${gid}/tasks/views/${v.id}`, { method: "DELETE" }).catch((e) => toast(e.message, { kind: "error" }));
    setViews((l) => l.filter((x) => x.id !== v.id)); toast(tr("tasksView.ansicht_name_geloescht", { name: v.name }), { kind: "info" });
  };

  // Tastatur: C = neue Aufgabe, X = auswählen, ↑/↓ (J/K) = bewegen, Enter = öffnen, / = Suche, Esc = Auswahl aufheben
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || open || modal || el.closest("input, textarea, select, [contenteditable=true]") || document.querySelector("[role=dialog]")) return;
      const k = e.key;
      if (k === "c" || k === "C") { e.preventDefault(); quickRef.current?.focus(); }
      else if (k === "/") { e.preventDefault(); searchRef.current?.focus(); }
      else if (k === "ArrowDown" || k === "j" || k === "ArrowUp" || k === "k") {
        if (!order.length) return;
        e.preventDefault();
        const i = cursor ? order.indexOf(cursor) : -1;
        const n = k === "ArrowDown" || k === "j" ? Math.min(order.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1);
        setCursor(order[n]);
      }
      else if ((k === "ArrowRight" || k === "ArrowLeft") && cursor && view === "list") {
        const t = filtered.find((x) => x.id === cursor);
        if (t && kids.has(t.id)) { e.preventDefault(); setExpanded((x) => ({ ...x, [t.id]: k === "ArrowRight" })); }
      }
      else if ((k === "x" || k === "X") && cursor) { e.preventDefault(); toggleSel(cursor); }
      else if (k === "Enter" && cursor) { e.preventDefault(); setOpen(cursor); }
      else if (k === "Escape") { if (sel.size) { e.preventDefault(); clearSel(); } else if (cursor) setCursor(null); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, modal, order, cursor, sel, view, filtered, kids]);
  useEffect(() => { if (cursor) document.querySelector(`[data-id="${cursor}"]`)?.scrollIntoView({ block: "nearest" }); }, [cursor]);

  const projectItems = [
    { value: "all", label: tr("tasksExtras.alle_projekte"), icon: <CheckSquare size={14} className="text-fg-muted" />, hint: tasks?.filter((t) => isOpen(t.status) && !t.parent_id).length },
    ...projects.filter((p) => p.status === "active").map((p) => ({ value: p.id, label: p.name, icon: p.icon ? <span>{p.icon}</span> : <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} />, hint: p.open_count })),
    { value: "none", label: tr("calendarTimeView.ohne_projekt"), icon: <FolderKanban size={14} className="text-fg-subtle" /> },
  ];

  const picker = (
    <Picker items={projectItems} value={project} onSelect={setProject} placeholder={tr("tasksBulkBar.projekt_suchen")} width={260}
      footer={<>
        <button className="w-full flex items-center gap-2.5 h-10 md:h-8 px-2 rounded-lg text-[13px] text-fg hover:bg-bg-hover" onClick={() => setModal("newProject")}><Plus size={14} className="text-fg-muted" /> {tr("tasksProjects.neues_projekt")}</button>
        <button className="w-full flex items-center gap-2.5 h-10 md:h-8 px-2 rounded-lg text-[13px] text-fg hover:bg-bg-hover" onClick={() => setModal("projects")}><Settings2 size={14} className="text-fg-muted" /> {tr("tasksView.projekte_verwalten")}</button>
      </>}
      trigger={(o) => (
        <button className={cx("flex items-center gap-2 h-10 md:h-8 pl-2 pr-2 rounded-lg hover:bg-bg-hover text-[14px] font-medium text-fg-strong min-w-0", o && "bg-bg-hover")} aria-label={tr("tasksView.projekt_waehlen")}>
          {curProject ? <>{curProject.icon ? <span>{curProject.icon}</span> : <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: curProject.color }} />}<span className="truncate max-w-[220px]">{curProject.name}</span></>
            : <span className="truncate">{project === "none" ? tr("calendarTimeView.ohne_projekt") : tr("tasksExtras.alle_projekte")}</span>}
          <ChevronDown size={14} className="text-fg-subtle shrink-0" />
        </button>
      )} />
  );

  const moreMenu = (
    <Picker search={false} width={220} align="right" onSelect={(v) => setModal(v as any)}
      items={[
        { value: "templates", label: tr("crmView.vorlagen"), icon: <LayoutTemplate size={14} className="text-fg-muted" /> },
        { value: "rules", label: tr("tasksExtras.regeln"), icon: <Workflow size={14} className="text-fg-muted" /> },
        { value: "labels", label: tr("tasksView.labels_verwalten"), icon: <Tag size={14} className="text-fg-muted" /> },
        { value: "csv", label: tr("tasksExtras.import_export"), icon: <FileUp size={14} className="text-fg-muted" /> },
      ]}
      trigger={() => <IconButton label={tr("tasksView.mehr_optionen")} size="sm"><MoreHorizontal size={16} /></IconButton>} />
  );

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0">
      {/* Kopfzeile */}
      <PageHeader icon={CheckSquare} color={COLOR} className={MOBILE_HEADER}
        tabs={mobile ? <div className="px-4 flex items-center gap-2">{picker}</div> : undefined}
        title={<span className="inline-flex items-center gap-1 min-w-0">
          <span>{tr("crmDetail.aufgaben")}</span>
          {!mobile && <ChevronDown size={14} className="text-fg-subtle -rotate-90 mx-0.5" />}
          {!mobile && picker}
          {!mobile && curProject && (
            <span className="hidden lg:flex items-center gap-2 ml-2 w-[140px]" title={tr("tasksView.done_count_von_task_count", { done_count: curProject.done_count, task_count: curProject.task_count })}>
              <span className="flex-1"><ProgressBar p={curProject} height={5} /></span>
              <span className="text-[12px] text-fg-muted tabular-nums font-normal">{curProject.task_count ? Math.round((curProject.done_count / curProject.task_count) * 100) : 0}%</span>
            </span>
          )}
        </span>}
        actions={<>
          <Segmented<View> size="sm" value={view} onChange={setView} options={[
            { value: "list", label: <span className="inline-flex items-center gap-1.5" aria-label={tr("calendarView.liste")}><LayoutList size={13} /><span className="max-sm:hidden">{tr("calendarView.liste")}</span></span> },
            { value: "board", label: <span className="inline-flex items-center gap-1.5" aria-label="Board"><Columns3 size={13} /><span className="max-sm:hidden">Board</span></span> },
            { value: "timeline", label: <span className="inline-flex items-center gap-1.5" aria-label={tr("tasksView.zeitplan")}><CalendarRange size={13} /><span className="max-sm:hidden">{tr("tasksView.zeitplan")}</span></span> },
          ]} />
          <AssistMenu guildId={guild.id} compact={mobile} testId="assist-tasks" items={[{ action: "task.weekplan" }]} />
          {moreMenu}
          <Button size="sm" icon={<Plus size={14} />} onClick={() => startQuick(view === "board" ? "todo" : quickStatus)} sound={false}>{tr("calendarEventDialog.aufgabe")} <span className="opacity-70 ml-0.5 text-[11px] font-semibold max-md:hidden">C</span></Button>
        </>} />

      {/* Kennzahlen */}
      {tasks && tasks.length > 0 && view !== "timeline" && (
        <div className="px-4 md:px-5 pt-3 max-md:hidden">
          <StatGrid min={170}>
            <div {...rise(0)}><Stat className="h-full !p-3" icon={CheckSquare} color="#30d158" label={tr("insights.offen")} value={<CountUp value={stats.open} />} hint={tr("tasksView.in_diesem_filter")} /></div>
            <div {...rise(1)}><Stat className="h-full !p-3" icon={CalendarClock} color="#ff9f0a" label={tr("tasksView.heute_faellig")} value={<CountUp value={stats.dueToday} />} hint={stats.dueToday ? "heute dran" : tr("tasksView.nichts_fuer_heute")} /></div>
            <div {...rise(2)}><Stat className="h-full !p-3" icon={AlertTriangle} color="#ff453a" label={tr("insights.ueberfaellig")} value={<CountUp value={stats.overdue} />} hint={stats.overdue ? <span className="text-danger">{tr("tasksView.braucht_aufmerksamkeit")}</span> : tr("insights.alles_im_plan")} /></div>
            <div {...rise(3)}><Stat className="h-full !p-3" icon={CircleCheck} color="#0a84ff" label={tr("tasksView.diese_woche_erledigt")} value={<CountUp value={stats.doneWeek} />} hint={tr("tasksView.letzte_7_tage")} /></div>
          </StatGrid>
        </div>
      )}

      {/* Filter */}
      <div className="px-4 md:px-5 py-2.5 flex items-center gap-1.5 md:flex-wrap shrink-0 max-md:overflow-x-auto max-md:[scrollbar-width:none] max-md:[&>*]:shrink-0">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
          <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("tasksView.aufgaben_suchen")} aria-label={tr("tasksView.aufgaben_suchen")}
            onKeyDown={(e) => { if (e.key === "Escape") { setQ(""); (e.target as HTMLInputElement).blur(); } }}
            className="h-10 md:h-8 w-[200px] md:w-[220px] pl-8 pr-7 rounded-lg bg-bg-3 border border-[var(--separator)] text-[13px] text-fg-strong outline-none focus:ring-2 ring-brand/40 placeholder:text-fg-subtle" />
          {!q && <span className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-70"><Kbd>/</Kbd></span>}
        </div>
        <FilterChip icon={<User2 size={13} />} label={tr("tasksView.zugewiesen")} value={assignee === "all" ? null : assignee === "me" ? tr("tasksView.mir") : assignee === "none" ? tr("socialEditor.niemand") : memberName(members, assignee)} onClear={() => setAssignee("all")}>
          {(trigger) => <Picker items={[{ value: "me", label: tr("tasksView.mir") }, ...memberItems(members, me?.id).map((i) => (i.value === "" ? { ...i, value: "none" } : i))]} value={assignee} onSelect={setAssignee} trigger={trigger} placeholder={tr("tasksBulkBar.person_suchen")} />}
        </FilterChip>
        <FilterChip icon={<Flag size={13} />} label={tr("tasksBulkBar.prioritaet")} value={priority === "all" ? null : priorityItems().find((p) => p.value === priority)?.label as string} onClear={() => setPriority("all")}>
          {(trigger) => <Picker search={false} items={priorityItems()} value={priority} onSelect={setPriority} trigger={trigger} />}
        </FilterChip>
        <FilterChip icon={<Tag size={13} />} label="Label" value={label === "all" ? null : label} onClear={() => setLabel("all")}>
          {(trigger) => <Picker items={labels.map((l) => ({ value: l.label, label: l.label, icon: <span className="w-2 h-2 rounded-full" style={{ background: l.color ?? "var(--brand)" }} />, hint: l.count }))} value={label} onSelect={setLabel} trigger={trigger} placeholder={tr("tasksBulkBar.label_suchen")} />}
        </FilterChip>
        <FilterChip icon={<CalendarDays size={13} />} label={tr("crmDetail.faellig")} value={due === "all" ? null : DUE_OPTS.find((o) => o.value === due)?.label ?? null} onClear={() => setDue("all")}>
          {(trigger) => <Picker search={false} items={DUE_OPTS} value={due} onSelect={setDue} trigger={trigger} />}
        </FilterChip>
        {blocked && <FilterChip icon={<Lock size={13} />} label={tr("userSettings.blockiert")} value="ja" onClear={() => setBlocked(false)}>{(trigger) => trigger(false)}</FilterChip>}
        {hasFilter && <button className="h-10 md:h-8 px-2 text-[12.5px] text-fg-muted hover:text-fg-strong whitespace-nowrap" onClick={() => { setAssignee("all"); setPriority("all"); setLabel("all"); setDue("all"); setBlocked(false); setQ(""); }}>{tr("modals.zuruecksetzen")}</button>}
        <Picker width={250} align="left" placeholder={tr("tasksView.ansicht_suchen")} value={activeView?.id ?? null}
          items={[...BUILTIN.map((b) => ({ value: b.id, label: b.name, icon: <Bookmark size={13} className="text-fg-subtle" /> })), ...views.map((v) => ({ value: v.id, label: v.name, icon: <Bookmark size={13} className="text-brand" fill="currentColor" /> }))]}
          onSelect={(id) => { const b = BUILTIN.find((x) => x.id === id); const v = views.find((x) => x.id === id); applyFilter(b ? { ...b.filter } : v!.filter); }}
          footer={activeView
            ? <button className="w-full flex items-center gap-2.5 h-10 md:h-8 px-2 rounded-lg text-[13px] text-danger hover:bg-bg-hover" onClick={() => deleteView(activeView)}><Trash2 size={14} /> {tr("tasksView.name_loeschen", { name: activeView.name })}</button>
            : <button className="w-full flex items-center gap-2.5 h-10 md:h-8 px-2 rounded-lg text-[13px] text-fg hover:bg-bg-hover" onClick={() => setModal("saveView")}><Plus size={14} className="text-fg-muted" /> {tr("tasksView.aktuelle_ansicht_speichern")}</button>}
          trigger={() => (
            <button className={cx("inline-flex items-center gap-1.5 h-10 md:h-8 px-2.5 rounded-lg border text-[12.5px] whitespace-nowrap", activeView ? "border-brand/40 bg-brand/10 text-fg-strong" : "border-[var(--separator)] text-fg-muted hover:text-fg-strong hover:bg-bg-hover")} aria-label={tr("tasksView.ansichten")}>
              <Bookmark size={13} />{activeView ? activeView.name : tr("tasksView.ansichten")}
            </button>
          )} />
        <div className="flex-1" />
        {tasks && view !== "timeline" && <span className="text-[12px] text-fg-muted tabular-nums whitespace-nowrap max-md:hidden">{roots.filter((t) => isOpen(t.status)).length} offen · {roots.filter((t) => t.status === "done").length} erledigt</span>}
      </div>

      {/* Schnell anlegen */}
      <div className="px-4 md:px-5 pb-2 shrink-0">
        <div className="flex items-center gap-2 h-11 md:h-10 px-3 rounded-xl surface focus-within:ring-2 ring-brand/40 focus-within:shadow-[0_0_0_4px_color-mix(in_oklab,var(--brand)_10%,transparent)] transition-shadow">
          <Picker search={false} items={statusItems()} value={quickStatus} onSelect={(v) => { setQuickStatus(v as Status); quickRef.current?.focus(); }}
            trigger={() => <button className="flex items-center gap-1.5 h-7 px-1.5 rounded-md hover:bg-bg-hover text-[12px] text-fg-muted" aria-label={tr("tasksView.status_der_neuen_aufgabe")}><StatusIcon status={quickStatus} size={14} /><span className="hidden sm:inline">{STATUS_META[quickStatus].label}</span></button>} />
          <input ref={quickRef} value={quick} onChange={(e) => setQuick(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") create(); if (e.key === "Escape") { setQuick(""); (e.target as HTMLInputElement).blur(); } }}
            placeholder={`Neue Aufgabe${curProject ? ` in ${curProject.name}` : ""} … (Enter zum Anlegen)`} aria-label={tr("tasksView.neue_aufgabe")}
            className="flex-1 bg-transparent outline-none text-[14px] text-fg-strong placeholder:text-fg-subtle" />
          <AnimatePresence>{quick && <motion.span initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-1 text-[11.5px] text-fg-muted"><CornerDownLeft size={12} /> anlegen</motion.span>}</AnimatePresence>
        </div>
      </div>

      {/* Inhalt */}
      <div className={cx("flex-1 min-h-0", view === "timeline" ? "overflow-hidden" : "overflow-auto", sel.size > 0 && "pb-20")}>
        {!tasks ? <div className="px-4 md:px-5 py-3"><SkelRows n={7} h="h-11" /></div> : tasks.length === 0 ? (
          <HubEmpty icon={<CheckSquare size={28} />} color={COLOR} title={tr("tasksView.noch_keine_aufgaben")} text={tr("tasksView.leg_deine_erste_aufgabe_an")}
            actions={<><Button icon={<Plus size={15} />} onClick={() => quickRef.current?.focus()}>{tr("tasksExtras.aufgabe_anlegen")}</Button><Button kind="secondary" icon={<FolderKanban size={15} />} onClick={() => setModal("newProject")}>{tr("tasksExtras.projekt_erstellen")}</Button><Button kind="ghost" icon={<LayoutTemplate size={15} />} onClick={() => setModal("templates")}>{tr("tasksView.aus_vorlage")}</Button></>} />
        ) : view === "list" ? (
          <ListView roots={roots} kids={kids} members={members} projMap={projMap} showProject={project === "all"} collapsed={collapsed} setCollapsed={setCollapsed} expanded={expanded} setExpanded={setExpanded}
            sel={sel} onSel={toggleSel} cursor={cursor} onOpen={setOpen} onToggle={toggleDone} onAdd={startQuick} onPatch={patch} meId={me?.id} filtered={hasFilter} />
        ) : view === "board" ? (
          <BoardView tasks={boardTasks} members={members} projMap={projMap} showProject={project === "all"} onOpen={setOpen} onAdd={startQuick} sel={sel} onSel={toggleSel} cursor={cursor}
            onMove={(t, status, position) => { if (status === "done" && t.status !== "done") playUi("complete"); patch(t, { status, position, ...(status === "done" ? { completed_at: new Date().toISOString() } : {}) }); }} />
        ) : (
          <Timeline tasks={filtered} projects={projects} members={members} showProject={project === "all"} onOpen={setOpen} onPatch={patch} />
        )}
      </div>

      <AnimatePresence>
        {sel.size > 0 && <BulkBar key="bulk" count={sel.size} projects={projects} labels={labels} members={members} meId={me?.id} onPatch={bulk} onDelete={bulkDelete} onClear={clearSel} />}
      </AnimatePresence>
      <AnimatePresence>
        {open && <TaskSheet key="sheet" guild={guild} taskId={open} projects={projects} allLabels={labels} onClose={() => setOpen(null)} onOpen={setOpen}
          onChanged={(t) => { if (t) setTasks((ts) => ts && ts.map((x) => (x.id === t.id ? { ...x, ...t } : x))); else load(); }} />}
      </AnimatePresence>
      {(modal === "projects" || modal === "newProject") && <ProjectsModal guildId={gid} projects={projects} startNew={modal === "newProject"} onClose={() => setModal(null)} onChanged={load} />}
      {modal === "labels" && <LabelsModal guildId={gid} labels={labels} onClose={() => setModal(null)} onChanged={load} />}
      {modal === "templates" && <TemplatesModal guildId={gid} projects={projects} currentProject={project} onClose={() => setModal(null)} onCreated={(pid) => { load(); if (pid) setProject(pid); }} />}
      {modal === "rules" && <RulesModal guild={guild} projects={projects} onClose={() => setModal(null)} />}
      {modal === "csv" && <CsvModal guildId={gid} onClose={() => setModal(null)} onImported={load} />}
      {modal === "saveView" && (
        <Modal size="sm" icon={<Bookmark size={18} />} title={tr("tasksView.ansicht_speichern")} subtitle={tr("tasksView.filter_und_darstellung_nur_fuer")} onClose={() => setModal(null)}
          footer={<><Button kind="secondary" onClick={() => setModal(null)}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={saveView} disabled={!viewName.trim()} sound={false}>{tr("chatMessageItem.speichern")}</Button></>}>
          <Input label="Name" autoFocus value={viewName} onChange={(e) => setViewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveView()} placeholder={tr("tasksView.z_b_meine_prio_aufgaben")} maxLength={60} />
        </Modal>
      )}
    </div>
  );
}

function FilterChip({ icon, label, value, onClear, children }: { icon: React.ReactNode; label: string; value: string | null; onClear: () => void; children: (t: (o: boolean) => React.ReactNode) => React.ReactNode }) {
  return (
    <span className={cx("inline-flex items-center h-10 md:h-8 rounded-lg border text-[12.5px] transition-colors", value ? "border-brand/40 bg-brand/10 text-fg-strong" : "border-[var(--separator)] text-fg-muted hover:text-fg-strong hover:bg-bg-hover")}>
      {children((o) => (
        <button className={cx("inline-flex items-center gap-1.5 h-10 md:h-8 pl-2.5", value ? "pr-1" : "pr-2.5", o && "text-fg-strong")}>{icon}{label}{value && <span className="font-semibold">: {value}</span>}</button>
      ))}
      {value && <button className="h-10 md:h-8 px-2 text-fg-muted hover:text-fg-strong" onClick={onClear} aria-label={`${label}-Filter entfernen`}><X size={12} /></button>}
    </span>
  );
}

// ------------------------------------------------------------------ Liste
type ListProps = {
  roots: Task[]; kids: Map<string, Task[]>; members: any[]; projMap: Map<string, Project>; showProject: boolean; collapsed: Record<string, boolean>; setCollapsed: (f: (c: Record<string, boolean>) => Record<string, boolean>) => void;
  expanded: Record<string, boolean>; setExpanded: (f: (c: Record<string, boolean>) => Record<string, boolean>) => void; sel: Set<string>; onSel: (id: string, on?: boolean) => void; cursor: string | null;
  onOpen: (id: string) => void; onToggle: (t: Task, v: boolean) => void; onAdd: (s: Status) => void; onPatch: (t: Task, p: Partial<Task>) => void; meId?: string; filtered: boolean;
};

function ListView(p: ListProps) {
  const { roots, collapsed, setCollapsed, onAdd, sel, onSel } = p;
  const groups = STATUS_ORDER.map((s) => ({ s, items: roots.filter((t) => t.status === s) })).filter((g) => g.items.length || g.s === "todo");
  if (!roots.length) return <HubEmpty compact icon={<Search size={26} />} color={COLOR} title={p.filtered ? tr("tasksView.keine_passenden_aufgaben") : tr("tasksView.hier_ist_noch_nichts")} text={p.filtered ? tr("tasksView.passe_die_filter_an_oder") : tr("tasksView.lege_oben_eine_aufgabe_an")} />;
  const renderRow = (t: Task, depth: number, i: number): React.ReactNode => {
    const children = p.kids.get(t.id) ?? [];
    const isExp = !!p.expanded[t.id];
    return (
      <motion.div key={t.id} layout="position" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0, transition: { ...spring, delay: depth ? 0 : Math.min(i, 12) * 0.015 } }} exit={{ opacity: 0, height: 0, transition: { duration: 0.18 } }}>
        <TaskRow t={t} depth={depth} childCount={children.length} expanded={isExp} onExpand={() => p.setExpanded((x) => ({ ...x, [t.id]: !x[t.id] }))} members={p.members}
          project={p.showProject && !depth ? p.projMap.get(t.project_id ?? "") : undefined} selected={sel.has(t.id)} selecting={sel.size > 0} onSel={() => onSel(t.id)} isCursor={p.cursor === t.id}
          onOpen={p.onOpen} onToggle={p.onToggle} onPatch={p.onPatch} meId={p.meId} />
        {isExp && children.map((c) => renderRow(c, depth + 1, 0))}
      </motion.div>
    );
  };
  return (
    <div className="pb-10">
      {groups.map((g, gi) => {
        const allSel = g.items.length > 0 && g.items.every((t) => sel.has(t.id));
        return (
          <section key={g.s} className={gi ? "mt-1" : ""}>
            <div className="sticky top-0 z-[2] flex items-center gap-2 h-10 md:h-9 px-4 md:px-5 bg-[color-mix(in_oklab,var(--bg-2,transparent)_70%,transparent)] backdrop-blur-md group/h border-y border-[var(--separator)]">
              <button className="flex items-center gap-2 text-[13px] font-semibold text-fg-strong" onClick={() => setCollapsed((c) => ({ ...c, [g.s]: !c[g.s] }))} aria-expanded={!collapsed[g.s]}>
                <ChevronDown size={13} className={cx("text-fg-subtle transition-transform", collapsed[g.s] && "-rotate-90")} />
                <StatusIcon status={g.s} size={14} /> {STATUS_META[g.s].label}
                <span className="text-fg-muted font-normal tabular-nums">{g.items.length}</span>
              </button>
              <div className="flex-1" />
              {g.items.length > 0 && <button className={cx("text-[12px] px-1.5 h-6 rounded-md hover:bg-bg-hover", allSel ? "text-brand font-medium" : "text-fg-muted md:opacity-0 group-hover/h:opacity-100 focus:opacity-100")}
                aria-label={tr("tasksView.alle_in_v_v2", { v: STATUS_META[g.s].label, v2: allSel ? tr("tasksView.abwaehlen_2") : tr("commandPalette.auswaehlen") })} onClick={() => g.items.forEach((t) => onSel(t.id, !allSel))}>{allSel ? tr("tasksView.abwaehlen") : tr("tasksView.alle_auswaehlen")}</button>}
              <IconButton size="sm" label={tr("tasksView.aufgabe_in_v_anlegen", { v: STATUS_META[g.s].label })} onClick={() => onAdd(g.s)} className="md:opacity-0 group-hover/h:opacity-100"><Plus size={14} /></IconButton>
            </div>
            <Collapse open={!collapsed[g.s]}>
              <div>
                <AnimatePresence initial={false}>{g.items.map((t, i) => renderRow(t, 0, i))}</AnimatePresence>
                {!g.items.length && <div className="px-5 h-10 flex items-center text-[13px] text-fg-muted">{tr("tasksView.nichts_zu_erledigen_drueck")} <span className="mx-1"><Kbd>C</Kbd></span> {tr("tasksView.fuer_eine_neue_aufgabe")}</div>}
              </div>
            </Collapse>
          </section>
        );
      })}
      <div className="px-5 pt-4 text-[12px] text-fg-subtle max-md:hidden"><Kbd>↑</Kbd> <Kbd>↓</Kbd> {tr("tasksView.bewegen")} <Kbd>X</Kbd> {tr("tasksView.auswaehlen_2")} <Kbd>Enter</Kbd> {tr("tasksView.oeffnen")} <Kbd>→</Kbd> {tr("tasksView.unteraufgaben")} <Kbd>C</Kbd> {tr("tasksView.neu")} <Kbd>/</Kbd> suchen</div>
    </div>
  );
}

function SelBox({ on, onClick, show }: { on: boolean; onClick: () => void; show: boolean }) {
  return (
    <button type="button" aria-label={on ? tr("tasksView.auswahl_entfernen") : tr("tasksView.auswaehlen")} aria-pressed={on} onClick={(e) => { e.stopPropagation(); onClick(); }}
      className={cx("w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center shrink-0 transition-all", on ? "bg-brand border-brand opacity-100" : "border-[color-mix(in_oklab,var(--fg-muted)_55%,transparent)] hover:border-brand", on || show ? "opacity-100" : "md:opacity-0 group-hover:opacity-100 focus:opacity-100 max-md:hidden")}>
      {on && <svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M2.5 6.3l2.3 2.3 4.7-5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
    </button>
  );
}

function TaskRow({ t, depth, childCount, expanded, onExpand, members, project, selected, selecting, onSel, isCursor, onOpen, onToggle, onPatch, meId }: {
  t: Task; depth: number; childCount: number; expanded: boolean; onExpand: () => void; members: any[]; project?: Project; selected: boolean; selecting: boolean; onSel: () => void; isCursor: boolean;
  onOpen: (id: string) => void; onToggle: (t: Task, v: boolean) => void; onPatch: (t: Task, p: Partial<Task>) => void; meId?: string;
}) {
  const [checked, setChecked] = useState(t.status === "done");
  useEffect(() => setChecked(t.status === "done"), [t.status]);
  const closed = !isOpen(t.status);
  return (
    <div role="button" tabIndex={0} onClick={(e) => (e.metaKey || e.ctrlKey || e.shiftKey ? onSel() : onOpen(t.id))} onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && onOpen(t.id)} data-task={t.key} data-id={t.id}
      data-selected={selected || undefined} data-cursor={isCursor || undefined}
      className={cx("group [--row-pad:16px] md:[--row-pad:20px] flex items-center gap-2.5 md:gap-3 min-h-[52px] md:min-h-0 md:h-11 pr-4 md:pr-5 cursor-pointer outline-none border-b border-[color-mix(in_oklab,var(--separator)_60%,transparent)] hover:bg-bg-hover focus:bg-bg-hover",
        selected && "bg-brand/10 hover:bg-brand/15", isCursor && "shadow-[inset_2px_0_0_var(--brand)] bg-bg-hover")}
      style={{ paddingLeft: `calc(var(--row-pad, 16px) + ${depth * 22}px)` }}>
      <SelBox on={selected} show={selecting} onClick={onSel} />
      {childCount > 0 || t.subtasks_total > 0
        ? <button className="w-4 h-4 -mx-1 flex items-center justify-center text-fg-subtle hover:text-fg-strong shrink-0" aria-label={expanded ? tr("tasksView.unteraufgaben_einklappen") : tr("tasksView.unteraufgaben_aufklappen")} aria-expanded={expanded}
            onClick={(e) => { e.stopPropagation(); onExpand(); }}><ChevronRight size={13} className={cx("transition-transform", expanded && "rotate-90")} /></button>
        : <span className="w-2 shrink-0" />}
      <CheckCircle checked={checked} onChange={(v) => { setChecked(v); onToggle(t, v); }} />
      <span onClick={(e) => e.stopPropagation()} className="flex">
        <Picker search={false} items={priorityItems()} value={String(t.priority)} onSelect={(v) => onPatch(t, { priority: Number(v) })}
          trigger={() => <button className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-bg-active" aria-label={tr("tasksView.prioritaet_aendern")}><PriorityIcon priority={t.priority} /></button>} />
      </span>
      <span className="text-[12px] font-mono text-fg-muted w-[52px] shrink-0 tabular-nums max-md:hidden">{t.key}</span>
      <span className={cx("truncate min-w-0 text-[14px] transition-colors", closed || checked ? "text-fg-muted line-through decoration-1" : "text-fg-strong")}>{t.title}</span>
      {t.open_blockers > 0 && isOpen(t.status) && <span title={tr("tasksView.blockiert_von_open_blockers_offenen", { open_blockers: t.open_blockers })} className="inline-flex shrink-0 text-warn"><Lock size={12} aria-label={tr("userSettings.blockiert")} /></span>}
      {t.recurrence && <span title={describeRecurrence(t.recurrence)} className="inline-flex shrink-0 text-fg-muted"><Repeat size={12} aria-label={tr("tasksView.wiederholt_sich")} /></span>}
      {t.subtasks_total > 0 && <span className="inline-flex items-center gap-1 text-[11.5px] text-fg-muted tabular-nums shrink-0" title={tr("tasksView.subtasks_done_von_subtasks_total", { subtasks_done: t.subtasks_done, subtasks_total: t.subtasks_total })}>
        <GitBranch size={12} />{t.subtasks_done}/{t.subtasks_total}<span className="w-8 h-1 rounded-full bg-bg-3 overflow-hidden max-md:hidden"><span className="block h-full bg-ok rounded-full" style={{ width: `${(t.subtasks_done / t.subtasks_total) * 100}%` }} /></span></span>}
      {t.comments_count > 0 && <span className="inline-flex items-center gap-1 text-[11.5px] text-fg-muted tabular-nums shrink-0"><MessageSquare size={12} />{t.comments_count}</span>}
      <div className="flex-1 max-md:min-w-0" />
      {(t.estimate_minutes || t.tracked_minutes > 0) && (
        <span className={cx("hidden xl:inline-flex items-center gap-1 text-[11.5px] tabular-nums shrink-0", t.estimate_minutes && t.tracked_minutes > t.estimate_minutes ? "text-danger" : "text-fg-muted")} title={tr("tasksView.gebucht_geschaetzt")}>
          <Clock size={12} />{t.tracked_minutes > 0 ? fmtMinutes(t.tracked_minutes) : "0"}{t.estimate_minutes ? ` / ${fmtMinutes(t.estimate_minutes)}` : ""}
        </span>
      )}
      <div className="hidden lg:flex items-center gap-1 shrink-0">{t.labels.slice(0, 3).map((l) => <LabelChip key={l} label={l} />)}</div>
      {project && <ProjectBadge p={project} className="max-md:!hidden" />}
      <DueChip due={t.due_date} done={closed} className="shrink-0" />
      <span onClick={(e) => e.stopPropagation()} className="flex">
        <Picker items={memberItems(members, meId)} value={t.assignee_id ?? ""} onSelect={(v) => onPatch(t, { assignee_id: v || null })} align="right" placeholder={tr("tasksBulkBar.person_suchen")}
          trigger={() => <button className="rounded-full press" aria-label={tr("tasksView.zuweisung_aendern")}><MemberAvatar members={members} id={t.assignee_id} /></button>} />
      </span>
    </div>
  );
}

// ------------------------------------------------------------------ Board
function BoardView({ tasks, members, projMap, showProject, onOpen, onAdd, onMove, sel, onSel, cursor }: {
  tasks: Task[]; members: any[]; projMap: Map<string, Project>; showProject: boolean; onOpen: (id: string) => void; onAdd: (s: Status) => void; onMove: (t: Task, s: Status, pos: number) => void;
  sel: Set<string>; onSel: (id: string, on?: boolean) => void; cursor: string | null;
}) {
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<{ s: Status; i: number } | null>(null);
  const cols = BOARD_STATUSES.map((s) => ({ s, items: tasks.filter((t) => t.status === s) }));

  const indexAt = (e: DragEvent<HTMLDivElement>) => {
    const cards = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-card]")].filter((c) => c.dataset.card !== drag);
    let i = 0;
    for (const c of cards) { const r = c.getBoundingClientRect(); if (e.clientY > r.top + r.height / 2) i++; }
    return i;
  };
  const drop = (s: Status, e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const id = drag ?? e.dataTransfer.getData("text/x-task");
    const t = tasks.find((x) => x.id === id);
    setDrag(null); setOver(null);
    if (!t) return;
    const list = cols.find((c) => c.s === s)!.items.filter((x) => x.id !== id);
    const i = indexAt(e);
    const pos = positionBetween(list[i - 1]?.position, list[i]?.position);
    if (t.status === s && i === cols.find((c) => c.s === s)!.items.findIndex((x) => x.id === id)) return;
    onMove(t, s, pos);
  };

  return (
    <div className="h-full flex gap-3 px-4 md:px-5 pb-5 pt-1 min-w-max max-md:snap-x max-md:snap-mandatory">
      {cols.map(({ s, items }) => (
        <div key={s} className={cx("w-[84vw] max-w-[320px] md:w-[272px] shrink-0 max-md:snap-start flex flex-col rounded-2xl glass-subtle transition-shadow", over?.s === s && "ring-2 ring-brand/35")}
          onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; const i = indexAt(e); if (over?.s !== s || over.i !== i) setOver({ s, i }); }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
          onDrop={(e) => drop(s, e)} data-column={s}>
          <div className="flex items-center gap-2 h-11 px-3.5 shrink-0">
            <StatusIcon status={s} size={14} />
            <span className="text-[13px] font-semibold text-fg-strong">{STATUS_META[s].label}</span>
            <span className="text-[12px] text-fg-muted tabular-nums">{items.length}</span>
            <div className="flex-1" />
            <IconButton size="sm" label={tr("tasksView.aufgabe_in_v_anlegen", { v: STATUS_META[s].label })} onClick={() => onAdd(s)}><Plus size={14} /></IconButton>
          </div>
          <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-2 min-h-[80px]">
            {items.filter((t) => t.id !== drag || over?.s === s || !over).map((t, i, arr) => {
              const visible = arr.filter((x) => x.id !== drag);
              const vi = visible.findIndex((x) => x.id === t.id);
              return (
                <div key={t.id}>
                  {over?.s === s && over.i === vi && t.id !== drag && <DropLine />}
                  <motion.div layout layoutId={`card-${t.id}`} transition={springSoft} data-card={t.id} draggable
                    onDragStart={(e: any) => { e.dataTransfer.setData("text/x-task", t.id); e.dataTransfer.effectAllowed = "move"; setTimeout(() => setDrag(t.id), 0); }}
                    onDragEnd={() => { setDrag(null); setOver(null); }}
                    onClick={(e: any) => (e.metaKey || e.ctrlKey || e.shiftKey ? onSel(t.id) : onOpen(t.id))} data-task={t.key} data-id={t.id}
                    className={cx("surface !rounded-xl p-3 cursor-grab active:cursor-grabbing hover:shadow-2 transition-[box-shadow,opacity] lift group", t.id === drag && "opacity-40", sel.has(t.id) && "!ring-2 ring-brand", cursor === t.id && "!ring-2 ring-brand/60")}
                    initial={{ opacity: 0, y: 6 }} animate={{ opacity: t.id === drag ? 0.4 : 1, y: 0, transition: { ...spring, delay: Math.min(i, 10) * 0.02 } }}>
                    <div className="flex items-center gap-2 mb-1.5">
                      <SelBox on={sel.has(t.id)} show={sel.size > 0} onClick={() => onSel(t.id)} />
                      <span className="text-[11.5px] font-mono text-fg-muted">{t.key}</span>
                      {t.open_blockers > 0 && isOpen(t.status) && <Lock size={11} className="text-warn" aria-label={tr("userSettings.blockiert")} />}
                      {t.recurrence && <Repeat size={11} className="text-fg-muted" aria-label={tr("tasksView.wiederholt_sich")} />}
                      <div className="flex-1" />
                      <PriorityIcon priority={t.priority} size={14} />
                    </div>
                    <div className={cx("text-[13.5px] leading-snug font-medium", s === "done" ? "text-fg-muted line-through decoration-1" : "text-fg-strong")}>{t.title}</div>
                    {(t.labels.length > 0 || (showProject && t.project_id)) && (
                      <div className="flex flex-wrap gap-1 mt-2">{showProject && <ProjectBadge p={projMap.get(t.project_id ?? "")} />}{t.labels.slice(0, 3).map((l) => <LabelChip key={l} label={l} />)}</div>
                    )}
                    <div className="flex items-center gap-2 mt-2.5">
                      <DueChip due={t.due_date} done={s === "done"} className="-ml-1.5" />
                      {t.subtasks_total > 0 && <span className="inline-flex items-center gap-1 text-[11.5px] text-fg-muted tabular-nums"><GitBranch size={12} />{t.subtasks_done}/{t.subtasks_total}</span>}
                      {t.comments_count > 0 && <span className="inline-flex items-center gap-1 text-[11.5px] text-fg-muted tabular-nums"><MessageSquare size={12} />{t.comments_count}</span>}
                      <div className="flex-1" />
                      <MemberAvatar members={members} id={t.assignee_id} size={20} />
                    </div>
                  </motion.div>
                </div>
              );
            })}
            {over?.s === s && over.i >= items.filter((x) => x.id !== drag).length && <DropLine />}
            {!items.length && over?.s !== s && <div className="h-20 rounded-xl border border-dashed border-[var(--separator)] flex items-center justify-center text-[12px] text-fg-muted">{tr("socialView.hierher_ziehen")}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}
const DropLine = () => <motion.div layout initial={{ opacity: 0, scaleX: 0.6 }} animate={{ opacity: 1, scaleX: 1 }} className="h-[3px] rounded-full bg-brand mx-1 my-1" />;
