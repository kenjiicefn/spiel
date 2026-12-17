// Bausteine des Schritt-Editors: Variablenfelder, Auslöser-Einstellungen, Bedingungen, Aktions-Editoren.
import { t } from "../../i18n";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Braces, Plus, Trash2, ChevronUp, ChevronDown, Copy, Eye, EyeOff, RefreshCw, Info, AlertTriangle, X, Check, ShieldCheck, GitBranch } from "lucide-react";
import { api } from "../../api";
import { Button, IconButton, Input, Select, Textarea, Segmented, Badge, toast, confirmDialog } from "../../components/ui";
import { Collapse } from "../../design/motion";
import {
  ACTIONS, TRIGGERS, COMMON_TZ, NO_VALUE_OPS, OPERATORS, MASK, actionLabel, actionMeta, claudeFieldsOf, defaultAction, defaultTrigger, fieldLabel, isClaudeStep, opLabel, triggerLabel, triggerMeta, uid,
  type Action, type ActionType, type Conditions, type FieldDef, type Flow, type Meta, type Trigger, type TriggerType,
} from "./meta";

export const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");

// ------------------------------------------------------------------ Kontext
export interface Ctx {
  guild: any; meta: Meta; members: any[]; fields: FieldDef[]; readOnly: boolean;
  textChannels: { id: string; name: string; type: string }[];
}
const noop = () => {};

// ------------------------------------------------------------------ Eingabe mit Variablen-Auswahl
export function TplField({ label, value, onChange, fields, multiline, rows = 3, mono, placeholder, hint, disabled }: {
  label: ReactNode; value: string; onChange: (v: string) => void; fields: FieldDef[]; multiline?: boolean; rows?: number; mono?: boolean; placeholder?: string; hint?: ReactNode; disabled?: boolean;
}) {
  const ref = useRef<any>(null);
  const [open, setOpen] = useState(false);
  const insert = (path: string) => {
    const el = ref.current as HTMLInputElement | null;
    const tok = `{{${path}}}`;
    const s = el?.selectionStart ?? value.length, e = el?.selectionEnd ?? value.length;
    onChange(value.slice(0, s) + tok + value.slice(e));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(s + tok.length, s + tok.length); });
  };
  const Field: any = multiline ? Textarea : Input;
  const fid = useId();
  return (
    <div className="mb-3 min-w-0">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label htmlFor={fid} className="text-[12.5px] font-medium text-fg-muted">{label}</label>
        {!disabled && fields.length > 0 && (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
            className="inline-flex items-center gap-1 px-1.5 rounded-md text-[12px] font-medium text-brand hover:bg-bg-hover min-h-[28px]">
            <Braces size={12} />{t("automations.insertVar")}
          </button>)}
      </div>
      <div className="[&>.block]:!mb-0">
        <Field ref={ref} id={fid} value={value} rows={rows} disabled={disabled} placeholder={placeholder} onChange={(e: any) => onChange(e.target.value)} className={cx(mono && "font-mono text-[12.5px]")} />
      </div>
      {hint && <div className="text-[12px] text-fg-subtle mt-1">{hint}</div>}
      <Collapse open={open && !disabled}>
        <div className="mt-1.5 rounded-xl glass-subtle p-2 flex flex-wrap gap-1.5" role="group" aria-label={t("automations.insertVar")}>
          {fields.map((f) => (
            <button key={f.path} type="button" title={`{{${f.path}}}`} onClick={() => insert(f.path)}
              className="px-2 rounded-lg text-[12px] bg-bg-2 hover:bg-bg-hover text-fg border border-[var(--separator)] max-w-full truncate min-h-[30px]">
              {fieldLabel(f.path)}
            </button>))}
        </div>
      </Collapse>
    </div>
  );
}

// ------------------------------------------------------------------ Kanal-/Personenauswahl
export function ChannelSelect({ ctx, value, onChange, label, allowAll }: { ctx: Ctx; value: string | null; onChange: (v: string) => void; label: ReactNode; allowAll?: boolean }) {
  return (
    <Select label={label} value={value ?? ""} disabled={ctx.readOnly} onChange={(e: any) => onChange(e.target.value)}>
      {allowAll ? <option value="">{t("automations.allChannels")}</option> : <option value="" disabled>{t("automations.pickChannel")}</option>}
      {ctx.textChannels.map((c) => <option key={c.id} value={c.id}>{c.type === "claude" ? "✦ " : "# "}{c.name}</option>)}
    </Select>
  );
}
const memberName = (m: any) => m.nick || m.display_name || m.username;

