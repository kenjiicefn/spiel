// Dialoge der Besprechungen: Transkript einfügen/hochladen, neue (manuelle) Besprechung, Aufgaben aus Besprechung, Protokoll ablegen.
import { t, fmtDate } from "../../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { FileUp, Hash, MessageSquare, BookOpen, CheckSquare } from "lucide-react";
import { api } from "../../api";
import { useStore } from "../../store";
import { Badge, Button, Input, Modal, Select, Textarea, Toggle, toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { PRIO_LABELS, type Meeting, type TaskSuggestion } from "./shared";

// ------------------------------------------------------------------ Transkript einfügen / hochladen
export function TranscriptDialog({ meetingId, onClose, onDone }: { meetingId: string; onClose: () => void; onDone: () => void }) {
  const [text, setText] = useState("");
  const [speaker, setSpeaker] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const load = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 1_000_000) { setErr(t("meetings.tr_file_big")); return; }
    setErr(""); setText(await f.text());
  };
  const send = async () => {
    setBusy(true); setErr("");
    try {
      const r = await api<{ added: number }>(`/meetings/${meetingId}/transcript`, { body: { text, speaker: speaker.trim() || undefined } });
      playUi("success"); toast(t("meetings.tr_added", { count: r.added }), { kind: "success" }); onDone(); onClose();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={t("meetings.tr_title")} subtitle={t("meetings.tr_sub")} size="lg" onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("meetings.cancel")}</Button><Button loading={busy} disabled={!text.trim()} onClick={send} data-testid="transcript-send">{t("meetings.tr_add")}</Button></>}>
      <Textarea label={t("meetings.tr_text")} value={text} onChange={(e: any) => setText(e.target.value)} rows={10} maxLength={300000} data-testid="transcript-text"
        placeholder={"[00:00:05] Anna: Willkommen zur Besprechung.\n[00:00:12] Ben: Wir starten mit dem Budget.\n\n…"} hint={t("meetings.tr_hint")} />
      <div className="flex flex-wrap items-end gap-3">
        <Button kind="secondary" size="sm" icon={<FileUp size={14} />} onClick={() => file.current?.click()}>{t("meetings.tr_file")}</Button>
        <input ref={file} type="file" accept=".txt,.md,.vtt,.srt,.csv,text/plain" className="hidden" onChange={(e) => { load(e.target.files?.[0]); e.target.value = ""; }} data-testid="transcript-file" />
        <div className="flex-1 min-w-[200px]"><Input label={t("meetings.tr_speaker")} value={speaker} onChange={(e) => setSpeaker(e.target.value)} maxLength={40} placeholder={t("meetings.tr_speaker_ph")} wrapClassName="!mb-0" /></div>
      </div>
      <p className="text-[12px] text-fg-subtle mt-3 leading-relaxed">{t("meetings.tr_privacy")}</p>
      {err && <div role="alert" className="text-[12.5px] text-danger mt-2">{err}</div>}
    </Modal>
  );
}

// ------------------------------------------------------------------ Neue Besprechung (ohne Live-Call)
export function NewMeetingDialog({ gid, onClose, onCreated }: { gid: string; onClose: () => void; onCreated: (m: Meeting) => void }) {
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState(() => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); });
  const [eventId, setEventId] = useState("");
  const [events, setEvents] = useState<{ id: string; title: string; start: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    const from = new Date(Date.now() - 14 * 864e5).toISOString(), to = new Date(Date.now() + 2 * 864e5).toISOString();
    api<any[]>(`/guilds/${gid}/events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`).then((r) => setEvents(r.map((e) => ({ id: e.id, title: e.title, start: e.start })).sort((a, b) => b.start.localeCompare(a.start)))).catch(() => {});
  }, [gid]);
  const pickEvent = (id: string) => { setEventId(id); const e = events.find((x) => x.id === id); if (e) { if (!title.trim()) setTitle(e.title); const d = new Date(e.start); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); setWhen(d.toISOString().slice(0, 16)); } };
  const create = async () => {
    setBusy(true); setErr("");
    try {
      const m = await api<Meeting>(`/guilds/${gid}/meetings`, { body: { title: title.trim(), event_id: eventId || null, started_at: new Date(when).toISOString(), channel_id: null } });
      playUi("success"); onCreated(m); onClose();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={t("meetings.new_title")} subtitle={t("meetings.new_sub")} onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("meetings.cancel")}</Button><Button loading={busy} disabled={!title.trim()} onClick={create} data-testid="meeting-create">{t("meetings.new_create")}</Button></>}>
      <Input autoFocus label={t("meetings.field_title")} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} placeholder={t("meetings.title_ph")} data-testid="meeting-title"
        onKeyDown={(e) => { if (e.key === "Enter" && title.trim() && !busy) create(); }} />
      <Input type="datetime-local" label={t("meetings.field_when")} value={when} onChange={(e) => setWhen(e.target.value)} />
      <Select label={t("meetings.field_event")} hint={t("meetings.optional")} value={eventId} onChange={(e: any) => pickEvent(e.target.value)}>
        <option value="">{t("meetings.no_event")}</option>
        {events.map((e) => <option key={e.id} value={e.id}>{e.title} · {fmtDate(e.start)}</option>)}
      </Select>
      {err && <div role="alert" className="text-[12.5px] text-danger">{err}</div>}
    </Modal>
  );
}

