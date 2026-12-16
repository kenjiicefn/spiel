// Modul „Kunden & Deals“: Pipeline | Kontakte | Firmen.
import { t as tr } from "../../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, Building2, CheckSquare, Download, FileText, GitMerge, Handshake, Layers, Search, Upload, UserPlus, Users2, Plus, TrendingUp, Trophy, Target } from "lucide-react";
import { Button, IconButton, Segmented, Tabs, Stat, StatGrid, useIsMobile } from "../../components/ui";
import { HubEmpty, SkelRows, CountUp, rise } from "../tasks/hubkit";
import { useStore } from "../../store";
import { Pipeline } from "./Pipeline";
import { RecordSheet, type RecordRef } from "./Detail";
import { CompanyImportModal, CompanyModal, ContactModal, DealModal, ImportModal, LostReasonModal } from "./Forms";
import { DuplicatesModal, ForecastCard, PipelineManager, TasksTab } from "./Plus";
import { TemplatesTab } from "./Templates";
import { InitialsAvatar, ModuleHeader, OwnerAvatar, TagChip, TagChips, contactName, downloadCsv, eur0, relTime, useHubData, usePipelines, type Stage } from "./shared";
import { useDeepLink } from "../../deeplink";

type Tab = "pipeline" | "contacts" | "companies" | "tasks" | "templates";

