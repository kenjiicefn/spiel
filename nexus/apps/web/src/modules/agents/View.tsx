// Modul „Agenten“: benannte Claude-Agenten pro Abteilung (Vertrieb-Claude, Buchhaltungs-Claude …) anlegen, einstellen, beobachten.
import { t } from "../../i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bot, Plus, ChevronLeft, Hash, AtSign, Zap, Trash2, Sparkles, Brain, ShieldCheck, Power } from "lucide-react";
import { api } from "../../api";
import { Avatar, Badge, Button, Modal, PageHeader, Skeleton, Tabs, confirmDialog, toast, Input } from "../../components/ui";
import { motion, AnimatePresence, spring } from "../../design/motion";
import { playUi } from "../../design/sounds";
import { HubEmpty } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { MOBILE_HEADER } from "../crm/shared";
import { ChannelsTab, ProfileTab, ToolsTab, toDraft, type Draft } from "./Editor";
import MemoryTab from "./MemoryTab";
import LogTab from "./LogTab";
import { COLOR, sameJson, templates, type Agent, type Template } from "./shared";

type Tab = "profile" | "tools" | "channels" | "memory" | "log" | "overview";
const avatarOf = (a: Agent) => ({ display_name: a.name, avatar_url: a.avatarUrl, accent_color: a.color });

