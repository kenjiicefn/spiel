// Modul „Angebote & Rechnungen“.
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, FilePlus2, FileText, Receipt, Search, Plus, Settings as Cog, ClipboardCheck } from "lucide-react";
import { api } from "../../api";
import { useStore, can, P } from "../../store";
import { Badge, Button, Segmented, Skeleton, Tabs, toast, Stat, StatGrid, useIsMobile } from "../../components/ui";
import { HubEmpty, SkelRows, CountUp, rise } from "../tasks/hubkit";
import { playUi } from "../../design/sounds";
import { ModuleHeader, PREFILL_KEY, eur, eur0, fmtDate, useHubData, InitialsAvatar } from "../crm/shared";
import { Workspace, statusOf } from "./Workspace";
import { Settings } from "./Settings";
import { DunningTab } from "./Dunning";
import { RecurringTab } from "./Recurring";
import { CatalogTab } from "./Catalog";
import { ReportsTab } from "./Reports";

type Tab = "invoice" | "quote" | "dunning" | "recurring" | "catalog" | "reports" | "settings";
const FILTERS: Record<string, { value: string; label: string }[]> = {
  invoice: [{ value: "all", label: "Alle" }, { value: "open", label: "Offen" }, { value: "overdue", label: "Überfällig" }, { value: "paid", label: "Bezahlt" }, { value: "draft", label: "Entwürfe" }],
  quote: [{ value: "all", label: "Alle" }, { value: "draft", label: "Entwürfe" }, { value: "sent", label: "Versendet" }, { value: "accepted", label: "Angenommen" }, { value: "declined", label: "Abgelehnt" }],
  credit: [],
};