export default function View({ guild }: { guild: any }) {
  const gid = guild.id as string;
  const [tab, setTab] = useState<Tab>(() => (localStorage.getItem("nexus.crm.tab") as Tab) || "pipeline");
  const [q, setQ] = useState("");
  const [dq, setDq] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [open, setOpen] = useState<RecordRef | null>(null);
  useDeepLink({ hub: "crm" }, (d) => { if (d.kind === "contact" || d.kind === "company" || d.kind === "deal") setOpen({ kind: d.kind, id: d.id }); });
  const [modal, setModal] = useState<null | { kind: "contact" | "company" | "deal" | "import" | "company-import"; stage?: Stage }>(null);
  const [manage, setManage] = useState(false);
  const [dups, setDups] = useState<null | "companies" | "contacts">(null);
  const [forecast, setForecast] = useState(() => localStorage.getItem("nexus.crm.forecast") === "1");
  const [pipelineId, setPipelineId] = useState(() => localStorage.getItem("nexus.crm.pipeline") ?? "");
  const pls = usePipelines(gid);
  const pipeline = pls.pipelines.find((p) => p.id === pipelineId) ?? pls.pipelines[0];
  useEffect(() => { localStorage.setItem("nexus.crm.forecast", forecast ? "1" : "0"); }, [forecast]);
  const [lost, setLost] = useState<any>(null);
  const [onlyOpen, setOnlyOpen] = useState<"all" | "mine">("all");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => { localStorage.setItem("nexus.crm.tab", tab); setTag(null); }, [tab]);
  useEffect(() => { const t = setTimeout(() => setDq(q.trim()), 180); return () => clearTimeout(t); }, [q]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input,textarea,select,[contenteditable]") || document.querySelector("[role=dialog]")) return;
      if (e.key === "/") { e.preventDefault(); searchRef.current?.focus(); }
      else if (e.key === "n" && !e.metaKey && !e.ctrlKey) { e.preventDefault(); setModal({ kind: tab === "pipeline" ? "deal" : tab === "contacts" ? "contact" : "company" }); }
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [tab]);

  const qs = dq ? `?q=${encodeURIComponent(dq)}` : "";
  const dealQs = `?${[dq && `q=${encodeURIComponent(dq)}`, pipeline && `pipeline_id=${pipeline.id}`].filter(Boolean).join("&")}`;
  const deals = useHubData<any[]>(gid, ["crm"], tab === "pipeline" && pipeline ? `/guilds/${gid}/deals${dealQs}` : null, []);
  const summary = useHubData<any>(gid, ["crm"], tab === "pipeline" ? `/guilds/${gid}/deals/summary` : null, null);
  const contacts = useHubData<any[]>(gid, ["crm"], tab === "contacts" ? `/guilds/${gid}/contacts${qs}` : null, []);
  const companies = useHubData<any[]>(gid, ["crm"], tab === "companies" ? `/guilds/${gid}/companies${qs}` : null, []);

  const newLabel = tab === "pipeline" ? "Deal" : tab === "contacts" ? tr("calendarEventDialog.kontakt") : "Firma";
  const hasNew = tab === "pipeline" || tab === "contacts" || tab === "companies";
  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0">
      <ModuleHeader icon={<Users2 size={17} />} color="#0a84ff" title={tr("crmView.kunden_deals")}>
        {tab === "pipeline" && <>
          <IconButton label={tr("crmView.deals_als_csv_exportieren")} onClick={() => downloadCsv(`/guilds/${gid}/deals/export.csv`, "deals.csv")}><Download size={16} /></IconButton>
        </>}
        {tab === "contacts" && <>
          <IconButton label={tr("crmView.doppelte_kontakte_finden")} onClick={() => setDups("contacts")}><GitMerge size={16} /></IconButton>
          <IconButton label={tr("crmView.csv_importieren")} onClick={() => setModal({ kind: "import" })}><Upload size={16} /></IconButton>
          <IconButton label={tr("insights.als_csv_exportieren")} onClick={() => downloadCsv(`/guilds/${gid}/contacts/export.csv`, "kontakte.csv")}><Download size={16} /></IconButton>
        </>}
        {tab === "companies" && <>
          <IconButton label={tr("crmView.doppelte_firmen_finden")} onClick={() => setDups("companies")}><GitMerge size={16} /></IconButton>
          <IconButton label={tr("crmView.firmen_csv_importieren")} onClick={() => setModal({ kind: "company-import" })}><Upload size={16} /></IconButton>
          <IconButton label={tr("insights.als_csv_exportieren")} onClick={() => downloadCsv(`/guilds/${gid}/companies/export.csv`, "firmen.csv")}><Download size={16} /></IconButton>
        </>}
        {hasNew && <Button icon={<Plus size={15} />} onClick={() => setModal({ kind: tab === "pipeline" ? "deal" : tab === "contacts" ? "contact" : "company" })} title={`${newLabel} anlegen (N)`}>{newLabel}</Button>}
      </ModuleHeader>

      <div className="px-4 md:px-5 pt-2 flex items-end gap-x-4 gap-y-2 flex-wrap">
        <div className="max-w-full overflow-x-auto [scrollbar-width:none]"><Tabs value={tab} onChange={setTab} tabs={[{ value: "pipeline", label: "Pipeline" }, { value: "contacts", label: tr("crmView.kontakte") }, { value: "companies", label: tr("crmView.firmen") }, { value: "tasks", label: tr("crmDetail.aufgaben") }, { value: "templates", label: tr("crmView.vorlagen") }]} /></div>
        <div className="flex-1 max-md:hidden" />
        {tab === "pipeline" && <div className="pb-1.5 max-md:ml-auto"><Segmented size="sm" value={onlyOpen} onChange={setOnlyOpen} options={[{ value: "all", label: tr("commandPalette.alle") }, { value: "mine", label: tr("crmView.meine") }]} /></div>}
        {(tab === "pipeline" || tab === "contacts" || tab === "companies") && <div className="relative w-full md:w-[240px] order-last md:order-none pb-1.5">
          <Search size={15} className="absolute left-3 top-[calc(50%-3px)] -translate-y-1/2 text-fg-subtle pointer-events-none" />
          <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setQ("")}
            placeholder={tab === "pipeline" ? tr("crmView.deals_suchen") : tab === "contacts" ? tr("crmView.name_e_mail_firma") : tr("crmView.firmen_suchen")} className="field h-10 md:h-8 pl-9 text-[13px]" aria-label={tr("chatChatPanel.suchen")} />
        </div>}
      </div>

      {tab === "pipeline" && (
        <>
          <div className="px-4 md:px-5 pt-3 flex items-center gap-2 max-w-full">
            <div className="min-w-0 overflow-x-auto [scrollbar-width:none]">
              {pls.pipelines.length > 1 && pipeline && <Segmented size="sm" value={pipeline.id} onChange={(v) => { setPipelineId(v); localStorage.setItem("nexus.crm.pipeline", v); }} options={pls.pipelines.map((p) => ({ value: p.id, label: p.name }))} />}
            </div>
            <div className="flex-1" />
            <Button kind={forecast ? "secondary" : "ghost"} size="sm" icon={<BarChart3 size={14} />} onClick={() => setForecast(!forecast)} aria-pressed={forecast}>{tr("crmView.prognose")}</Button>
            <Button kind="ghost" size="sm" icon={<Layers size={14} />} onClick={() => setManage(true)}>Pipelines</Button>
          </div>
          <Kpis summary={pipeline && summary.data?.pipelines?.length > 1 ? { ...summary.data, ...summary.data.pipelines.find((x: any) => x.id === pipeline.id), wonThisMonthCents: summary.data.wonThisMonthCents, wonThisMonthCount: summary.data.wonThisMonthCount } : summary.data} />
          {forecast && <ForecastCard guildId={gid} pipelineId={pipeline?.id} onClose={() => setForecast(false)} />}
          {!deals.loading && !deals.data.length && !dq ? (
            <div className="flex-1 overflow-y-auto flex items-center justify-center"><HubEmpty icon={<Handshake size={28} />} color="#0a84ff" title={tr("crmView.deine_pipeline_ist_noch_leer")} text={tr("crmView.lege_deinen_ersten_deal_an")} actions={<Button icon={<Plus size={15} />} onClick={() => setModal({ kind: "deal" })}>{tr("crmView.ersten_deal_anlegen")}</Button>} /></div>
          ) : (
            <Pipeline guildId={gid} stages={pipeline?.stages ?? []} loading={deals.loading || !pipeline} deals={onlyOpen === "mine" ? deals.data.filter((d) => d.owner_id === meId()) : deals.data} setDeals={(d) => deals.setData(onlyOpen === "mine" ? mergeDeals(deals.data, d) : d)}
              onOpen={(d) => setOpen({ kind: "deal", id: d.id })} onNew={(stage) => setModal({ kind: "deal", stage })} onLost={setLost} />
          )}
        </>
      )}
      {tab === "contacts" && <ContactsTable gid={gid} rows={contacts.data} loading={contacts.loading} tag={tag} setTag={setTag} searching={!!dq} onOpen={(c) => setOpen({ kind: "contact", id: c.id })} onNew={() => setModal({ kind: "contact" })} onImport={() => setModal({ kind: "import" })} />}
      {tab === "tasks" && <TasksTab guildId={gid} onOpen={setOpen} />}
      {tab === "templates" && <TemplatesTab guildId={gid} />}
      {tab === "companies" && <CompaniesTable rows={companies.data} loading={companies.loading} tag={tag} setTag={setTag} searching={!!dq} onOpen={(c) => setOpen({ kind: "company", id: c.id })} onNew={() => setModal({ kind: "company" })} />}

      {open && <RecordSheet key={open.kind + open.id} guildId={gid} record={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
      {modal?.kind === "deal" && <DealModal guildId={gid} presetStage={modal.stage} presetPipelineId={pipeline?.id} onClose={() => setModal(null)} onSaved={() => deals.reload()} />}
      {modal?.kind === "contact" && <ContactModal guildId={gid} onClose={() => setModal(null)} onSaved={(c) => { contacts.reload(); setOpen({ kind: "contact", id: c.id }); }} />}
      {modal?.kind === "company" && <CompanyModal guildId={gid} onClose={() => setModal(null)} onSaved={(c) => { companies.reload(); setOpen({ kind: "company", id: c.id }); }} />}
      {modal?.kind === "import" && <ImportModal guildId={gid} onClose={() => setModal(null)} />}
      {modal?.kind === "company-import" && <CompanyImportModal guildId={gid} onClose={() => { setModal(null); companies.reload(); }} />}
      {manage && <PipelineManager guildId={gid} pipelines={pls.pipelines} onClose={() => setManage(false)} onChanged={(id) => { pls.reload(); deals.reload(); summary.reload(); if (id) { setPipelineId(id); localStorage.setItem("nexus.crm.pipeline", id); } }} />}
      {dups && <DuplicatesModal guildId={gid} kind={dups} onClose={() => { setDups(null); contacts.reload(); companies.reload(); }} />}
      {lost && <LostReasonModal guildId={gid} deal={lost} onClose={() => setLost(null)} />}
    </div>
  );
}

