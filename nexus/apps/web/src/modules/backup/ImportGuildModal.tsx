// Server aus einer .nexus-Sicherung wiederherstellen/umziehen: Datei wählen → Vorschau → Trockenlauf → Import.
import { t as tr, getLocale } from "../../i18n";
import { useEffect, useRef, useState } from "react";
import { ArchiveRestore, FileArchive, CheckCircle2, AlertTriangle, ShieldCheck, Link2Off, Users, Loader2, Info } from "lucide-react";
import { Modal, Button, Input, Badge, toast } from "../../components/ui";
import { api, fmtBytes } from "../../api";
import { useStore } from "../../store";
import { playUi } from "../../design/sounds";
import { uploadArchive, type ImportJob } from "./importApi";

type Step = "pick" | "uploading" | "preview" | "dry" | "ready" | "running" | "done" | "error";
const KEY_TABLES: [string, string][] = [["channels", "backup.t.channels"], ["messages", "backup.t.messages"], ["tasks", "backup.t.tasks"], ["crm_contacts", "backup.t.contacts"], ["crm_companies", "backup.t.companies"], ["crm_deals", "backup.t.deals"], ["biz_documents", "backup.t.documents"], ["calendar_events", "backup.t.events"], ["docs", "backup.t.wiki"], ["db_rows", "backup.t.rows"], ["roles", "backup.t.roles"]];

const close = () => useStore.getState().openModal("");

