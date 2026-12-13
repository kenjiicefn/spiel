// Detailansicht einer Aufgabe als Schublade rechts.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, CalendarDays, CornerDownLeft, FolderKanban, Hourglass, Plus, Tag, Trash2, User2, Pencil, MessageSquare, ChevronRight } from "lucide-react";
import { api } from "../../api";
import { useStore } from "../../store";
import { renderMarkdown } from "../../markdown";
import { Sheet, Button, Skeleton, toast, confirmDialog, Avatar } from "../../components/ui";
import { motion, AnimatePresence, spring } from "../../design/motion";
import { playUi } from "../../design/sounds";
import {
  type Task, type Project, type Status, STATUS_META, PRIORITY_LABEL, StatusIcon, PriorityIcon, CheckCircle, DueChip, LabelChip, MemberAvatar, Picker,
  statusItems, priorityItems, memberItems, memberName, cx, useHubUpdates, fmtDue, addDays, today,
} from "./shared";

type Detail = { task: Task; subtasks: Task[]; comments: any[]; activity: any[]; parent: Task | null };

const FIELD_LABEL: Record<string, string> = {
  title: "Titel", description: "Beschreibung", status: "Status", priority: "Priorität", assignee_id: "Zuweisung", due_date: "Fälligkeit",
  start_date: "Start", estimate_minutes: "Schätzung", labels: "Labels", project_id: "Projekt", parent_id: "Übergeordnete Aufgabe",
};