export default function View({ guild }: { guild: any }) {
  const gid = guild.id as string;
  const [tab, setTab] = useState<Tab>(() => (localStorage.getItem("nexus.invoices.tab") as Tab) || "invoice");
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const docs = useHubData<any[]>(gid, ["invoices"], `/guilds/${gid}/documents`, []);
  const summary = useHubData<any>(gid, ["invoices"], `/guilds/${gid}/invoices/summary`, null);
  const profile = useHubData<any>(gid, ["invoices"], `/guilds/${gid}/invoices/profile`, null);
  const canAdmin = can(guild.permissions, P.MANAGE_GUILD);
  const canWrite = can(guild.permissions, P.MANAGE_DATA);

  useEffect(() => { localStorage.setItem("nexus.invoices.tab", tab); setFilter("all"); }, [tab]);

  const create = async (kind: "quote" | "invoice" | "order_confirmation", extra: any = {}) => {
    try { const d = await api(`/guilds/${gid}/documents`, { body: { kind, items: [{ title: "", quantity: 1, unit: "Std.", unit_price_cents: 0, tax_rate: 19 }], ...extra } }); setOpenId(d.id); docs.reload(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  // Übergabe aus dem CRM
  useEffect(() => {
    const raw = sessionStorage.getItem(PREFILL_KEY);
    const openDoc = sessionStorage.getItem("nexus.invoices.open");
    if (openDoc) { sessionStorage.removeItem("nexus.invoices.open"); setOpenId(openDoc); return; }
    if (!raw) return;
    sessionStorage.removeItem(PREFILL_KEY);
    try { const p = JSON.parse(raw); setTab(p.kind === "quote" ? "quote" : "invoice"); create(p.kind, { company_id: p.company_id ?? null, contact_id: p.contact_id ?? null, deal_id: p.deal_id ?? null, ...(p.subject ? { subject: p.subject } : {}) }); } catch { /* */ }
  }, []);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return docs.data.filter((d) => {
      if (tab === "invoice" ? ["quote", "order_confirmation"].includes(d.kind) : !["quote", "order_confirmation"].includes(d.kind)) return false;
      if (filter === "open" && !["sent", "overdue"].includes(d.status)) return false;
      if (filter !== "all" && filter !== "open" && d.status !== filter) return false;
      if (s && !`${d.number ?? ""} ${d.subject} ${d.recipient?.company ?? ""} ${d.recipient?.name ?? ""} ${d.recipient?.contact ?? ""}`.toLowerCase().includes(s)) return false;
      return true;
    });
  }, [docs.data, tab, filter, q]);

  const counts = useMemo(() => ({ invoice: docs.data.filter((d) => !["quote", "order_confirmation"].includes(d.kind)).length, quote: docs.data.filter((d) => ["quote", "order_confirmation"].includes(d.kind)).length, overdue: docs.data.filter((d) => d.kind === "invoice" && d.status === "overdue").length }), [docs.data]);
  const openQuotes = docs.data.filter((d) => d.kind === "quote" && d.status === "sent");

  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0">
      <ModuleHeader icon={<Receipt size={17} />} color="#ff9f0a" title="Angebote & Rechnungen">
        <Button kind="ghost" icon={<ClipboardCheck size={15} />} onClick={() => create("order_confirmation")} aria-label="Auftragsbestätigung erstellen" title="Auftragsbestätigung erstellen"><span className="max-lg:hidden">Auftragsbestätigung</span></Button>
        <Button kind="secondary" icon={<FilePlus2 size={15} />} onClick={() => create("quote")} aria-label="Angebot erstellen" title="Angebot erstellen"><span className="max-md:hidden">Angebot erstellen</span></Button>
        <Button icon={<Plus size={15} />} onClick={() => create("invoice")} aria-label="Rechnung erstellen" title="Rechnung erstellen"><span className="max-md:hidden">Rechnung erstellen</span></Button>
      </ModuleHeader>

      <div className="flex-1 overflow-y-auto">
        <div className="px-4 md:px-5 pt-4">
          <StatGrid min={170}>
            <div {...rise(0)}><Kpi className="h-full" icon={Clock} color="#0a84ff" label="Offen" cents={summary.data?.outstandingCents} sub={((n) => `${n} ${n === 1 ? "Rechnung" : "Rechnungen"}`)(docs.data.filter((d) => d.kind === "invoice" && ["sent", "overdue"].includes(d.status)).length)} /></div>
            <div {...rise(1)}><Kpi className="h-full" icon={AlertTriangle} color="#ff453a" label="Überfällig" cents={summary.data?.overdueCents} sub={summary.data ? `${summary.data.overdueCount} ${summary.data.overdueCount === 1 ? "Rechnung" : "Rechnungen"}` : ""} danger={summary.data?.overdueCount > 0} /></div>
            <div {...rise(2)}><Kpi className="h-full" icon={CheckCircle2} color="#30d158" label="Bezahlt diesen Monat" cents={summary.data?.revenueThisMonthCents} sub={summary.data ? trend(summary.data.revenueThisMonthCents, summary.data.revenueLastMonthCents) : ""} /></div>
            <div {...rise(3)} className={`${rise(3).className} surface spotlight px-4 py-3 flex flex-col min-w-0`}>
              <div className="text-[12.5px] font-medium text-fg-muted flex items-center gap-1.5">Umsatz · 12 Monate (netto)</div>
              <Spark monthly={summary.data?.monthly} />
            </div>
          </StatGrid>
        </div>

        <div className="px-4 md:px-5 mt-4 flex items-end gap-3 max-w-full overflow-x-auto [scrollbar-width:none]">
          <Tabs value={tab} onChange={setTab} tabs={[{ value: "invoice", label: "Rechnungen", count: counts.invoice }, { value: "quote", label: "Angebote & AB", count: counts.quote }, { value: "dunning", label: "Mahnwesen", count: counts.overdue || undefined }, { value: "recurring", label: "Wiederkehrend" }, { value: "catalog", label: "Katalog" }, { value: "reports", label: "Auswertung" }, { value: "settings", label: "Einstellungen" }]} />
        </div>

        {tab === "settings" ? (
          <div className="p-4 md:p-5"><Settings guildId={gid} profile={profile.data} canEdit={canAdmin} onSaved={profile.setData} /></div>
        ) : tab === "dunning" ? <DunningTab guildId={gid} canWrite={canWrite} onOpenDoc={setOpenId} onChanged={() => { docs.reload(); summary.reload(); }} />
        : tab === "recurring" ? <RecurringTab guildId={gid} canWrite={canWrite} onOpenDoc={setOpenId} />
        : tab === "catalog" ? <CatalogTab guildId={gid} canEdit={canWrite} />
        : tab === "reports" ? <ReportsTab guildId={gid} />
        : (
          <div className="p-4 md:p-5 pt-4">
            {profile.data && profile.data.configured === false && !docs.loading && (
              <div className="surface p-3.5 mb-4 flex items-center gap-3" style={{ background: "color-mix(in oklab, var(--warn) 9%, var(--glass))" }}>
                <Cog size={17} className="text-warn shrink-0" />
                <div className="text-[13.5px] flex-1"><span className="font-medium text-fg-strong">Firmenprofil fehlt noch.</span> <span className="text-fg-muted">Adresse, Steuernummer und Bankverbindung erscheinen auf jedem Dokument.</span></div>
                <Button size="sm" kind="secondary" onClick={() => setTab("settings")}>Jetzt einrichten</Button>
              </div>
            )}
            {tab === "quote" && openQuotes.length > 0 && filter === "all" && <div className="text-[12.5px] text-fg-muted mb-2">{openQuotes.length} offene {openQuotes.length === 1 ? "Angebot" : "Angebote"} über {eur0(openQuotes.reduce((a, d) => a + d.gross_cents, 0))}</div>}
            <div className="flex items-center gap-3 mb-3 flex-wrap">
              <div className="max-w-full overflow-x-auto [scrollbar-width:none]"><Segmented size="sm" value={filter} onChange={setFilter} options={FILTERS[tab]} /></div>
              <div className="flex-1 max-md:hidden" />
              <div className="relative w-full md:w-[260px]">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nummer, Kunde, Betreff …" className="field h-10 md:h-8 pl-9 text-[13px]" aria-label="Dokumente suchen" />
              </div>
            </div>
            {docs.loading && !docs.data.length ? <SkelRows n={5} h="h-14" />
              : !list.length ? (q || filter !== "all"
                ? <HubEmpty compact icon={<Search size={26} />} color="#ff9f0a" title="Nichts gefunden" text="Passe Filter oder Suche an." />
                : <HubEmpty icon={<FileText size={28} />} color="#ff9f0a" title={tab === "quote" ? "Noch keine Angebote" : "Noch keine Rechnungen"}
                    text={tab === "quote" ? "Schreib dein erstes Angebot – mit einem Klick wird später daraus eine Rechnung." : "Erstelle deine erste Rechnung. Nummern werden fortlaufend und lückenlos vergeben."}
                    actions={<Button icon={<Plus size={15} />} onClick={() => create(tab === "quote" ? "quote" : "invoice")}>{tab === "quote" ? "Angebot erstellen" : "Rechnung erstellen"}</Button>} />)
              : <DocTable rows={list} onOpen={(d) => setOpenId(d.id)} />}
            <p className="text-[11.5px] text-fg-muted mt-4">Hinweis: Pflichtangaben je nach Fall prüfen; kein Ersatz für Steuerberatung.</p>
          </div>
        )}
      </div>
      {openId && profile.data && <Workspace key={openId} guildId={gid} docId={openId} profile={profile.data} onClose={() => { setOpenId(null); docs.reload(); summary.reload(); }} onOpenDoc={(id) => setOpenId(id)} />}
    </div>
  );
}

