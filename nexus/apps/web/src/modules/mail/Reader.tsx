// Konversation lesen: Nachrichten, Anhänge, Antworten/Weiterleiten, „In Aufgabe umwandeln“, „Kunde anlegen“, Entwürfe von Claude.
import { t, fmtDateTime } from "../../i18n";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, CheckSquare, ChevronDown, Download, Forward, ImageOff, MailOpen, Paperclip, Reply, ReplyAll, Sparkles, Trash2, UserPlus, Building2 } from "lucide-react";
import { api, fmtBytes } from "../../api";
import { Badge, Button, IconButton, Input, Modal, Skeleton, toast, confirmDialog } from "../../components/ui";
import { InitialsAvatar } from "../crm/shared";
import { useStore } from "../../store";
import { useHubUpdates } from "../tasks/shared";
import { playUi } from "../../design/sounds";
import { MailFrame } from "./MailFrame";
import { AssistMenu } from "../assist/AssistMenu";
import { mailFileUrl, senderOf, trustSender, trustedSenders, type ComposeInit, type Draft, type Msg, type ThreadDetail } from "./shared";

const URL_RE = /(https?:\/\/[^\s<>"')\]]+[^\s<>"')\].,;:!?])/g;
function Linkified({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return <>{parts.map((p, i) => (i % 2 ? <a key={i} href={p} target="_blank" rel="noopener noreferrer nofollow" className="text-brand underline underline-offset-2 break-all">{p}</a> : <Fragment key={i}>{p}</Fragment>))}</>;
}
function TextBody({ text }: { text: string }) {
  const lines = text.replace(/\s+$/, "").split("\n");
  return (
    <div className="text-[14px] leading-relaxed text-fg whitespace-pre-wrap break-words [overflow-wrap:anywhere]" data-mail-text>
      {lines.map((l, i) => (l.startsWith(">") ? <div key={i} className="text-fg-muted border-l-2 border-[var(--separator)] pl-2.5 ml-0.5">{l.replace(/^[>\s]+/, "") || "\u00a0"}</div> : <div key={i}><Linkified text={l || "\u00a0"} /></div>))}
    </div>
  );
}

function TaskModal({ msg, onClose, onDone }: { msg: Msg; onClose: () => void; onDone: () => void }) {
  const [title, setTitle] = useState(msg.subject || t("mail.task.fallbackTitle", { name: senderOf(msg) }));
  const [due, setDue] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const go = async () => {
    setBusy(true); setErr("");
    try { await api(`/mail/messages/${msg.id}/task`, { method: "POST", body: { title: title.trim() || undefined, due_date: due || null } }); playUi("success"); toast(t("mail.task.created"), { kind: "success" }); onDone(); onClose(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={t("mail.task.title")} subtitle={t("mail.task.subtitle")} icon={<CheckSquare size={18} />} size="sm" onClose={onClose} footer={<Button loading={busy} onClick={go} data-confirm-task>{t("mail.task.create")}</Button>}>
      <Input label={t("mail.task.name")} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus maxLength={300} data-field="task-title" onKeyDown={(e) => e.key === "Enter" && go()} />
      <Input label={t("mail.task.due")} type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      {err && <div role="alert" className="text-[13px] text-danger">{err}</div>}
    </Modal>
  );
}

function CustomerModal({ msg, onClose, onDone }: { msg: Msg; onClose: () => void; onDone: (name: string) => void }) {
  const person = msg.direction === "out" ? msg.to_addrs[0] : { name: msg.from_name, address: msg.from_addr };
  const guess = (() => { const n = (person?.name || person?.address.split("@")[0].replace(/[._-]+/g, " ") || "").trim().split(/\s+/); return n.length > 1 ? [n.slice(0, -1).join(" "), n[n.length - 1]] : ["", n[0] ?? ""]; })();
  const cap = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());
  const [first, setFirst] = useState(cap(guess[0])); const [last, setLast] = useState(cap(guess[1]));
  const [company, setCompany] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const go = async () => {
    setBusy(true); setErr("");
    try { await api(`/mail/messages/${msg.id}/customer`, { method: "POST", body: { first_name: first.trim(), last_name: last.trim(), company_name: company.trim() || undefined, email: person?.address } }); playUi("success"); onDone(`${first} ${last}`.trim()); onClose(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={t("mail.customer.title")} subtitle={person?.address} icon={<UserPlus size={18} />} size="sm" onClose={onClose} footer={<Button loading={busy} onClick={go} data-confirm-customer>{t("mail.customer.create")}</Button>}>
      <div className="grid grid-cols-2 gap-x-3"><Input label={t("mail.customer.first")} value={first} onChange={(e) => setFirst(e.target.value)} data-field="cust-first" /><Input label={t("mail.customer.last")} value={last} onChange={(e) => setLast(e.target.value)} autoFocus data-field="cust-last" /></div>
      <Input label={t("mail.customer.company")} value={company} onChange={(e) => setCompany(e.target.value)} hint={t("mail.customer.companyHint")} />
      <div className="text-[12.5px] text-fg-muted">{t("mail.customer.linkNote")}</div>
      {err && <div role="alert" className="text-[13px] text-danger mt-2">{err}</div>}
    </Modal>
  );
}

function MessageCard({ m, open, onToggle, onCompose, canSend, last }: { m: Msg; open: boolean; onToggle: () => void; onCompose: (kind: "reply" | "reply_all" | "forward", m: Msg) => void; canSend: boolean; last: boolean }) {
  const [images, setImages] = useState(() => trustedSenders().has(m.from_addr.toLowerCase()));
  const toLine = m.to_addrs.map((a) => a.name || a.address).join(", ");
  return (
    <article className={`surface min-w-0 overflow-hidden ${m.direction === "out" ? "border-l-[3px] border-l-[color-mix(in_oklab,var(--brand)_60%,transparent)]" : ""}`} data-message={m.id} data-direction={m.direction}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="w-full flex items-center gap-3 px-4 py-3 text-left min-h-[56px] hover:bg-bg-hover/60 transition-colors">
        <InitialsAvatar name={senderOf(m)} size={34} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2 min-w-0"><span className={`truncate text-[14px] ${m.is_read || m.direction === "out" ? "font-medium text-fg-strong" : "font-semibold text-fg-strong"}`}>{m.direction === "out" ? t("mail.me") : senderOf(m)}</span>
            {open && m.from_name && <span className="truncate text-[12px] text-fg-subtle max-md:hidden">{m.from_addr}</span>}</div>
          <div className="text-[12.5px] text-fg-muted truncate">{open ? `${t("mail.to")} ${toLine}` : m.body_text.replace(/\s+/g, " ").slice(0, 120)}</div>
        </div>
        {m.attachments.length > 0 && <Paperclip size={14} className="text-fg-subtle shrink-0" />}
        <time className="text-[12px] text-fg-subtle tabular-nums shrink-0" dateTime={m.sent_at}>{fmtDateTime(m.sent_at)}</time>
        <ChevronDown size={15} className={`text-fg-subtle shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-3">
          {m.cc_addrs.length > 0 && <div className="text-[12.5px] text-fg-muted">{t("mail.cc")}: {m.cc_addrs.map((a) => a.name || a.address).join(", ")}</div>}
          {m.body_html && m.remote_images > 0 && !images && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-[12.5px] bg-bg-2 border border-[var(--separator)]" data-images-blocked>
              <ImageOff size={14} className="text-fg-muted shrink-0" /><span className="flex-1 min-w-[160px] text-fg-muted">{t("mail.images.blocked", { count: m.remote_images })}</span>
              <Button size="sm" kind="secondary" onClick={() => setImages(true)} data-load-images>{t("mail.images.load")}</Button>
              <Button size="sm" kind="ghost" onClick={() => { trustSender(m.from_addr); setImages(true); toast(t("mail.images.trusted", { name: m.from_addr }), { kind: "success" }); }}>{t("mail.images.always")}</Button>
            </div>)}
          {m.body_html ? <MailFrame html={m.body_html} loadImages={images} title={m.subject || t("mail.noSubject")} /> : <TextBody text={m.body_text} />}
          {m.truncated && <div className="text-[12.5px] text-warn">{t("mail.truncated")}</div>}
          {m.attachments.length > 0 && (
            <div className="flex flex-wrap gap-2" aria-label={t("mail.attachments")}>
              {m.attachments.map((a) => a.skipped
                ? <span key={a.id} className="inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-dashed border-[var(--separator)] text-[12.5px] text-fg-subtle" title={t("mail.attachSkipped")}><Paperclip size={13} />{a.filename} · {fmtBytes(a.size_bytes)}</span>
                : <a key={a.id} href={mailFileUrl(m.id, a.id)} download={a.filename} data-attachment={a.filename} className="press inline-flex items-center gap-2 min-h-[36px] px-3 rounded-xl border border-[var(--separator)] bg-bg-2 hover:bg-bg-3 text-[13px] text-fg max-w-full"><Download size={14} className="text-brand shrink-0" /><span className="truncate">{a.filename}</span><span className="text-fg-subtle text-[12px] shrink-0">{fmtBytes(a.size_bytes)}</span></a>)}
            </div>)}
          <div className="flex flex-wrap gap-2 pt-1">
            {canSend && <><Button size="sm" kind={last ? "primary" : "secondary"} icon={<Reply size={14} />} onClick={() => onCompose("reply", m)} data-action="reply">{t("mail.reply")}</Button>
              <Button size="sm" kind="secondary" icon={<ReplyAll size={14} />} onClick={() => onCompose("reply_all", m)} data-action="reply-all">{t("mail.replyAll")}</Button>
              <Button size="sm" kind="secondary" icon={<Forward size={14} />} onClick={() => onCompose("forward", m)} data-action="forward">{t("mail.forward")}</Button></>}
          </div>
        </div>)}
    </article>
  );
}

export function Reader({ guild, accountId, threadId, onBack, onCompose, onChanged, canWrite }: {
  guild: any; accountId: string; threadId: string; onBack: () => void; onCompose: (i: ComposeInit) => void; onChanged: () => void; canWrite: boolean;
}) {
  const [d, setD] = useState<ThreadDetail | null>(null); const [err, setErr] = useState("");
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [taskFor, setTaskFor] = useState<Msg | null>(null); const [custFor, setCustFor] = useState<Msg | null>(null);
  const markTimer = useRef<any>(null);
  const select = useStore((s) => s.select);

  const load = useCallback(async (initial = false) => {
    try {
      const r = await api<ThreadDetail>(`/mail/accounts/${accountId}/threads/${threadId}`);
      setD(r); setErr("");
      if (initial) { const lastMsg = r.messages[r.messages.length - 1]; setOpenIds(new Set(r.messages.filter((m) => !m.is_read || m === lastMsg).map((m) => m.id))); }
      if (r.messages.some((m) => !m.is_read && m.direction === "in")) {
        clearTimeout(markTimer.current);
        markTimer.current = setTimeout(() => { api("/mail/read", { method: "POST", body: { account_id: accountId, thread_id: threadId, read: true } }).then(() => { onChanged(); }).catch(() => {}); }, 700);
      }
    } catch (e: any) { setErr(e.message); }
  }, [accountId, threadId]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setD(null); load(true); return () => clearTimeout(markTimer.current); }, [accountId, threadId]);   // eslint-disable-line react-hooks/exhaustive-deps

  useHubUpdates(guild.id, ["mail"], () => load());

  const lastIn = useMemo(() => d ? [...d.messages].reverse().find((m) => m.direction === "in") ?? d.messages[d.messages.length - 1] : null, [d]);
  const last = d?.messages[d.messages.length - 1];
  const subject = d?.messages[0]?.subject || t("mail.noSubject");
  const contact = d?.messages.find((m) => m.contact_id);
  const taskMsg = d?.messages.find((m) => m.task_id);

  const compose = async (kind: "reply" | "reply_all" | "forward", m: Msg) => {
    try { const c = await api<ComposeInit>(`/mail/messages/${m.id}/compose?kind=${kind}`); onCompose(c); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const openDraft = (dr: Draft) => onCompose({ account_id: dr.account_id, to: dr.to_addrs, cc: dr.cc_addrs, subject: dr.subject, body: dr.body, reply_to_id: dr.reply_to_id, forward_of: null, draft_id: dr.id, by_claude: dr.by_claude });
  const dropDraft = async (dr: Draft) => { if (!(await confirmDialog({ title: t("mail.draft.discardTitle"), confirm: t("mail.draft.discard"), danger: true }))) return; await api(`/mail/drafts/${dr.id}`, { method: "DELETE" }).catch(() => {}); load(); onChanged(); };
  const toggleRead = async () => {
    if (!lastIn) return;
    try { await api("/mail/read", { method: "POST", body: { message_id: lastIn.id, read: false } }); clearTimeout(markTimer.current); toast(t("mail.markedUnread"), { kind: "success" }); onChanged(); onBack(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };

  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col" data-reader>
      <div className="shrink-0 px-4 max-md:px-3 py-3 border-b border-[var(--separator)] flex items-start gap-2 min-w-0">
        <IconButton label={t("mail.back")} onClick={onBack} className="md:hidden -ml-1"><ArrowLeft size={18} /></IconButton>
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-semibold text-fg-strong tracking-tight leading-snug break-words" style={{ fontFamily: "var(--font-display)" }} data-reader-subject>{subject}</h2>
          <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[12.5px] text-fg-muted">
            <span>{d ? t("mail.messages", { count: d.messages.length }) : ""}</span>{d && <span className="text-fg-subtle">· {d.account.email}</span>}
            {contact && <button type="button" onClick={() => select(guild.id, "hub:crm")} className="inline-flex" title={t("mail.openCrm")}><Badge tone="brand"><Building2 size={11} className="mr-1" />{contact.contact_name || contact.company_name}</Badge></button>}
            {taskMsg && <Badge tone="ok"><CheckSquare size={11} className="mr-1" />{t("mail.taskExists")}</Badge>}
          </div>
        </div>
        {d && <div className="flex items-center gap-0.5 shrink-0">
          {lastIn && <AssistMenu guildId={guild.id} compact kind="ghost" size="md" testId="assist-mail" items={[
            ...(d.account.can_send ? [{ action: "mail.reply", ref: { message_id: lastIn.id } }] : []),
            { action: "mail.summary", ref: { account_id: accountId, thread_id: threadId } },
            ...(canWrite ? [{ action: "mail.to_task", ref: { message_id: lastIn.id } }] : []),
          ]} />}
          {canWrite && lastIn && <IconButton label={t("mail.toTask")} onClick={() => setTaskFor(lastIn)} data-action="to-task"><CheckSquare size={17} /></IconButton>}
          {canWrite && lastIn && !contact && lastIn.direction === "in" && <IconButton label={t("mail.createCustomer")} onClick={() => setCustFor(lastIn)} data-action="to-customer"><UserPlus size={17} /></IconButton>}
          <IconButton label={t("mail.markUnread")} onClick={toggleRead}><MailOpen size={17} /></IconButton>
        </div>}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto p-4 max-md:p-3 space-y-3">
        {err && <div role="alert" className="text-danger text-[13px]">{err}</div>}
        {!d && !err && <div className="space-y-3" aria-busy="true" aria-label={t("app.laedt")}><Skeleton className="h-16 !rounded-2xl" /><Skeleton className="h-40 !rounded-2xl" /></div>}
        {d?.drafts.map((dr) => (
          <div key={dr.id} className="rounded-2xl border border-[color-mix(in_oklab,var(--brand)_40%,transparent)] bg-[color-mix(in_oklab,var(--brand)_8%,transparent)] p-3.5 flex items-start gap-3" data-draft={dr.id}>
            <Sparkles size={16} className="text-brand mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1"><div className="text-[13.5px] font-semibold text-fg-strong">{dr.by_claude ? t("mail.draft.byClaude") : t("mail.draft.yours")}</div>
              <div className="text-[12.5px] text-fg-muted line-clamp-2 mt-0.5 whitespace-pre-wrap">{dr.body.split("\n\n")[0]}</div></div>
            <div className="flex gap-1.5 shrink-0"><Button size="sm" onClick={() => openDraft(dr)} data-open-draft>{t("mail.draft.open")}</Button><IconButton label={t("mail.draft.discard")} tone="danger" onClick={() => dropDraft(dr)}><Trash2 size={15} /></IconButton></div>
          </div>))}
        {d?.messages.map((m) => (
          <MessageCard key={m.id} m={m} open={openIds.has(m.id)} last={m === last} canSend={d.account.can_send}
            onToggle={() => setOpenIds((s) => { const n = new Set(s); n.has(m.id) ? n.delete(m.id) : n.add(m.id); return n; })} onCompose={compose} />))}
        {d && d.account.can_send && last && <div className="pt-1"><Button icon={<Reply size={15} />} onClick={() => compose("reply", lastIn ?? last)} data-action="reply-main">{t("mail.reply")}</Button></div>}
      </div>
      {taskFor && <TaskModal msg={taskFor} onClose={() => setTaskFor(null)} onDone={() => { load(); onChanged(); }} />}
      {custFor && <CustomerModal msg={custFor} onClose={() => setCustFor(null)} onDone={(n) => { toast(t("mail.customer.created", { name: n }), { kind: "success" }); load(); onChanged(); }} />}
    </div>
  );
}