function relTime(d: string) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return "gerade eben";
  if (s < 3600) return `vor ${Math.floor(s / 60)} Min.`;
  if (s < 86400) return `vor ${Math.floor(s / 3600)} Std.`;
  if (s < 86400 * 7) return `vor ${Math.floor(s / 86400)} T.`;
  return new Date(d).toLocaleDateString("de-DE", { day: "numeric", month: "short" });
}
const fmtEstimate = (m: number | null) => (m == null ? "—" : m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`);

export default function TaskSheet({ guild, taskId, projects, onClose, onOpen, onChanged }: {
  guild: any; taskId: string; projects: Project[]; onClose: () => void; onOpen: (id: string) => void; onChanged?: (t: Task | null) => void;
}) {
  const members = useStore((s) => s.members[guild.id]) ?? [];
  const me = useStore((s) => s.me);
  const [d, setD] = useState<Detail | null>(null);
  const [desc, setDesc] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [sub, setSub] = useState("");
  const [labelDraft, setLabelDraft] = useState("");
  const titleRef = useRef<HTMLTextAreaElement>(null);

  const load = async () => {
    try { setD(await api<Detail>(`/guilds/${guild.id}/tasks/${taskId}`)); }
    catch (e: any) { toast(e.message, { kind: "error" }); onClose(); }
  };
  useEffect(() => { setD(null); setDesc(null); load(); }, [taskId]);
  useHubUpdates(guild.id, ["tasks"], load);
  useEffect(() => { if (titleRef.current) { titleRef.current.style.height = "auto"; titleRef.current.style.height = titleRef.current.scrollHeight + "px"; } }, [d?.task.title]);

  const t = d?.task;
  const patch = async (body: Partial<Task>) => {
    if (!t) return;
    setD((x) => x && { ...x, task: { ...x.task, ...body } as Task });
    try {
      const nt = await api<Task>(`/guilds/${guild.id}/tasks/${t.id}`, { method: "PATCH", body });
      onChanged?.(nt);
      load();
    } catch (e: any) { toast(e.message, { kind: "error" }); load(); }
  };
  const del = async () => {
    if (!t || !(await confirmDialog({ title: `${t.key} löschen?`, text: "Die Aufgabe wird mit Unteraufgaben und Kommentaren endgültig gelöscht.", confirm: "Löschen", danger: true }))) return;
    await api(`/guilds/${guild.id}/tasks/${t.id}`, { method: "DELETE" });
    toast(`${t.key} gelöscht`, { kind: "info" });
    onChanged?.(null);
    onClose();
  };
  const addSub = async () => {
    if (!t || !sub.trim()) return;
    const title = sub.trim(); setSub("");
    try { await api(`/guilds/${guild.id}/tasks/${t.id}/subtasks`, { body: { title } }); playUi("success"); load(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const toggleSub = async (s: Task, done: boolean) => {
    setD((x) => x && { ...x, subtasks: x.subtasks.map((y) => (y.id === s.id ? { ...y, status: done ? "done" : "todo" } : y)) });
    await api(`/guilds/${guild.id}/tasks/${s.id}`, { method: "PATCH", body: { status: done ? "done" : "todo" } }).catch((e) => toast(e.message, { kind: "error" }));
    load();
  };
  const sendComment = async () => {
    if (!t || !comment.trim()) return;
    const content = comment.trim(); setComment("");
    try { await api(`/guilds/${guild.id}/tasks/${t.id}/comments`, { body: { content } }); playUi("send"); load(); }
    catch (e: any) { toast(e.message, { kind: "error" }); setComment(content); }
  };
  const delComment = async (c: any) => {
    if (!t) return;
    await api(`/guilds/${guild.id}/tasks/${t.id}/comments/${c.id}`, { method: "DELETE" }).catch((e) => toast(e.message, { kind: "error" }));
    load();
  };

  const project = projects.find((p) => p.id === t?.project_id);
  const userNames = Object.fromEntries(members.map((m: any) => [m.id, m.display_name]));
  const timeline = d ? [...d.activity.filter((a) => a.kind !== "commented").map((a) => ({ ...a, _t: "a" })), ...d.comments.map((c) => ({ ...c, _t: "c" }))]
    .sort((a, b) => a.created_at.localeCompare(b.created_at)) : [];

  const describe = (a: any) => {
    const who = <b className="font-medium text-fg">{a.actor?.display_name ?? "Jemand"}</b>;
    if (a.kind === "created") return <>{who} hat die Aufgabe erstellt</>;
    if (a.kind === "subtask") return <>{who} hat die Unteraufgabe „{a.new_value?.title}“ hinzugefügt</>;
    const f = FIELD_LABEL[a.field] ?? a.field;
    const v = (x: any) => {
      if (x == null || (Array.isArray(x) && !x.length)) return "—";
      if (a.field === "status") return STATUS_META[x as Status]?.label ?? x;
      if (a.field === "priority") return PRIORITY_LABEL[x] ?? x;
      if (a.field === "assignee_id") return memberName(members, x);
      if (a.field === "project_id") return projects.find((p) => p.id === x)?.name ?? "Projekt";
      if (a.field === "due_date" || a.field === "start_date") return fmtDue(x);
      if (a.field === "labels") return (x as string[]).join(", ");
      if (a.field === "estimate_minutes") return fmtEstimate(x);
      return String(x);
    };
    if (a.field === "description") return <>{who} hat die Beschreibung bearbeitet</>;
    if (a.field === "title") return <>{who} hat den Titel geändert in „{a.new_value}“</>;
    return <>{who} hat {f} geändert: <span className="text-fg-muted line-through decoration-1">{v(a.old_value)}</span> → <span className="text-fg">{v(a.new_value)}</span></>;
  };

  return (
    <Sheet width={860} onClose={onClose} title={
      <div className="flex items-center gap-2 text-[13px] font-medium text-fg-muted min-w-0">
        {project ? <span className="inline-flex items-center gap-1.5 truncate">{project.icon ?? <span className="w-2 h-2 rounded-full" style={{ background: project.color }} />}{project.name}</span> : <span>Aufgaben</span>}
        <ChevronRight size={13} className="text-fg-subtle shrink-0" />
        {d?.parent && <><button className="hover:text-fg-strong truncate" onClick={() => onOpen(d.parent!.id)}>{d.parent.key}</button><ChevronRight size={13} className="text-fg-subtle shrink-0" /></>}
        <span className="text-fg-strong font-mono text-[12.5px]">{t?.key ?? "…"}</span>
      </div>
    }>
      {!t ? (
        <div className="space-y-3"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-32 w-full mt-6" /></div>
      ) : (
        <div className="flex gap-6 -m-5 min-h-full max-md:flex-col max-md:gap-0">
          {/* Hauptspalte */}
          <div className="flex-1 min-w-0 p-5 pr-0 max-md:pr-5">
            <div className="flex items-start gap-3">
              <div className="pt-[9px]"><CheckCircle size={20} checked={t.status === "done"} onChange={(v) => patch({ status: v ? "done" : "todo" })} /></div>
              <textarea ref={titleRef} key={t.id} defaultValue={t.title} rows={1} aria-label="Titel"
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.title) patch({ title: v }); else e.target.value = t.title; }}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } }}
                onInput={(e) => { const el = e.currentTarget; el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; }}
                className={cx("flex-1 resize-none bg-transparent outline-none text-[22px] font-semibold tracking-tight text-fg-strong leading-snug py-1 rounded-lg focus:bg-bg-hover px-1 -mx-1", t.status === "done" && "text-fg-muted")}
                style={{ fontFamily: "var(--font-display)" }} />
            </div>

            {/* Beschreibung */}
            <div className="mt-3 ml-8">
              {desc !== null ? (
                <div>
                  <textarea autoFocus value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Beschreibung in Markdown …"
                    onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { patch({ description: desc }); setDesc(null); } if (e.key === "Escape") { e.stopPropagation(); setDesc(null); } }}
                    className="field min-h-[140px] resize-y font-[inherit] text-[14px] leading-relaxed" />
                  <div className="flex items-center justify-end gap-2 mt-2">
                    <span className="text-[11.5px] text-fg-muted mr-auto">Markdown · ⌘/Strg + Enter speichert</span>
                    <Button kind="ghost" size="sm" onClick={() => setDesc(null)}>Abbrechen</Button>
                    <Button size="sm" onClick={() => { patch({ description: desc }); setDesc(null); }}>Speichern</Button>
                  </div>
                </div>
              ) : t.description ? (
                <div className="group relative rounded-lg -mx-2 px-2 py-1.5 hover:bg-bg-hover cursor-text md text-[14px] leading-relaxed text-fg" onClick={(e) => { if ((e.target as HTMLElement).tagName !== "A") setDesc(t.description); }}
                  dangerouslySetInnerHTML={{ __html: renderMarkdown(t.description, { users: userNames }) }} />
              ) : (
                <button className="text-[14px] text-fg-muted hover:text-fg-muted inline-flex items-center gap-1.5 py-1" onClick={() => setDesc("")}><Pencil size={13} /> Beschreibung hinzufügen …</button>
              )}
            </div>

            {/* Unteraufgaben */}
            <section className="mt-7">
              <div className="flex items-center justify-between mb-2">
                <div className="section-label flex items-center gap-2">Unteraufgaben {d.subtasks.length > 0 && <span className="tabular-nums text-fg-muted">{d.subtasks.filter((s) => s.status === "done").length}/{d.subtasks.length}</span>}</div>
              </div>
              {d.subtasks.length > 0 && (
                <div className="h-1 rounded-full bg-bg-3 overflow-hidden mb-2">
                  <motion.div className="h-full rounded-full bg-ok" initial={false} animate={{ width: `${(d.subtasks.filter((s) => s.status === "done").length / d.subtasks.length) * 100}%` }} transition={spring} />
                </div>
              )}
              <div className="space-y-0.5">
                <AnimatePresence initial={false}>
                  {d.subtasks.map((s) => (
                    <motion.div key={s.id} layout initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                      className="flex items-center gap-2.5 h-9 px-2 -mx-2 rounded-lg hover:bg-bg-hover cursor-pointer group" onClick={() => onOpen(s.id)}>
                      <CheckCircle size={16} checked={s.status === "done"} onChange={(v) => toggleSub(s, v)} />
                      <span className="text-[11.5px] font-mono text-fg-muted">{s.key}</span>
                      <span className={cx("flex-1 truncate text-[13.5px]", s.status === "done" ? "text-fg-muted line-through" : "text-fg")}>{s.title}</span>
                      <DueChip due={s.due_date} done={s.status === "done"} />
                      <MemberAvatar members={members} id={s.assignee_id} size={20} />
                      <ArrowUpRight size={14} className="text-fg-subtle opacity-0 group-hover:opacity-100" />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
              <div className="flex items-center gap-2.5 h-9 px-2 -mx-2 rounded-lg focus-within:bg-bg-hover">
                <Plus size={15} className="text-fg-subtle" />
                <input value={sub} onChange={(e) => setSub(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addSub()} placeholder="Unteraufgabe hinzufügen …"
                  className="flex-1 bg-transparent outline-none text-[13.5px] text-fg-strong placeholder:text-fg-subtle" />
                {sub && <CornerDownLeft size={13} className="text-fg-subtle" />}
              </div>
            </section>

            {/* Verlauf + Kommentare */}
            <section className="mt-7 pb-4">
              <div className="section-label mb-3">Aktivität</div>
              <div className="relative">
                <div className="absolute left-[11px] top-2 bottom-2 w-px bg-[var(--separator)]" />
                <div className="space-y-3">
                  {timeline.map((x) => x._t === "c" ? (
                    <motion.div key={x.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="relative flex gap-3 group">
                      <div className="relative z-[1]"><Avatar user={x.author ?? { display_name: "?" }} size={24} /></div>
                      <div className="flex-1 min-w-0 surface !rounded-xl px-3.5 py-2.5">
                        <div className="flex items-center gap-2 text-[12.5px]">
                          <span className="font-semibold text-fg-strong">{x.author?.display_name ?? "Unbekannt"}</span>
                          <span className="text-fg-muted">{relTime(x.created_at)}</span>
                          {(x.author_id === me?.id) && <button className="ml-auto text-fg-muted hover:text-danger opacity-0 group-hover:opacity-100" onClick={() => delComment(x)} aria-label="Kommentar löschen"><Trash2 size={13} /></button>}
                        </div>
                        <div className="md text-[13.5px] text-fg mt-1 leading-relaxed" dangerouslySetInnerHTML={{ __html: renderMarkdown(x.content, { users: userNames }) }} />
                      </div>
                    </motion.div>
                  ) : (
                    <div key={x.id} className="relative flex items-center gap-3 text-[12.5px] text-fg-muted">
                      <div className="relative z-[1] w-6 flex justify-center"><span className="w-2 h-2 rounded-full bg-bg-3 ring-4 ring-[var(--glass-strong,transparent)]" style={{ background: "color-mix(in oklab, var(--fg-muted) 50%, transparent)" }} /></div>
                      <span className="flex-1 min-w-0">{describe(x)} <span className="text-fg-muted">· {relTime(x.created_at)}</span></span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-4 flex gap-3">
                <Avatar user={me} size={24} />
                <div className="flex-1 surface !rounded-xl p-1.5 focus-within:ring-2 ring-brand/40 transition-shadow">
                  <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={comment.includes("\n") ? 3 : 1} placeholder="Kommentar schreiben …"
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendComment(); } }}
                    className="w-full resize-none bg-transparent outline-none text-[13.5px] text-fg-strong placeholder:text-fg-subtle px-2 py-1.5" />
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] text-fg-muted">Enter sendet · Shift + Enter neue Zeile</span>
                    <Button size="sm" kind={comment.trim() ? "primary" : "secondary"} disabled={!comment.trim()} onClick={sendComment} icon={<MessageSquare size={13} />} sound={false}>Kommentieren</Button>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Eigenschaften */}
          <aside className="w-[236px] shrink-0 border-l border-[var(--separator)] p-4 space-y-1 self-stretch max-md:w-auto max-md:border-l-0 max-md:border-t max-md:pb-6">
            <Prop label="Status">
              <Picker block search={false} items={statusItems()} value={t.status} onSelect={(v) => { if (v === "done" && t.status !== "done") playUi("complete"); patch({ status: v as Status }); }}
                trigger={() => <PropBtn><StatusIcon status={t.status} />{STATUS_META[t.status].label}</PropBtn>} />
            </Prop>
            <Prop label="Priorität">
              <Picker block search={false} items={priorityItems()} value={String(t.priority)} onSelect={(v) => patch({ priority: Number(v) })}
                trigger={() => <PropBtn><PriorityIcon priority={t.priority} />{t.priority ? PRIORITY_LABEL[t.priority] : "Keine"}</PropBtn>} />
            </Prop>
            <Prop label="Zuweisung">
              <Picker block items={memberItems(members, me?.id)} value={t.assignee_id ?? ""} onSelect={(v) => patch({ assignee_id: v || null })} placeholder="Person suchen …"
                trigger={() => <PropBtn>{t.assignee_id ? <MemberAvatar members={members} id={t.assignee_id} size={18} /> : <User2 size={15} className="text-fg-subtle" />}<span className={t.assignee_id ? "" : "text-fg-muted"}>{t.assignee_id ? memberName(members, t.assignee_id) : "Niemand"}</span></PropBtn>} />
            </Prop>
            <Prop label="Fällig">
              <DateProp value={t.due_date} onChange={(v) => patch({ due_date: v })} chip={<DueChip due={t.due_date} done={!["todo", "backlog", "in_progress", "review"].includes(t.status)} className="!px-0 !bg-transparent" />} />
            </Prop>
            <Prop label="Start">
              <DateProp value={t.start_date} onChange={(v) => patch({ start_date: v })} chip={t.start_date ? <span className="text-[13px] tabular-nums">{fmtDue(t.start_date)}</span> : null} />
            </Prop>
            <Prop label="Projekt">
              <Picker block items={[{ value: "", label: "Kein Projekt", icon: <FolderKanban size={14} className="text-fg-subtle" /> }, ...projects.filter((p) => p.status === "active" || p.id === t.project_id).map((p) => ({ value: p.id, label: p.name, icon: p.icon ? <span>{p.icon}</span> : <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} /> }))]}
                value={t.project_id ?? ""} onSelect={(v) => patch({ project_id: v || null })} placeholder="Projekt suchen …"
                trigger={() => <PropBtn>{project ? <>{project.icon ? <span>{project.icon}</span> : <span className="w-2.5 h-2.5 rounded-full" style={{ background: project.color }} />}<span className="truncate">{project.name}</span></> : <><FolderKanban size={15} className="text-fg-subtle" /><span className="text-fg-muted">Kein Projekt</span></>}</PropBtn>} />
            </Prop>
            <Prop label="Schätzung">
              <Picker block search={false} items={[["", "Keine"], ["15", "15 min"], ["30", "30 min"], ["60", "1 h"], ["120", "2 h"], ["240", "4 h"], ["480", "1 Tag"], ["960", "2 Tage"]].map(([v, l]) => ({ value: v, label: l }))}
                value={t.estimate_minutes == null ? "" : String(t.estimate_minutes)} onSelect={(v) => patch({ estimate_minutes: v ? Number(v) : null })}
                trigger={() => <PropBtn><Hourglass size={15} className="text-fg-subtle" /><span className={t.estimate_minutes == null ? "text-fg-muted" : ""}>{fmtEstimate(t.estimate_minutes)}</span></PropBtn>} />
            </Prop>
            <div className="pt-2">
              <div className="text-[12px] text-fg-muted mb-1.5 flex items-center gap-1.5"><Tag size={12} /> Labels</div>
              <div className="flex flex-wrap gap-1">
                {t.labels.map((l) => <LabelChip key={l} label={l} onRemove={() => patch({ labels: t.labels.filter((x) => x !== l) })} />)}
              </div>
              <input value={labelDraft} onChange={(e) => setLabelDraft(e.target.value)} placeholder="+ Label"
                onKeyDown={(e) => { if (e.key === "Enter" && labelDraft.trim()) { patch({ labels: [...t.labels, labelDraft.trim()] }); setLabelDraft(""); } }}
                className="mt-1.5 w-full h-7 px-2 rounded-lg bg-transparent hover:bg-bg-hover focus:bg-bg-hover outline-none text-[12.5px] text-fg-strong placeholder:text-fg-subtle" />
            </div>
            <div className="pt-4 mt-3 border-t border-[var(--separator)] text-[11.5px] text-fg-muted space-y-1">
              <div>Erstellt {relTime(t.created_at)}{t.created_by ? ` von ${memberName(members, t.created_by)}` : ""}</div>
              <div>Aktualisiert {relTime(t.updated_at)}</div>
              {t.completed_at && <div>Erledigt {relTime(t.completed_at)}</div>}
            </div>
            <div className="pt-3">
              <Button kind="ghost" size="sm" className="!text-danger w-full !justify-start" icon={<Trash2 size={13} />} onClick={del}>Aufgabe löschen</Button>
            </div>
          </aside>
        </div>
      )}
    </Sheet>
  );
}

function Prop({ label, children }: { label: string; children: ReactNode }) {
  return <div className="flex items-center gap-2 min-h-[34px]"><div className="w-[68px] shrink-0 text-[12px] text-fg-muted">{label}</div><div className="flex-1 min-w-0">{children}</div></div>;
}
function PropBtn({ children }: { children: ReactNode }) {
  return <button className="w-full flex items-center gap-2 h-8 px-2 -mx-2 rounded-lg hover:bg-bg-hover text-[13px] text-fg-strong text-left min-w-0 whitespace-nowrap overflow-hidden">{children}</button>;
}
function DateProp({ value, onChange, chip }: { value: string | null; onChange: (v: string | null) => void; chip: ReactNode }) {
  const quick: [string, string][] = [[today(), "Heute"], [addDays(today(), 1), "Morgen"], [addDays(today(), 7), "In einer Woche"]];
  return (
    <Picker block search={false} width={220} value={value} onSelect={(v) => onChange(v === "none" ? null : v)}
      items={[...quick.map(([v, l]) => ({ value: v, label: l, hint: new Date(v + "T12:00").toLocaleDateString("de-DE", { day: "numeric", month: "short" }) })), ...(value ? [{ value: "none", label: "Entfernen" }] : [])]}
      footer={<input type="date" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className="field !h-8 !text-[12.5px]" aria-label="Datum wählen" />}
      trigger={() => <PropBtn>{value ? chip : <><CalendarDays size={15} className="text-fg-subtle" /><span className="text-fg-muted">Kein Datum</span></>}</PropBtn>} />
  );
}

