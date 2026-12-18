// Modul „Automationen“: Liste mit Aktivieren/Pausieren, Vorlagen, Schritt-Editor (Auslöser → Bedingungen → Aktionen), Protokoll, Testlauf.
import { t, fmtRelative } from "../../i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Zap, Plus, LayoutTemplate, Lock, ArrowRight, AlertTriangle, PauseCircle, Clock, Search, Sparkles, ShieldOff } from "lucide-react";
import { api } from "../../api";
import { useStore, can, P } from "../../store";
import { Badge, Button, Chip, Modal, PageBody, PageHeader, ScrollRow, Skeleton, Switch, Tabs, toast, confirmDialog, Input } from "../../components/ui";
import { MOBILE_HEADER } from "../crm/shared";
import { HubEmpty, rise, SkelCards } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { playUi } from "../../design/sounds";
import { COLOR, ACTIONS, actionMeta, defaultAction, defaultTrigger, isClaudeStep, triggerMeta, triggerSummary, uid, type Flow, type Meta, type TriggerType } from "./meta";
import Drafts from "./Drafts";
import Editor, { draftOf, type Draft } from "./Editor";
import { StatusBadge } from "./RunLog";
import { cx } from "./parts";

type Mode = { kind: "list" } | { kind: "edit"; id: string } | { kind: "new"; draft: Draft };
const NEW_KEY = "nexus.automations.new";
const AI_KEY = "nexus.automations.templatesAi";

const LIMITS = { maxPerHour: 60, maxPerDay: 500, claudeMaxPerHour: 20, claudeMaxPerDay: 100, claudeConsent: false };
function blankDraft(): Draft { return { name: "", description: "", trigger: defaultTrigger("invoice.paid"), conditions: { mode: "all", rules: [] }, actions: [], ...LIMITS, templateId: null }; }

function fromTemplate(tpl: Meta["templates"][number], textChannels: { id: string; type: string }[]): Draft {
  const text = textChannels.find((c) => c.type === "text")?.id ?? "";
  const claude = textChannels.find((c) => c.type === "claude")?.id ?? text;
  const actions = tpl.actions.map((a: any, i: number) => {
    const o: any = { ...defaultAction(a.type), ...a, id: uid() };
    for (const f of ["text", "title", "body", "description", "prompt", "recipient"]) { const k = `automations.tpl.${tpl.id}.a${i}_${f}`; const v = t(k); if (v !== k) o[f] = v; }
    if (a.type === "message") o.channelId = text;
    if (a.type === "claude") o.channelId = claude;
    if (a.toChannel) o.target = { kind: "channel", channelId: text };      // Entwurf wird nach Freigabe in den Kanal gepostet
    delete o.toChannel;
    return o;
  });
  return { name: t(`automations.tpl.${tpl.id}.name`), description: t(`automations.tpl.${tpl.id}.desc`), trigger: { ...defaultTrigger(tpl.trigger.type), ...tpl.trigger }, conditions: { mode: "all", rules: [], ...(tpl.conditions ?? {}) }, actions, ...LIMITS, templateId: tpl.id };
}