// ------------------------------------------------------------------ Aufgaben aus Besprechung
type Row = TaskSuggestion & { index: number; on: boolean };
export function TasksDialog({ meeting, onClose, onDone }: { meeting: Meeting; onClose: () => void; onDone: (n: number) => void }) {
  const gid = meeting.guild_id;
  const members = (useStore((s) => s.members[gid]) ?? []).filter((m: any) => !m.is_bot);
  const [rows, setRows] = useState<Row[]>(() => (meeting.summary?.tasks ?? []).map((x, index) => ({ ...x, index, on: !x.task_id })));
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [project, setProject] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { api<any[]>(`/guilds/${gid}/projects`).then((r) => setProjects(r.filter((p) => !p.archived))).catch(() => {}); }, [gid]);
  const patch = (i: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.index === i ? { ...r, ...p } : r)));
  const chosen = rows.filter((r) => r.on && !r.task_id && r.title.trim());
  const labels = PRIO_LABELS();
  const create = async () => {
    setBusy(true); setErr("");
    try {
      const r = await api<{ created: { key: string }[] }>(`/meetings/${meeting.id}/tasks`, {
        body: { project_id: project || null, tasks: chosen.map((x) => ({ index: x.index, title: x.title.trim(), assignee_id: x.assignee_id, due_date: x.due_date || null, priority: x.priority, notes: x.notes || undefined })) },
      });
      playUi("success"); toast(t("meetings.tasks_created", { count: r.created.length }), { kind: "success" }); onDone(r.created.length); onClose();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={t("meetings.tasks_title")} subtitle={t("meetings.tasks_sub")} size="xl" onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("meetings.cancel")}</Button><Button loading={busy} disabled={!chosen.length} onClick={create} icon={<CheckSquare size={15} />} data-testid="tasks-create">{t("meetings.tasks_create", { count: chosen.length })}</Button></>}>
      {rows.length === 0 && <p className="text-[13.5px] text-fg-muted py-6 text-center">{t("meetings.tasks_none")}</p>}
      <div className="flex flex-col gap-2.5" data-testid="tasks-list">
        {rows.map((r) => (
          <div key={r.index} className={`rounded-xl p-3 border border-[var(--separator)] ${r.task_id ? "opacity-60" : ""} ${r.on ? "bg-bg-2/60" : ""}`} data-testid="task-suggestion">
            <div className="flex items-start gap-3">
              <input type="checkbox" className="mt-2.5 w-4 h-4 accent-[var(--brand)] shrink-0" checked={r.on && !r.task_id} disabled={!!r.task_id} onChange={(e) => patch(r.index, { on: e.target.checked })} aria-label={t("meetings.tasks_take", { title: r.title })} />
              <div className="flex-1 min-w-0 grid gap-2 md:grid-cols-[1fr_170px_140px_120px]">
                <input className="field md:col-span-4" value={r.title} onChange={(e) => patch(r.index, { title: e.target.value })} maxLength={300} aria-label={t("meetings.tasks_field_title")} disabled={!!r.task_id} />
                <select className="field" value={r.assignee_id ?? ""} onChange={(e) => patch(r.index, { assignee_id: e.target.value || null })} aria-label={t("meetings.tasks_field_assignee")} disabled={!!r.task_id}>
                  <option value="">{r.assignee_name ? t("meetings.tasks_unmatched", { name: r.assignee_name }) : t("meetings.tasks_nobody")}</option>
                  {members.map((m: any) => <option key={m.id} value={m.id}>{m.nick ?? m.display_name}</option>)}
                </select>
                <input type="date" className="field" value={r.due_date ?? ""} onChange={(e) => patch(r.index, { due_date: e.target.value || null })} aria-label={t("meetings.tasks_field_due")} disabled={!!r.task_id} />
                <select className="field" value={r.priority} onChange={(e) => patch(r.index, { priority: Number(e.target.value) })} aria-label={t("meetings.tasks_field_prio")} disabled={!!r.task_id}>
                  {labels.map((l, i) => <option key={i} value={i}>{l}</option>)}
                </select>
                {r.task_id && <div className="md:col-span-4"><Badge tone="ok">{t("meetings.tasks_exists")}</Badge></div>}
              </div>
            </div>
          </div>
        ))}
      </div>
      {projects.length > 0 && <div className="mt-4 max-w-xs"><Select label={t("meetings.tasks_project")} hint={t("meetings.optional")} value={project} onChange={(e: any) => setProject(e.target.value)}><option value="">{t("meetings.tasks_no_project")}</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></div>}
      <p className="text-[12px] text-fg-subtle mt-3">{t("meetings.tasks_confirm_note")}</p>
      {err && <div role="alert" className="text-[12.5px] text-danger mt-2">{err}</div>}
    </Modal>
  );
}