const meId = () => useStore.getState().me?.id;
const mergeDeals = (all: any[], changed: any[]) => { const m = new Map(changed.map((d) => [d.id, d])); return all.map((d) => m.get(d.id) ?? d); };

function Kpis({ summary }: { summary: any }) {
  const loading = !summary;
  const mobile = useIsMobile();
  const mini = [
    { l: "Pipeline", v: summary?.pipelineCents, c: "#0a84ff" }, { l: tr("crmView.gewichtet"), v: summary?.weightedCents, c: "#bf5af2" }, { l: tr("crmPlus.gewonnen"), v: summary?.wonThisMonthCents, c: "#30d158" },
  ];
  if (mobile) return (
    <div className="px-4 py-3 grid grid-cols-3 gap-2">
      {mini.map((m, i) => (
        <div key={m.l} {...rise(i)} className={`${rise(i).className} surface px-2.5 py-2 min-w-0`}>
          <div className="text-[11px] text-fg-muted truncate flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: m.c }} />{m.l}</div>
          <div className="text-[15px] font-semibold text-fg-strong tabular-nums tracking-tight truncate mt-0.5">{loading ? <span className="skeleton block h-4 w-14 mt-1" /> : eur0(m.v)}</div>
        </div>
      ))}
    </div>
  );
  return (
    <div className="px-5 py-3">
      <StatGrid min={190}>
        <div {...rise(0)}><Stat className="h-full" icon={TrendingUp} color="#0a84ff" label={tr("crmView.offene_pipeline")} loading={loading} value={summary && <CountUp value={summary.pipelineCents} format={(n) => eur0(n)} />} hint={summary ? `${summary.openCount} ${summary.openCount === 1 ? "Deal" : "Deals"}` : ""} /></div>
        <div {...rise(1)}><Stat className="h-full" icon={Target} color="#bf5af2" label={tr("crmView.gewichtet")} loading={loading} value={summary && <CountUp value={summary.weightedCents} format={(n) => eur0(n)} />} hint={tr("crmView.nach_wahrscheinlichkeit")} /></div>
        <div {...rise(2)}><Stat className="h-full" icon={Trophy} color="#30d158" label={tr("crmView.gewonnen_im_monat")} loading={loading} value={summary && <CountUp value={summary.wonThisMonthCents} format={(n) => eur0(n)} />} hint={summary ? `${summary.wonThisMonthCount} ${summary.wonThisMonthCount === 1 ? "Deal" : "Deals"}` : ""} /></div>
      </StatGrid>
    </div>
  );
}

