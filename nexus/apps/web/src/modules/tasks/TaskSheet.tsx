// Detailansicht einer Aufgabe als Schublade rechts.
import { t as tr, getLocale } from "../../i18n";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, CalendarDays, CornerDownLeft, FolderKanban, Hourglass, Plus, Tag, Trash2, User2, Pencil, MessageSquare, ChevronRight } from "lucide-react";
import { api } from "../../api";
import { useStore } from "../../store";
import { renderMarkdown } from "../../markdown";
import { Sheet, Button, Skeleton, toast, confirmDialog, Avatar } from "../../components/ui";
import { motion, AnimatePresence, spring } from "../../design/motion";
import { playUi } from "../../design/sounds";
import TaskWorkSection from "../team/TaskWork";
import { AssistMenu } from "../assist/AssistMenu";
import { SubTree, RecurrenceProp, DepsSection, TimeSection, LabelPicker, MentionBox } from "./SheetParts";
import {
  type Task, type Project, type Status, type LabelInfo, fmtMinutes as fmtMin, STATUS_META, PRIORITY_LABEL, StatusIcon, PriorityIcon, CheckCircle, DueChip, LabelChip, MemberAvatar, Picker,
  statusItems, priorityItems, memberItems, memberName, cx, useHubUpdates, fmtDue, addDays, today, describeRecurrence,
} from "./shared";

type Detail = { task: Task; subtasks: Task[]; comments: any[]; activity: any[]; parent: Task | null; blockers: Task[]; blocking: Task[]; time: any[] };

const FIELD_LABEL: Record<string, string> = {
  title: tr("calendarEventDialog.titel"), description: tr("guildSettings.beschreibung"), status: "Status", priority: tr("tasksBulkBar.prioritaet"), assignee_id: tr("tasksTaskSheet.zuweisung"), due_date: tr("tasksTaskSheet.faelligkeit"),
  start_date: "Start", estimate_minutes: tr("tasksTaskSheet.schaetzung"), labels: "Labels", project_id: tr("calendarTimeExtras.projekt"), parent_id: tr("tasksTaskSheet.uebergeordnete_aufgabe"), recurrence: tr("calendarEventDialog.wiederholung"), blocked_by: tr("tasksTaskSheet.abhaengigkeiten"),
};

