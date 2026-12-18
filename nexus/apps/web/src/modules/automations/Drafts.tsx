// Freigaben: Entwürfe, die Claude in Automationen formuliert hat. Nichts geht nach außen, bevor ein Mensch hier freigibt.
import { t, fmtRelative, fmtDateTime } from "../../i18n";
import { useCallback, useEffect, useState } from "react";
import { PenLine, Send, X, Pencil, Copy, Check, Inbox, Hash, Clock, FileText } from "lucide-react";
import { api } from "../../api";
import { Badge, Button, Chip, ScrollRow, Textarea, toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { HubEmpty, SkelRows, rise } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { cx } from "./parts";

export interface FlowDraft {
  id: string; automationId: string; automationName: string; ownerName: string; title: string; body: string; recipient: string;
  target: { kind: "none" } | { kind: "channel"; channelId: string }; targetName: string | null; status: "pending" | "approved" | "rejected" | "expired" | "failed";
  edited: boolean; decidedByName: string | null; decidedAt: string | null; error: string | null; createdAt: string; expiresAt: string;
}
const TONE: Record<string, "ok" | "danger" | "neutral" | "warn"> = { approved: "ok", rejected: "neutral", expired: "neutral", failed: "danger", pending: "warn" };

function DraftCard({ d, i, onChanged }: { d: FlowDraft; i: number; onChanged: () => void }) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(d.body);
  const [busy, setBusy] = useState<"" | "save" | "approve" | "reject">("");
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!editing) setBody(d.body); }, [d.body, editing]);
  const pending = d.status === "pending";
  const toChannel = d.target.kind === "channel";
  const run = async (kind: "save" | "approve" | "reject", fn: () => Promise<unknown>, ok?: string) => {
    setBusy(kind);
    try { await fn(); if (ok) toast(ok, { kind: "success" }); onChanged(); } catch (e: any) { toast(e.message, { kind: "error" }); onChanged(); } finally { setBusy(""); }
  };
  const save = () => run("save", async () => { await api(`/flow-drafts/${d.id}`, { method: "PATCH", body: { body } }); setEditing(false); });
  const approve = async () => {
    if (editing && body !== d.body) await api(`/flow-drafts/${d.id}`, { method: "PATCH", body: { body } }).catch((e) => { toast(e.message, { kind: "error" }); throw e; });
    await run("approve", async () => { await api(`/flow-drafts/${d.id}/approve`, { method: "POST", body: {} }); setEditing(false); playUi(toChannel ? "send" : "success"); }, toChannel ? t("automations.drafts.sent", { name: d.targetName ?? "" }) : t("automations.drafts.approved"));
  };
  const copy = async () => { try { await navigator.clipboard.writeText(d.body); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { toast(t("automations.drafts.copyFail"), { kind: "error" }); } };
  return (
    <article {...rise(i)} className={cx("surface p-4 min-w-0 flex flex-col gap-3", rise(i).className)} data-draft={d.id} data-draft-status={d.status}>
      <div className="flex items-start gap-3 min-w-0">
        <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white" style={{ background: "linear-gradient(150deg, #e8895f, #d97757)" }}><PenLine size={17} /></span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-fg-strong truncate">{d.title || t("automations.drafts.untitled")}</h3>
          <div className="text-[12.5px] text-fg-muted flex items-center gap-x-2 gap-y-0.5 flex-wrap mt-0.5">
            <span className="truncate max-w-[18ch]" title={d.automationName}>{d.automationName}</span>
            {d.recipient && <span className="truncate max-w-[26ch]">· {t("automations.drafts.to")} {d.recipient}</span>}
            <span className="inline-flex items-center gap-1" title={fmtDateTime(d.createdAt)}><Clock size={12} />{fmtRelative(d.createdAt)}</span>
          </div>
        </div>
        <Badge tone={TONE[d.status]}>{t(`automations.drafts.status.${d.status}`)}</Badge>
      </div>
      {editing
        ? <Textarea aria-label={t("automations.drafts.body")} value={body} rows={7} maxLength={4000} onChange={(e: any) => setBody(e.target.value)} />
        : <div className="rounded-xl bg-bg-2 p-3 text-[13.5px] leading-relaxed whitespace-pre-wrap break-words max-h-64 overflow-auto" data-draft-body>{d.body}</div>}
      <div className="flex items-center gap-2 text-[12.5px] text-fg-muted flex-wrap">
        {toChannel
          ? <Badge tone="info"><Hash size={11} />{t("automations.drafts.willPost", { name: d.targetName ?? "?" })}</Badge>
          : <Badge><FileText size={11} />{t("automations.drafts.draftOnly")}</Badge>}
        {d.edited && <Badge>{t("automations.drafts.edited")}</Badge>}
        {pending && <span>{t("automations.drafts.expires", { when: fmtRelative(d.expiresAt) })}</span>}
        {!pending && d.decidedByName && <span>{t("automations.drafts.decidedBy", { name: d.decidedByName })}</span>}
        {d.error && <span className="text-danger">{d.error}</span>}
      </div>
      {pending ? (
        <div className="flex items-center gap-2 flex-wrap pt-1">
          <Button icon={toChannel ? <Send size={15} /> : <Check size={15} />} loading={busy === "approve"} onClick={approve} data-approve>{toChannel ? t("automations.drafts.approveSend", { name: d.targetName ?? "" }) : t("automations.drafts.approve")}</Button>
          {editing
            ? <><Button kind="glass" loading={busy === "save"} onClick={save}>{t("automations.drafts.saveEdit")}</Button><Button kind="ghost" onClick={() => { setEditing(false); setBody(d.body); }}>{t("automations.close")}</Button></>
            : <Button kind="glass" icon={<Pencil size={15} />} onClick={() => setEditing(true)}>{t("automations.drafts.edit")}</Button>}
          <Button kind="ghost" icon={copied ? <Check size={15} /> : <Copy size={15} />} onClick={copy}>{copied ? t("automations.drafts.copied") : t("automations.drafts.copy")}</Button>
          <Button kind="ghost" icon={<X size={15} />} className="ml-auto" loading={busy === "reject"} onClick={() => run("reject", () => api(`/flow-drafts/${d.id}/reject`, { method: "POST", body: {} }), t("automations.drafts.rejected"))}>{t("automations.drafts.reject")}</Button>
        </div>
      ) : <div><Button kind="ghost" size="sm" icon={copied ? <Check size={14} /> : <Copy size={14} />} onClick={copy}>{copied ? t("automations.drafts.copied") : t("automations.drafts.copy")}</Button></div>}
    </article>
  );
}

export default function Drafts({ gid, onCount }: { gid: string; onCount: (n: number) => void }) {
  const [filter, setFilter] = useState<"pending" | "done">("pending");
  const [items, setItems] = useState<FlowDraft[] | null>(null);
  const load = useCallback(async () => {
    try {
      const rows = await api<FlowDraft[]>(`/guilds/${gid}/flow-drafts?status=${filter}`);
      setItems(rows);
      if (filter === "pending") onCount(rows.length);
    } catch (e: any) { setItems([]); toast(e.message, { kind: "error" }); }
  }, [gid, filter, onCount]);
  useEffect(() => { setItems(null); load(); }, [load]);
  useHubUpdates(gid, ["automations"], load);
  return (
    <div>
      <div className="flex items-center gap-3 mb-3 flex-wrap">
        <ScrollRow>{(["pending", "done"] as const).map((k) => <Chip key={k} active={filter === k} onClick={() => setFilter(k)} count={k === "pending" && items && filter === "pending" ? items.length : undefined}>{t(`automations.drafts.f.${k}`)}</Chip>)}</ScrollRow>
        <p className="text-[12.5px] text-fg-subtle ml-auto max-w-[46ch] text-right max-sm:text-left max-sm:ml-0">{t("automations.drafts.intro")}</p>
      </div>
      {items === null ? <SkelRows n={3} h="h-[150px]" /> : items.length === 0
        ? <HubEmpty compact icon={<Inbox size={26} />} color="#d97757" title={filter === "pending" ? t("automations.drafts.emptyTitle") : t("automations.drafts.emptyDoneTitle")} text={filter === "pending" ? t("automations.drafts.emptyText") : t("automations.drafts.emptyDoneText")} />
        : <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(min(100%,460px),1fr))]">{items.map((d, i) => <DraftCard key={d.id} d={d} i={i} onChanged={load} />)}</div>}
    </div>
  );
}
