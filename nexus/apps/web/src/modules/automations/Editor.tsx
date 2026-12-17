// Schritt-Editor: Auslöser → Bedingungen → Aktionen (+ Limits), Protokoll-Reiter, Testlauf.
import { t } from "../../i18n";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Copy, Filter, FlaskConical, Gauge, Lock, PauseCircle, Save, Trash2, UserCog, Zap, ShieldCheck, Play, Sparkles, AlertTriangle, ShieldOff } from "lucide-react";
import { api } from "../../api";
import { useStore } from "../../store";
import { Button, IconButton, Input, Switch, Tabs, Badge, PageBody, toast, confirmDialog } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { MOBILE_HEADER } from "../crm/shared";
import { PageHeader } from "../../components/ui";
import { COLOR, defaultAction, isClaudeStep, type Action, type Conditions, type Flow, type Meta, type Trigger } from "./meta";
import { ActionsCard, ConditionsCard, TriggerCard, cx, type Ctx } from "./parts";
import { RunLog, StatusBadge, TestModal } from "./RunLog";

export interface Draft {
  name: string; description: string; trigger: Trigger; conditions: Conditions; actions: Action[]; maxPerHour: number; maxPerDay: number; claudeMaxPerHour: number; claudeMaxPerDay: number;
  claudeConsent: boolean; templateId: string | null; enabled?: boolean;
}
export const draftOf = (f: Flow): Draft => ({ name: f.name, description: f.description, trigger: f.trigger, conditions: f.conditions, actions: f.actions, maxPerHour: f.maxPerHour,
  maxPerDay: f.maxPerDay, claudeMaxPerHour: f.claudeMaxPerHour, claudeMaxPerDay: f.claudeMaxPerDay, claudeConsent: f.claudeConsent, templateId: f.templateId });

function Stage({ n, icon, title, hint, children, last, tone }: { n: number; icon: ReactNode; title: string; hint?: ReactNode; children: ReactNode; last?: boolean; tone?: string }) {
  return (
    <section className="relative pl-12 max-sm:pl-10 pb-5" aria-labelledby={`stage-${n}`}>
      <span aria-hidden className="absolute left-0 top-0 w-9 h-9 max-sm:w-8 max-sm:h-8 rounded-full flex items-center justify-center text-white shadow-1" style={{ background: tone ?? COLOR }}>{icon}</span>
      {!last && <span aria-hidden className="absolute left-[17px] max-sm:left-[15px] top-10 bottom-1 w-[2px] rounded-full" style={{ background: "linear-gradient(180deg, var(--separator), transparent)" }} />}
      <div className="flex items-baseline gap-2 min-h-9 max-sm:min-h-8 items-center mb-2">
        <h2 id={`stage-${n}`} className="font-semibold text-fg-strong tracking-tight text-[15px]">{title}</h2>
        {hint && <span className="text-[12.5px] text-fg-muted truncate">{hint}</span>}
      </div>
      <div className="surface p-4 min-w-0">{children}</div>
    </section>
  );
}