function Pipeline({ f }: { f: Pick<Flow, "trigger" | "actions"> }) {
  const tm = triggerMeta(f.trigger.type); const TI = tm.icon;
  return (
    <div className="flex items-center gap-1.5 min-w-0 flex-wrap" aria-hidden>
      <span className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0" style={{ background: tm.color }}><TI size={14} /></span>
      {f.actions.slice(0, 5).map((a, i) => { const m = actionMeta(a.type); const I = m.icon; return (
        <span key={a.id ?? i} className="flex items-center gap-1.5"><ArrowRight size={12} className="text-fg-subtle" /><span className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0" style={{ background: m.color }}><I size={14} /></span></span>); })}
      {f.actions.length > 5 && <span className="text-[12px] text-fg-muted">+{f.actions.length - 5}</span>}
    </div>
  );
}

function FlowCard({ f, i, onOpen, onToggle }: { f: Flow; i: number; onOpen: () => void; onToggle: (on: boolean) => void }) {
  const failing = f.lastStatus === "error" || f.lastStatus === "blocked";
  return (
    <article {...rise(i)} className={cx("surface p-4 min-w-0 flex flex-col gap-3 lift", rise(i).className, !f.enabled && "opacity-[.92]")} data-flow={f.name} data-enabled={f.enabled}
      style={failing && f.enabled ? { boxShadow: "0 0 0 1.5px color-mix(in oklab, var(--danger) 55%, transparent)" } : undefined}>
      <div className="flex items-start gap-3 min-w-0">
        <button type="button" onClick={onOpen} className="flex-1 min-w-0 text-left rounded-lg -m-1 p-1 min-h-[44px] hover:bg-bg-hover focus-visible:outline-2" aria-label={t("automations.open", { name: f.name })}>
          <div className="font-semibold text-fg-strong truncate">{f.name}</div>
          <div className="text-[12.5px] text-fg-muted truncate mt-0.5">{t("automations.when")} {triggerSummary(f.trigger)}</div>
        </button>
        <Switch checked={f.enabled} onChange={onToggle} label={f.enabled ? t("automations.pauseNamed", { name: f.name }) : t("automations.enableNamed", { name: f.name })} />
      </div>
      <Pipeline f={f} />
      {f.description && <p className="text-[12.5px] text-fg-muted line-clamp-2">{f.description}</p>}
      {!f.enabled && f.pausedReason && <div className="text-[12.5px] flex gap-1.5 text-warn"><PauseCircle size={14} className="shrink-0 mt-0.5" /><span className="line-clamp-2">{f.pausedReason}</span></div>}
      {failing && f.lastError && <div className="text-[12.5px] flex gap-1.5 text-danger"><AlertTriangle size={14} className="shrink-0 mt-0.5" /><span className="line-clamp-2">{f.lastError}</span></div>}
      <div className="mt-auto pt-2 border-t border-[var(--separator)] flex items-center gap-2 flex-wrap text-[12px] text-fg-subtle">
        {f.runCount > 0 ? <StatusBadge status={f.lastStatus} /> : <Badge>{t("automations.status.never")}</Badge>}
        {f.lastRunAt && <span className="inline-flex items-center gap-1"><Clock size={12} />{fmtRelative(f.lastRunAt)}</span>}
        <span className="tabular-nums">{t("automations.runs", { count: f.runCount })}</span>
        {f.nextRun && f.enabled && <span className="tabular-nums">· {t("automations.next")} {new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(f.nextRun))}</span>}
        {!f.mine && <span className="ml-auto truncate max-w-[40%]">{f.ownerName}</span>}
      </div>
    </article>
  );
}

function TemplatesModal({ meta, onPick, onClose }: { meta: Meta; onPick: (tpl: Meta["templates"][number]) => void; onClose: () => void }) {
  const ai = meta.templates.filter((x) => x.actions.some((a: any) => isClaudeStep(a.type)));
  const plain = meta.templates.filter((x) => !x.actions.some((a: any) => isClaudeStep(a.type)));
  const grid = (list: typeof ai, offset = 0) => (
    <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(250px,1fr))]">
      {list.map((tpl, i) => (
        <button key={tpl.id} type="button" onClick={() => onPick(tpl)} data-template={tpl.id} {...rise(i + offset)} className={cx("surface p-4 text-left flex flex-col gap-3 lift min-h-[44px]", rise(i + offset).className)}>
          <Pipeline f={{ trigger: tpl.trigger, actions: tpl.actions.map((a: any, k: number) => ({ ...a, id: String(k) })) }} />
          <div><div className="font-semibold text-fg-strong flex items-center gap-1.5">{t(`automations.tpl.${tpl.id}.name`)}</div><div className="text-[12.5px] text-fg-muted mt-0.5 leading-relaxed">{t(`automations.tpl.${tpl.id}.desc`)}</div></div>
        </button>))}
    </div>
  );
  return (
    <Modal title={t("automations.templates.title")} subtitle={t("automations.templates.subtitle")} icon={<LayoutTemplate size={18} />} size="xl" onClose={onClose}>
      <h3 className="text-[13px] font-semibold text-fg-strong flex items-center gap-1.5 mb-1"><Sparkles size={14} style={{ color: "#d97757" }} />{t("automations.templates.ai")}</h3>
      <p className="text-[12.5px] text-fg-muted mb-2.5">{t("automations.templates.aiHint")}</p>
      {grid(ai)}
      <h3 className="text-[13px] font-semibold text-fg-strong mt-5 mb-2.5">{t("automations.templates.classic")}</h3>
      {grid(plain, ai.length)}
    </Modal>
  );
}

export default function View({ guild }: { guild: any }) {
  const gid = guild.id as string;
  const myPerm = can(guild.permissions, P.MANAGE_CONNECTORS);
  const [data, setData] = useState<{ canManage: boolean; items: Flow[] } | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: "list" });
  const [detail, setDetail] = useState<Flow | null>(null);
  const [filter, setFilter] = useState<"all" | "active" | "paused" | "error">("all");
  const [q, setQ] = useState("");
  const [tplOpen, setTplOpen] = useState(false);
  const [listTab, setListTab] = useState<"flows" | "drafts">("flows");
  const [draftCount, setDraftCount] = useState(0);
  const textChannels = useMemo(() => (guild.channels ?? []).filter((c: any) => c.type === "text" || c.type === "claude"), [guild.channels]);

  const load = useCallback(async () => {
    try { setData(await api(`/guilds/${gid}/flows`)); } catch (e: any) { setData({ canManage: false, items: [] }); toast(e.message, { kind: "error" }); }
  }, [gid]);
  useEffect(() => { setData(null); setMode({ kind: "list" }); setListTab("flows"); load(); }, [gid]);   // eslint-disable-line react-hooks/exhaustive-deps
  useHubUpdates(gid, ["automations"], load);
  useEffect(() => { if (data?.canManage && !meta) api<Meta>(`/guilds/${gid}/flows/meta`).then((m) => { setMeta(m); setDraftCount(m.pendingDrafts); }).catch((e) => toast(e.message, { kind: "error" })); }, [data?.canManage, gid]);   // eslint-disable-line react-hooks/exhaustive-deps
  // Aus der Befehlspalette: „Claude-Automation aus Vorlage“
  useEffect(() => { if (meta && sessionStorage.getItem(AI_KEY)) { sessionStorage.removeItem(AI_KEY); setTplOpen(true); } }, [meta]);
  const revokeAll = async () => {
    if (!(await confirmDialog({ title: t("automations.ai.revokeAll.title"), text: t("automations.ai.revokeAll.text"), confirm: t("automations.ai.revoke.confirm"), danger: true }))) return;
    try { const r = await api<{ revoked: number }>("/me/flows/claude-revoke", { method: "POST", body: {} }); toast(t("automations.ai.revokeAll.done", { count: r.revoked }), { kind: "success" }); setMeta((m) => m && { ...m, myClaudeConsents: 0 }); load(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };

  const openEdit = useCallback(async (id: string) => {
    setDetail(null); setMode({ kind: "edit", id });
    try { setDetail(await api<Flow>(`/flows/${id}`)); } catch (e: any) { toast(e.message, { kind: "error" }); setMode({ kind: "list" }); }
  }, []);
  const reloadDetail = useCallback(async () => { if (mode.kind === "edit") { try { setDetail(await api<Flow>(`/flows/${mode.id}`)); } catch { /* wird gelöscht sein */ } } load(); }, [mode, load]);
  useHubUpdates(gid, ["automations"], () => { if (mode.kind === "edit") api<Flow>(`/flows/${mode.id}`).then(setDetail).catch(() => {}); });

  // Aus der Befehlspalette: „Neue Automation“
  useEffect(() => {
    if (meta && sessionStorage.getItem(NEW_KEY)) { sessionStorage.removeItem(NEW_KEY); setMode({ kind: "new", draft: blankDraft() }); }
  }, [meta]);

  const toggle = async (f: Flow, on: boolean) => {
    setData((d) => d && { ...d, items: d.items.map((x) => (x.id === f.id ? { ...x, enabled: on } : x)) });
    try { await api(`/flows/${f.id}/enabled`, { method: "POST", body: { enabled: on } }); toast(on ? t("automations.enabledToast") : t("automations.pausedToast"), { kind: "success" }); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
    load();
  };

  const items = data?.items ?? [];
  const shown = useMemo(() => items.filter((f) => (filter === "all" || (filter === "active" ? f.enabled : filter === "paused" ? !f.enabled : f.lastStatus === "error" || f.lastStatus === "blocked"))
    && (!q.trim() || `${f.name} ${f.description}`.toLowerCase().includes(q.trim().toLowerCase()))), [items, filter, q]);
  const counts = { all: items.length, active: items.filter((f) => f.enabled).length, paused: items.filter((f) => !f.enabled).length, error: items.filter((f) => f.lastStatus === "error" || f.lastStatus === "blocked").length };

  // ------------------------------------------------------------ Editor
  if (mode.kind !== "list" && meta) {
    if (mode.kind === "edit" && !detail) return <div className="flex-1 min-w-0 p-6"><SkelCards n={2} h="h-[160px]" min={420} /></div>;
    const flow = mode.kind === "edit" ? detail : null;
    return (
      <Editor key={flow?.id ?? "new"} guild={guild} meta={meta} flow={flow} draft0={flow ? draftOf(flow) : (mode as any).draft}
        onBack={() => { setMode({ kind: "list" }); setDetail(null); load(); }}
        onSaved={(f) => { setDetail(f); if (mode.kind === "new") setMode({ kind: "edit", id: f.id }); load(); }}
        onDeleted={() => { setMode({ kind: "list" }); setDetail(null); load(); }}
        onOpenCopy={(f) => { load(); openEdit(f.id); }} reloadFlow={reloadDetail} />
    );
  }

  // ------------------------------------------------------------ Liste
  const loading = data === null;
  return (
    <div className="flex flex-col flex-1 min-h-0 min-w-0">
      <PageHeader className={MOBILE_HEADER} icon={Zap} color={COLOR} title={t("automations.title")} subtitle={t("automations.subtitle")}
        tabs={data?.canManage ? <Tabs value={listTab} onChange={setListTab} tabs={[{ value: "flows", label: t("automations.tab.automations"), count: items.length || undefined }, { value: "drafts", label: t("automations.tab.drafts"), count: draftCount || undefined }]} /> : undefined}
        actions={data?.canManage ? <>
          {meta && meta.myClaudeConsents > 0 && <Button kind="ghost" icon={<ShieldOff size={16} />} onClick={revokeAll}><span className="max-md:sr-only">{t("automations.ai.revokeAll.button")}</span></Button>}
          <Button kind="glass" icon={<LayoutTemplate size={16} />} onClick={() => setTplOpen(true)}>{t("automations.templates.button")}</Button>
          <Button icon={<Plus size={16} />} onClick={() => meta && setMode({ kind: "new", draft: blankDraft() })} disabled={!meta}>{t("automations.new")}</Button>
        </> : undefined} />
      <PageBody max={1180}>
        {listTab === "drafts" && data?.canManage ? <Drafts gid={gid} onCount={setDraftCount} /> : loading ? <SkelCards n={3} h="h-[170px]" min={320} /> : !data.canManage ? (
          <HubEmpty icon={<Lock size={30} />} color={COLOR} title={t("automations.noAccess.title")} text={myPerm ? t("automations.noAccess.error") : t("automations.noAccess.text")} />
        ) : items.length === 0 ? (
          <div>
            <HubEmpty icon={<Zap size={30} />} color={COLOR} title={t("automations.empty.title")} text={t("automations.empty.text")}
              actions={<><Button icon={<Plus size={16} />} onClick={() => meta && setMode({ kind: "new", draft: blankDraft() })} disabled={!meta}>{t("automations.empty.create")}</Button><Button kind="glass" icon={<LayoutTemplate size={16} />} onClick={() => setTplOpen(true)}>{t("automations.templates.button")}</Button></>} />
            {meta && <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(260px,1fr))] max-w-[1000px] mx-auto">
              {meta.templates.slice(0, 3).map((tpl, i) => (
                <button key={tpl.id} type="button" {...rise(i)} className={cx("surface p-4 text-left flex flex-col gap-3 lift", rise(i).className)} onClick={() => setMode({ kind: "new", draft: fromTemplate(tpl, textChannels) })}>
                  <Pipeline f={{ trigger: tpl.trigger, actions: tpl.actions.map((a: any, k: number) => ({ ...a, id: String(k) })) }} />
                  <div><div className="font-semibold text-fg-strong">{t(`automations.tpl.${tpl.id}.name`)}</div><div className="text-[12.5px] text-fg-muted mt-0.5">{t(`automations.tpl.${tpl.id}.desc`)}</div></div>
                </button>))}
            </div>}
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 flex-wrap">
              <ScrollRow>{(["all", "active", "paused", "error"] as const).map((k) => <Chip key={k} active={filter === k} onClick={() => setFilter(k)} count={counts[k]}>{t(`automations.filter.${k}`)}</Chip>)}</ScrollRow>
              <div className="ml-auto w-full sm:w-64"><Input wrapClassName="!mb-0" aria-label={t("automations.search")} placeholder={t("automations.search")} icon={<Search size={15} />} value={q} onChange={(e) => setQ(e.target.value)} /></div>
            </div>
            {shown.length === 0 ? <HubEmpty compact icon={<Search size={26} />} color={COLOR} title={t("automations.noMatch")} /> : (
              <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))]">
                {shown.map((f, i) => <FlowCard key={f.id} f={f} i={i} onOpen={() => openEdit(f.id)} onToggle={(on) => toggle(f, on)} />)}
              </div>)}
          </>)}
      </PageBody>
      {tplOpen && meta && <TemplatesModal meta={meta} onClose={() => setTplOpen(false)} onPick={(tpl) => { setTplOpen(false); playUi("open"); setMode({ kind: "new", draft: fromTemplate(tpl, textChannels) }); }} />}
    </div>
  );
}
export { ACTIONS, Skeleton };
