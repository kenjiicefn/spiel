// Vorschau-Dialog einer Claude-Schnellaktion: (Optionen →) Claude arbeitet → Vorschau bearbeiten → Übernehmen / Verwerfen.
// Nichts wird gespeichert oder gesendet, bevor die Person auf den Übernehmen-Knopf klickt.
import { t } from "../../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Copy, Sparkles } from "lucide-react";
import { ApiError } from "../../api";
import { useStore } from "../../store";
import { Button, Input, Modal, Segmented, Select, Skeleton, Spinner, toast } from "../../components/ui";
import { announce } from "../../a11y/announce";
import { playUi } from "../../design/sounds";
import { applyJob, discardJob, getJob, getOptions, NEEDS_OPTIONS, plainText, startJob, type ApplyOptions, type AssistItem, type CatalogAction, type Job } from "./shared";
import { DocumentPreview, MailPreview, PlanPreview, TaskPreview, TasksPreview, TaskUpdatePreview, TextPreview } from "./Previews";

const PREVIEWS = { text: TextPreview, mail: MailPreview, document: DocumentPreview, task: TaskPreview, tasks: TasksPreview, task_update: TaskUpdatePreview, plan: PlanPreview } as const;
const HUB: Record<string, string> = { crm: "hub:crm", invoices: "hub:invoices", mail: "hub:mail", tasks: "hub:tasks", meetings: "hub:meetings", reports: "hub:reports" };

/** Optionen, die Claudes Aufgabe verändern (Dokumentart, Ton, Zeitraum) – vor dem Start. */
function OptionsForm({ action, params, setParams }: { action: CatalogAction; params: Record<string, string>; setParams: (p: Record<string, string>) => void }) {
  const set = (k: string, v: string) => setParams({ ...params, [k]: v });
  if (action.id === "crm.invoice_draft") return (
    <div><div className="section-label mb-1.5">{t("assist.opt_kind")}</div>
      <Segmented value={params.kind ?? "quote"} onChange={(v) => set("kind", v)} options={[{ value: "quote", label: t("assist.kind_quote") }, { value: "invoice", label: t("assist.kind_invoice") }]} /></div>
  );
  if (action.id === "mail.reply") return (
    <div>
      <div className="section-label mb-1.5">{t("assist.opt_tone")}</div>
      <Segmented value={params.tone ?? "freundlich"} onChange={(v) => set("tone", v)} options={(["freundlich", "knapp", "formell"] as const).map((x) => ({ value: x, label: t(`assist.tone_${x}`) }))} />
      <div className="mt-4"><Input label={t("assist.opt_hint")} value={params.hint ?? ""} maxLength={200} placeholder={t("assist.opt_hint_ph")} onChange={(e) => set("hint", e.target.value)} data-testid="assist-hint" /></div>
    </div>
  );
  if (action.id === "report.weekly") return (
    <div><div className="section-label mb-1.5">{t("assist.opt_period")}</div>
      <Segmented value={params.preset ?? "last_week"} onChange={(v) => set("preset", v)} options={(["last_week", "this_week", "last_month"] as const).map((x) => ({ value: x, label: t(`assist.period_${x}`) }))} /></div>
  );
  return null;
}