// ------------------------------------------------------------------ Auslöser
export function TriggerCard({ ctx, flow, trigger, onChange }: { ctx: Ctx; flow: Flow | null; trigger: Trigger; onChange: (t: Trigger) => void }) {
  const [picking, setPicking] = useState(false);
  const m = triggerMeta(trigger.type); const Icon = m.icon;
  const set = (patch: Record<string, unknown>) => onChange({ ...trigger, ...patch } as Trigger);
  const num = (k: string, min: number, max: number) => (e: any) => set({ [k]: Math.max(min, Math.min(max, Math.round(Number(e.target.value) || 0))) });
  return (
    <div>
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white" style={{ background: `linear-gradient(150deg, color-mix(in oklab, ${m.color} 80%, white), ${m.color})` }}><Icon size={20} /></span>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-fg-strong truncate">{triggerLabel(trigger.type)}</div>
          <div className="text-[12.5px] text-fg-muted">{t(`automations.triggerHint.${trigger.type.replace(".", "_")}`)}</div>
        </div>
        {!ctx.readOnly && <Button kind="glass" size="sm" onClick={() => setPicking((p) => !p)} aria-expanded={picking}>{picking ? t("automations.close") : t("automations.change")}</Button>}
      </div>
      <Collapse open={picking}>
        <div className="grid gap-2 mt-3 grid-cols-[repeat(auto-fill,minmax(168px,1fr))]" role="listbox" aria-label={t("automations.pickTrigger")}>
          {TRIGGERS.map((x) => { const I = x.icon; const on = x.type === trigger.type; return (
            <button key={x.type} type="button" role="option" aria-selected={on} onClick={() => { if (!on) onChange(defaultTrigger(x.type)); setPicking(false); }}
              className={cx("flex items-center gap-2.5 p-2.5 rounded-xl text-left min-h-[44px] border transition-colors", on ? "border-brand bg-[color-mix(in_oklab,var(--brand)_10%,transparent)]" : "border-[var(--separator)] hover:bg-bg-hover")}>
              <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white" style={{ background: x.color }}><I size={16} /></span>
              <span className="text-[13px] font-medium text-fg-strong leading-tight">{triggerLabel(x.type)}</span>
            </button>); })}
        </div>
      </Collapse>
      <div className="mt-4 grid gap-x-3 sm:grid-cols-2 [&>*]:min-w-0">
        {trigger.type === "message" && <>
          <ChannelSelect ctx={ctx} allowAll label={t("automations.cfg.channel")} value={trigger.channelId} onChange={(v) => set({ channelId: v || null })} />
          <Input label={t("automations.cfg.keywords")} hint={t("automations.cfg.keywordsHint")} value={trigger.keywords ?? ""} disabled={ctx.readOnly} maxLength={300} onChange={(e) => set({ keywords: e.target.value })} placeholder={t("automations.cfg.keywordsPh")} />
        </>}
        {(trigger.type === "task.created" || trigger.type === "task.done") && (
          <Select label={t("automations.cfg.project")} value={trigger.projectId ?? ""} disabled={ctx.readOnly} onChange={(e: any) => set({ projectId: e.target.value || null })}>
            <option value="">{t("automations.cfg.allProjects")}</option>
            {ctx.meta.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>)}
        {trigger.type === "task.due" && <>
          <Input type="number" label={t("automations.cfg.daysBefore")} hint={t("automations.cfg.daysBeforeHint")} value={trigger.daysBefore} min={-30} max={30} disabled={ctx.readOnly} onChange={num("daysBefore", -30, 30)} />
          <Input type="time" label={t("automations.cfg.time")} value={trigger.time} disabled={ctx.readOnly} onChange={(e) => set({ time: e.target.value })} />
          <TzSelect value={trigger.tz} onChange={(v) => set({ tz: v })} disabled={ctx.readOnly} />
        </>}
        {trigger.type === "invoice.overdue" && <>
          <Input type="number" label={t("automations.cfg.daysAfter")} hint={t("automations.cfg.daysAfterHint")} value={trigger.daysAfter} min={1} max={60} disabled={ctx.readOnly} onChange={num("daysAfter", 1, 60)} />
          <Input type="time" label={t("automations.cfg.time")} value={trigger.time} disabled={ctx.readOnly} onChange={(e) => set({ time: e.target.value })} />
          <TzSelect value={trigger.tz} onChange={(v) => set({ tz: v })} disabled={ctx.readOnly} />
        </>}
        {trigger.type === "event.start" && (
          <Select label={t("automations.cfg.offset")} value={trigger.offsetMinutes} disabled={ctx.readOnly} onChange={(e: any) => set({ offsetMinutes: Number(e.target.value) })}>
            {[0, 5, 10, 15, 30, 60, 120, 1440].map((n) => <option key={n} value={n}>{n === 0 ? t("automations.cfg.atStart") : n === 1440 ? t("automations.cfg.dayBefore") : t("automations.cfg.minBefore", { n })}</option>)}
          </Select>)}
        {trigger.type === "customer.created" && (
          <div className="sm:col-span-2 mb-3"><Segmented value={trigger.kind} onChange={(v) => set({ kind: v })} options={[{ value: "any", label: t("automations.cfg.kindAny") }, { value: "contact", label: t("automations.cfg.kindContact") }, { value: "company", label: t("automations.cfg.kindCompany") }]} /></div>)}
        {trigger.type === "form.submitted" && (
          <Select label={t("automations.cfg.form")} value={trigger.formId ?? ""} disabled={ctx.readOnly} onChange={(e: any) => set({ formId: e.target.value || null })}>
            <option value="">{t("automations.cfg.anyForm")}</option>
            {(ctx.meta.forms ?? []).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </Select>)}
        {trigger.type === "deal.stage" && (
          <Select label={t("automations.cfg.stage")} value={trigger.stage ?? ""} disabled={ctx.readOnly} onChange={(e: any) => set({ stage: e.target.value || null })}>
            <option value="">{t("automations.cfg.anyStage")}</option>
            {ctx.meta.dealStages.map((s) => <option key={s} value={s}>{t(`automations.stage.${s}`)}</option>)}
          </Select>)}
      </div>
      {trigger.type === "schedule" && <ScheduleConfig ctx={ctx} trigger={trigger} set={set} flow={flow} />}
      {trigger.type === "webhook" && <WebhookBox flow={flow} ctx={ctx} />}
    </div>
  );
}

function TzSelect({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const browser = useMemo(() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ""; } }, []);
  const list = [...new Set([value, browser, ...COMMON_TZ].filter(Boolean))];
  return <Select label={t("automations.cfg.tz")} value={value} disabled={disabled} onChange={(e: any) => onChange(e.target.value)}>{list.map((z) => <option key={z} value={z}>{z}</option>)}</Select>;
}

function ScheduleConfig({ ctx, trigger, set }: { ctx: Ctx; trigger: Trigger; set: (p: Record<string, unknown>) => void; flow: Flow | null }) {
  const [next, setNext] = useState<{ valid: boolean; next: string[] } | null>(null);
  const sig = JSON.stringify([trigger.mode, trigger.time, trigger.days, trigger.cron, trigger.tz, trigger.everyMinutes]);
  useEffect(() => {
    if (trigger.mode === "weekly" && !trigger.days?.length) { setNext(null); return; }
    const h = setTimeout(() => {
      api(`/guilds/${ctx.guild.id}/flows/preview-schedule`, { method: "POST", body: trigger }).then(setNext).catch(() => setNext({ valid: false, next: [] }));
    }, 350);
    return () => clearTimeout(h);
  }, [sig]);
  const fmt = (iso: string) => new Intl.DateTimeFormat(undefined, { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: trigger.tz }).format(new Date(iso));
  const days = trigger.days ?? [];
  return (
    <div className="mt-1">
      <div className="mb-3"><Segmented value={trigger.mode} onChange={(v) => set({ mode: v })} options={[
        { value: "daily", label: t("automations.cfg.daily") }, { value: "weekly", label: t("automations.cfg.weekly") }, { value: "interval", label: t("automations.cfg.interval") }, { value: "cron", label: "Cron" }]} /></div>
      <div className="grid gap-x-3 sm:grid-cols-2 [&>*]:min-w-0">
        {(trigger.mode === "daily" || trigger.mode === "weekly") && <Input type="time" label={t("automations.cfg.time")} value={trigger.time} disabled={ctx.readOnly} onChange={(e) => set({ time: e.target.value })} />}
        {trigger.mode === "interval" && (
          <Select label={t("automations.cfg.every")} value={trigger.everyMinutes} disabled={ctx.readOnly} onChange={(e: any) => set({ everyMinutes: Number(e.target.value) })}>
            {[5, 10, 15, 30, 60, 120, 360, 720, 1440].map((n) => <option key={n} value={n}>{n < 60 ? t("automations.cfg.everyMin", { n }) : n === 1440 ? t("automations.cfg.everyDay") : t("automations.cfg.everyHours", { n: n / 60 })}</option>)}
          </Select>)}
        {trigger.mode === "cron" && <Input label={t("automations.cfg.cron")} hint={t("automations.cfg.cronHint")} value={trigger.cron} disabled={ctx.readOnly} className="font-mono" error={next && !next.valid ? t("automations.cfg.cronBad") : undefined} onChange={(e) => set({ cron: e.target.value })} />}
        {trigger.mode !== "interval" && <TzSelect value={trigger.tz} onChange={(v) => set({ tz: v })} disabled={ctx.readOnly} />}
      </div>
      {trigger.mode === "weekly" && (
        <div className="flex flex-wrap gap-1.5 mb-3" role="group" aria-label={t("automations.cfg.days")}>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => { const on = days.includes(d); return (
            <button key={d} type="button" aria-pressed={on} disabled={ctx.readOnly} onClick={() => set({ days: on ? days.filter((x: number) => x !== d) : [...days, d].sort() })}
              className={cx("w-11 h-11 rounded-xl text-[13px] font-semibold border transition-colors", on ? "bg-brand text-white border-transparent" : "border-[var(--separator)] text-fg-muted hover:bg-bg-hover")}>{t(`automations.day.${d}`)}</button>); })}
        </div>)}
      {next?.valid && next.next.length > 0 && trigger.mode !== "interval" && (
        <div className="text-[12.5px] text-fg-muted flex flex-wrap items-center gap-x-2 gap-y-1"><span className="font-medium text-fg">{t("automations.cfg.nextRuns")}</span>{next.next.slice(0, 3).map((n) => <Badge key={n}>{fmt(n)}</Badge>)}</div>)}
    </div>
  );
}

