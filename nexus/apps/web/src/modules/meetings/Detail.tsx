// Detailansicht einer Besprechung: Zusammenfassung (Claude), Beschlüsse, offene Fragen, Aufgaben, Teilnehmer/Einwilligung, Transkript, Aktionen.
import { t, fmtDateTime } from "../../i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sparkles, Trash2, CheckSquare, BookOpen, FilePlus2, Square, Pencil, Download, CalendarDays, ShieldCheck, Lock, Loader2, StickyNote, Send, Mic, FileUp, AlertTriangle, Info } from "lucide-react";
import { api, BASE } from "../../api";
import { useStore } from "../../store";
import { Avatar, Badge, Button, Input, Modal, Select, Skeleton, Textarea, confirmDialog, toast } from "../../components/ui";
import { useHubUpdates } from "../tasks/shared";
import { openTarget } from "../../deeplink";
import { playUi } from "../../design/sounds";
import { COLOR, consentLabel, fmtClock, fmtSpan, splitHits, type MeetingDetail, type MeetingSummary } from "./shared";
import { PublishDialog, TasksDialog, TranscriptDialog } from "./Dialogs";
import { AssistMenu } from "../assist/AssistMenu";

const Section = ({ title, icon, children, testid }: { title: string; icon?: React.ReactNode; children: React.ReactNode; testid?: string }) => (
  <section className="surface p-4 rounded-2xl" data-testid={testid}>
    <h3 className="text-[12.5px] font-semibold text-fg-muted uppercase tracking-wide flex items-center gap-1.5 mb-2.5">{icon}{title}</h3>
    {children}
  </section>
);