export default function ImportGuildModal() {
  const [step, setStep] = useState<Step>("pick");
  const [job, setJob] = useState<ImportJob | null>(null);
  const [name, setName] = useState("");
  const [pct, setPct] = useState(0);
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const abort = useRef<AbortController | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; abort.current?.abort(); }, []);

  const pick = async (f: File | null | undefined) => {
    if (!f) return;
    if (!/\.(nexus|zip)$/i.test(f.name)) { setErr(tr("backup.import.wrongFile")); return; }
    setErr(""); setFile(f); setStep("uploading"); setPct(0);
    abort.current = new AbortController();
    try {
      const j = await uploadArchive(f, (l, t) => setPct(Math.round((l / t) * 100)), abort.current.signal);
      if (!alive.current) return;
      setJob(j); setName(j.analysis.manifest.guild.name); setStep("preview");
    } catch (e: any) { if (alive.current) { setErr(e.message); setStep("pick"); } }
  };

  const poll = async (id: string, doneStates: string[]) => {
    for (;;) {
      await new Promise((r) => setTimeout(r, 450));
      if (!alive.current) return null;
      const j = await api<ImportJob>(`/backup/imports/${id}`);
      setJob(j);
      if (doneStates.includes(j.state)) return j;
    }
  };
  const dry = async () => {
    if (!job?.id) return; setStep("dry"); setErr("");
    try {
      await api(`/backup/imports/${job.id}/dry-run`, { body: { name: name.trim() || undefined } });
      const j = await poll(job.id, ["dry-ok", "failed"]);
      if (!j) return;
      if (j.state === "failed") { setErr(j.error ?? tr("backup.import.failed")); setStep("preview"); } else { playUi("success"); setStep("ready"); }
    } catch (e: any) { setErr(e.message); setStep("preview"); }
  };
  const run = async () => {
    if (!job?.id) return; setStep("running"); setErr("");
    try {
      await api(`/backup/imports/${job.id}/run`, { body: { name: name.trim() || undefined } });
      const j = await poll(job.id, ["done", "failed"]);
      if (!j) return;
      if (j.state === "failed") { setErr(j.error ?? tr("backup.import.failed")); setStep("error"); return; }
      playUi("success"); await useStore.getState().loadGuilds(); setStep("done");
    } catch (e: any) { setErr(e.message); setStep("error"); }
  };
  const discard = () => { if (job?.id) api(`/backup/imports/${job.id}`, { method: "DELETE" }).catch(() => {}); };
  const closeAll = () => { abort.current?.abort(); if (step !== "done") discard(); close(); };
  const open = () => { const g = job?.result?.guildId; close(); if (g) useStore.getState().select(g); };

  const a = job?.analysis;
  const rows = (n: string) => a?.tables.find((t) => t.name === n)?.rows ?? 0;
  const prog = job?.progress;
  const phaseLabel = prog ? tr(`backup.phase.${prog.phase}`) + (prog.name ? ` · ${prog.name}` : "") : tr("backup.phase.start");
  const pctRun = prog?.total ? Math.min(100, Math.round((prog.done / prog.total) * 100)) : undefined;
  const busy = step === "uploading" || step === "dry" || step === "running";

  return (
    <Modal title={tr("backup.import.title")} subtitle={tr("backup.import.subtitle")} icon={<ArchiveRestore size={18} />} size="lg" onClose={closeAll}
      footer={
        step === "done" ? <Button onClick={open}>{tr("backup.import.open")}</Button>
        : <>
            <Button kind="secondary" onClick={closeAll}>{tr("chatChatDialogs.abbrechen")}</Button>
            {(step === "preview") && a?.ok && <Button onClick={dry} disabled={!name.trim()}>{tr("backup.import.dryRun")}</Button>}
            {step === "ready" && <Button onClick={run}>{tr("backup.import.start")}</Button>}
            {step === "error" && <Button onClick={() => { setStep("preview"); setErr(""); }}>{tr("backup.import.back")}</Button>}
          </>
      }>
      {(step === "pick" || step === "uploading") && (
        <div>
          <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
            className={`press flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center cursor-pointer transition-colors ${drag ? "border-brand bg-bg-hover" : "border-[var(--field-border-hover)] hover:bg-bg-hover"} ${busy ? "pointer-events-none opacity-80" : ""}`}>
            {step === "uploading" ? <Loader2 size={28} className="animate-spin text-brand" /> : <FileArchive size={28} className="text-fg-muted" />}
            <div className="text-[14px] font-medium text-fg-strong">{step === "uploading" ? tr("backup.import.uploading", { name: file?.name ?? "" }) : tr("backup.import.drop")}</div>
            <div className="text-[12.5px] text-fg-muted">{step === "uploading" ? `${pct} %` : tr("backup.import.dropHint")}</div>
            {step === "uploading" && <div className="w-48 h-1.5 rounded-full bg-bg-3 overflow-hidden mt-1"><div className="h-full bg-brand transition-[width]" style={{ width: `${pct}%` }} /></div>}
            <input type="file" accept=".nexus,.zip,application/zip,application/octet-stream" hidden disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} data-testid="import-file" />
          </label>
          {err && <p className="text-[13px] text-danger mt-3" role="alert">{err}</p>}
          <p className="text-[12.5px] text-fg-muted mt-4 leading-relaxed">{tr("backup.import.always_new")}</p>
        </div>
      )}

      {step !== "pick" && step !== "uploading" && a && step !== "done" && (
        <div className="space-y-4">
          {a.errors.length > 0 && <div className="rounded-xl p-3 text-[13px] bg-[color-mix(in_oklab,var(--danger)_12%,transparent)] text-danger flex gap-2" role="alert"><AlertTriangle size={16} className="shrink-0 mt-0.5" /><div>{a.errors.map((e) => <div key={e}>{e}</div>)}</div></div>}
          <div className="surface rounded-2xl p-4">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="min-w-0 flex-1">
                <div className="text-[12px] text-fg-muted">{tr("backup.import.source")}</div>
                <div className="text-[15px] font-semibold text-fg-strong truncate">{a.manifest.guild.name}</div>
                <div className="text-[12px] text-fg-muted mt-0.5">{tr("backup.import.meta", { date: new Date(a.manifest.createdAt).toLocaleString(getLocale()), ver: a.manifest.app?.version ?? "?", size: fmtBytes(a.archiveBytes) })}</div>
              </div>
              <Badge tone="ok"><ShieldCheck size={11} />{tr("backup.import.checksumOk")}</Badge>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-4">
              {KEY_TABLES.filter(([n]) => rows(n) > 0).map(([n, k]) => <div key={n} className="rounded-xl bg-bg-2 px-3 py-2"><div className="text-[17px] font-semibold text-fg-strong tabular-nums">{rows(n).toLocaleString(getLocale())}</div><div className="text-[12px] text-fg-muted">{tr(k)}</div></div>)}
              <div className="rounded-xl bg-bg-2 px-3 py-2"><div className="text-[17px] font-semibold text-fg-strong tabular-nums">{a.manifest.files.count}</div><div className="text-[12px] text-fg-muted">{tr("backup.t.files", { size: fmtBytes(a.manifest.files.bytes) })}</div></div>
            </div>
          </div>
          <Input label={tr("backup.import.newName")} value={name} onChange={(e: any) => setName(e.target.value)} maxLength={100} disabled={busy || step === "ready"} wrapClassName="!mb-0" />
          <div className="flex items-start gap-2.5 text-[13px]"><Users size={16} className="shrink-0 mt-0.5 text-fg-muted" />
            <div>
              <div className="text-fg-strong font-medium">{tr("backup.import.membersTitle", { n: a.users.total })}</div>
              <div className="text-fg-muted">{tr("backup.import.membersText", { matched: a.users.matched.length, placeholders: a.users.placeholders.length })}</div>
              {a.users.placeholders.length > 0 && <div className="text-fg-muted mt-1">{tr("backup.import.placeholderList")} {a.users.placeholders.slice(0, 8).map((u) => u.username).join(", ")}{a.users.placeholders.length > 8 ? " …" : ""}</div>}
            </div>
          </div>
          {a.manifest.reconnect.length > 0 && <div className="flex items-start gap-2.5 text-[13px]"><Link2Off size={16} className="shrink-0 mt-0.5 text-warn" /><div><div className="text-fg-strong font-medium">{tr("backup.import.reconnect")}</div><div className="text-fg-muted">{a.manifest.reconnect.map((r) => `${r.label} (${r.count})`).join(" · ")}</div></div></div>}
          <div className="flex items-start gap-2.5 text-[12.5px] text-fg-muted"><Info size={16} className="shrink-0 mt-0.5" /><div>{a.manifest.notices.map((n) => <div key={n}>{n}</div>)}</div></div>
          {a.warnings.length > 0 && <ul className="text-[12.5px] text-warn list-disc pl-5">{a.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
          {err && <p className="text-[13px] text-danger" role="alert">{err}</p>}
          {(step === "dry" || step === "running") && (
            <div className="rounded-xl bg-bg-2 p-3" role="status" aria-live="polite">
              <div className="flex items-center gap-2 text-[13px] text-fg-strong"><Loader2 size={15} className="animate-spin" />{step === "dry" ? tr("backup.import.dryRunning") : tr("backup.import.running")} <span className="text-fg-muted">{phaseLabel}</span></div>
              <div className="h-1.5 rounded-full bg-bg-3 overflow-hidden mt-2"><div className={`h-full bg-brand ${pctRun === undefined ? "animate-pulse w-1/3" : "transition-[width]"}`} style={pctRun === undefined ? undefined : { width: `${pctRun}%` }} /></div>
            </div>
          )}
          {step === "ready" && job?.dry && (
            <div className="rounded-xl p-3 text-[13px] bg-[color-mix(in_oklab,var(--ok)_12%,transparent)] flex gap-2" role="status">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-ok" />
              <div><div className="font-medium text-fg-strong">{tr("backup.import.dryOk")}</div>
                <div className="text-fg-muted">{tr("backup.import.dryOkText", { rows: Object.values(job.dry.counts).reduce((x, y) => x + y, 0).toLocaleString(getLocale()), files: job.dry.files.count, size: fmtBytes(job.dry.verified.bytes) })}</div>
                {job.dry.warnings.map((w) => <div key={w} className="text-warn">{w}</div>)}</div>
            </div>
          )}
        </div>
      )}
      {step === "error" && !a && <p className="text-danger text-[13px]">{err}</p>}
      {step === "done" && job?.result && (
        <div className="text-center py-6">
          <CheckCircle2 size={40} className="text-ok mx-auto" />
          <div className="text-[16px] font-semibold text-fg-strong mt-3">{tr("backup.import.doneTitle", { name })}</div>
          <p className="text-[13px] text-fg-muted mt-1">{tr("backup.import.doneText", { rows: Object.values(job.result.counts).reduce((x, y) => x + y, 0).toLocaleString(getLocale()), files: job.result.files.count })}</p>
          {job.result.users.placeholders > 0 && <p className="text-[12.5px] text-fg-muted mt-2">{tr("backup.import.donePlaceholders", { n: job.result.users.placeholders })}</p>}
          {a && a.manifest.reconnect.length > 0 && <p className="text-[12.5px] text-warn mt-2">{tr("backup.import.doneReconnect")}</p>}
        </div>
      )}
    </Modal>
  );
}