export function AssistDialog({ guildId, action, item, onClose }: { guildId: string; action: CatalogAction; item: AssistItem; onClose: () => void }) {
  const members = useStore((s) => s.members[guildId]) ?? [];
  const needsOpts = NEEDS_OPTIONS.has(action.id);
  const [params, setParams] = useState<Record<string, string>>(item.params ?? {});
  const [phase, setPhase] = useState<"options" | "running" | "ready" | "error" | "applying" | "expired">(needsOpts ? "options" : "running");
  const [job, setJob] = useState<Job | null>(null);
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const [opts, setOpts] = useState<ApplyOptions>({});
  const [accountId, setAccountId] = useState("");
  const [channelId, setChannelId] = useState("");
  const jobRef = useRef<Job | null>(null); jobRef.current = job;
  const doneRef = useRef(false);
  const body = useRef<HTMLDivElement>(null);

  const start = useCallback(async (p: Record<string, string>) => {
    setPhase("running"); setErr(""); setJob(null); setData(null);
    try { const j = await startJob(guildId, { ...item, params: { ...(item.params ?? {}), ...p } }); setJob(j); }
    catch (e) { setErr(e instanceof ApiError ? e.message : String(e)); setPhase("error"); }
  }, [guildId, item]);
  useEffect(() => { if (!needsOpts) start({}); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  // Fortschritt abfragen
  useEffect(() => {
    if (!job || job.state !== "running" || phase !== "running") return;
    let stop = false;
    const tick = async () => {
      try {
        const j = await getJob(job.id);
        if (stop) return;
        if (j.state === "running") return;
        setJob(j);
        if (j.state === "error") { setErr(j.error ?? ""); setPhase("error"); announce(j.error ?? t("assist.error_title"), "assertive"); return; }
        setData(j.preview ? { ...j.preview } : null);
        setPhase("ready"); announce(t("assist.preview_note"));
      } catch (e) { if (!stop && e instanceof ApiError && e.status === 404) setPhase("expired"); }
    };
    const iv = setInterval(tick, 1000);
    return () => { stop = true; clearInterval(iv); };
  }, [job?.id, job?.state, phase]);

  // Optionen (Postfächer/Kanäle) laden, sobald das Ergebnis da ist (eigener Effekt, damit das Polling-Cleanup es nicht abbricht)
  useEffect(() => {
    if (phase !== "ready" || !job?.apply?.needs) return;
    let stop = false;
    getOptions(job.id).catch(() => ({} as ApplyOptions)).then((o) => {
      if (stop) return;
      setOpts(o);
      setAccountId(job.defaults.account_id && o.accounts?.some((a) => a.id === job.defaults.account_id) ? job.defaults.account_id : o.accounts?.[0]?.id ?? "");
      setChannelId(job.defaults.channel_id && o.channels?.some((c) => c.id === job.defaults.channel_id) ? job.defaults.channel_id : o.channels?.[0]?.id ?? "");
    });
    return () => { stop = true; };
  }, [phase, job?.id]);

  const finish = () => { onClose(); };
  const close = () => { if (!doneRef.current && jobRef.current && jobRef.current.state !== "applied") discardJob(jobRef.current.id); finish(); };

  const copy = async () => { try { await navigator.clipboard.writeText(plainText(action.kind, data)); toast(t("assist.copied"), { kind: "success" }); } catch { /* ignorieren */ } };

  const canApply = phase === "ready" && !!job?.apply && (job.apply.needs !== "mail_account" || !!accountId) && (job.apply.needs !== "channel" || !!channelId) && !!data;
  const apply = async () => {
    if (!job || !canApply) return;
    setPhase("applying"); setErr("");
    try {
      const r = await applyJob(job.id, data, { ...(accountId ? { account_id: accountId } : {}), ...(channelId ? { channel_id: channelId } : {}) });
      doneRef.current = true;
      const link = r.result?.link;
      const target = link?.module === "chat" ? link.channel_id : link ? HUB[link.module] : null;
      toast(t(`assist.a.${action.id}.done`, { count: r.result?.count ?? 0 }), { kind: "success", duration: 6000, action: target ? { label: t("assist.open"), onClick: () => useStore.getState().select(guildId, target) } : undefined });
      finish();
    } catch (e) {
      const st = e instanceof ApiError ? e.status : 0;
      if (st === 404) setPhase("expired"); else { setErr(e instanceof Error ? e.message : String(e)); setPhase("ready"); }
    }
  };
  const onKey = (e: React.KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && canApply) { e.preventDefault(); apply(); } };

  const Pv = PREVIEWS[action.kind];
  const label = t(`assist.a.${action.id}.label`);
  const applyLabel = job?.apply ? t(`assist.a.${action.id}.apply`) : "";
  const title = job?.title && phase !== "options" ? job.title : label.replace(/ …$/, "");

  const footer = (
    <>
      {phase === "options" && <><Button kind="ghost" onClick={close}>{t("assist.cancel")}</Button><Button icon={<Sparkles size={15} />} onClick={() => start(params)} data-testid="assist-start">{t("assist.start")}</Button></>}
      {phase === "running" && <Button kind="ghost" onClick={close} data-testid="assist-cancel">{t("assist.cancel")}</Button>}
      {(phase === "error" || phase === "expired") && <><Button kind="ghost" onClick={close}>{t("assist.close")}</Button>{phase === "error" && <Button onClick={() => (needsOpts ? setPhase("options") : start(params))} data-testid="assist-retry">{t("assist.retry")}</Button>}</>}
      {(phase === "ready" || phase === "applying") && (
        <>
          <Button kind="ghost" onClick={close} disabled={phase === "applying"} data-testid="assist-discard">{t("assist.discard")}</Button>
          <Button kind="secondary" icon={<Copy size={14} />} onClick={copy} disabled={phase === "applying"} data-testid="assist-copy">{t("assist.copy")}</Button>
          {job?.apply && <Button icon={<Check size={15} />} loading={phase === "applying"} disabled={!canApply} onClick={apply} data-testid="assist-apply" title={t("assist.hint_ctrl_enter")}>{applyLabel}</Button>}
        </>
      )}
    </>
  );

  return (
    <Modal title={title} subtitle={phase === "ready" || phase === "applying" ? t("assist.preview_note") : t(`assist.a.${action.id}.desc`)} icon={<Sparkles size={18} />} size={action.kind === "document" || action.kind === "plan" || action.kind === "tasks" ? "lg" : "md"} onClose={close} footer={footer}>
      <div ref={body} onKeyDown={onKey} data-testid="assist-dialog" data-phase={phase} data-action={action.id}>
        {phase === "options" && <OptionsForm action={action} params={params} setParams={setParams} />}
        {phase === "running" && (
          <div role="status" aria-live="polite" className="py-2" data-testid="assist-running">
            <div className="flex items-center gap-2.5 text-[14px] text-fg-strong font-medium"><Spinner size={16} />{t("assist.working")}</div>
            <p className="text-[12.5px] text-fg-muted mt-1 mb-4">{t("assist.working_sub")}</p>
            <div className="space-y-2.5"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-24 w-full" /></div>
          </div>
        )}
        {phase === "error" && (
          <div role="alert" className="flex gap-3 items-start surface rounded-xl p-4" data-testid="assist-error">
            <AlertTriangle size={18} className="text-danger shrink-0 mt-0.5" />
            <div><div className="font-medium text-fg-strong text-[14px]">{t("assist.error_title")}</div><div className="text-[13px] text-fg-muted mt-1 break-words">{err}</div></div>
          </div>
        )}
        {phase === "expired" && <div role="alert" className="text-[13px] text-fg-muted" data-testid="assist-expired">{t("assist.expired")}</div>}
        {(phase === "ready" || phase === "applying") && data && job && (
          <div className={phase === "applying" ? "pointer-events-none opacity-70" : undefined}>
            {job.sources.length > 0 && <div className="text-[12px] text-fg-subtle mb-3" data-testid="assist-sources">{t("assist.sources", { list: job.sources.join(" · ") })}</div>}
            <Pv data={data} onChange={setData} job={job} members={members} />
            {job.apply?.needs === "mail_account" && (opts.accounts?.length
              ? <Select label={t("assist.pick_account")} value={accountId} onChange={(e: any) => setAccountId(e.target.value)} data-testid="assist-account">{opts.accounts.map((a) => <option key={a.id} value={a.id}>{a.label} ({a.email})</option>)}</Select>
              : <p role="note" className="text-[12.5px] text-warn mt-1" data-testid="assist-no-account">{t("assist.no_account")}</p>)}
            {job.apply?.needs === "channel" && (opts.channels?.length
              ? <><Select label={t("assist.pick_channel")} value={channelId} onChange={(e: any) => setChannelId(e.target.value)} data-testid="assist-channel">{opts.channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select><p className="text-[12px] text-fg-subtle -mt-1">{t("assist.post_note")}</p></>
              : <p role="note" className="text-[12.5px] text-warn mt-1">{t("assist.no_channel")}</p>)}
          </div>
        )}
      </div>
    </Modal>
  );
}