export default function Detail({ gid, id, q, onGone, onChanged }: { gid: string; id: string; q: string; onGone: () => void; onChanged: () => void }) {
  const me = useStore((s) => s.me);
  const guild = useStore((s) => s.guilds.find((g) => g.id === gid));
  const [d, setD] = useState<MeetingDetail | null>(null);
  const [err, setErr] = useState("");
  const [dlg, setDlg] = useState<null | "tasks" | "publish" | "paste" | "edit" | "summary" | "sumchan">(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [tq, setTq] = useState(q);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const my = ++seq.current;
    try { const r = await api<MeetingDetail>(`/meetings/${id}`); if (my === seq.current) { setD(r); setErr(""); } }
    catch (e: any) { if (my === seq.current) { if (/nicht gefunden/i.test(e.message)) onGone(); else setErr(e.message); } }
  }, [id, onGone]);
  useEffect(() => { load(); }, [load]);
  useHubUpdates(gid, ["meetings"], load);
  useEffect(() => setTq(q), [q]);

  const act = async (key: string, fn: () => Promise<any>, ok?: string) => {
    setBusy(key);
    try { await fn(); if (ok) toast(ok, { kind: "success" }); await load(); onChanged(); } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(""); }
  };

  const segs = d?.segments ?? [];
  const shown = useMemo(() => { const w = tq.trim().toLowerCase().split(/\s+/).filter(Boolean); return w.length ? segs.filter((s) => w.every((x) => `${s.speaker} ${s.text}`.toLowerCase().includes(x))) : segs; }, [segs, tq]);

  if (err) return <div className="p-6"><div role="alert" className="text-danger text-[13.5px]">{err}</div></div>;
  if (!d) return <div className="p-5 flex flex-col gap-3"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-24" /><Skeleton className="h-40" /></div>;

  const s = d.summary;
  const openTasks = s?.tasks.filter((x) => !x.task_id).length ?? 0;
  const summarize = (channel?: string) => act("sum", () => api(`/meetings/${d.id}/summarize`, { body: { channel_id: channel ?? null } }));
  const startSummary = () => (d.channel_id ? summarize() : setDlg("sumchan"));

  return (
    <div className="flex-1 min-h-0 overflow-y-auto" data-testid="meeting-detail">
      <div className="mx-auto w-full max-w-[860px] p-5 max-md:p-4 flex flex-col gap-4">
        {/* Kopf */}
        <div>
          <div className="flex items-start gap-2">
            <h2 className="text-[20px] font-semibold text-fg-strong tracking-tight flex-1 min-w-0 break-words" style={{ fontFamily: "var(--font-display)" }} data-testid="detail-title">{d.title}</h2>
            {d.status === "live" && <Badge tone="danger"><span className="w-1.5 h-1.5 rounded-full bg-danger animate-pulse" />{t("meetings.live")}</Badge>}
            {d.published_at && <Badge tone="ok">{t("meetings.published")}</Badge>}
          </div>
          <div className="text-[13px] text-fg-muted mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{d.status === "live" ? fmtDateTime(d.started_at) : fmtSpan(d)}</span>
            {d.creator_name && <span>{t("meetings.by", { name: d.creator_name })}</span>}
            {d.event && <button onClick={() => openTarget({ guildId: gid, channelId: "hub:calendar", kind: "event", id: d.event!.id })} className="press inline-flex items-center gap-1 text-brand hover:underline" data-testid="detail-event"><CalendarDays size={13} />{d.event.title}</button>}
          </div>
        </div>

        {/* Teilnehmer & Einwilligung */}
        <Section title={t("meetings.participants")} icon={<ShieldCheck size={13} />} testid="detail-participants">
          <div className="flex flex-wrap gap-2">
            {d.participants.map((p) => (
              <span key={p.user_id} className="inline-flex items-center gap-2 h-8 pl-1 pr-3 rounded-full bg-bg-3 text-[12.5px]" data-testid="participant">
                <Avatar user={{ display_name: p.display_name, avatar_url: p.avatar_url }} size={24} />
                <span className="text-fg-strong">{p.user_id === me?.id ? t("meetings.you") : p.display_name}</span>
                <span className={p.consent === "granted" ? "text-ok" : "text-fg-subtle"}>{consentLabel(p.consent)}</span>
              </span>
            ))}
          </div>
          <p className="text-[12px] text-fg-subtle mt-2.5 leading-relaxed flex gap-1.5"><Info size={12} className="mt-0.5 shrink-0" />{t("meetings.privacy_note")}</p>
        </Section>

        {d.restricted ? (
          <div className="surface p-6 rounded-2xl text-center" data-testid="detail-restricted">
            <Lock size={22} className="mx-auto text-fg-subtle mb-2" />
            <div className="text-[14.5px] font-semibold text-fg-strong">{t("meetings.restricted_title")}</div>
            <p className="text-[13px] text-fg-muted mt-1 max-w-md mx-auto">{t("meetings.restricted_text")}</p>
          </div>
        ) : (
          <>
            {/* Aktionen */}
            <div className="flex flex-wrap items-center gap-2" data-testid="detail-actions">
              <Button size="sm" icon={busy === "sum" || d.summary_status === "pending" ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} disabled={d.status === "live" || d.summary_status === "pending" || busy === "sum" || d.segment_count === 0}
                onClick={startSummary} data-testid="btn-summarize" title={d.status === "live" ? t("meetings.sum_after_end") : d.segment_count === 0 ? t("meetings.sum_need_content") : undefined}>
                {s ? t("meetings.sum_again") : t("meetings.sum_with_claude")}
              </Button>
              {s && s.tasks.length > 0 && <Button size="sm" kind="secondary" icon={<CheckSquare size={14} />} onClick={() => setDlg("tasks")} data-testid="btn-tasks">{t("meetings.tasks_btn", { count: openTasks })}</Button>}
              {s && <Button size="sm" kind="secondary" icon={<BookOpen size={14} />} onClick={() => setDlg("publish")} data-testid="btn-publish">{t("meetings.pub_btn")}</Button>}
              {d.status === "ended" && d.segment_count > 0 && <AssistMenu guildId={gid} testId="assist-meeting" items={[{ action: "meeting.tasks", ref: { meeting_id: d.id } }]} />}
              {d.can_contribute && <Button size="sm" kind="secondary" icon={<FilePlus2 size={14} />} onClick={() => setDlg("paste")} data-testid="btn-paste">{t("meetings.tr_title")}</Button>}
              {d.is_creator && d.status === "live" && <Button size="sm" kind="secondary" icon={<Square size={13} />} onClick={() => act("end", () => api(`/meetings/${d.id}/end`, { body: {} }))}>{t("meetings.end")}</Button>}
              <div className="flex-1" />
              {(d.is_creator || d.can_delete) && <Button size="sm" kind="ghost" icon={<Pencil size={14} />} onClick={() => setDlg("edit")} aria-label={t("meetings.edit")} data-testid="btn-edit">{t("meetings.edit")}</Button>}
              {s !== null && <Button size="sm" kind="ghost" onClick={() => setDlg("summary")} data-testid="btn-edit-summary">{t("meetings.edit_summary")}</Button>}
              {s === null && d.summary_status !== "pending" && <Button size="sm" kind="ghost" onClick={() => setDlg("summary")} data-testid="btn-write-summary">{t("meetings.write_summary")}</Button>}
            </div>

            {d.summary_status === "pending" && (
              <div className="surface p-4 rounded-2xl flex items-center gap-3" role="status" data-testid="summary-pending"><Loader2 size={18} className="animate-spin text-brand shrink-0" /><div><div className="text-[13.5px] font-medium text-fg-strong">{t("meetings.sum_running")}</div><div className="text-[12.5px] text-fg-muted">{t("meetings.sum_running_text")}</div></div></div>
            )}
            {d.summary_status === "error" && (
              <div className="rounded-2xl p-4 flex items-start gap-3 bg-danger/10" role="alert" data-testid="summary-error"><AlertTriangle size={18} className="text-danger shrink-0 mt-0.5" /><div className="flex-1 min-w-0"><div className="text-[13.5px] font-medium text-fg-strong">{t("meetings.sum_failed")}</div><div className="text-[12.5px] text-fg-muted break-words">{d.summary_error}</div></div><Button size="sm" kind="secondary" onClick={startSummary}>{t("meetings.retry")}</Button></div>
            )}

            {s && (
              <>
                {s.summary && <Section title={t("meetings.s_summary")} icon={<Sparkles size={13} />} testid="sum-summary"><p className="text-[14px] text-fg leading-relaxed whitespace-pre-wrap">{s.summary}</p></Section>}
                {s.decisions.length > 0 && <Section title={t("meetings.s_decisions")} testid="sum-decisions"><ul className="list-disc pl-5 space-y-1.5 text-[14px] text-fg">{s.decisions.map((x, i) => <li key={i}>{x}</li>)}</ul></Section>}
                {s.open_questions.length > 0 && <Section title={t("meetings.s_questions")} testid="sum-questions"><ul className="list-disc pl-5 space-y-1.5 text-[14px] text-fg">{s.open_questions.map((x, i) => <li key={i}>{x}</li>)}</ul></Section>}
                {s.tasks.length > 0 && (
                  <Section title={t("meetings.s_tasks")} testid="sum-tasks">
                    <ul className="flex flex-col gap-2">
                      {s.tasks.map((x, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-[14px]">
                          <CheckSquare size={16} className={`mt-0.5 shrink-0 ${x.task_id ? "text-ok" : "text-fg-subtle"}`} />
                          <div className="min-w-0 flex-1"><span className="text-fg">{x.title}</span>
                            <div className="text-[12.5px] text-fg-muted">{x.assignee_name ?? t("meetings.tasks_nobody")}{x.due_date ? ` · ${t("meetings.due", { date: x.due_date.split("-").reverse().join(".") })}` : ""}{x.task_id ? ` · ${t("meetings.tasks_exists")}` : ""}</div></div>
                        </li>
                      ))}
                    </ul>
                  </Section>
                )}
                <p className="text-[12px] text-fg-subtle -mt-2">{t("meetings.ai_note")}</p>
              </>
            )}

            {/* Transkript */}
            <Section title={t("meetings.transcript")} icon={<Mic size={13} />} testid="detail-transcript">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <input className="field flex-1 min-w-[160px] !h-9" value={tq} onChange={(e) => setTq(e.target.value)} placeholder={t("meetings.tr_search")} aria-label={t("meetings.tr_search")} data-testid="transcript-search" />
                {segs.length > 0 && <a className="press h-9 px-3 rounded-[10px] text-[13px] inline-flex items-center gap-1.5 bg-bg-3 text-fg hover:bg-bg-active" href={`${BASE}/api/meetings/${d.id}/transcript.txt`} download><Download size={14} />{t("meetings.download")}</a>}
                {segs.some((x) => x.mine) && <Button size="sm" kind="ghost" icon={<Trash2 size={14} />} onClick={async () => { if (await confirmDialog({ title: t("meetings.del_mine_title"), text: t("meetings.del_mine_text"), confirm: t("meetings.del_mine_do"), danger: true })) act("mine", () => api(`/meetings/${d.id}/segments/mine`, { method: "DELETE" }), t("meetings.del_mine_done")); }} data-testid="del-mine">{t("meetings.del_mine")}</Button>}
              </div>
              {segs.length === 0
                ? <div className="text-center py-6"><p className="text-[13px] text-fg-muted max-w-md mx-auto">{t("meetings.tr_empty")}</p>{d.can_contribute && <Button size="sm" kind="secondary" className="mt-3" icon={<FileUp size={14} />} onClick={() => setDlg("paste")}>{t("meetings.tr_title")}</Button>}</div>
                : <div className="flex flex-col gap-1.5 max-h-[460px] overflow-y-auto pr-1" data-testid="segments">
                    {shown.length === 0 && <p className="text-[13px] text-fg-muted py-3">{t("meetings.tr_nohits")}</p>}
                    {shown.map((x) => (
                      <div key={x.id} className="group flex gap-2.5 text-[13.5px] leading-snug py-1" data-testid="segment">
                        <span className="w-12 shrink-0 text-[11.5px] tabular-nums text-fg-subtle pt-0.5">{fmtClock(x.offset_ms)}</span>
                        <div className="min-w-0 flex-1"><span className="font-medium text-fg-strong">{x.user_id === me?.id ? t("meetings.you") : x.speaker}</span>
                          {x.source === "note" && <Badge className="ml-1.5">{t("meetings.note")}</Badge>}
                          <span className="text-fg"> {splitHits(x.text, tq).map((p, i) => p.h ? <mark key={i} className="bg-brand/25 text-inherit rounded px-0.5">{p.t}</mark> : <span key={i}>{p.t}</span>)}</span></div>
                        {(x.mine || d.is_creator) && <button className="opacity-0 group-hover:opacity-100 focus:opacity-100 max-md:opacity-60 text-fg-subtle hover:text-danger shrink-0 w-7 h-7 flex items-center justify-center" aria-label={t("meetings.del_seg")} onClick={() => act("seg", () => api(`/meetings/${d.id}/segments/${x.id}`, { method: "DELETE" }))}><Trash2 size={13} /></button>}
                      </div>
                    ))}
                  </div>}
              {d.can_contribute && (
                <form className="flex gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); const v = note.trim(); if (!v) return; setNote(""); act("note", () => api(`/meetings/${d.id}/notes`, { body: { text: v } })); }}>
                  <input className="field flex-1 min-w-0" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder={t("meetings.note_ph")} aria-label={t("meetings.note_ph")} data-testid="detail-note" />
                  <Button type="submit" kind="secondary" icon={<StickyNote size={14} />} disabled={!note.trim()}>{t("meetings.note_add")}</Button>
                </form>
              )}
            </Section>
            {(d.wiki_doc_id || d.message_id) && <p className="text-[12.5px] text-fg-muted flex items-center gap-1.5"><Send size={12} />{t("meetings.published_note", { date: d.published_at ? fmtDateTime(d.published_at) : "" })}</p>}
          </>
        )}

        {/* Datenschutz: Löschen */}
        {d.can_delete && (
          <div className="flex justify-end pt-2">
            <Button size="sm" kind="danger" icon={<Trash2 size={14} />} data-testid="btn-delete" onClick={async () => {
              const pub = !!(d.wiki_doc_id || d.message_id);
              if (!(await confirmDialog({ title: t("meetings.del_title"), text: t(pub ? "meetings.del_text_pub" : "meetings.del_text"), confirm: t("meetings.del_do"), danger: true }))) return;
              try { await api(`/meetings/${d.id}${pub ? "?remove_published=1" : ""}`, { method: "DELETE" }); playUi("close"); toast(t("meetings.del_done"), { kind: "success" }); onGone(); } catch (e: any) { toast(e.message, { kind: "error" }); }
            }}>{t("meetings.del_do")}</Button>
          </div>
        )}
      </div>

      {dlg === "tasks" && <TasksDialog meeting={d} onClose={() => setDlg(null)} onDone={() => { load(); onChanged(); }} />}
      {dlg === "publish" && <PublishDialog meeting={d} onClose={() => setDlg(null)} onDone={() => { load(); onChanged(); }} />}
      {dlg === "paste" && <TranscriptDialog meetingId={d.id} onClose={() => setDlg(null)} onDone={() => { load(); onChanged(); }} />}
      {dlg === "edit" && <EditDialog d={d} onClose={() => setDlg(null)} onDone={() => { load(); onChanged(); }} />}
      {dlg === "summary" && <SummaryDialog d={d} onClose={() => setDlg(null)} onDone={() => { load(); onChanged(); }} />}
      {dlg === "sumchan" && <ChannelDialog gid={gid} guild={guild} onClose={() => setDlg(null)} onPick={(c) => { setDlg(null); summarize(c); }} />}
    </div>
  );
}