// ------------------------------------------------------------------ Webhook-URL (Token versiegelt; nur Besitzer sieht die URL auf Wunsch)
function WebhookBox({ flow, ctx }: { flow: Flow | null; ctx: Ctx }) {
  const [url, setUrl] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setUrl(null); setShow(false); }, [flow?.id]);
  if (!flow?.hasWebhook) return <div className="mt-3 rounded-xl glass-subtle p-3 text-[13px] text-fg-muted flex gap-2"><Info size={16} className="shrink-0 mt-0.5" />{t("automations.hook.afterSave")}</div>;
  if (!flow.mine) return <div className="mt-3 rounded-xl glass-subtle p-3 text-[13px] text-fg-muted flex gap-2"><Info size={16} className="shrink-0 mt-0.5" />{t("automations.hook.ownerOnly")}</div>;
  const load = async () => { setBusy(true); try { setUrl((await api<{ url: string }>(`/flows/${flow.id}/webhook`)).url); setShow(true); } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); } };
  const copy = async () => { try { const u = url ?? (await api<{ url: string }>(`/flows/${flow.id}/webhook`)).url; await navigator.clipboard.writeText(u); toast(t("automations.hook.copied"), { kind: "success" }); } catch { toast(t("automations.hook.copyFail"), { kind: "error" }); } };
  const rotate = async () => {
    if (!(await confirmDialog({ title: t("automations.hook.rotateTitle"), text: t("automations.hook.rotateText"), confirm: t("automations.hook.rotate"), danger: true }))) return;
    setBusy(true); try { const r = await api<{ url: string }>(`/flows/${flow.id}/webhook/rotate`, { method: "POST", body: {} }); setUrl(r.url); setShow(true); toast(t("automations.hook.rotated"), { kind: "success" }); } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const masked = url ? url.replace(/\/[^/]+$/, "/" + "•".repeat(24)) : `${location.origin}/api/flow-hooks/${flow.id}/${"•".repeat(24)}`;
  return (
    <div className="mt-3 rounded-xl glass-subtle p-3">
      <div className="text-[12.5px] font-medium text-fg mb-1.5">{t("automations.hook.url")}</div>
      <div className="flex items-center gap-1.5 min-w-0">
        <code className="flex-1 min-w-0 truncate text-[12.5px] font-mono bg-bg-2 rounded-lg px-2.5 py-2 select-all" data-testid="hook-url">{show && url ? url : masked}</code>
        <IconButton label={show ? t("automations.hook.hide") : t("automations.hook.show")} onClick={() => (show ? setShow(false) : url ? setShow(true) : load())}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</IconButton>
        <IconButton label={t("automations.hook.copy")} onClick={copy}><Copy size={16} /></IconButton>
        <IconButton label={t("automations.hook.rotate")} onClick={rotate} disabled={busy}><RefreshCw size={16} /></IconButton>
      </div>
      <p className="text-[12px] text-fg-subtle mt-2 leading-relaxed">{t("automations.hook.help")}</p>
    </div>
  );
}

