// Ausführungsprotokoll einer Automation und Testlauf-Dialog.
import { t, fmtDateTime, fmtRelative } from "../../i18n";
import { useCallback, useEffect, useState } from "react";
import { CircleCheck, CircleAlert, SkipForward, Gauge, Ban, ChevronRight, Trash2, FlaskConical, Play, Check, X, MinusCircle } from "lucide-react";
import { api } from "../../api";
import { Badge, Button, Chip, Modal, Toggle, ScrollRow, toast, confirmDialog } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { Collapse } from "../../design/motion";
import { HubEmpty, SkelRows } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { actionLabel, actionMeta, fieldLabel, opLabel, type Flow, type Run, type Step } from "./meta";
import { cx } from "./parts";

const STATUS: Record<string, { tone: "ok" | "danger" | "neutral" | "warn"; icon: any }> = {
  ok: { tone: "ok", icon: CircleCheck }, error: { tone: "danger", icon: CircleAlert }, skipped: { tone: "neutral", icon: SkipForward },
  limited: { tone: "warn", icon: Gauge }, blocked: { tone: "warn", icon: Ban },
};
export const statusLabel = (s: string | null | undefined) => (s ? t(`automations.status.${s}`) : t("automations.status.never"));

export function StatusBadge({ status }: { status: string | null | undefined }) {
  const m = status ? STATUS[status] : null; const I = m?.icon;
  return <Badge tone={m?.tone ?? "neutral"}>{I && <I size={12} />}{statusLabel(status)}</Badge>;
}

export function StepList({ steps }: { steps: Step[] }) {
  if (!steps.length) return null;
  return (
    <ol className="space-y-1.5" aria-label={t("automations.log.steps")}>
      {steps.map((s) => {
        const m = actionMeta(s.type); const I = m.icon;
        const bad = s.status === "error", skip = s.status === "skipped";
        return (
          <li key={s.i} className="flex items-start gap-2.5 text-[13px]" data-step-status={s.status}>
            <span className="w-6 h-6 rounded-md flex items-center justify-center text-white shrink-0 mt-0.5" style={{ background: bad ? "var(--danger)" : skip ? "var(--fg-subtle)" : m.color }}><I size={13} /></span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2"><span className="font-medium text-fg-strong">{s.i + 1}. {actionLabel(s.type)}</span>
                {bad ? <X size={14} className="text-danger" aria-label={t("automations.status.error")} /> : skip ? <MinusCircle size={14} className="text-fg-subtle" aria-label={t("automations.status.skipped")} /> : <Check size={14} className="text-ok" aria-label={t("automations.status.ok")} />}
                {s.ms > 0 && <span className="text-[11.5px] text-fg-subtle tabular-nums">{s.ms} ms</span>}</div>
              <div className={cx("break-words", bad ? "text-danger" : "text-fg-muted")}>{s.message}</div>
              {s.detail && <details className="mt-1 text-[12.5px]"><summary className="cursor-pointer text-fg-muted min-h-[28px] inline-flex items-center">{t("automations.log.detail")}</summary>
                <pre className="mt-1 p-2.5 rounded-lg bg-bg-2 overflow-auto max-h-56 text-[12px] whitespace-pre-wrap break-words font-sans" data-step-detail>{s.detail}</pre></details>}
            </div>
          </li>);
      })}
    </ol>
  );
}

function RunRow({ r }: { r: Run }) {
  const [open, setOpen] = useState(false);
  const m = STATUS[r.status]; const I = m.icon;
  const headline = r.error ?? r.steps.map((s) => s.message).join(" · ") ?? "";
  return (
    <li className="surface overflow-hidden" data-run-status={r.status}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="w-full flex items-center gap-3 p-3 text-left min-h-[52px] hover:bg-bg-hover">
        <ChevronRight size={16} className={cx("shrink-0 text-fg-subtle transition-transform", open && "rotate-90")} />
        <I size={18} className="shrink-0" style={{ color: `var(--${m.tone === "neutral" ? "fg-subtle" : m.tone})` }} aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap"><span className="font-medium text-fg-strong">{statusLabel(r.status)}</span>
            {r.test && <Badge tone="info"><FlaskConical size={11} />{r.dry ? t("automations.log.dry") : t("automations.log.test")}</Badge>}
            {r.depth > 0 && <Badge>{t("automations.log.depth", { n: r.depth })}</Badge>}</div>
          <div className="text-[12.5px] text-fg-muted truncate">{headline}</div>
        </div>
        <div className="text-right shrink-0 text-[12px] text-fg-subtle tabular-nums"><div title={fmtDateTime(r.startedAt)}>{fmtRelative(r.startedAt)}</div>{r.ms != null && <div>{r.ms} ms</div>}</div>
      </button>
      <Collapse open={open}>
        <div className="px-4 pb-4 pt-1 space-y-3 border-t border-[var(--separator)]">
          <div className="text-[12px] text-fg-subtle pt-2">{fmtDateTime(r.startedAt)} · {t(`automations.trigger.${r.triggerType.replace(".", "_")}`)}</div>
          {r.error && <div className="rounded-xl p-3 text-[13px] bg-[color-mix(in_oklab,var(--danger)_12%,transparent)] text-fg" role="alert">{r.error}</div>}
          <StepList steps={r.steps} />
          <details className="text-[12.5px]"><summary className="cursor-pointer text-fg-muted min-h-[28px]">{t("automations.log.eventData")}</summary>
            <pre className="mt-1.5 p-2.5 rounded-lg bg-bg-2 overflow-auto max-h-56 text-[12px] font-mono whitespace-pre-wrap break-all">{JSON.stringify(r.event, null, 2)}</pre></details>
        </div>
      </Collapse>
    </li>
  );
}