function TagFilter({ rows, tag, setTag }: { rows: any[]; tag: string | null; setTag: (t: string | null) => void }) {
  const tags = useMemo(() => { const c = new Map<string, number>(); for (const r of rows) for (const t of r.tags ?? []) c.set(t, (c.get(t) ?? 0) + 1); return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12); }, [rows]);
  if (!tags.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 mb-3">
      <span className="text-[12px] text-fg-muted mr-1">Tags:</span>
      {tags.map(([t, n]) => <TagChip key={t} tag={`${t} · ${n}`} active={tag === t} onClick={() => setTag(tag === t ? null : t)} />)}
    </div>
  );
}

const TH = "px-3 py-2.5 text-left text-[12px] font-medium text-fg-muted whitespace-nowrap";
const TD = "px-3 py-2.5 text-[13.5px]";

function TableShell({ children, loading, empty }: { children: React.ReactNode; loading: boolean; empty: React.ReactNode | null }) {
  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 md:px-5 pb-6 pt-3">
      {loading ? <SkelRows n={6} h="h-14" /> : empty ?? children}
    </div>
  );
}

function ContactsTable({ gid, rows, loading, tag, setTag, searching, onOpen, onNew, onImport }: { gid: string; rows: any[]; loading: boolean; tag: string | null; setTag: (t: string | null) => void; searching: boolean; onOpen: (c: any) => void; onNew: () => void; onImport: () => void }) {
  const mobile = useIsMobile();
  const list = tag ? rows.filter((r) => r.tags?.includes(tag)) : rows;
  const empty = !rows.length ? (searching ? <HubEmpty compact icon={<Search size={26} />} color="#0a84ff" title={tr("chatChatDialogs.nichts_gefunden")} text={tr("crmView.versuch_es_mit_einem_anderen")} />
    : <HubEmpty icon={<UserPlus size={28} />} color="#0a84ff" title={tr("crmView.noch_keine_kontakte")} text={tr("crmView.leg_kontakte_an_oder_importiere")} actions={<><Button icon={<Plus size={15} />} onClick={onNew}>{tr("crmView.kontakt_anlegen")}</Button><Button kind="secondary" icon={<Upload size={15} />} onClick={onImport}>{tr("crmView.csv_importieren")}</Button></>} />) : null;
  return (
    <TableShell loading={loading && !rows.length} empty={empty}>
      <TagFilter rows={rows} tag={tag} setTag={setTag} />
      {mobile ? (
        <div className="surface overflow-hidden">
          {list.map((c, i) => (
            <button key={c.id} onClick={() => onOpen(c)} style={rise(i).style} className={`${rise(i).className} row-interactive w-full min-h-[60px] px-3.5 py-2.5 flex items-center gap-3 text-left border-b border-[var(--separator)] last:border-0`}>
              <InitialsAvatar name={contactName(c)} size={36} />
              <div className="min-w-0 flex-1"><div className="text-[14px] font-medium text-fg-strong truncate">{contactName(c)}</div><div className="text-[12.5px] text-fg-muted truncate">{[c.position, c.company_name].filter(Boolean).join(" · ") || c.email || "–"}</div></div>
              <span className="text-[11.5px] text-fg-muted whitespace-nowrap">{c.last_activity_at ? relTime(c.last_activity_at) : ""}</span>
            </button>
          ))}
        </div>
      ) : (
      <div className="surface overflow-hidden">
        <table className="w-full">
          <thead><tr className="border-b border-[var(--separator)]"><th className={TH}>Name</th><th className={TH}>{tr("crmDetail.firma")}</th><th className={TH}>{tr("crmDetail.e_mail")}</th><th className={TH}>{tr("crmDetail.telefon")}</th><th className={TH}>Tags</th><th className={TH}>{tr("crmView.letzte_aktivitaet")}</th><th className={TH} /></tr></thead>
          <tbody>
            {list.map((c) => (
                <tr key={c.id} onClick={() => onOpen(c)} className="border-b border-[var(--separator)] last:border-0 hover:bg-bg-hover cursor-pointer transition-colors" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onOpen(c)}>
                  <td className={TD}><div className="flex items-center gap-2.5"><InitialsAvatar name={contactName(c)} size={30} /><div className="min-w-0"><div className="font-medium text-fg-strong truncate">{contactName(c)}</div>{c.position && <div className="text-[12px] text-fg-muted truncate">{c.position}</div>}</div></div></td>
                  <td className={`${TD} text-fg`}>{c.company_name ?? <span className="text-fg-muted">–</span>}</td>
                  <td className={TD}>{c.email ? <a href={`mailto:${c.email}`} onClick={(e) => e.stopPropagation()} className="text-fg hover:text-brand">{c.email}</a> : <span className="text-fg-muted">–</span>}</td>
                  <td className={`${TD} tabular-nums`}>{c.phone ? <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} onClick={(e) => e.stopPropagation()} className="text-fg hover:text-brand">{c.phone}</a> : <span className="text-fg-muted">–</span>}</td>
                  <td className={TD}><TagChips tags={c.tags} /></td>
                  <td className={`${TD} text-fg-muted text-[12.5px] whitespace-nowrap`}>{c.last_activity_at ? relTime(c.last_activity_at) : "–"}</td>
                  <td className={`${TD} w-8`}><OwnerAvatar guildId={gid} userId={c.owner_id} /></td>
                </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
      <div className="text-[12px] text-fg-muted mt-2">{list.length} {list.length === 1 ? tr("calendarEventDialog.kontakt") : tr("crmView.kontakte")}</div>
    </TableShell>
  );
}

function CompaniesTable({ rows, loading, tag, setTag, searching, onOpen, onNew }: { rows: any[]; loading: boolean; tag: string | null; setTag: (t: string | null) => void; searching: boolean; onOpen: (c: any) => void; onNew: () => void }) {
  const mobile = useIsMobile();
  const list = tag ? rows.filter((r) => r.tags?.includes(tag)) : rows;
  const empty = !rows.length ? (searching ? <HubEmpty compact icon={<Search size={26} />} color="#0a84ff" title={tr("chatChatDialogs.nichts_gefunden")} text={tr("crmView.versuch_es_mit_einem_anderen")} />
    : <HubEmpty icon={<Building2 size={28} />} color="#0a84ff" title={tr("crmView.noch_keine_firmen")} text={tr("crmView.firmen_buendeln_kontakte_deals_und")} actions={<Button icon={<Plus size={15} />} onClick={onNew}>{tr("crmView.firma_anlegen")}</Button>} />) : null;
  return (
    <TableShell loading={loading && !rows.length} empty={empty}>
      <TagFilter rows={rows} tag={tag} setTag={setTag} />
      {mobile ? (
        <div className="surface overflow-hidden">
          {list.map((c, i) => (
            <button key={c.id} onClick={() => onOpen(c)} className={`${rise(i).className} row-interactive w-full min-h-[60px] px-3.5 py-2.5 flex items-center gap-3 text-left border-b border-[var(--separator)] last:border-0`} style={rise(i).style}>
              <InitialsAvatar name={c.name} size={36} square />
              <div className="min-w-0 flex-1"><div className="text-[14px] font-medium text-fg-strong truncate">{c.name}</div><div className="text-[12.5px] text-fg-muted truncate">{[c.industry, c.city].filter(Boolean).join(" · ") || "–"}</div></div>
              {c.open_deals > 0 && <span className="text-[12.5px] text-fg-strong font-medium tabular-nums whitespace-nowrap">{eur0(c.open_cents)}</span>}
            </button>
          ))}
        </div>
      ) : (
      <div className="surface overflow-hidden">
        <table className="w-full">
          <thead><tr className="border-b border-[var(--separator)]"><th className={TH}>{tr("crmDetail.firma")}</th><th className={TH}>{tr("calendarEventDialog.ort")}</th><th className={TH}>{tr("crmView.kontakte")}</th><th className={`${TH} text-right`}>{tr("crmView.offene_deals")}</th><th className={`${TH} text-right`}>{tr("crmPlus.gewonnen")}</th><th className={TH}>Tags</th></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id} onClick={() => onOpen(c)} className="border-b border-[var(--separator)] last:border-0 hover:bg-bg-hover cursor-pointer transition-colors" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onOpen(c)}>
                <td className={TD}><div className="flex items-center gap-2.5"><InitialsAvatar name={c.name} size={30} square /><div className="min-w-0"><div className="font-medium text-fg-strong truncate">{c.name}</div>{(c.industry || c.website) && <div className="text-[12px] text-fg-muted truncate">{c.industry || c.website}</div>}</div></div></td>
                <td className={`${TD} text-fg`}>{c.city || <span className="text-fg-muted">–</span>}</td>
                <td className={`${TD} tabular-nums`}>{c.contact_count}</td>
                <td className={`${TD} text-right tabular-nums`}>{c.open_deals ? <span className="text-fg-strong font-medium">{eur0(c.open_cents)}</span> : <span className="text-fg-muted">–</span>}{c.open_deals > 0 && <span className="text-[11.5px] text-fg-muted ml-1">({c.open_deals})</span>}</td>
                <td className={`${TD} text-right tabular-nums`}>{c.won_cents ? <span className="text-ok font-medium">{eur0(c.won_cents)}</span> : <span className="text-fg-muted">–</span>}</td>
                <td className={TD}><TagChips tags={c.tags} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
      <div className="text-[12px] text-fg-muted mt-2">{list.length} {list.length === 1 ? tr("crmDetail.firma") : tr("crmView.firmen")}</div>
    </TableShell>
  );
}
