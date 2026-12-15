// Code-Kanal: Änderungen (git diff --stat, Dateien mit Diff), Commit-Liste, Übergabe-Datei und „Pushen“ mit Bestätigung.
import { useCallback, useEffect, useState } from "react";
import { GitBranch, GitCommit, FileText, RefreshCw, ArrowUpFromLine, ChevronRight, Check, AlertTriangle, FilePlus2, FolderGit2, GitCommitHorizontal } from "lucide-react";
import { api } from "../api";
import { Modal, Button, IconButton, Tabs, Badge, Skeleton, EmptyState, toast, confirmDialog, Input } from "../components/ui";
import { motion, AnimatePresence, tween, DUR } from "../design/motion";
import { playUi } from "../design/sounds";
import { ConflictBanner, useChannelConflicts } from "../modules/team/ConflictBanner";

export type CodeStatus = {
  configured: boolean; canUse?: boolean; accessReason?: string | null; isOwner?: boolean; repo?: string; base?: string; work?: string; mode?: "fragen" | "aenderungen" | "alles";
  hasToken?: boolean; tokenHint?: string; cloned?: boolean; lastSyncAt?: string; lastSyncError?: string; lastPushAt?: string; running?: boolean; git?: string | null; abo?: boolean; local?: boolean;
};
type Changes = {
  cloned: boolean; branch?: string; head?: string; ahead?: number; behind?: number; unpushed?: number; remoteWorkExists?: boolean; dirty?: number; stat?: string;
  files?: { path: string; added: number | null; deleted: number | null; state: string; untracked?: boolean }[]; totals?: { files: number; added: number; deleted: number };
  commits?: { sha: string; author: string; date: string; subject: string; pushed: boolean }[];
};

export const MODE_INFO = {
  fragen: { label: "Fragen", text: "Vor jeder Änderung und jedem Befehl fragt Claude dich im Chat (Erlauben/Ablehnen). Empfohlen." },
  aenderungen: { label: "Änderungen frei", text: "Dateien bearbeitet Claude ohne Rückfrage; Befehle (Bash) brauchen deine Freigabe." },
  alles: { label: "Alles frei", text: "Claude darf Dateien und Befehle ohne Rückfrage nutzen. Nur für Repos, denen du vertraust – Befehle laufen auf deinem Rechner." },
} as const;

const STATE_LABEL: Record<string, string> = { M: "geändert", A: "neu", D: "gelöscht", "?": "neu", R: "umbenannt" };

function DiffView({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <pre className="text-[12px] leading-[1.55] font-mono overflow-x-auto max-h-80 bg-bg-0 rounded-xl py-2 border border-[var(--separator)]" aria-label="Diff">
      {lines.map((l, i) => {
        const t = l.startsWith("+++") || l.startsWith("---") || l.startsWith("diff ") || l.startsWith("index ") ? "meta" : l.startsWith("+") ? "add" : l.startsWith("-") ? "del" : l.startsWith("@@") ? "hunk" : "ctx";
        return <div key={i} className={`px-3 min-w-max ${t === "add" ? "text-ok" : t === "del" ? "text-danger" : t === "hunk" ? "text-info" : t === "meta" ? "text-fg-subtle" : "text-fg-muted"}`}
          style={t === "add" ? { background: "color-mix(in oklab, var(--ok) 10%, transparent)" } : t === "del" ? { background: "color-mix(in oklab, var(--danger) 10%, transparent)" } : undefined}>{l || " "}</div>;
      })}
    </pre>
  );
}