function ChannelDialog({ guild, onClose, onPick }: { gid: string; guild: any; onClose: () => void; onPick: (c: string) => void }) {
  const chans = (guild?.channels ?? []).filter((c: any) => ["claude", "text"].includes(c.type));
  const [c, setC] = useState(chans.find((x: any) => x.type === "claude")?.id ?? chans[0]?.id ?? "");
  return (
    <Modal title={t("meetings.chan_title")} subtitle={t("meetings.chan_sub")} onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("meetings.cancel")}</Button><Button disabled={!c} onClick={() => onPick(c)} data-testid="chan-ok">{t("meetings.sum_with_claude")}</Button></>}>
      <Select label={t("meetings.chan_label")} value={c} onChange={(e: any) => setC(e.target.value)}>{chans.map((x: any) => <option key={x.id} value={x.id}>#{x.name}</option>)}</Select>
    </Modal>
  );
}

function EditDialog({ d, onClose, onDone }: { d: MeetingDetail; onClose: () => void; onDone: () => void }) {
  const [title, setTitle] = useState(d.title);
  const [eventId, setEventId] = useState(d.event?.id ?? "");
  const [events, setEvents] = useState<{ id: string; title: string; start: string }[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const base = new Date(d.started_at).getTime();
    const from = new Date(base - 3 * 864e5).toISOString(), to = new Date(base + 3 * 864e5).toISOString();
    api<any[]>(`/guilds/${d.guild_id}/events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`).then((r) => setEvents(r.map((e) => ({ id: e.id, title: e.title, start: e.start })))).catch(() => {});
  }, [d.guild_id, d.started_at]);
  const save = async () => { setBusy(true); try { await api(`/meetings/${d.id}`, { method: "PATCH", body: { title: title.trim(), event_id: eventId || null } }); onDone(); onClose(); } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); } };
  return (
    <Modal title={t("meetings.edit")} onClose={onClose} footer={<><Button kind="ghost" onClick={onClose}>{t("meetings.cancel")}</Button><Button loading={busy} disabled={!title.trim()} onClick={save} data-testid="edit-save">{t("meetings.save")}</Button></>}>
      <Input autoFocus label={t("meetings.field_title")} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} data-testid="edit-title" />
      <Select label={t("meetings.field_event")} hint={t("meetings.optional")} value={eventId} onChange={(e: any) => setEventId(e.target.value)}>
        <option value="">{t("meetings.no_event")}</option>
        {d.event && !events.some((e) => e.id === d.event!.id) && <option value={d.event.id}>{d.event.title}</option>}
        {events.map((e) => <option key={e.id} value={e.id}>{e.title} · {fmtDateTime(e.start)}</option>)}
      </Select>
    </Modal>
  );
}