export function RunLog({ flow, gid, onCleared }: { flow: Flow; gid: string; onCleared: () => void }) {
  const [filter, setFilter] = useState<"all" | "error" | "skipped">("all");
  const [runs, setRuns] = useState<Run[] | null>(null);
  const load = useCallback(async () => {
    try { setRuns(await api<Run[]>(`/flows/${flow.id}/runs?limit=60${filter === "all" ? "" : `&status=${filter}`}`)); } catch { setRuns([]); }
  }, [flow.id, filter]);
  useEffect(() => { setRuns(null); load(); }, [load]);
  useHubUpdates(gid, ["automations"], load);
  const clear = async () => {
    if (!(await confirmDialog({ title: t("automations.log.clearTitle"), text: t("automations.log.clearText"), confirm: t("automations.log.clear"), danger: true }))) return;
    try { await api(`/flows/${flow.id}/runs`, { method: "DELETE" }); setRuns([]); onCleared(); toast(t("automations.log.cleared"), { kind: "success" }); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
        <ScrollRow>{(["all", "error", "skipped"] as const).map((f) => <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{t(`automations.log.f.${f}`)}</Chip>)}</ScrollRow>
        <Button kind="ghost" size="sm" icon={<Trash2 size={14} />} onClick={clear} disabled={!runs?.length}>{t("automations.log.clear")}</Button>
      </div>
      {runs === null ? <SkelRows n={4} h="h-[52px]" /> : runs.length === 0 ? (
        <HubEmpty compact icon={<Play size={26} />} color="#14c8a8" title={t("automations.log.emptyTitle")} text={filter === "all" ? t("automations.log.emptyText") : t("automations.log.emptyFilter")} />
      ) : <ul className="space-y-2">{runs.map((r) => <RunRow key={r.id} r={r} />)}</ul>}
    </div>
  );
}

// ------------------------------------------------------------------ Testlauf
export function TestModal({ flow, dirty, onSaveFirst, onClose }: { flow: Flow; dirty: boolean; onSaveFirst: () => Promise<boolean>; onClose: () => void }) {
  const [sample, setSample] = useState<string>("");
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api(`/flows/${flow.id}/sample`).then((s) => setSample(JSON.stringify(s, null, 2))).catch(() => setSample("{}")); }, [flow.id]);
  const run = async () => {
    setErr("");
    let parsed: any;
    try { parsed = JSON.parse(sample || "{}"); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw 0; } catch { setErr(t("automations.test.badJson")); return; }
    if (dirty && !(await onSaveFirst())) return;
    setBusy(true);
    try {
      const r = await api(`/flows/${flow.id}/test`, { method: "POST", body: { sample: parsed, live } });
      setRes(r); playUi(r.status === "ok" ? "success" : "error");
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={t("automations.test.title")} subtitle={t("automations.test.subtitle")} icon={<FlaskConical size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("automations.close")}</Button><Button icon={<Play size={16} />} loading={busy} onClick={run}>{live ? t("automations.test.runLive") : t("automations.test.run")}</Button></>}>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor="auto-sample" className="block text-[12.5px] font-medium text-fg-muted mb-1.5">{t("automations.test.sample")}</label>
          <textarea id="auto-sample" className="field font-mono text-[12px] min-h-[260px] resize-y" spellCheck={false} value={sample} onChange={(e) => setSample(e.target.value)} />
          <div className="mt-3"><Toggle checked={live} onChange={setLive} label={t("automations.test.live")} description={live ? t("automations.test.liveOn") : t("automations.test.liveOff")} /></div>
          {dirty && <p className="text-[12.5px] text-warn mt-2">{t("automations.test.saveFirst")}</p>}
          {err && <p className="text-[12.5px] text-danger mt-2" role="alert">{err}</p>}
        </div>
        <div className="min-w-0" aria-live="polite">
          <div className="text-[12.5px] font-medium text-fg-muted mb-1.5">{t("automations.test.result")}</div>
          {!res ? <div className="rounded-xl glass-subtle p-4 text-[13px] text-fg-muted">{t("automations.test.hint")}</div> : (
            <div className="space-y-3" data-test-result={res.status}>
              <div className="flex items-center gap-2"><StatusBadge status={res.status} />{res.dry ? <Badge tone="info">{t("automations.log.dry")}</Badge> : <Badge tone="warn">{t("automations.test.real")}</Badge>}</div>
              {res.conditions?.length > 0 && (
                <ul className="text-[12.5px] space-y-1">{res.conditions.map((c: any, i: number) => (
                  <li key={i} className="flex gap-2 items-start">{c.ok ? <Check size={14} className="text-ok mt-0.5 shrink-0" /> : <X size={14} className="text-danger mt-0.5 shrink-0" />}
                    <span className="break-words"><b>{fieldLabel(c.field)}</b> {opLabel(c.op)} {c.expected && <>„{c.expected}“</>} <span className="text-fg-subtle">({t("automations.test.actual")}: {c.actual || t("automations.test.empty")})</span></span></li>))}</ul>)}
              {res.error && res.status !== "ok" && <div className="rounded-xl p-3 text-[13px] bg-[color-mix(in_oklab,var(--danger)_12%,transparent)]" role="alert">{res.error}</div>}
              <StepList steps={res.steps} />
            </div>)}
        </div>
      </div>
    </Modal>
  );
}