function FileRow({ channelId, f }: { channelId: string; f: NonNullable<Changes["files"]>[number] }) {
  const [open, setOpen] = useState(false);
  const [d, setD] = useState<{ diff: string; truncated: boolean; binary: boolean } | null>(null);
  const [err, setErr] = useState("");
  const toggle = async () => {
    setOpen(!open);
    if (!open && !d) {
      try { setD(await api(`/channels/${channelId}/code/diff?file=${encodeURIComponent(f.path)}`)); } catch (e: any) { setErr(e.message); }
    }
  };
  return (
    <div className="border-t first:border-t-0 border-[var(--separator)]">
      <button type="button" onClick={toggle} aria-expanded={open} className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-bg-hover transition-colors min-h-11">
        <ChevronRight size={14} className={`text-fg-subtle shrink-0 transition-transform ${open ? "rotate-90" : ""}`} />
        <span className="font-mono text-[12.5px] text-fg truncate flex-1" title={f.path}>{f.path}</span>
        <Badge tone={f.untracked || f.state === "A" ? "ok" : f.state === "D" ? "danger" : "info"}>{STATE_LABEL[f.state] ?? "geändert"}</Badge>
        {f.added !== null && <span className="text-[12px] tabular-nums text-ok shrink-0">+{f.added}</span>}
        {f.deleted !== null && <span className="text-[12px] tabular-nums text-danger shrink-0">−{f.deleted}</span>}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={tween(DUR.base)} className="overflow-hidden">
            <div className="px-3 pb-3">
              {err ? <div className="text-[12.5px] text-danger">{err}</div> : !d ? <Skeleton className="h-16 w-full" /> : d.binary ? <div className="text-[12.5px] text-fg-muted">Binärdatei – keine Textansicht.</div>
                : d.diff ? <><DiffView text={d.diff} />{d.truncated && <div className="text-[11.5px] text-fg-subtle mt-1">Anzeige gekürzt.</div>}</> : <div className="text-[12.5px] text-fg-muted">Kein Unterschied zum Basis-Branch.</div>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function CodePanel({ channelId, onClose }: { channelId: string; onClose: () => void }) {
  const [status, setStatus] = useState<CodeStatus | null>(null);
  const [ch, setCh] = useState<Changes | null>(null);
  const [handover, setHandover] = useState<{ exists: boolean; text: string | null; cloned: boolean } | null>(null);
  const [tab, setTab] = useState<"changes" | "commits" | "handover">("changes");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const { conflicts: teamConf, has: hasConf } = useChannelConflicts(channelId);

  const load = useCallback(async () => {
    setLoading(true); setErr("");
    try {
      const s: CodeStatus = await api(`/channels/${channelId}/code`);
      setStatus(s);
      if (s.configured && s.canUse) {
        const c: Changes = await api(`/channels/${channelId}/code/changes`);
        setCh(c);
        api(`/channels/${channelId}/code/handover`).then(setHandover).catch(() => {});
      }
    } catch (e: any) { setErr(e.message); }
    setLoading(false);
  }, [channelId]);
  useEffect(() => { load(); }, [load]);

  const run = async (key: string, fn: () => Promise<any>, ok?: string) => {
    setBusy(key);
    try { await fn(); if (ok) toast(ok, { kind: "success" } as any); await load(); } catch (e: any) { toast(e.message); }
    setBusy("");
  };
  const sync = () => run("sync", () => api(`/channels/${channelId}/code/sync`, { body: {} }), "Repository aktualisiert");
  const commit = () => run("commit", () => api(`/channels/${channelId}/code/commit`, { body: { message: msg.trim() || "Änderungen über Nexus" } }).then(() => setMsg("")), "Committet");
  const push = async () => {
    if (!status || !ch) return;
    const ok = await confirmDialog({
      title: `Auf GitHub pushen?`,
      text: `${ch.unpushed} Commit${ch.unpushed === 1 ? "" : "s"} werden auf den Branch „${status.work}“ in ${status.repo} gepusht. Auf main/master wird nie gepusht.${hasConf ? ` ACHTUNG: ${teamConf!.files.length} Datei(en) ändern auch andere im Team (${teamConf!.files.slice(0, 3).map((f) => f.file).join(", ")}${teamConf!.files.length > 3 ? " …" : ""}).` : ""}`,
      confirm: hasConf ? "Trotzdem pushen" : "Pushen",
    });
    if (!ok) return;
    await run("push", async () => { await api(`/channels/${channelId}/code/push`, { body: { confirm: true, head: ch.head, ackConflicts: hasConf || undefined } }); playUi("success"); }, "Gepusht");
  };
  const mkHandover = () => run("handover", () => api(`/channels/${channelId}/code/handover`, { body: {} }), "Übergabe-Datei angelegt");

  const canPush = !!ch && !!ch.unpushed && !ch.dirty && !status?.running;
  const blockedReason = status && !status.canUse ? status.accessReason : null;

  return (
    <Modal title="Repository & Änderungen" size="xl" icon={<FolderGit2 size={18} />} onClose={onClose}
      subtitle={status?.configured ? <span className="inline-flex items-center gap-1.5 flex-wrap"><span className="font-mono">{status.repo}</span><GitBranch size={12} className="text-fg-subtle" /><span className="font-mono">{status.work}</span></span> : undefined}
      footer={status?.configured && status.canUse ? <>
        <IconButton label="Neu laden" onClick={load} disabled={loading}><RefreshCw size={16} className={loading ? "animate-spin" : ""} /></IconButton>
        <Button kind="secondary" icon={<RefreshCw size={14} />} loading={busy === "sync"} onClick={sync} disabled={!!status.running}>Repo aktualisieren</Button>
        <Button icon={<ArrowUpFromLine size={14} />} loading={busy === "push"} disabled={!canPush} onClick={push}
          title={!ch?.unpushed ? "Keine neuen Commits zum Pushen" : ch.dirty ? "Erst die uncommitteten Änderungen committen" : status.running ? "Claude arbeitet gerade" : undefined}>Pushen</Button>
      </> : undefined}>
      {loading && !status ? <div className="space-y-3 py-2" aria-busy="true"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>
        : err ? <div className="py-10 text-center"><AlertTriangle className="mx-auto text-danger mb-2" size={22} /><div className="text-[14px] text-fg-strong font-medium">Das hat nicht geklappt</div><div className="text-[13px] text-fg-muted mt-1">{err}</div><Button kind="secondary" className="mt-4" onClick={load}>Nochmal versuchen</Button></div>
        : !status?.configured ? <EmptyState icon={<FolderGit2 size={24} />} title="Noch kein Repository" text="Richte es unter Kanal bearbeiten → Repository ein." />
        : blockedReason ? <EmptyState icon={<AlertTriangle size={24} />} title="Kein Zugriff" text={blockedReason} />
        : !ch?.cloned ? <EmptyState icon={<FolderGit2 size={24} />} title="Repository noch nicht geladen" text={status.lastSyncError ? `Letzter Versuch: ${status.lastSyncError}` : `Lade ${status.repo} auf diesen Rechner, damit Claude damit arbeiten kann.`}
            action={<Button loading={busy === "sync"} onClick={sync}>Repo aktualisieren</Button>} />
        : (
          <div>
            {teamConf && <ConflictBanner conflicts={teamConf} />}
            <div className="flex items-center gap-2 flex-wrap text-[12.5px] mb-3" role="status">
              <Badge tone="brand"><GitBranch size={11} />{ch.branch}</Badge>
              <Badge tone="neutral">{ch.ahead ?? 0} vor · {ch.behind ?? 0} hinter {status.base}</Badge>
              {ch.unpushed ? <Badge tone="warn">{ch.unpushed} nicht gepusht</Badge> : ch.commits?.length ? <Badge tone="ok"><Check size={11} />alles gepusht</Badge> : null}
              {!!ch.dirty && <Badge tone="warn">{ch.dirty} uncommittet</Badge>}
              {status.running && <Badge tone="info">Claude arbeitet …</Badge>}
            </div>
            <div className="mb-3"><Tabs value={tab} onChange={setTab} tabs={[{ value: "changes", label: "Änderungen", count: ch.totals?.files }, { value: "commits", label: "Commits", count: ch.commits?.length }, { value: "handover", label: "Übergabe" }]} /></div>
            {tab === "changes" && (
              !ch.files?.length ? <EmptyState icon={<GitCommit size={22} />} title="Noch keine Änderungen" text="Bitte Claude im Kanal, etwas im Repository zu tun – die Änderungen erscheinen hier." />
              : <div>
                <div className="flex items-center gap-3 text-[13px] mb-2 tabular-nums"><span className="text-fg-muted">{ch.totals!.files} {ch.totals!.files === 1 ? "Datei" : "Dateien"}</span><span className="text-ok">+{ch.totals!.added}</span><span className="text-danger">−{ch.totals!.deleted}</span><span className="text-fg-subtle text-[12px]">gegenüber {status.base}</span></div>
                <div className="surface overflow-hidden">{ch.files.map((f) => <FileRow key={f.path} channelId={channelId} f={f} />)}</div>
                {!!ch.dirty && (
                  <div className="mt-4 surface p-3">
                    <div className="text-[13px] text-fg-strong font-medium mb-2 flex items-center gap-1.5"><GitCommitHorizontal size={14} />{ch.dirty} uncommittete {ch.dirty === 1 ? "Änderung" : "Änderungen"} committen</div>
                    <div className="flex gap-2 items-start max-sm:flex-col"><Input value={msg} onChange={(e: any) => setMsg(e.target.value)} placeholder="Commit-Nachricht (optional)" aria-label="Commit-Nachricht" wrapClassName="!mb-0 flex-1 w-full" onKeyDown={(e: any) => e.key === "Enter" && !busy && commit()} />
                      <Button kind="secondary" loading={busy === "commit"} onClick={commit} disabled={!!status.running}>Committen</Button></div>
                  </div>
                )}
              </div>
            )}
            {tab === "commits" && (
              !ch.commits?.length ? <EmptyState icon={<GitCommit size={22} />} title="Keine neuen Commits" text={`Auf „${ch.branch}“ gibt es noch nichts, was nicht schon in ${status.base} ist.`} />
              : <div className="surface [&>*+*]:border-t [&>*+*]:border-[var(--separator)]">{ch.commits.map((c) => (
                <div key={c.sha} className="flex items-start gap-3 px-3 py-2.5 min-h-11">
                  <GitCommit size={15} className="text-fg-subtle mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1"><div className="text-[13.5px] text-fg-strong truncate" title={c.subject}>{c.subject}</div><div className="text-[12px] text-fg-muted">{c.author} · {new Date(c.date).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })}</div></div>
                  <code className="text-[11.5px] font-mono text-fg-muted shrink-0">{c.sha.slice(0, 7)}</code>
                  <Badge tone={c.pushed ? "ok" : "warn"}>{c.pushed ? "gepusht" : "lokal"}</Badge>
                </div>))}</div>
            )}
            {tab === "handover" && (
              !handover ? <Skeleton className="h-32 w-full" /> : !handover.exists
                ? <EmptyState icon={<FilePlus2 size={22} />} title="Noch keine Übergabe-Datei" text="NEXUS-UEBERGABE.md hält Ziel, Stand und Offenes fest. Claude liest sie zu Beginn jeder Arbeit und aktualisiert sie am Ende." action={<Button loading={busy === "handover"} icon={<FilePlus2 size={14} />} onClick={mkHandover} disabled={!!status.running}>Vorlage anlegen</Button>} />
                : <div><div className="flex items-center gap-2 text-[12.5px] text-fg-muted mb-2"><FileText size={14} />NEXUS-UEBERGABE.md</div><pre className="text-[12.5px] leading-relaxed whitespace-pre-wrap bg-bg-0 rounded-xl p-3 border border-[var(--separator)] max-h-96 overflow-auto">{handover.text}</pre></div>
            )}
          </div>
        )}
    </Modal>
  );
}