/** Zusammenfassung von Hand schreiben oder von Claude erzeugte Fassung korrigieren. */
function SummaryDialog({ d, onClose, onDone }: { d: MeetingDetail; onClose: () => void; onDone: () => void }) {
  const s0: MeetingSummary = d.summary ?? { summary: "", decisions: [], open_questions: [], tasks: [] };
  const [summary, setSummary] = useState(s0.summary);
  const [decisions, setDecisions] = useState(s0.decisions.join("\n"));
  const [questions, setQuestions] = useState(s0.open_questions.join("\n"));
  const [tasks, setTasks] = useState(s0.tasks.map((x) => x.title + (x.assignee_name ? ` | ${x.assignee_name}` : "")).join("\n"));
  const [busy, setBusy] = useState(false);
  const lines = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean);
  const save = async () => {
    setBusy(true);
    try {
      const old = new Map(s0.tasks.map((x) => [x.title, x]));
      const ts = lines(tasks).map((l) => { const [title, who] = l.split("|").map((x) => x.trim()); const o = old.get(title); return { title, assignee_name: who || null, assignee_id: o && o.assignee_name === (who || null) ? o.assignee_id : null, due_date: o?.due_date ?? null, priority: o?.priority ?? 0, notes: o?.notes ?? "", task_id: o?.task_id ?? null }; });
      await api(`/meetings/${d.id}/summary`, { method: "PUT", body: { summary, decisions: lines(decisions), open_questions: lines(questions), tasks: ts } });
      playUi("success"); onDone(); onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Modal title={d.summary ? t("meetings.edit_summary") : t("meetings.write_summary")} size="lg" onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("meetings.cancel")}</Button><Button loading={busy} onClick={save} data-testid="summary-save">{t("meetings.save")}</Button></>}>
      <Textarea label={t("meetings.s_summary")} rows={5} value={summary} onChange={(e: any) => setSummary(e.target.value)} maxLength={8000} />
      <Textarea label={t("meetings.s_decisions")} hint={t("meetings.one_per_line")} rows={3} value={decisions} onChange={(e: any) => setDecisions(e.target.value)} />
      <Textarea label={t("meetings.s_questions")} hint={t("meetings.one_per_line")} rows={3} value={questions} onChange={(e: any) => setQuestions(e.target.value)} />
      <Textarea label={t("meetings.s_tasks")} hint={t("meetings.tasks_line_hint")} rows={3} value={tasks} onChange={(e: any) => setTasks(e.target.value)} />
    </Modal>
  );
}
