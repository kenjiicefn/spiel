// Aktionslog des Agenten (nur Admins): Läufe, Werkzeugaufrufe, Freigaben, Ablehnungen, Gedächtnis-Änderungen.
import { t, fmtDateTime } from "../../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, Ban, Brain, Check, ClipboardList, Hash, Play, ShieldAlert, Wrench, X } from "lucide-react";
import { api } from "../../api";
import { Badge, Button, Segmented, Skeleton } from "../../components/ui";
import { HubEmpty } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { COLOR, type Agent, type LogEntry } from "./shared";

type Kind = "all" | LogEntry["kind"];
const ICON: Record<LogEntry["kind"], any> = { run: Play, tool: Wrench, memory: Brain, approval: ShieldAlert, blocked: Ban };
const TONE: Record<string, "ok" | "danger" | "warn"> = { approved: "ok", denied: "danger", pending: "warn" };

export default function LogTab({ agent, gid }: { agent: Agent; gid: string }) {
  const [items, setItems] = useState<LogEntry[] | null>(null);
  const [more, setMore] = useState(false);
  const [kind, setKind] = useState<Kind>("all");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const q = (before?: string) => `/agents/${agent.id}/log?limit=40${kind !== "all" ? `&kind=${kind}` : ""}${before ? `&before=${before}` : ""}`;
  const load = useCallback(async () => {
    const my = ++seq.current;
    try { const r = await api<{ entries: LogEntry[]; hasMore: boolean }>(q()); if (my === seq.current) { setItems(r.entries); setMore(r.hasMore); setErr(""); } }
    catch (e: any) { if (my === seq.current) setErr(e.message); }
  }, [agent.id, kind]);
  useEffect(() => { setItems(null); load(); }, [load]);
  useHubUpdates(gid, ["agents"], load);
  const loadMore = async () => {
    if (!items?.length) return; setBusy(true);
    try { const r = await api<{ entries: LogEntry[]; hasMore: boolean }>(q(items[items.length - 1].id)); setItems([...items, ...r.entries]); setMore(r.hasMore); } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div className="flex flex-col gap-4 max-w-[820px]" data-testid="agent-log">
      <div className="text-[13px] text-fg-muted leading-relaxed">{t("agents.log_intro")}</div>
      <div className="overflow-x-auto -mx-1 px-1"><Segmented<Kind> size="sm" value={kind} onChange={setKind} options={[
        { value: "all", label: t("agents.log_all") }, { value: "run", label: t("agents.log_runs") }, { value: "tool", label: t("agents.log_tools") },
        { value: "approval", label: t("agents.log_approvals") }, { value: "blocked", label: t("agents.log_blocked") }, { value: "memory", label: t("agents.log_memory") }]} /></div>
      {err && <div role="alert" className="text-[13px] text-danger">{err}</div>}
      {items === null && !err && <div className="flex flex-col gap-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[56px] rounded-xl" />)}</div>}
      {items?.length === 0 && <HubEmpty compact icon={<ClipboardList size={24} />} color={COLOR} title={t("agents.log_empty_title")} text={t("agents.log_empty_text")} />}
      {items && items.length > 0 && (
        <ul className="surface rounded-[14px] divide-y divide-[var(--separator)] overflow-hidden" data-testid="log-list">
          {items.map((e) => {
            const Icon = ICON[e.kind] ?? Activity;
            return (
              <li key={e.id} className="flex items-start gap-3 px-4 py-3" data-testid="log-row">
                <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${e.ok ? "bg-bg-hover text-fg-muted" : "bg-danger/12 text-danger"}`}>{e.ok ? <Icon size={14} /> : <X size={14} />}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap text-[12.5px]">
                    <span className="font-medium text-fg-strong">{t(`agents.log_kind_${e.kind}`)}</span>
                    {e.tool && <code className="text-fg-muted">{e.tool}</code>}
                    {e.approval_state && <Badge tone={TONE[e.approval_state] ?? "neutral"}>{e.approval_state === "approved" && <Check size={10} />}{t(`agents.appr_${e.approval_state}`)}</Badge>}
                  </div>
                  <div className="text-[12.5px] text-fg-muted break-words leading-snug mt-0.5">{e.summary}</div>
                  <div className="flex items-center gap-x-3 gap-y-0.5 flex-wrap text-[11.5px] text-fg-subtle mt-1">
                    <span className="tabular-nums">{fmtDateTime(e.created_at)}</span>
                    {e.user_name && <span>{t("agents.log_by", { name: e.user_name })}</span>}
                    {e.channel_name && <span className="inline-flex items-center gap-0.5"><Hash size={11} />{e.channel_name}</span>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {more && <div><Button kind="secondary" size="sm" loading={busy} onClick={loadMore}>{t("agents.log_more")}</Button></div>}
    </div>
  );
}
