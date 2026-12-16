// Code-Kanal im Chat: Freigabe-Karte (Erlauben/Ablehnen), Zusammenfassung der Änderungen, Push-Hinweis.
import { t as tr } from "../i18n";
import { useState } from "react";
import { ShieldCheck, Check, Ban, Terminal, FilePen, GitBranch, FolderGit2, Clock, ArrowUpFromLine } from "lucide-react";
import { api } from "../api";
import { Button, Badge, toast } from "../components/ui";
import { playUi } from "../design/sounds";
import { CodePanel } from "./CodePanel";

const TOOL: Record<string, { label: string; icon: any }> = {
  Bash: { label: tr("chatCodeCards.befehl_ausfuehren"), icon: Terminal }, Edit: { label: tr("chatCodeCards.datei_aendern"), icon: FilePen }, MultiEdit: { label: tr("chatCodeCards.datei_aendern"), icon: FilePen },
  Write: { label: tr("chatCodeCards.datei_schreiben"), icon: FilePen }, NotebookEdit: { label: tr("chatCodeCards.notebook_aendern"), icon: FilePen },
};

export function CodeCard({ m, me }: { m: any; me: any }) {
  const c = m.data?.code;
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  if (!c) return null;
  if (c.type === "approval") {
    const t = TOOL[c.tool] ?? { label: c.tool, icon: ShieldCheck };
    const Icon = t.icon;
    const mine = c.requester === me?.id;
    const decide = async (allow: boolean) => {
      setBusy(true);
      try { await api(`/code-approvals/${m.data.code.approvalId}`, { body: { allow } }); playUi(allow ? "success" : "tap"); } catch (e: any) { toast(e.message); }
      setBusy(false);
    };
    return (
      <div className="mt-1.5 surface !rounded-2xl p-3.5 max-w-xl" style={{ boxShadow: "inset 3px 0 0 var(--color-claude), var(--shadow-1)" }} role="group" aria-label={`Freigabe: ${t.label}`}>
        <div className="text-[13px] text-fg-muted mb-2 flex items-center gap-1.5"><Icon size={15} className="text-claude" />{tr("chatCodeCards.claude_moechte")} <b className="text-fg-strong font-medium">{t.label}</b></div>
        <pre className="text-[12px] font-mono bg-bg-0 rounded-xl p-2.5 overflow-x-auto max-h-48 text-fg whitespace-pre-wrap break-words">{c.summary}</pre>
        {c.state === "pending" ? (
          mine ? (
            <div className="flex gap-2 mt-3">
              <Button kind="success" size="sm" icon={<Check size={14} />} disabled={busy} onClick={() => decide(true)}>{tr("chatCodeCards.erlauben")}</Button>
              <Button kind="secondary" size="sm" icon={<Ban size={14} />} disabled={busy} onClick={() => decide(false)}>{tr("callIncomingCall.ablehnen")}</Button>
            </div>
          ) : <div className="mt-2.5 text-[12.5px] text-fg-muted flex items-center gap-1.5"><Clock size={13} />{tr("chatCodeCards.wartet_auf_die_freigabe_der")}</div>
        ) : (
          <div className={`mt-2.5 text-[13px] font-medium flex items-center gap-1.5 ${c.state === "allowed" ? "text-ok" : c.state === "denied" ? "text-danger" : "text-fg-muted"}`}>
            {c.state === "allowed" ? <><Check size={14} />{tr("chatCodeCards.erlaubt")}</> : c.state === "denied" ? <><Ban size={14} />{tr("chatCodeCards.abgelehnt")}</> : <><Clock size={14} />Abgelaufen{c.reason ? ` – ${c.reason}` : ""}</>}
          </div>
        )}
      </div>
    );
  }
  if (c.type === "summary") {
    return (
      <div className="mt-1.5 surface !rounded-2xl p-3 max-w-xl flex items-center gap-3">
        <FolderGit2 size={20} className="text-claude shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] text-fg-strong font-medium">{tr("chatCodeCards.aenderungen_im_repository")}</div>
          <div className="flex items-center gap-x-2 gap-y-1 flex-wrap text-[12.5px] text-fg-muted mt-0.5">
            <span>{c.files} {c.files === 1 ? tr("chatChatPanel.datei") : tr("chatCodeCards.dateien")}</span>
            <span className="tabular-nums text-ok">+{c.added}</span><span className="tabular-nums text-danger">−{c.deleted}</span>
            {c.newCommits ? <span>· {c.newCommits} neue{c.newCommits === 1 ? "r" : ""} Commit{c.newCommits === 1 ? "" : "s"}</span> : null}
            {c.dirty ? <Badge tone="warn">{tr("chatCodeCards.dirty_uncommittet", { dirty: c.dirty })}</Badge> : null}
            {c.unpushed ? <Badge tone="warn">{tr("chatCodeCards.unpushed_nicht_gepusht", { unpushed: c.unpushed })}</Badge> : null}
            <Badge tone="brand"><GitBranch size={11} />{c.branch}</Badge>
          </div>
        </div>
        <Button size="sm" kind="secondary" className="shrink-0" onClick={() => setOpen(true)}>{tr("chatCodeCards.ansehen")}</Button>
        {open && <CodePanel channelId={m.channelId} onClose={() => setOpen(false)} />}
      </div>
    );
  }
  if (c.type === "pushed") return (
    <div className="mt-1.5 inline-flex items-center gap-2 text-[13px] text-ok flex-wrap"><ArrowUpFromLine size={14} />
      <span><b className="font-medium">{tr("chatCodeCards.gepusht")}</b> · <span className="font-mono text-[12px]">{c.branch}</span> @ <span className="font-mono text-[12px]">{String(c.sha).slice(0, 8)}</span></span>
      {c.url && <a href={c.url} target="_blank" rel="noreferrer noopener" className="text-link hover:underline">{tr("chatCodeCards.auf_github_ansehen")}</a>}
    </div>);
  return null;
}