export default function AgentsView({ guild }: { guild: any }) {
  const gid: string = guild.id;
  const [data, setData] = useState<{ agents: Agent[]; canManage: boolean; canUse: boolean } | null>(null);
  const [err, setErr] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const my = ++seq.current;
    try { const r = await api<{ agents: Agent[]; canManage: boolean; canUse: boolean }>(`/guilds/${gid}/agents`); if (my === seq.current) { setData(r); setErr(""); } }
    catch (e: any) { if (my === seq.current) { setErr(e.message); setData({ agents: [], canManage: false, canUse: false }); } }
  }, [gid]);
  useEffect(() => { setData(null); setSel(null); load(); }, [gid, load]);
  useEffect(() => { try { if (sessionStorage.getItem("nexus.agents.new")) { sessionStorage.removeItem("nexus.agents.new"); setNewOpen(true); } } catch { /* ignore */ } }, []);
  useHubUpdates(gid, ["agents"], load);

  const agents = data?.agents ?? [];
  const cur = agents.find((a) => a.id === sel) ?? null;
  useEffect(() => { if (data && sel && !agents.some((a) => a.id === sel)) setSel(null); }, [data, sel, agents]);
  useEffect(() => { if (data && !sel && agents.length && window.matchMedia("(min-width: 768px)").matches) setSel(agents[0].id); }, [data, sel, agents.length]);
  const canManage = !!data?.canManage;

  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0" data-testid="agents-view">
      <PageHeader icon={<Bot size={17} />} color={COLOR} title={t("agents.title")} subtitle={t("agents.subtitle")} className={MOBILE_HEADER}
        actions={<><div className="flex-1" />{canManage && <Button size="sm" icon={<Plus size={15} />} onClick={() => setNewOpen(true)} data-testid="agent-new">{t("agents.new")}</Button>}</>} />
      <div className="flex-1 min-h-0 flex">
        <div className={`w-[320px] max-md:w-full shrink-0 flex flex-col min-h-0 ${sel ? "max-md:hidden" : ""}`} style={{ borderRight: "1px solid var(--separator)" }}>
          <div className="flex-1 overflow-y-auto p-2" data-testid="agent-list">
            {data === null && <div className="flex flex-col gap-2 p-1">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[72px] rounded-xl" />)}</div>}
            {err && <div role="alert" className="text-[12.5px] text-danger px-3 py-2">{err}</div>}
            {data && agents.length === 0 && !err && (
              <HubEmpty compact icon={<Bot size={26} />} color={COLOR} title={t("agents.empty_title")} text={canManage ? t("agents.empty_admin") : t("agents.empty_member")}
                actions={canManage ? <Button size="sm" onClick={() => setNewOpen(true)}>{t("agents.new")}</Button> : undefined} />
            )}
            {agents.map((a, i) => (
              <button key={a.id} type="button" onClick={() => setSel(a.id)} aria-current={sel === a.id} data-testid="agent-row"
                className={`press w-full text-left px-3 py-3 rounded-xl flex items-center gap-3 transition-colors animate-slide-up ${sel === a.id ? "bg-bg-active" : "hover:bg-bg-hover"}`} style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}>
                <Avatar user={avatarOf(a)} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0"><span className="text-[14px] font-medium text-fg-strong truncate">{a.name}</span>{!a.enabled && <Badge>{t("agents.off")}</Badge>}</div>
                  <div className="text-[12px] text-fg-muted truncate">{a.description || t("agents.no_desc")}</div>
                  <div className="text-[11.5px] text-fg-subtle mt-0.5 truncate">
                    {a.channels.length ? a.channels.map((c) => `#${c.name}`).slice(0, 2).join(", ") + (a.channels.length > 2 ? ` +${a.channels.length - 2}` : "") : t("agents.everywhere")}
                    {a.stats ? ` · ${t("agents.runs_week", { count: a.stats.runs7d })}` : ""}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
        <div className={`flex-1 min-w-0 flex flex-col min-h-0 ${sel ? "" : "max-md:hidden"}`}>
          {cur ? (
            <>
              <button onClick={() => setSel(null)} className="md:hidden press h-11 px-4 flex items-center gap-1.5 text-[13px] text-fg-muted shrink-0" style={{ borderBottom: "1px solid var(--separator)" }}><ChevronLeft size={16} />{t("agents.back")}</button>
              <Pane key={cur.id} agent={cur} guild={guild} canManage={canManage} onChanged={load} onDeleted={() => { setSel(null); load(); }} />
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center max-md:hidden">
              <HubEmpty compact icon={<Bot size={24} />} color={COLOR} title={t("agents.pick_title")} text={data && agents.length ? t("agents.pick_text") : ""} />
            </div>
          )}
        </div>
      </div>
      {newOpen && <NewAgentDialog gid={gid} onClose={() => setNewOpen(false)} onCreated={(a) => { setNewOpen(false); setSel(a.id); load(); }} />}
    </div>
  );
}

// ------------------------------------------------------------------ Detail
function Pane({ agent, guild, canManage, onChanged, onDeleted }: { agent: Agent; guild: any; canManage: boolean; onChanged: () => void; onDeleted: () => void }) {
  const gid: string = guild.id;
  const [tab, setTab] = useState<Tab>(canManage ? "profile" : "overview");
  const base = useMemo(() => (canManage ? toDraft(agent) : null), [agent, canManage]);
  const [draft, setDraft] = useState<Draft | null>(base);
  const [saving, setSaving] = useState(false);
  const dirty = !!draft && !!base && !sameJson(draft, base);
  useEffect(() => { setDraft(base); }, [base]);
  const set = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d));

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try { await api(`/agents/${agent.id}`, { method: "PATCH", body: draft }); playUi("success"); toast(t("agents.saved"), { kind: "success" }); await onChanged(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
    setSaving(false);
  };
  const remove = async () => {
    if (!(await confirmDialog({ title: t("agents.del_title", { name: agent.name }), text: t("agents.del_text"), confirm: t("agents.delete"), danger: true }))) return;
    try { await api(`/agents/${agent.id}`, { method: "DELETE" }); playUi("complete"); toast(t("agents.deleted"), { kind: "success" }); onDeleted(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const toggle = async () => {
    try { await api(`/agents/${agent.id}`, { method: "PATCH", body: { enabled: !agent.enabled } }); await onChanged(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };

  const tabs = canManage
    ? [{ value: "profile" as Tab, label: t("agents.tab_profile") }, { value: "tools" as Tab, label: t("agents.tab_tools") }, { value: "channels" as Tab, label: t("agents.tab_channels") },
       { value: "memory" as Tab, label: t("agents.tab_memory"), count: agent.stats?.memoryCount }, { value: "log" as Tab, label: t("agents.tab_log") }]
    : [{ value: "overview" as Tab, label: t("agents.tab_overview") }, { value: "memory" as Tab, label: t("agents.tab_memory") }];

  return (
    <div className="flex-1 min-h-0 flex flex-col" data-testid="agent-pane">
      <div className="px-6 pt-5 pb-3 shrink-0 flex items-center gap-4 max-sm:px-4 max-sm:flex-wrap">
        <Avatar user={avatarOf(agent)} size={52} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap"><h2 className="text-[19px] font-semibold text-fg-strong tracking-tight truncate" style={{ fontFamily: "var(--font-display)" }}>{agent.name}</h2>
            {!agent.enabled && <Badge tone="warn">{t("agents.off")}</Badge>}</div>
          <div className="text-[12.5px] text-fg-muted flex items-center gap-1.5 flex-wrap mt-0.5">
            <span className="inline-flex items-center gap-1 px-2 h-6 rounded-full bg-bg-hover text-fg"><AtSign size={12} />{agent.name}</span>
            <span>{t("agents.mention_hint")}</span>
          </div>
        </div>
        {canManage && <div className="flex items-center gap-2">
          <Button kind="ghost" size="sm" icon={<Power size={14} />} onClick={toggle} data-testid="agent-toggle">{agent.enabled ? t("agents.disable") : t("agents.enable")}</Button>
        </div>}
      </div>
      <div className="px-6 shrink-0 max-sm:px-4 overflow-x-auto"><Tabs<Tab> value={tab} onChange={setTab} tabs={tabs} /></div>
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 max-sm:px-4" data-testid={`agent-tab-${tab}`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring}>
            {tab === "profile" && draft && (
              <div className="flex flex-col gap-6">
                <ProfileTab d={draft} set={set} />
                <div className="max-w-[720px] pt-2" style={{ borderTop: "1px solid var(--separator)" }}>
                  <Button kind="danger" size="sm" icon={<Trash2 size={14} />} onClick={remove} data-testid="agent-delete">{t("agents.delete_agent")}</Button>
                </div>
              </div>
            )}
            {tab === "tools" && draft && <ToolsTab gid={gid} d={draft} set={set} />}
            {tab === "channels" && draft && <ChannelsTab guild={guild} d={draft} set={set} />}
            {tab === "memory" && <MemoryTab agent={agent} gid={gid} admin={canManage} />}
            {tab === "log" && canManage && <LogTab agent={agent} gid={gid} />}
            {tab === "overview" && <Overview agent={agent} />}
          </motion.div>
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {dirty && ["profile", "tools", "channels"].includes(tab) && (
          <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={spring}
            className="shrink-0 mx-4 mb-4 glass-strong rounded-2xl px-4 py-3 flex items-center gap-3 shadow-2" role="region" aria-label={t("agents.unsaved")} data-testid="agent-savebar">
            <span className="text-[13px] text-fg flex-1 min-w-0">{t("agents.unsaved")}</span>
            <Button kind="ghost" size="sm" onClick={() => setDraft(base)}>{t("agents.discard")}</Button>
            <Button size="sm" loading={saving} onClick={save} disabled={!draft?.name.trim()} data-testid="agent-save">{t("agents.save")}</Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Nur-Lesen-Ansicht für Mitglieder
function Overview({ agent }: { agent: Agent }) {
  return (
    <div className="flex flex-col gap-5 max-w-[640px]" data-testid="agent-overview">
      <p className="text-[14px] text-fg leading-relaxed">{agent.description || t("agents.no_desc")}</p>
      <div className="surface rounded-[14px] divide-y divide-[var(--separator)]">
        <div className="px-4 py-3 text-[13px] flex gap-3"><AtSign size={16} className="text-brand shrink-0 mt-0.5" /><div><div className="font-medium text-fg-strong">{t("agents.ov_how")}</div><div className="text-fg-muted mt-0.5">{t("agents.ov_how_text", { name: agent.name })}</div></div></div>
        <div className="px-4 py-3 text-[13px] flex gap-3"><Hash size={16} className="text-brand shrink-0 mt-0.5" /><div><div className="font-medium text-fg-strong">{t("agents.ov_where")}</div>
          <div className="text-fg-muted mt-0.5">{agent.channels.length ? agent.channels.map((c) => `#${c.name} (${c.mode === "auto" ? t("agents.mode_auto") : t("agents.mode_mention")})`).join(", ") : t("agents.everywhere_text")}</div></div></div>
        <div className="px-4 py-3 text-[13px] flex gap-3"><Sparkles size={16} className="text-claude shrink-0 mt-0.5" /><div><div className="font-medium text-fg-strong">{t("agents.ov_abo")}</div><div className="text-fg-muted mt-0.5">{t("agents.ov_abo_text")}</div></div></div>
        <div className="px-4 py-3 text-[13px] flex gap-3"><ShieldCheck size={16} className="text-ok shrink-0 mt-0.5" /><div><div className="font-medium text-fg-strong">{t("agents.ov_safe")}</div><div className="text-fg-muted mt-0.5">{agent.requireApproval ? t("agents.ov_safe_on") : t("agents.ov_safe_off")}</div></div></div>
        <div className="px-4 py-3 text-[13px] flex gap-3"><Brain size={16} className="text-fg-muted shrink-0 mt-0.5" /><div><div className="font-medium text-fg-strong">{t("agents.tab_memory")}</div><div className="text-fg-muted mt-0.5">{agent.memoryEnabled ? t("agents.ov_mem_on") : t("agents.ov_mem_off")}</div></div></div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Neu anlegen
function NewAgentDialog({ gid, onClose, onCreated }: { gid: string; onClose: () => void; onCreated: (a: Agent) => void }) {
  const tpls = useMemo(templates, []);
  const [tpl, setTpl] = useState<Template>(tpls[0]);
  const [name, setName] = useState(tpls[0].name);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const pick = (x: Template) => { if (!name.trim() || tpls.some((p) => p.name === name)) setName(x.name); setTpl(x); };
  const create = async () => {
    setBusy(true); setErr("");
    try {
      const a = await api<Agent>(`/guilds/${gid}/agents`, { body: { name: name.trim(), description: tpl.description, rolePrompt: tpl.rolePrompt, color: tpl.color, emoji: tpl.emoji, access: tpl.access } });
      playUi("success"); onCreated(a);
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <Modal title={t("agents.new_title")} subtitle={t("agents.new_sub")} icon={<Bot size={18} />} onClose={onClose} size="lg"
      footer={<><Button kind="ghost" onClick={onClose}>{t("agents.cancel")}</Button><Button onClick={create} loading={busy} disabled={name.trim().length < 2} data-testid="agent-create">{t("agents.create")}</Button></>}>
      <div className="grid grid-cols-2 max-sm:grid-cols-1 gap-2.5 mb-4" role="radiogroup" aria-label={t("agents.new_pick")}>
        {tpls.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={tpl.id === x.id} onClick={() => pick(x)} data-testid={`tpl-${x.id}`}
            className={`press text-left rounded-[14px] p-3.5 flex gap-3 items-start transition-colors ${tpl.id === x.id ? "bg-bg-active ring-2 ring-brand" : "surface hover:bg-bg-hover"}`}>
            <span className="w-10 h-10 rounded-full flex items-center justify-center text-[20px] text-white shrink-0" style={{ background: `linear-gradient(135deg, ${x.color}, color-mix(in oklab, ${x.color} 70%, #fff))` }}>{x.emoji || <Sparkles size={18} />}</span>
            <span className="min-w-0"><span className="block text-[14px] font-medium text-fg-strong truncate">{x.name || t("agents.tpl_blank")}</span>
              <span className="block text-[12px] text-fg-muted leading-snug mt-0.5">{x.description || t("agents.tpl_blank_desc")}</span></span>
          </button>
        ))}
      </div>
      <Input label={t("agents.f_name")} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder={t("agents.f_name_ph")} error={err} autoFocus data-testid="agent-new-name"
        onKeyDown={(e) => { if (e.key === "Enter" && name.trim().length >= 2 && !busy) create(); }} />
      <div className="text-[12px] text-fg-subtle flex items-start gap-1.5"><Zap size={12} className="mt-0.5 shrink-0" />{t("agents.new_hint")}</div>
    </Modal>
  );
}