// ------------------------------------------------------------------ Protokoll ablegen (Wiki / Chat)
export function PublishDialog({ meeting, onClose, onDone }: { meeting: Meeting; onClose: () => void; onDone: () => void }) {
  const guild = useStore((s) => s.guilds.find((g) => g.id === meeting.guild_id));
  const docs = useMemo(() => (guild?.channels ?? []).filter((c) => c.type === "docs"), [guild]);
  const texts = useMemo(() => (guild?.channels ?? []).filter((c) => ["text", "voice", "announcement"].includes(c.type)), [guild]);
  const [wiki, setWiki] = useState(docs.length ? docs[0].id : "");
  const [wikiOn, setWikiOn] = useState(docs.length > 0);
  const [chatOn, setChatOn] = useState(!!meeting.channel_id);
  const [chat, setChat] = useState(meeting.channel_id ?? texts[0]?.id ?? "");
  const [withTr, setWithTr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const send = async () => {
    setBusy(true); setErr("");
    try {
      await api(`/meetings/${meeting.id}/publish`, { body: { wiki_channel_id: wikiOn ? wiki : null, chat_channel_id: chatOn ? chat : null, include_transcript: wikiOn && withTr } });
      playUi("success"); toast(t("meetings.pub_done"), { kind: "success" }); onDone(); onClose();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={t("meetings.pub_title")} subtitle={t("meetings.pub_sub")} onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("meetings.cancel")}</Button><Button loading={busy} disabled={!(wikiOn && wiki) && !(chatOn && chat)} onClick={send} data-testid="publish-send">{t("meetings.pub_do")}</Button></>}>
      <div className="flex flex-col gap-4">
        <div>
          <Toggle checked={wikiOn} onChange={setWikiOn} label={<span className="inline-flex items-center gap-1.5"><BookOpen size={14} />{t("meetings.pub_wiki")}</span>} description={docs.length ? t("meetings.pub_wiki_desc") : t("meetings.pub_no_wiki")} />
          {wikiOn && docs.length > 0 && (
            <div className="mt-2 pl-1">
              <Select value={wiki} onChange={(e: any) => setWiki(e.target.value)} aria-label={t("meetings.pub_wiki")}>{docs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
              <Toggle checked={withTr} onChange={setWithTr} label={t("meetings.pub_with_transcript")} description={t("meetings.pub_with_transcript_desc")} />
            </div>
          )}
        </div>
        <div>
          <Toggle checked={chatOn} onChange={setChatOn} label={<span className="inline-flex items-center gap-1.5"><MessageSquare size={14} />{t("meetings.pub_chat")}</span>} description={t("meetings.pub_chat_desc")} />
          {chatOn && <div className="mt-2 pl-1"><Select value={chat} onChange={(e: any) => setChat(e.target.value)} aria-label={t("meetings.pub_chat")}>{texts.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select></div>}
        </div>
      </div>
      <p className="text-[12px] text-fg-subtle mt-3 leading-relaxed"><Hash size={11} className="inline mr-1" />{t("meetings.pub_visible")}</p>
      {err && <div role="alert" className="text-[12.5px] text-danger mt-2">{err}</div>}
    </Modal>
  );
}