function relTime(d: string) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return "gerade eben";
  if (s < 3600) return `vor ${Math.floor(s / 60)} Min.`;
  if (s < 86400) return `vor ${Math.floor(s / 3600)} Std.`;
  if (s < 86400 * 7) return `vor ${Math.floor(s / 86400)} T.`;
  return new Date(d).toLocaleDateString(getLocale(), { day: "numeric", month: "short" });
}
const fmtEstimate = (m: number | null) => (m == null ? "—" : m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`);

export default function TaskSheet({ guild, taskId, projects, allLabels = [], onClose, onOpen, onChanged }: {
  guild: any; taskId: string; projects: Project[]; allLabels?: LabelInfo[]; onClose: () => void; onOpen: (id: string) => void; onChanged?: (t: Task | null) => void;
}) {
  const members = useStore((s) => s.members[guild.id]) ?? [];
  const me = useStore((s) => s.me);
  const [d, setD] = useState<Detail | null>(null);
  const [desc, setDesc] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [sub, setSub] = useState("");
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
    if (!t || !(await confirmDialog({ title: tr("tasksTaskSheet.key_loeschen", { key: t.key }), text: tr("tasksTaskSheet.die_aufgabe_wird_mit_unteraufgaben"), confirm: tr("chatChatPanel.loeschen"), danger: true }))) return;
    await api(`/guilds/${guild.id}/tasks/${t.id}`, { method: "DELETE" });
    toast(tr("tasksTaskSheet.key_geloescht", { key: t.key }), { kind: "info" });
    onChanged?.(null);
    onClose();
  };
  const addSub = async () => {
    if (!t || !sub.trim()) return;
    const title = sub.trim(); setSub("");
    try { await api(`/guilds/${guild.id}/tasks/${t.id}/subtasks`, { body: { title } }); playUi("success"); load(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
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
  const withMentions = (text: string) => text.replace(/(^|[\s(])@([\p{L}\p{N}_.-]{2,32})/gu, (all, pre, n) => { const u = members.find((m: any) => m.username?.toLowerCase() === String(n).toLowerCase()); return u ? `${pre}<@${u.id}>` : all; });
  const timeline = d ? [...d.activity.filter((a) => a.kind !== "commented").map((a) => ({ ...a, _t: "a" })), ...d.comments.map((c) => ({ ...c, _t: "c" }))]
    .sort((a, b) => a.created_at.localeCompare(b.created_at)) : [];

  const describe = (a: any) => {
    const who = <b className="font-medium text-fg">{a.actor?.display_name ?? tr("callLobby.jemand")}</b>;
    if (a.kind === "created") return <>{who} hat die Aufgabe erstellt</>;
    if (a.kind === "recurred") return <>{who} hat die Aufgabe erledigt – nächste Wiederholung <b className="font-medium text-fg">{a.new_value?.key}</b> ist fällig {a.new_value?.due_date ? fmtDue(a.new_value.due_date) : ""}</>;
    if (a.kind === "rule") return <><b className="font-medium text-fg">{tr("tasksTaskSheet.regel")}</b> „{a.new_value?.rule || "ohne Namen"}“ ausgeführt</>;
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
      if (a.field === "recurrence") return describeRecurrence(x);
      if (a.field === "blocked_by") return `${(x as string[]).length} Aufgabe(n)`;
      return String(x);
    };
    if (a.field === "description") return <>{who} hat die Beschreibung bearbeitet</>;
    if (a.field === "title") return <>{who} hat den Titel geändert in „{a.new_value}“</>;
    return <>{who} hat {f} geändert: <span className="text-fg-muted line-through decoration-1">{v(a.old_value)}</span> → <span className="text-fg">{v(a.new_value)}</span></>;
  };

  return (
    <Sheet width={860} onClose={onClose} title={
      <div className="flex items-center gap-2 text-[13px] font-medium text-fg-muted min-w-0">
        {project ? <span className="inline-flex items-center gap-1.5 truncate">{project.icon ?? <span className="w-2 h-2 rounded-full" style={{ background: project.color }} />}{project.name}</span> : <span>{tr("crmDetail.aufgaben")}</span>}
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
              <textarea ref={titleRef} key={t.id} defaultValue={t.title} rows={1} aria-label={tr("calendarEventDialog.titel")}
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.title) patch({ title: v }); else e.target.value = t.title; }}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } }}
                onInput={(e) => { const el = e.currentTarget; el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; }}
                className={cx("flex-1 resize-none bg-transparent outline-none text-[22px] font-semibold tracking-tight text-fg-strong leading-snug py-1 rounded-lg focus:bg-bg-hover px-1 -mx-1", t.status === "done" && "text-fg-muted")}
                style={{ fontFamily: "var(--font-display)" }} />
            </div>

            <div className="mt-1.5 ml-8"><AssistMenu guildId={guild.id} testId="assist-task" items={[{ action: "task.refine", ref: { task_id: t.id } }, { action: "task.subtasks", ref: { task_id: t.id } }]} /></div>

            {/* Beschreibung */}
            <div className="mt-3 ml-8">
              {desc !== null ? (
                <div>
                  <textarea autoFocus value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={tr("tasksTaskSheet.beschreibung_in_markdown")}
                    onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { patch({ description: desc }); setDesc(null); } if (e.key === "Escape") { e.stopPropagation(); setDesc(null); } }}
                    className="field min-h-[140px] resize-y font-[inherit] text-[14px] leading-relaxed" />
                  <div className="flex items-center justify-end gap-2 mt-2">
                    <span className="text-[11.5px] text-fg-muted mr-auto">{tr("tasksTaskSheet.markdown_strg_enter_speichert")}</span>
                    <Button kind="ghost" size="sm" onClick={() => setDesc(null)}>{tr("chatChatDialogs.abbrechen")}</Button>
                    <Button size="sm" onClick={() => { patch({ description: desc }); setDesc(null); }}>{tr("chatMessageItem.speichern")}</Button>
                  </div>
                </div>
              ) : t.description ? (
                <div className="group relative rounded-lg -mx-2 px-2 py-1.5 hover:bg-bg-hover cursor-text md text-[14px] leading-relaxed text-fg" onClick={(e) => { if ((e.target as HTMLElement).tagName !== "A") setDesc(t.description); }}
                  dangerouslySetInnerHTML={{ __html: renderMarkdown(t.description, { users: userNames }) }} />
              ) : (
                <button className="text-[14px] text-fg-muted hover:text-fg-muted inline-flex items-center gap-1.5 py-1" onClick={() => setDesc("")}><Pencil size={13} /> {tr("tasksTaskSheet.beschreibung_hinzufuegen")}</button>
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
              <SubTree guildId={guild.id} parentId={t.id} members={members} seed={d.subtasks} onOpen={onOpen} onToggled={() => { onChanged?.(null); load(); }} />
              <div className="flex items-center gap-2.5 h-9 px-2 -mx-2 rounded-lg focus-within:bg-bg-hover">
                <Plus size={15} className="text-fg-subtle" />
                <input value={sub} onChange={(e) => setSub(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addSub()} placeholder={tr("tasksTaskSheet.unteraufgabe_hinzufuegen")}
                  className="flex-1 bg-transparent outline-none text-[13.5px] text-fg-strong placeholder:text-fg-subtle" />
                {sub && <CornerDownLeft size={13} className="text-fg-subtle" />}
              </div>
            </section>

            {/* Team-Arbeit: an Claude übergeben (modules/team) */}
            <TaskWorkSection guildId={guild.id} taskId={t.id} open={t.status !== "done" && t.status !== "canceled"} />

            {/* Abhängigkeiten */}
            <DepsSection guildId={guild.id} task={t} blockers={d.blockers} blocking={d.blocking} onOpen={onOpen} onChange={(ids) => patch({ blocked_by: ids } as any)} />

            {/* Zeit */}
            <TimeSection guildId={guild.id} task={t} entries={d.time} members={members} meId={me?.id} onChanged={() => { onChanged?.(null); load(); }} />

            {/* Verlauf + Kommentare */}
            <section className="mt-7 pb-4">
              <div className="section-label mb-3">{tr("tasksTaskSheet.aktivitaet")}</div>
              <div className="relative">
                <div className="absolute left-[11px] top-2 bottom-2 w-px bg-[var(--separator)]" />
                <div className="space-y-3">
                  {timeline.map((x) => x._t === "c" ? (
                    <motion.div key={x.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="relative flex gap-3 group">
                      <div className="relative z-[1]"><Avatar user={x.author ?? { display_name: "?" }} size={24} /></div>
                      <div className="flex-1 min-w-0 surface !rounded-xl px-3.5 py-2.5">
                        <div className="flex items-center gap-2 text-[12.5px]">
                          <span className="font-semibold text-fg-strong">{x.author?.display_name ?? tr("callcalls.unbekannt")}</span>
                          <span className="text-fg-muted">{relTime(x.created_at)}</span>
                          {(x.author_id === me?.id) && <button className="ml-auto text-fg-muted hover:text-danger opacity-0 group-hover:opacity-100" onClick={() => delComment(x)} aria-label={tr("tasksTaskSheet.kommentar_loeschen")}><Trash2 size={13} /></button>}
                        </div>
                        <div className="md text-[13.5px] text-fg mt-1 leading-relaxed" dangerouslySetInnerHTML={{ __html: renderMarkdown(withMentions(x.content), { users: userNames }) }} />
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
                  <MentionBox value={comment} onChange={setComment} onSubmit={sendComment} members={members} rows={comment.includes("\n") ? 3 : 1} placeholder={tr("tasksTaskSheet.kommentar_schreiben_erwaehnt_jemanden")} />
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] text-fg-muted">{tr("tasksTaskSheet.enter_sendet_erwaehnt_shift_enter")}</span>
                    <Button size="sm" kind={comment.trim() ? "primary" : "secondary"} disabled={!comment.trim()} onClick={sendComment} icon={<MessageSquare size={13} />} sound={false}>{tr("tasksTaskSheet.kommentieren")}</Button>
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
            <Prop label={tr("tasksBulkBar.prioritaet")}>
              <Picker block search={false} items={priorityItems()} value={String(t.priority)} onSelect={(v) => patch({ priority: Number(v) })}
                trigger={() => <PropBtn><PriorityIcon priority={t.priority} />{t.priority ? PRIORITY_LABEL[t.priority] : tr("calendarEventDialog.keine")}</PropBtn>} />
            </Prop>
            <Prop label={tr("tasksTaskSheet.zuweisung")}>
              <Picker block items={memberItems(members, me?.id)} value={t.assignee_id ?? ""} onSelect={(v) => patch({ assignee_id: v || null })} placeholder={tr("tasksBulkBar.person_suchen")}
                trigger={() => <PropBtn>{t.assignee_id ? <MemberAvatar members={members} id={t.assignee_id} size={18} /> : <User2 size={15} className="text-fg-subtle" />}<span className={t.assignee_id ? "" : "text-fg-muted"}>{t.assignee_id ? memberName(members, t.assignee_id) : tr("socialEditor.niemand")}</span></PropBtn>} />
            </Prop>
            <Prop label={tr("crmDetail.faellig")}>
              <DateProp value={t.due_date} onChange={(v) => patch({ due_date: v })} chip={<DueChip due={t.due_date} done={!["todo", "backlog", "in_progress", "review"].includes(t.status)} className="!px-0 !bg-transparent" />} />
            </Prop>
            <Prop label="Start">
              <DateProp value={t.start_date} onChange={(v) => patch({ start_date: v })} chip={t.start_date ? <span className="text-[13px] tabular-nums">{fmtDue(t.start_date)}</span> : null} />
            </Prop>
            <Prop label={tr("tasksTaskSheet.wiederholt")}>
              <RecurrenceProp value={t.recurrence} onChange={(r) => patch({ recurrence: r } as any)} />
            </Prop>
            <Prop label={tr("calendarTimeExtras.projekt")}>
              <Picker block items={[{ value: "", label: tr("tasksBulkBar.kein_projekt"), icon: <FolderKanban size={14} className="text-fg-subtle" /> }, ...projects.filter((p) => p.status === "active" || p.id === t.project_id).map((p) => ({ value: p.id, label: p.name, icon: p.icon ? <span>{p.icon}</span> : <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} /> }))]}
                value={t.project_id ?? ""} onSelect={(v) => patch({ project_id: v || null })} placeholder={tr("tasksBulkBar.projekt_suchen")}
                trigger={() => <PropBtn>{project ? <>{project.icon ? <span>{project.icon}</span> : <span className="w-2.5 h-2.5 rounded-full" style={{ background: project.color }} />}<span className="truncate">{project.name}</span></> : <><FolderKanban size={15} className="text-fg-subtle" /><span className="text-fg-muted">{tr("tasksBulkBar.kein_projekt")}</span></>}</PropBtn>} />
            </Prop>
            <Prop label={tr("tasksTaskSheet.schaetzung")}>
              <Picker block search={false} items={[["", "Keine"], ["15", "15 min"], ["30", "30 min"], ["60", "1 h"], ["120", "2 h"], ["240", "4 h"], ["480", "1 Tag"], ["960", tr("tasksTaskSheet.2_tage")]].map(([v, l]) => ({ value: v, label: l }))}
                value={t.estimate_minutes == null ? "" : String(t.estimate_minutes)} onSelect={(v) => patch({ estimate_minutes: v ? Number(v) : null })}
                trigger={() => <PropBtn><Hourglass size={15} className="text-fg-subtle" /><span className={t.estimate_minutes == null ? "text-fg-muted" : ""}>{fmtEstimate(t.estimate_minutes)}</span></PropBtn>} />
            </Prop>
            <div className="pt-2"><LabelPicker labels={t.labels} all={allLabels} onChange={(l) => patch({ labels: l })} /></div>
            <div className="pt-4 mt-3 border-t border-[var(--separator)] text-[11.5px] text-fg-muted space-y-1">
              <div>Erstellt {relTime(t.created_at)}{t.created_by ? ` von ${memberName(members, t.created_by)}` : ""}</div>
              <div>Aktualisiert {relTime(t.updated_at)}</div>
              {t.completed_at && <div>Erledigt {relTime(t.completed_at)}</div>}
            </div>
            <div className="pt-3">
              <Button kind="ghost" size="sm" className="!text-danger w-full !justify-start" icon={<Trash2 size={13} />} onClick={del}>{tr("tasksTaskSheet.aufgabe_loeschen")}</Button>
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
      items={[...quick.map(([v, l]) => ({ value: v, label: l, hint: new Date(v + "T12:00").toLocaleDateString(getLocale(), { day: "numeric", month: "short" }) })), ...(value ? [{ value: "none", label: tr("callRoster.entfernen") }] : [])]}
      footer={<input type="date" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className="field !h-8 !text-[12.5px]" aria-label={tr("tasksBulkBar.datum_waehlen")} />}
      trigger={() => <PropBtn>{value ? chip : <><CalendarDays size={15} className="text-fg-subtle" /><span className="text-fg-muted">{tr("tasksTaskSheet.kein_datum")}</span></>}</PropBtn>} />
  );
}