// ------------------------------------------------------------------ Bedingungen
export function ConditionsCard({ ctx, value, onChange }: { ctx: Ctx; value: Conditions; onChange: (c: Conditions) => void }) {
  const free = ctx.fields.some((f) => f.path === "webhook.body" || f.path === "form.data");
  const freeBase = ctx.fields.some((f) => f.path === "form.data") ? "form.data." : "webhook.body.";
  const set = (i: number, patch: Partial<Conditions["rules"][number]>) => onChange({ ...value, rules: value.rules.map((r, k) => (k === i ? { ...r, ...patch } : r)) });
  const first = ctx.fields[0]?.path ?? "";
  return (
    <div>
      {value.rules.length === 0 ? (
        <p className="text-[13px] text-fg-muted">{t("automations.cond.none")}</p>
      ) : (
        <>
          {value.rules.length > 1 && (
            <div className="mb-3 flex items-center gap-2 flex-wrap">
              <span className="text-[13px] text-fg-muted">{t("automations.cond.continueWhen")}</span>
              <Segmented size="sm" value={value.mode} onChange={(v) => onChange({ ...value, mode: v })} options={[{ value: "all", label: t("automations.cond.all") }, { value: "any", label: t("automations.cond.any") }]} />
            </div>)}
          <ul className="space-y-2">
            {value.rules.map((r, i) => (
              <li key={i} className="flex flex-wrap items-start gap-2 rounded-xl glass-subtle p-2.5">
                {free ? <Input aria-label={t("automations.cond.field")} wrapClassName="!mb-0 flex-1 min-w-[140px]" className="font-mono text-[12.5px]" value={r.field} disabled={ctx.readOnly} placeholder={`${freeBase}status`} onChange={(e) => set(i, { field: e.target.value.trim() })} />
                  : <Select aria-label={t("automations.cond.field")} className="!mb-0" value={r.field} disabled={ctx.readOnly} onChange={(e: any) => set(i, { field: e.target.value })}>
                    {!ctx.fields.some((f) => f.path === r.field) && <option value={r.field}>{r.field}</option>}
                    {ctx.fields.map((f) => <option key={f.path} value={f.path}>{fieldLabel(f.path)}</option>)}
                  </Select>}
                <Select aria-label={t("automations.cond.operator")} className="!mb-0" value={r.op} disabled={ctx.readOnly} onChange={(e: any) => set(i, { op: e.target.value })}>
                  {OPERATORS.map((o) => <option key={o} value={o}>{opLabel(o)}</option>)}
                </Select>
                {!NO_VALUE_OPS.has(r.op) && <Input aria-label={t("automations.cond.value")} wrapClassName="!mb-0 flex-1 min-w-[120px]" value={r.value} disabled={ctx.readOnly} maxLength={300} placeholder={r.op === "in_list" ? t("automations.cond.listPh") : t("automations.cond.value")} onChange={(e) => set(i, { value: e.target.value })} />}
                {!ctx.readOnly && <IconButton label={t("automations.cond.remove")} tone="danger" onClick={() => onChange({ ...value, rules: value.rules.filter((_, k) => k !== i) })}><X size={16} /></IconButton>}
              </li>))}
          </ul>
        </>)}
      {!ctx.readOnly && value.rules.length < ctx.meta.limits.maxRules && (
        <Button kind="ghost" size="sm" className="mt-2" icon={<Plus size={15} />} onClick={() => onChange({ ...value, rules: [...value.rules, { field: free ? freeBase : first, op: "eq", value: "" }] })}>{t("automations.cond.add")}</Button>)}
    </div>
  );
}