function trend(cur: number, prev: number) {
  if (!prev) return cur ? "erster Umsatz" : "noch nichts";
  const p = Math.round(((cur - prev) / prev) * 100);
  return `${p >= 0 ? "+" : ""}${p} % ggü. Vormonat`;
}

function Kpi({ icon, color, label, cents, sub, danger, className = "" }: { icon: any; color: string; label: string; cents: number | null | undefined; sub: string; danger?: boolean; className?: string }) {
  return (
    <Stat className={className} icon={icon} color={color} label={label} loading={cents == null}
      value={cents != null && <span className={danger ? "text-danger" : ""}><CountUp value={cents} format={(n) => eur(n)} /></span>} hint={sub} />
  );
}

function Spark({ monthly }: { monthly?: { month: string; cents: number }[] }) {
  if (!monthly) return <Skeleton className="h-12 w-full mt-2" />;
  const max = Math.max(1, ...monthly.map((m) => m.cents));
  return (
    <div className="flex items-end gap-[3px] h-12 mt-2 flex-1">
      {monthly.map((m, i) => (
        <div key={m.month} className="flex-1 rounded-[3px] transition-all relative group hover:brightness-125" title={`${new Date(m.month + "-15").toLocaleDateString("de-DE", { month: "long", year: "numeric" })}: ${eur(m.cents)}`}
          style={{ height: `${Math.max(6, (m.cents / max) * 100)}%`, background: i === monthly.length - 1 ? "var(--ok)" : m.cents ? "color-mix(in oklab, var(--ok) 45%, transparent)" : "var(--bg-3)" }} />
      ))}
    </div>
  );
}

