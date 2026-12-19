// Schreiben / Antworten / Weiterleiten (SMTP-Versand über das gewählte Postfach). Strg/Cmd+Enter sendet, Schließen sichert einen Entwurf.
import { t } from "../../i18n";
import { useEffect, useRef, useState } from "react";
import { Send, Save, Sparkles, Paperclip } from "lucide-react";
import { api } from "../../api";
import { Button, Input, Modal, Select, Textarea, confirmDialog, toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { parseAddrs, type Account, type ComposeInit } from "./shared";

export function Compose({ accounts, init, onClose, onSent }: { accounts: Account[]; init: ComposeInit; onClose: () => void; onSent: () => void }) {
  const senders = accounts.filter((a) => a.can_send);
  const [acc, setAcc] = useState(init.account_id && senders.some((a) => a.id === init.account_id) ? init.account_id : senders[0]?.id ?? "");
  const [to, setTo] = useState(init.to.join(", "));
  const [cc, setCc] = useState(init.cc.join(", "));
  const [showCc, setShowCc] = useState(init.cc.length > 0);
  const [subject, setSubject] = useState(init.subject);
  const [body, setBody] = useState(init.body);
  const [draftId, setDraftId] = useState<string | null>(init.draft_id ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const dirty = useRef(false); const sent = useRef(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const touch = <T,>(set: (v: T) => void) => (v: T) => { dirty.current = true; set(v); };

  useEffect(() => { const el = bodyRef.current; if (el && init.reply_to_id) { el.focus(); el.setSelectionRange(0, 0); el.scrollTop = 0; } }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const check = () => {
    const a = parseAddrs(to), c = parseAddrs(cc);
    if (a.bad.length || c.bad.length) { setErr(t("mail.compose.badAddress", { addr: [...a.bad, ...c.bad][0] })); return null; }
    if (!a.ok.length) { setErr(t("mail.compose.noRecipient")); return null; }
    if (!body.trim()) { setErr(t("mail.compose.noBody")); return null; }
    return { to: a.ok, cc: c.ok };
  };
  const send = async () => {
    const r = check(); if (!r || busy) return;
    setBusy(true); setErr("");
    try {
      await api("/mail/send", { method: "POST", body: { account_id: acc, to: r.to, cc: r.cc, subject, body, reply_to_id: init.reply_to_id, forward_of: init.forward_of, draft_id: draftId } });
      sent.current = true; playUi("send"); toast(t("mail.compose.sent"), { kind: "success" }); onSent(); onClose();
    } catch (e: any) { setErr(e.message); playUi("error"); } finally { setBusy(false); }
  };
  const saveDraft = async (quiet = false) => {
    const a = parseAddrs(to), c = parseAddrs(cc);
    const payload = { account_id: acc, reply_to_id: init.reply_to_id, to: a.ok, cc: c.ok, subject, body };
    try {
      if (draftId) await api(`/mail/drafts/${draftId}`, { method: "PATCH", body: payload });
      else { const d = await api<{ id: string }>("/mail/drafts", { method: "POST", body: payload }); setDraftId(d.id); }
      if (!quiet) toast(t("mail.compose.draftSaved"), { kind: "success" });
      dirty.current = false; onSent();
    } catch (e: any) { if (!quiet) toast(e.message, { kind: "error" }); }
  };
  const close = async () => {
    if (!sent.current && dirty.current && (body.trim() || subject.trim() || to.trim())) {
      const keep = await confirmDialog({ title: t("mail.compose.saveDraftQ"), text: t("mail.compose.saveDraftText"), confirm: t("mail.compose.saveDraft") });
      if (keep) await saveDraft(true);
    }
    onClose();
  };
  const onKey = (e: React.KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); send(); } };

  return (
    <Modal title={init.forward_of ? t("mail.compose.titleForward") : init.reply_to_id ? t("mail.compose.titleReply") : t("mail.compose.titleNew")} icon={<Send size={18} />} size="lg" onClose={close}
      footer={<>
        <Button kind="ghost" icon={<Save size={15} />} onClick={() => saveDraft()} disabled={busy}>{t("mail.compose.saveDraft")}</Button>
        <Button icon={<Send size={15} />} loading={busy} onClick={send} disabled={!acc}>{t("mail.compose.send")}</Button>
      </>}>
      <div onKeyDown={onKey} data-compose>
        {init.by_claude && <div className="mb-3 flex items-center gap-2 text-[12.5px] text-brand rounded-xl px-3 py-2 bg-[color-mix(in_oklab,var(--brand)_10%,transparent)]"><Sparkles size={14} />{t("mail.compose.byClaude")}</div>}
        {senders.length > 1 && (
          <Select label={t("mail.compose.from")} value={acc} onChange={(e: any) => touch(setAcc)(e.target.value)}>
            {senders.map((a) => <option key={a.id} value={a.id}>{a.label && a.label !== a.email ? `${a.label} · ${a.email}` : a.email}</option>)}
          </Select>)}
        <Input label={<span className="flex justify-between w-full">{t("mail.compose.to")}{!showCc && <button type="button" className="text-brand text-[12.5px] font-medium" onClick={() => setShowCc(true)}>{t("mail.compose.addCc")}</button>}</span>}
          value={to} onChange={(e) => touch(setTo)(e.target.value)} placeholder={t("mail.compose.toPlaceholder")} autoFocus={!init.reply_to_id} autoComplete="off" data-field="to" />
        {showCc && <Input label={t("mail.compose.cc")} value={cc} onChange={(e) => touch(setCc)(e.target.value)} autoComplete="off" data-field="cc" />}
        <Input label={t("mail.compose.subject")} value={subject} onChange={(e) => touch(setSubject)(e.target.value)} maxLength={300} data-field="subject" />
        <Textarea ref={bodyRef} label={t("mail.compose.message")} value={body} onChange={(e: any) => touch(setBody)(e.target.value)} rows={12} className="font-[inherit] leading-relaxed" data-field="body" />
        {init.forward_of && <div className="text-[12.5px] text-fg-muted flex items-center gap-1.5 -mt-1 mb-2"><Paperclip size={13} />{t("mail.compose.forwardAttachments")}</div>}
        {err && <div role="alert" className="text-[13px] text-danger mb-1">{err}</div>}
        <div className="text-[12px] text-fg-subtle">{t("mail.compose.hintSend")}</div>
      </div>
    </Modal>
  );
}