// ------------------------------------------------------------------ Aktionen
function MemberSelect({ ctx, value, onChange, label, withNone, extra }: { ctx: Ctx; value: string; onChange: (v: string) => void; label: ReactNode; withNone?: boolean; extra?: { value: string; label: string }[] }) {
  return (
    <Select label={label} value={value} disabled={ctx.readOnly} onChange={(e: any) => onChange(e.target.value)}>
      {withNone && <option value="">{t("automations.act.nobody")}</option>}
      <option value="owner">{t("automations.act.owner")}</option>
      {extra?.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
      {ctx.members.filter((m: any) => !m.is_bot).map((m: any) => <option key={m.id} value={m.id}>{memberName(m)}</option>)}
    </Select>
  );
}

function ActionBody({ ctx, a, set }: { ctx: Ctx; a: Action; set: (p: Record<string, unknown>) => void }) {
  const F = ctx.fields;
  const ro = ctx.readOnly;
  const hasTaskVars = F.some((f) => f.path === "task.assignee_id");
  const dyn = hasTaskVars ? [{ value: "{{task.assignee_id}}", label: t("automations.act.triggerAssignee") }] : [];
  switch (a.type) {
    case "message": return <>
      <ChannelSelect ctx={ctx} label={t("automations.act.channel")} value={a.channelId} onChange={(v) => set({ channelId: v })} />
      <TplField label={t("automations.act.text")} value={a.text} fields={F} multiline rows={3} disabled={ro} onChange={(v) => set({ text: v })} placeholder={t("automations.act.textPh")} />
    </>;
    case "task": return <>
      <TplField label={t("automations.act.title")} value={a.title} fields={F} disabled={ro} onChange={(v) => set({ title: v })} />
      <TplField label={t("automations.act.description")} value={a.description} fields={F} multiline rows={2} disabled={ro} onChange={(v) => set({ description: v })} />
      <div className="grid gap-x-3 sm:grid-cols-2 [&>*]:min-w-0">
        <MemberSelect ctx={ctx} label={t("automations.act.assignee")} withNone extra={dyn} value={a.assigneeId} onChange={(v) => set({ assigneeId: v })} />
        <Input type="number" min={0} max={3650} label={t("automations.act.dueIn")} hint={t("automations.act.dueInHint")} disabled={ro} value={a.dueInDays ?? ""} placeholder={t("automations.act.noDue")}
          onChange={(e) => set({ dueInDays: e.target.value === "" ? null : Math.max(0, Math.min(3650, Math.round(Number(e.target.value)))) })} />
        <Select label={t("automations.act.priority")} value={a.priority} disabled={ro} onChange={(e: any) => set({ priority: Number(e.target.value) })}>
          {[0, 1, 2, 3, 4].map((p) => <option key={p} value={p}>{t(`automations.prio.${p}`)}</option>)}
        </Select>
        <Select label={t("automations.cfg.project")} value={a.projectId ?? ""} disabled={ro} onChange={(e: any) => set({ projectId: e.target.value || null })}>
          <option value="">{t("automations.act.noProject")}</option>
          {ctx.meta.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </div>
    </>;
    case "notify": {
      const ids: string[] = a.userIds ?? [];
      const people = [{ id: "owner", name: t("automations.act.owner") }, ...(hasTaskVars ? [{ id: "{{task.assignee_id}}", name: t("automations.act.triggerAssignee") }] : []), ...ctx.members.filter((m: any) => !m.is_bot).map((m: any) => ({ id: m.id as string, name: memberName(m) as string }))];
      const toggle = (id: string) => set({ userIds: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] });
      return <>
        <fieldset className="mb-3 min-w-0">
          <legend className="text-[13px] font-medium text-fg mb-1.5">{t("automations.act.recipients")}</legend>
          <div className="flex flex-wrap gap-1.5">
            {people.map((p) => { const on = ids.includes(p.id); return (
              <button key={p.id} type="button" aria-pressed={on} disabled={ro} onClick={() => toggle(p.id)}
                className={cx("inline-flex items-center gap-1 h-8 px-2.5 rounded-full text-[13px] border transition-colors min-h-[36px]", on ? "bg-brand text-white border-transparent" : "border-[var(--separator)] text-fg hover:bg-bg-hover")}>
                {on && <Check size={13} />}{p.name}</button>); })}
          </div>
          {ids.length === 0 && <div className="text-[12px] text-danger mt-1" role="alert">{t("automations.act.recipientsNone")}</div>}
        </fieldset>
        <TplField label={t("automations.act.title")} value={a.title} fields={F} disabled={ro} onChange={(v) => set({ title: v })} />
        <TplField label={t("automations.act.body")} value={a.body} fields={F} multiline rows={2} disabled={ro} onChange={(v) => set({ body: v })} />
      </>;
    }
    case "connector": {
      const tools = ctx.meta.connectorTools;
      if (!tools.length) return <div className="rounded-xl glass-subtle p-3 text-[13px] text-fg-muted flex gap-2"><Info size={16} className="shrink-0 mt-0.5" />{t("automations.act.noConnectors")}</div>;
      const cur = tools.find((x) => x.name === a.tool);
      return <>
        <Select label={t("automations.act.tool")} value={a.tool} disabled={ro} onChange={(e: any) => set({ tool: e.target.value })}>
          <option value="" disabled>{t("automations.act.pickTool")}</option>
          {tools.map((x) => <option key={x.name} value={x.name} disabled={x.needsApproval}>{x.name}{x.needsApproval ? ` (${t("automations.act.needsApproval")})` : ""}</option>)}
        </Select>
        {cur && <p className="text-[12px] text-fg-subtle -mt-2 mb-3 line-clamp-2">{cur.description}</p>}
        <TplField label={t("automations.act.input")} hint={t("automations.act.inputHint")} value={a.input} fields={F} multiline rows={4} mono disabled={ro} onChange={(v) => set({ input: v })} />
      </>;
    }
    case "claude": return <>
      {!ctx.meta.hasAbo && <div className="mb-3 rounded-xl p-3 text-[13px] flex gap-2 bg-[color-mix(in_oklab,var(--warn)_14%,transparent)] text-fg" role="status"><AlertTriangle size={16} className="shrink-0 mt-0.5 text-warn" />{t("automations.act.noAbo")}</div>}
      <ChannelSelect ctx={ctx} label={t("automations.act.claudeChannel")} value={a.channelId} onChange={(v) => set({ channelId: v })} />
      <TplField label={t("automations.act.prompt")} value={a.prompt} fields={F} multiline rows={4} disabled={ro} onChange={(v) => set({ prompt: v })} placeholder={t("automations.act.promptPh")} />
      <p className="text-[12px] text-fg-subtle -mt-1">{t("automations.act.claudeNote")}</p>
    </>;
    case "claude_run": return <>
      <ClaudeNotice ctx={ctx} />
      <TplField label={t("automations.ai.prompt")} value={a.prompt} fields={F} multiline rows={5} disabled={ro} onChange={(v) => set({ prompt: v })} placeholder={t("automations.ai.promptRunPh")} hint={t("automations.ai.promptHint")} />
      <OutputVar a={a} ro={ro} set={set} />
    </>;
    case "claude_classify": {
      const labels: { value: string; description: string }[] = a.labels ?? [];
      const setL = (i: number, p: Partial<{ value: string; description: string }>) => set({ labels: labels.map((l, k) => (k === i ? { ...l, ...p } : l)) });
      return <>
        <ClaudeNotice ctx={ctx} />
        <TplField label={t("automations.ai.promptClassify")} value={a.prompt} fields={F} multiline rows={5} disabled={ro} onChange={(v) => set({ prompt: v })} placeholder={t("automations.ai.promptClassifyPh")} hint={t("automations.ai.promptHint")} />
        <fieldset className="mb-3 min-w-0">
          <legend className="text-[13px] font-medium text-fg mb-1.5">{t("automations.ai.labels")}</legend>
          {labels.map((l, i) => (
            <div key={i} className="flex gap-2 mb-1.5 items-start" data-label-row>
              <Input aria-label={t("automations.ai.labelValue")} wrapClassName="!mb-0 w-[34%]" value={l.value} disabled={ro} maxLength={30} placeholder={t("automations.ai.labelValue")} onChange={(e) => setL(i, { value: e.target.value.trim() })} />
              <Input aria-label={t("automations.ai.labelDesc")} wrapClassName="!mb-0 flex-1" value={l.description} disabled={ro} maxLength={200} placeholder={t("automations.ai.labelDescPh")} onChange={(e) => setL(i, { description: e.target.value })} />
              {!ro && labels.length > 2 && <IconButton label={t("automations.cond.remove")} tone="danger" onClick={() => set({ labels: labels.filter((_, k) => k !== i) })}><X size={16} /></IconButton>}
            </div>))}
          {!ro && labels.length < 8 && <Button kind="ghost" size="sm" icon={<Plus size={14} />} onClick={() => set({ labels: [...labels, { value: "", description: "" }] })}>{t("automations.ai.addLabel")}</Button>}
          <p className="text-[12px] text-fg-subtle mt-1">{t("automations.ai.labelsHint", { name: a.output })}</p>
        </fieldset>
        <OutputVar a={a} ro={ro} set={set} />
      </>;
    }
    case "claude_draft": {
      const target = a.target ?? { kind: "none" };
      return <>
        <ClaudeNotice ctx={ctx} />
        <TplField label={t("automations.ai.prompt")} value={a.prompt} fields={F} multiline rows={5} disabled={ro} onChange={(v) => set({ prompt: v })} placeholder={t("automations.ai.promptDraftPh")} hint={t("automations.ai.promptHint")} />
        <div className="grid gap-x-3 sm:grid-cols-2 [&>*]:min-w-0">
          <TplField label={t("automations.ai.draftTitle")} value={a.title ?? ""} fields={F} disabled={ro} onChange={(v) => set({ title: v })} />
          <TplField label={t("automations.ai.recipient")} value={a.recipient ?? ""} fields={F} disabled={ro} onChange={(v) => set({ recipient: v })} hint={t("automations.ai.recipientHint")} />
        </div>
        <Select label={t("automations.ai.target")} value={target.kind} disabled={ro} onChange={(e: any) => set({ target: e.target.value === "channel" ? { kind: "channel", channelId: ctx.textChannels.find((c) => c.type === "text")?.id ?? "" } : { kind: "none" } })}>
          <option value="none">{t("automations.ai.targetNone")}</option>
          <option value="channel">{t("automations.ai.targetChannel")}</option>
        </Select>
        {target.kind === "channel" && <ChannelSelect ctx={ctx} label={t("automations.ai.targetChannelPick")} value={target.channelId} onChange={(v) => set({ target: { kind: "channel", channelId: v } })} />}
        <p className="text-[12.5px] flex gap-1.5 text-fg-muted"><ShieldCheck size={14} className="shrink-0 mt-0.5 text-ok" />{t("automations.ai.draftNote")}</p>
        <OutputVar a={a} ro={ro} set={set} />
      </>;
    }
    case "http": {
      const headers: { name: string; value: string }[] = a.headers ?? [];
      const setH = (i: number, p: Partial<{ name: string; value: string }>) => set({ headers: headers.map((h, k) => (k === i ? { ...h, ...p } : h)) });
      return <>
        <div className="grid gap-x-3 grid-cols-[110px_1fr] max-sm:grid-cols-1 [&>*]:min-w-0">
          <Select label={t("automations.act.method")} value={a.method} disabled={ro} onChange={(e: any) => set({ method: e.target.value })}>{["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => <option key={m}>{m}</option>)}</Select>
          <TplField label={t("automations.act.url")} value={a.url} fields={F} disabled={ro} onChange={(v) => set({ url: v })} placeholder="https://example.com/hook" />
        </div>
        <div className="mb-3">
          <div className="text-[13px] font-medium text-fg mb-1.5">{t("automations.act.headers")}</div>
          {headers.map((h, i) => (
            <div key={i} className="flex gap-2 mb-1.5 items-start">
              <Input aria-label={t("automations.act.headerName")} wrapClassName="!mb-0 w-[38%]" placeholder="Authorization" value={h.name} disabled={ro} onChange={(e) => setH(i, { name: e.target.value })} />
              <Input aria-label={t("automations.act.headerValue")} wrapClassName="!mb-0 flex-1" type="password" autoComplete="off" placeholder={t("automations.act.headerValue")} value={h.value} disabled={ro}
                onFocus={(e) => { if (h.value === MASK) e.currentTarget.select(); }} onChange={(e) => setH(i, { value: e.target.value })} />
              {!ro && <IconButton label={t("automations.cond.remove")} tone="danger" onClick={() => set({ headers: headers.filter((_, k) => k !== i) })}><X size={16} /></IconButton>}
            </div>))}
          {!ro && headers.length < 10 && <Button kind="ghost" size="sm" icon={<Plus size={14} />} onClick={() => set({ headers: [...headers, { name: "", value: "" }] })}>{t("automations.act.addHeader")}</Button>}
          <p className="text-[12px] text-fg-subtle mt-1">{t("automations.act.headersSealed")}</p>
        </div>
        {a.method !== "GET" && <>
          <div className="mb-2"><Segmented size="sm" value={a.bodyMode} onChange={(v) => set({ bodyMode: v })} options={[{ value: "json", label: "JSON" }, { value: "text", label: t("automations.act.plainText") }]} /></div>
          <TplField label={t("automations.act.body")} value={a.body} fields={F} multiline rows={4} mono disabled={ro} onChange={(v) => set({ body: v })} placeholder={'{"text":"{{task.title}}"}'} />
        </>}
        <p className="text-[12px] text-fg-subtle flex gap-1.5"><Info size={13} className="shrink-0 mt-0.5" />{t("automations.act.ssrf")}</p>
      </>;
    }
  }
}

function ClaudeNotice({ ctx }: { ctx: Ctx }) {
  return (
    <>
      {!ctx.meta.hasAbo && <div className="mb-3 rounded-xl p-3 text-[13px] flex gap-2 bg-[color-mix(in_oklab,var(--warn)_14%,transparent)] text-fg" role="status"><AlertTriangle size={16} className="shrink-0 mt-0.5 text-warn" />{t("automations.act.noAbo")}</div>}
      <p className="mb-3 text-[12.5px] flex gap-1.5 text-fg-muted"><ShieldCheck size={14} className="shrink-0 mt-0.5 text-ok" />{t("automations.ai.safe")}</p>
    </>
  );
}
function OutputVar({ a, ro, set }: { a: Action; ro: boolean; set: (p: Record<string, unknown>) => void }) {
  const hint = a.type === "claude_classify" ? `{{claude.${a.output}.label}} · {{claude.${a.output}.reason}}` : `{{claude.${a.output}}}`;
  return <Input label={t("automations.ai.output")} hint={<>{t("automations.ai.outputHint")} <code className="font-mono">{hint}</code></>} value={a.output} disabled={ro} maxLength={30} className="font-mono"
    onChange={(e) => set({ output: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })} />;
}

/** Verzweigung: Schritt nur ausführen, wenn eine Regel erfüllt ist (z. B. Ergebnis von Claude = „heiß“). */
function RunIfEditor({ ctx, fields, a, set, actions }: { ctx: Ctx; fields: FieldDef[]; a: Action; set: (p: Record<string, unknown>) => void; actions: Action[] }) {
  const rule = a.runIf ?? null;
  const classify = rule ? actions.find((x) => x.type === "claude_classify" && rule.field === `claude.${x.output}.label`) : null;
  const first = fields.find((f) => f.path.endsWith(".label"))?.path ?? fields[0]?.path ?? "";
  const free = ctx.fields.some((f) => f.path === "webhook.body" || f.path === "form.data");
  return (
    <div className="mt-1 mb-3 rounded-xl glass-subtle p-2.5" data-runif>
      <div className="flex items-center gap-2 flex-wrap">
        <GitBranch size={14} className="text-fg-muted shrink-0" />
        {!rule ? (
          <>
            <span className="text-[13px] text-fg-muted">{t("automations.runIf.always")}</span>
            {!ctx.readOnly && <Button kind="ghost" size="sm" onClick={() => set({ runIf: { field: first, op: "eq", value: "" } })}>{t("automations.runIf.add")}</Button>}
          </>
        ) : (
          <>
            <span className="text-[13px] text-fg-muted">{t("automations.runIf.only")}</span>
            {free && !fields.some((f) => f.path === rule.field) ? <Input aria-label={t("automations.cond.field")} wrapClassName="!mb-0 min-w-[140px]" className="font-mono text-[12.5px]" value={rule.field} disabled={ctx.readOnly} onChange={(e) => set({ runIf: { ...rule, field: e.target.value.trim() } })} />
              : <Select aria-label={t("automations.cond.field")} className="!mb-0" value={rule.field} disabled={ctx.readOnly} onChange={(e: any) => set({ runIf: { ...rule, field: e.target.value } })}>
                {!fields.some((f) => f.path === rule.field) && <option value={rule.field}>{rule.field}</option>}
                {fields.map((f) => <option key={f.path} value={f.path}>{fieldLabel(f.path)}</option>)}
              </Select>}
            <Select aria-label={t("automations.cond.operator")} className="!mb-0" value={rule.op} disabled={ctx.readOnly} onChange={(e: any) => set({ runIf: { ...rule, op: e.target.value } })}>
              {OPERATORS.map((o) => <option key={o} value={o}>{opLabel(o)}</option>)}
            </Select>
            {!NO_VALUE_OPS.has(rule.op) && (classify
              ? <Select aria-label={t("automations.cond.value")} className="!mb-0" value={rule.value} disabled={ctx.readOnly} onChange={(e: any) => set({ runIf: { ...rule, value: e.target.value } })}>
                <option value="">–</option>{(classify.labels ?? []).map((l: any) => <option key={l.value} value={l.value}>{l.value}</option>)}
              </Select>
              : <Input aria-label={t("automations.cond.value")} wrapClassName="!mb-0 flex-1 min-w-[100px]" value={rule.value} disabled={ctx.readOnly} maxLength={300} onChange={(e) => set({ runIf: { ...rule, value: e.target.value } })} />)}
            {!ctx.readOnly && <IconButton label={t("automations.runIf.remove")} tone="danger" onClick={() => set({ runIf: null })}><X size={16} /></IconButton>}
          </>)}
      </div>
    </div>
  );
}

export function ActionsCard({ ctx, actions, onChange, defaultChannel }: { ctx: Ctx; actions: Action[]; onChange: (a: Action[]) => void; defaultChannel: string }) {
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const move = (i: number, d: number) => { const n = [...actions]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  const add = (type: ActionType) => { const a = defaultAction(type, defaultChannel); onChange([...actions, a]); setOpen((o) => ({ ...o, [a.id]: true })); setAdding(false); };
  return (
    <div>
      <ol className="space-y-3">
        {actions.map((a, i) => {
          const m = actionMeta(a.type); const I = m.icon; const isOpen = open[a.id] ?? true;
          return (
            <li key={a.id} className="rounded-2xl border border-[var(--separator)] bg-[color-mix(in_oklab,var(--bg-2)_55%,transparent)]" data-action={a.type}>
              <div className="flex items-center gap-2 p-2.5 pl-3">
                <button type="button" className="flex items-center gap-2.5 flex-1 min-w-0 text-left min-h-[44px]" aria-expanded={isOpen} onClick={() => setOpen((o) => ({ ...o, [a.id]: !isOpen }))}>
                  <span className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0" style={{ background: m.color }}><I size={15} /></span>
                  <span className="text-[11.5px] font-semibold text-fg-subtle tabular-nums">{i + 1}</span>
                  <span className="font-medium text-fg-strong truncate">{actionLabel(a.type)}</span>
                  <span className="text-[12.5px] text-fg-muted truncate hidden sm:inline">{actionPreview(a)}</span>
                </button>
                {!ctx.readOnly && <>
                  <IconButton label={t("automations.act.up")} size="sm" disabled={i === 0} onClick={() => move(i, -1)}><ChevronUp size={16} /></IconButton>
                  <IconButton label={t("automations.act.down")} size="sm" disabled={i === actions.length - 1} onClick={() => move(i, 1)}><ChevronDown size={16} /></IconButton>
                  <IconButton label={t("automations.act.remove")} size="sm" tone="danger" onClick={() => onChange(actions.filter((_, k) => k !== i))}><Trash2 size={15} /></IconButton>
                </>}
              </div>
              <Collapse open={isOpen}>
                <div className="px-3.5 pb-3.5 pt-1">
                  {(() => { const fields = [...ctx.fields, ...claudeFieldsOf(actions.slice(0, i))]; const set = (p: Record<string, unknown>) => onChange(actions.map((x, k) => (k === i ? { ...x, ...p } : x)));
                    return <>
                      <ActionBody ctx={{ ...ctx, fields }} a={a} set={set} />
                      <RunIfEditor ctx={ctx} fields={fields} a={a} set={set} actions={actions} />
                    </>; })()}
                  {actions.length > 1 && (
                    <Select label={t("automations.act.onError")} value={a.onError ?? "stop"} disabled={ctx.readOnly} onChange={(e: any) => onChange(actions.map((x, k) => (k === i ? { ...x, onError: e.target.value } : x)))}>
                      <option value="stop">{t("automations.act.onErrorStop")}</option><option value="continue">{t("automations.act.onErrorContinue")}</option>
                    </Select>)}
                </div>
              </Collapse>
            </li>);
        })}
      </ol>
      {!ctx.readOnly && actions.length < ctx.meta.limits.maxActions && (
        <div className="mt-3">
          <Button kind="glass" size="sm" icon={<Plus size={15} />} onClick={() => setAdding((x) => !x)} aria-expanded={adding}>{t("automations.act.add")}</Button>
          <Collapse open={adding}>
            <div className="grid gap-2 mt-2 grid-cols-[repeat(auto-fill,minmax(190px,1fr))]">
              {ACTIONS.map((x) => { const I = x.icon; return (
                <button key={x.type} type="button" onClick={() => add(x.type)} className="flex items-center gap-2.5 p-2.5 rounded-xl text-left min-h-[44px] border border-[var(--separator)] hover:bg-bg-hover transition-colors">
                  <span className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0" style={{ background: x.color }}><I size={16} /></span>
                  <span className="min-w-0"><span className="block text-[13px] font-medium text-fg-strong leading-tight">{actionLabel(x.type)}</span><span className="block text-[11.5px] text-fg-muted leading-tight mt-0.5">{t(`automations.actionHint.${x.type}`)}</span></span>
                </button>); })}
            </div>
          </Collapse>
        </div>)}
    </div>
  );
}

export function actionPreview(a: Action): string {
  const s = (a.type === "message" ? a.text : a.type === "task" ? a.title : a.type === "notify" ? a.title : a.type === "connector" ? a.tool : a.type === "claude" || isClaudeStep(a.type) ? a.prompt : a.type === "http" ? `${a.method} ${a.url}` : "") as string;
  return (s ?? "").replace(/\s+/g, " ").slice(0, 70);
}
export { uid, noop };