function DocTable({ rows, onOpen }: { rows: any[]; onOpen: (d: any) => void }) {
  const mobile = useIsMobile();
  if (mobile) return (
    <div className="surface overflow-hidden">
      {rows.map((d, i) => {
        const st = statusOf(d);
        const who = d.recipient?.company || d.recipient?.name || d.recipient?.contact || "–";
        return (
          <button key={d.id} onClick={() => { playUi("tap"); onOpen(d); }} style={rise(i).style} className={`${rise(i).className} row-interactive w-full min-h-[64px] px-3.5 py-2.5 flex items-center gap-3 text-left border-b border-[var(--separator)] last:border-0`}>
            <InitialsAvatar name={who} size={36} square={!!d.recipient?.company} />
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-medium text-fg-strong truncate">{who}</div>
              <div className="text-[12.5px] text-fg-muted truncate"><span className={d.number ? "tabular-nums" : "italic"}>{d.number ?? "Entwurf"}</span> · {d.subject}</div>
            </div>
            <div className="text-right shrink-0">
              <div className={`text-[14px] font-semibold tabular-nums ${d.gross_cents < 0 ? "text-danger" : "text-fg-strong"}`}>{eur(d.gross_cents)}</div>
              <div className="mt-0.5"><Badge tone={st.tone}>{st.label}</Badge></div>
            </div>
          </button>
        );
      })}
    </div>
  );
  const TH = "px-3 py-2.5 text-left text-[12px] font-medium text-fg-muted whitespace-nowrap";
  const TD = "px-3 py-2.5 text-[13.5px]";
  return (
    <div className="surface overflow-hidden">
      <table className="w-full">
        <thead><tr className="border-b border-[var(--separator)]"><th className={TH}>Nummer</th><th className={TH}>Kunde</th><th className={TH}>Betreff</th><th className={TH}>Datum</th><th className={TH}>Fällig</th><th className={`${TH} text-right`}>Betrag</th><th className={TH}>Status</th></tr></thead>
        <tbody>
          {rows.map((d) => {
            const st = statusOf(d);
            const who = d.recipient?.company || d.recipient?.name || d.recipient?.contact || "–";
            return (
              <tr key={d.id} onClick={() => { playUi("tap"); onOpen(d); }} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onOpen(d)} className="border-b border-[var(--separator)] last:border-0 hover:bg-bg-hover cursor-pointer transition-colors">
                <td className={`${TD} font-medium tabular-nums whitespace-nowrap ${d.number ? "text-fg-strong" : "text-fg-muted italic"}`}>{d.number ?? "Entwurf"}{d.kind === "credit_note" && <span className="ml-1.5 text-[11px] text-fg-muted not-italic">{/^Storno/i.test(d.subject ?? "") ? "Storno" : "Gutschrift"}</span>}{d.kind === "order_confirmation" && <span className="ml-1.5 text-[11px] text-fg-muted not-italic">AB</span>}</td>
                <td className={TD}><div className="flex items-center gap-2"><InitialsAvatar name={who} size={24} square={!!d.recipient?.company} /><span className="text-fg-strong truncate max-w-[180px]">{who}</span></div></td>
                <td className={`${TD} text-fg-muted truncate max-w-[200px]`}>{d.subject}</td>
                <td className={`${TD} tabular-nums text-fg whitespace-nowrap`}>{fmtDate(d.issue_date) || "–"}</td>
                <td className={`${TD} tabular-nums whitespace-nowrap ${d.status === "overdue" ? "text-danger font-medium" : "text-fg-muted"}`}>{d.kind === "credit_note" ? "–" : fmtDate(d.due_date) || "–"}</td>
                <td className={`${TD} text-right tabular-nums font-semibold whitespace-nowrap ${d.gross_cents < 0 ? "text-danger" : "text-fg-strong"}`}>{eur(d.gross_cents)}</td>
                <td className={TD}><Badge tone={st.tone}><span className="w-1.5 h-1.5 rounded-full" style={{ background: "currentColor" }} />{st.label}</Badge></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