export default function Editor({ guild, meta, flow, draft0, onBack, onSaved, onDeleted, onOpenCopy, reloadFlow }: {
  guild: any; meta: Meta; flow: Flow | null; draft0: Draft; onBack: () => void; onSaved: (f: Flow) => void; onDeleted: () => void; onOpenCopy: (f: Flow) => void; reloadFlow: () => void;
}) {
  const gid = guild.id as string;
  const members = useStore((s) => s.members[gid]) ?? [];
  const [d, setD] = useState<Draft>(draft0);
  const initial = useRef(JSON.stringify(draft0));
  const [tab, setTab] = useState<"flow" | "log">("flow");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [err, setErr] = useState("");
  const readOnly = !!flow && !flow.mine;
  const hasAi = d.actions.some((a) => isClaudeStep(a.type));
  const dirty = JSON.stringify({ ...d, enabled: undefined }) !== JSON.stringify({ ...JSON.parse(initial.current), enabled: undefined });
  const patch = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  useEffect(() => { initial.current = JSON.stringify(draft0); setD(draft0); setErr(""); }, [flow?.id, flow?.updatedAt]);   // eslint-disable-line react-hooks/exhaustive-deps

  const fields = useMemo(() => {
    const own = meta.triggers.find((x) => x.type === d.trigger.type)?.fields ?? [];
    return own;
  }, [meta, d.trigger.type]);
  const textChannels = useMemo(() => (guild.channels ?? []).filter((c: any) => c.type === "text" || c.type === "claude").map((c: any) => ({ id: c.id, name: c.name, type: c.type })), [guild.channels]);
  const ctx: Ctx = { guild, meta, members, fields, readOnly, textChannels };
  const defaultChannel = textChannels.find((c: any) => c.type === "text")?.id ?? "";

  // Beim Wechsel des Auslösers verlieren Bedingungen mit fremden Feldern ihren Sinn → auf passende Felder zurücksetzen
  const setTrigger = (tr: Trigger) => {
    setD((x) => {
      if (tr.type === x.trigger.type) return { ...x, trigger: tr };
      const roots = new Set((meta.triggers.find((m) => m.type === tr.type)?.fields ?? []).map((f) => f.path.split(".")[0]));
      return { ...x, trigger: tr, conditions: { ...x.conditions, rules: x.conditions.rules.filter((r) => roots.has(r.field.split(".")[0])) } };
    });
  };

  const save = async (): Promise<boolean> => {
    if (!d.name.trim()) { setErr(t("automations.err.name")); toast(t("automations.err.name"), { kind: "error" }); return false; }
    setSaving(true); setErr("");
    try {
      const body = { name: d.name.trim(), description: d.description, trigger: d.trigger, conditions: d.conditions, actions: d.actions, maxPerHour: d.maxPerHour, maxPerDay: d.maxPerDay,
        claudeMaxPerHour: d.claudeMaxPerHour, claudeMaxPerDay: d.claudeMaxPerDay, claudeConsent: hasAi ? d.claudeConsent : false, templateId: d.templateId, ...(flow ? {} : { enabled: !!d.enabled }) };
      const r = flow ? await api<Flow>(`/flows/${flow.id}`, { method: "PATCH", body }) : await api<Flow>(`/guilds/${gid}/flows`, { method: "POST", body });
      playUi("success"); toast(t("automations.saved"), { kind: "success" });
      onSaved(r);
      return true;
    } catch (e: any) { setErr(e.message); toast(e.message, { kind: "error" }); return false; } finally { setSaving(false); }
  };
  const setEnabled = async (on: boolean) => {
    if (!flow) { patch({ enabled: on }); return; }
    if (dirty && on && !(await save())) return;
    try { const r = await api<Flow>(`/flows/${flow.id}/enabled`, { method: "POST", body: { enabled: on } }); onSaved(r); toast(on ? t("automations.enabledToast") : t("automations.pausedToast"), { kind: "success" }); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const remove = async () => {
    if (!flow || !(await confirmDialog({ title: t("automations.delete.title", { name: flow.name }), text: t("automations.delete.text"), confirm: t("automations.delete.confirm"), danger: true }))) return;
    try { await api(`/flows/${flow.id}`, { method: "DELETE" }); toast(t("automations.delete.done"), { kind: "success" }); onDeleted(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const duplicate = async () => { if (!flow) return; try { const r = await api<Flow>(`/flows/${flow.id}/duplicate`, { method: "POST", body: {} }); toast(t("automations.duplicated"), { kind: "success" }); onOpenCopy(r); } catch (e: any) { toast(e.message, { kind: "error" }); } };
  const takeOver = async () => {
    if (!flow || !(await confirmDialog({ title: t("automations.takeover.title"), text: t("automations.takeover.text", { name: flow.ownerName }), confirm: t("automations.takeover.confirm") }))) return;
    try { const r = await api<Flow>(`/flows/${flow.id}/takeover`, { method: "POST", body: {} }); onSaved(r); toast(t("automations.takeover.done"), { kind: "success" }); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  // Strg/Cmd + S speichert
  const saveRef = useRef(save); saveRef.current = save;
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (!readOnly) saveRef.current(); } };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [readOnly]);

  const revokeNow = async () => {
    if (!flow || !(await confirmDialog({ title: t("automations.ai.revoke.title"), text: t("automations.ai.revoke.text"), confirm: t("automations.ai.revoke.confirm"), danger: true }))) return;
    try { const r = await api<Flow>(`/flows/${flow.id}/claude-consent`, { method: "POST", body: { consent: false } }); patch({ claudeConsent: false }); onSaved(r); toast(t("automations.ai.revoke.done"), { kind: "success" }); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const enabled = flow ? flow.enabled : !!d.enabled;
  return (
    <div className="flex flex-col flex-1 min-h-0 min-w-0">
      <PageHeader className={MOBILE_HEADER} icon={Zap} color={COLOR}
        title={<span className="flex items-center gap-2 min-w-0"><span className="truncate">{d.name || t("automations.untitled")}</span>{dirty && <Badge tone="warn">{t("automations.unsaved")}</Badge>}</span>}
        subtitle={flow ? <span className="flex items-center gap-2">{t("automations.owner", { name: flow.mine ? t("automations.you") : flow.ownerName })}<StatusBadge status={flow.lastStatus} /></span> : t("automations.newSubtitle")}
        tabs={flow ? <Tabs value={tab} onChange={setTab} tabs={[{ value: "flow", label: t("automations.tab.flow") }, { value: "log", label: t("automations.tab.log"), count: flow.runCount || undefined }]} /> : undefined}
        actions={<>
          <IconButton label={t("automations.back")} onClick={onBack}><ArrowLeft size={18} /></IconButton>
          <label className="inline-flex items-center gap-2 text-[13px] text-fg-muted shrink-0 min-h-[44px]">
            <Switch checked={enabled} onChange={setEnabled} label={enabled ? t("automations.active") : t("automations.paused")} disabled={readOnly && !enabled} />
            <span className="max-sm:hidden">{enabled ? t("automations.active") : t("automations.paused")}</span>
          </label>
          {flow && flow.mine && <Button kind="glass" icon={<FlaskConical size={16} />} onClick={() => setTesting(true)}><span className="max-sm:sr-only">{t("automations.test.button")}</span></Button>}
          {flow && <IconButton label={t("automations.duplicate")} onClick={duplicate}><Copy size={17} /></IconButton>}
          {flow && (flow.mine || meta.canModerate) && <IconButton label={t("automations.delete.confirm")} tone="danger" onClick={remove}><Trash2 size={17} /></IconButton>}
          {!readOnly && <Button icon={<Save size={16} />} loading={saving} disabled={!!flow && !dirty} onClick={save}><span className="max-sm:sr-only">{t("automations.save")}</span></Button>}
        </>} />
      <PageBody max={860}>
        {readOnly && flow && (
          <div className="rounded-2xl p-3.5 flex gap-3 items-start text-[13.5px] bg-[color-mix(in_oklab,var(--info)_12%,transparent)]" role="status">
            <Lock size={18} className="shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">{t("automations.readOnly", { name: flow.ownerName })}</div>
            {meta.canModerate && <Button size="sm" kind="glass" icon={<UserCog size={15} />} onClick={takeOver}>{t("automations.takeover.confirm")}</Button>}
          </div>)}
        {flow?.pausedReason && !flow.enabled && (
          <div className="rounded-2xl p-3.5 flex gap-3 items-start text-[13.5px] bg-[color-mix(in_oklab,var(--warn)_14%,transparent)]" role="status"><PauseCircle size={18} className="shrink-0 mt-0.5 text-warn" /><div>{flow.pausedReason}</div></div>)}
        {err && <div className="rounded-2xl p-3.5 text-[13.5px] bg-[color-mix(in_oklab,var(--danger)_12%,transparent)]" role="alert">{err}</div>}

        {tab === "log" && flow ? <RunLog flow={flow} gid={gid} onCleared={reloadFlow} /> : (
          <div>
            <div className="surface p-4 mb-6 grid gap-x-3 sm:grid-cols-[1.2fr_1fr] [&>*]:min-w-0">
              <Input label={t("automations.name")} value={d.name} maxLength={80} disabled={readOnly} placeholder={t("automations.namePh")} onChange={(e) => patch({ name: e.target.value })} aria-required />
              <Input label={t("automations.description")} value={d.description} maxLength={400} disabled={readOnly} placeholder={t("automations.descriptionPh")} onChange={(e) => patch({ description: e.target.value })} />
            </div>
            <Stage n={1} icon={<Zap size={17} />} title={t("automations.stage.trigger")} hint={t("automations.stage.triggerHint")} tone="#0a84ff">
              <TriggerCard ctx={ctx} flow={flow} trigger={d.trigger} onChange={setTrigger} />
            </Stage>
            <Stage n={2} icon={<Filter size={16} />} title={t("automations.stage.conditions")} hint={t("automations.stage.conditionsHint")} tone="#ff9f0a">
              <ConditionsCard ctx={ctx} value={d.conditions} onChange={(c) => patch({ conditions: c })} />
            </Stage>
            <Stage n={3} icon={<Play size={16} />} title={t("automations.stage.actions")} hint={t("automations.stage.actionsHint", { n: d.actions.length })} tone="#30d158">
              <ActionsCard ctx={ctx} actions={d.actions} defaultChannel={defaultChannel} onChange={(a) => patch({ actions: a })} />
              {d.actions.length === 0 && <p className="text-[13px] text-fg-muted">{t("automations.act.empty")}</p>}
            </Stage>
            {hasAi && (
              <Stage n={4} icon={<Sparkles size={16} />} title={t("automations.stage.claude")} hint={t("automations.stage.claudeHint")} tone="#d97757">
                <ClaudeConsent meta={meta} flow={flow} d={d} patch={patch} readOnly={readOnly} onRevoke={revokeNow} />
              </Stage>)}
            <Stage n={hasAi ? 5 : 4} icon={<ShieldCheck size={16} />} title={t("automations.stage.safety")} hint={t("automations.stage.safetyHint")} tone="#8e8ef5" last>
              <div className="grid gap-x-3 sm:grid-cols-2 [&>*]:min-w-0">
                <Input type="number" min={1} max={1000} label={t("automations.limit.perHour")} hint={t("automations.limit.perHourHint")} value={d.maxPerHour} disabled={readOnly}
                  onChange={(e) => patch({ maxPerHour: Math.max(1, Math.min(1000, Math.round(Number(e.target.value) || 1))) })} />
                <Input type="number" min={1} max={20000} label={t("automations.limit.perDay")} hint={t("automations.limit.perDayHint")} value={d.maxPerDay} disabled={readOnly}
                  onChange={(e) => patch({ maxPerDay: Math.max(1, Math.min(20000, Math.round(Number(e.target.value) || 1))) })} />
                {hasAi && <>
                  <Input type="number" min={1} max={200} label={t("automations.limit.claudePerHour")} hint={t("automations.limit.claudePerHourHint")} value={d.claudeMaxPerHour} disabled={readOnly}
                    onChange={(e) => patch({ claudeMaxPerHour: Math.max(1, Math.min(200, Math.round(Number(e.target.value) || 1))) })} />
                  <Input type="number" min={1} max={2000} label={t("automations.limit.claudePerDay")} hint={t("automations.limit.claudePerDayHint")} value={d.claudeMaxPerDay} disabled={readOnly}
                    onChange={(e) => patch({ claudeMaxPerDay: Math.max(1, Math.min(2000, Math.round(Number(e.target.value) || 1))) })} />
                </>}
              </div>
              <ul className="text-[12.5px] text-fg-muted space-y-1.5 leading-relaxed">
                <li className="flex gap-2"><Gauge size={14} className="shrink-0 mt-0.5" />{t("automations.limit.loop", { n: meta.limits.maxDepth })}</li>
                <li className="flex gap-2"><ShieldCheck size={14} className="shrink-0 mt-0.5" />{t("automations.limit.rights")}</li>
                {hasAi && <li className="flex gap-2"><ShieldCheck size={14} className="shrink-0 mt-0.5" />{t("automations.limit.claudeSafety")}</li>}
              </ul>
            </Stage>
          </div>)}
      </PageBody>
      {testing && flow && <TestModal flow={flow} dirty={dirty} onSaveFirst={save} onClose={() => { setTesting(false); reloadFlow(); }} />}
    </div>
  );
}
function ClaudeConsent({ meta, flow, d, patch, readOnly, onRevoke }: { meta: Meta; flow: Flow | null; d: Draft; patch: (p: Partial<Draft>) => void; readOnly: boolean; onRevoke: () => void }) {
  const me = useStore((s) => s.me);
  const ownerName = flow ? (flow.mine ? t("automations.you") : flow.ownerName) : (me?.display_name ?? t("automations.you"));
  const usage = flow?.claudeUsage;
  return (
    <div data-claude-consent>
      <p className="text-[13.5px] text-fg leading-relaxed mb-3">{t("automations.ai.consent.intro", { name: ownerName })}</p>
      {!meta.hasAbo && !readOnly && <div className="mb-3 rounded-xl p-3 text-[13px] flex gap-2 bg-[color-mix(in_oklab,var(--warn)_14%,transparent)] text-fg" role="status"><AlertTriangle size={16} className="shrink-0 mt-0.5 text-warn" />{t("automations.act.noAbo")}</div>}
      <label className="flex items-start gap-3 rounded-xl glass-subtle p-3 cursor-pointer min-h-[44px]">
        <input type="checkbox" className="mt-1 w-[18px] h-[18px] accent-[var(--brand)] shrink-0" checked={d.claudeConsent} disabled={readOnly} onChange={(e) => patch({ claudeConsent: e.target.checked })} data-consent-checkbox />
        <span className="text-[13.5px] text-fg leading-relaxed">{t("automations.ai.consent.label", { name: ownerName })}</span>
      </label>
      <ul className="text-[12.5px] text-fg-muted space-y-1.5 leading-relaxed mt-3">
        <li className="flex gap-2"><ShieldCheck size={14} className="shrink-0 mt-0.5 text-ok" />{t("automations.ai.consent.p1")}</li>
        <li className="flex gap-2"><ShieldCheck size={14} className="shrink-0 mt-0.5 text-ok" />{t("automations.ai.consent.p2")}</li>
        <li className="flex gap-2"><ShieldCheck size={14} className="shrink-0 mt-0.5 text-ok" />{t("automations.ai.consent.p3")}</li>
      </ul>
      <div className="mt-3 flex items-center gap-2 flex-wrap text-[12.5px] text-fg-muted">
        {flow?.claudeConsent ? <Badge tone="ok"><ShieldCheck size={12} />{t("automations.ai.consent.given")}</Badge> : <Badge tone="warn">{t("automations.ai.consent.missing")}</Badge>}
        {usage && <span className="tabular-nums">{t("automations.ai.usage", { hour: usage.hour, perHour: flow!.claudeMaxPerHour, day: usage.day, perDay: flow!.claudeMaxPerDay })}</span>}
        {flow && flow.mine && flow.claudeConsent && <Button kind="ghost" size="sm" icon={<ShieldOff size={14} />} onClick={onRevoke}>{t("automations.ai.revoke.button")}</Button>}
      </div>
    </div>
  );
}
export { defaultAction, cx };
