// Auswertung: Umsatzsteuer je Zeitraum, DATEV-Buchungsstapel, CSV-Export. Alles „Export-Hilfe“, keine Steuerberatung.
import { t, getLocale } from "../../i18n";
import { useEffect, useState } from "react";
import { BarChart3, Download, FileSpreadsheet, Info } from "lucide-react";
import { api } from "../../api";
import { Badge, Button, Input, Segmented, Switch, toast } from "../../components/ui";
import { SkelRows } from "../tasks/hubkit";
import { downloadCsv, eur, todayIso } from "../crm/shared";

const pad = (n: number) => String(n).padStart(2, "0");
function period(kind: string, year: number, n: number): [string, string] {
  if (kind === "month") { const last = new Date(Date.UTC(year, n, 0)).getUTCDate(); return [`${year}-${pad(n)}-01`, `${year}-${pad(n)}-${pad(last)}`]; }
  if (kind === "quarter") { const m1 = (n - 1) * 3 + 1, m3 = m1 + 2; return [`${year}-${pad(m1)}-01`, `${year}-${pad(m3)}-${pad(new Date(Date.UTC(year, m3, 0)).getUTCDate())}`]; }
  return [`${year}-01-01`, `${year}-12-31`];
}

export function ReportsTab({ guildId }: { guildId: string }) {
  const now = new Date();
  const [kind, setKind] = useState("quarter");
  const [year, setYear] = useState(now.getFullYear());
  const [n, setN] = useState(Math.floor(now.getMonth() / 3) + 1);
  const [custom, setCustom] = useState<[string, string]>([todayIso().slice(0, 8) + "01", todayIso()]);
  const [pay, setPay] = useState(false);
  const [vat, setVat] = useState<any>(null);
  const [datev, setDatev] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [from, to] = kind === "custom" ? custom : period(kind, year, n);
  useEffect(() => {
    if (!/^\d{4}-\d\d-\d\d$/.test(from) || !/^\d{4}-\d\d-\d\d$/.test(to) || from > to) return;
    let dead = false; setLoading(true);
    Promise.all([api(`/guilds/${guildId}/reports/vat?from=${from}&to=${to}`), api(`/guilds/${guildId}/reports/datev?from=${from}&to=${to}${pay ? "&payments=1" : ""}`)])
      .then(([v, d]) => { if (!dead) { setVat(v); setDatev(d); } }).catch((e) => toast(e.message, { kind: "error" })).finally(() => !dead && setLoading(false));
    return () => { dead = true; };
  }, [guildId, from, to, pay]);
  const q = `from=${from}&to=${to}`;
  const dl = (path: string, name: string) => downloadCsv(`/guilds/${guildId}/${path}`, name).catch((e: any) => toast(e.message, { kind: "error" }));
  return (
    <div className="p-4 md:p-5 pt-4 space-y-4 max-w-[980px]">
      <div className="surface p-3.5 flex items-start gap-3" style={{ background: "color-mix(in oklab, var(--warn) 8%, var(--glass))" }}>
        <Info size={16} className="text-warn mt-0.5 shrink-0" />
        <div className="text-[12.5px] text-fg-muted"><b className="text-fg-strong">{t("invoicesReports.export_hilfe_keine_steuerberatung")}</b> Die Auswertungen sind eine Orientierung (Soll-Versteuerung nach Rechnungsdatum, ohne Vorsteuer) und wurden nicht gegen offizielle Prüfprogramme getestet. Bitte mit Steuerberater·in abstimmen.</div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Segmented size="sm" value={kind} onChange={setKind} options={[{ value: "month", label: t("calendarView.monat") }, { value: "quarter", label: t("invoicesReports.quartal") }, { value: "year", label: t("invoicesReports.jahr") }, { value: "custom", label: t("invoicesReports.frei") }]} />
        {kind !== "custom" && <div className="w-24"><Input label={t("invoicesReports.jahr")} type="number" value={year} onChange={(e) => setYear(Number(e.target.value) || now.getFullYear())} /></div>}
        {kind === "month" && <div className="w-36"><label className="block"><span className="text-[12.5px] text-fg-muted">{t("calendarView.monat")}</span><select className="field h-9 mt-1" value={n} onChange={(e) => setN(Number(e.target.value))}>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Date(2000, i, 1).toLocaleDateString(getLocale(), { month: "long" })}</option>)}</select></label></div>}
        {kind === "quarter" && <div className="w-28"><label className="block"><span className="text-[12.5px] text-fg-muted">{t("invoicesReports.quartal")}</span><select className="field h-9 mt-1" value={n} onChange={(e) => setN(Number(e.target.value))}>{[1, 2, 3, 4].map((x) => <option key={x} value={x}>Q{x}</option>)}</select></label></div>}
        {kind === "custom" && <><Input label={t("calendarTimeExtras.von")} type="date" value={custom[0]} onChange={(e) => setCustom([e.target.value, custom[1]])} /><Input label={t("calendarTimeExtras.bis")} type="date" value={custom[1]} onChange={(e) => setCustom([custom[0], e.target.value])} /></>}
        <div className="text-[12.5px] text-fg-muted pb-2">{from.split("-").reverse().join(".")} – {to.split("-").reverse().join(".")}</div>
      </div>

      <section className="surface p-4">
        <div className="flex items-center gap-2 mb-3"><BarChart3 size={16} className="text-fg-muted" /><div className="section-label">{t("invoicesReports.umsatzsteuer_auswertung")}</div><div className="flex-1" /><Button size="sm" kind="secondary" icon={<Download size={14} />} onClick={() => dl(`reports/vat.csv?${q}`, `umsatzsteuer_${from}_${to}.csv`)}>CSV</Button></div>
        {loading && !vat ? <SkelRows n={3} h="h-8" /> : vat && (
          <div className="overflow-x-auto"><table className="w-full text-[13px]">
            <thead><tr className="text-left text-fg-muted text-[12px]"><th className="py-1.5 font-medium">{t("calendarPlusDialogs.art")}</th><th className="font-medium">{t("invoicesReports.kz")}</th><th className="text-right font-medium">{t("invoicesReports.netto")}</th><th className="text-right font-medium">{t("invoicesReports.ust")}</th><th className="text-right font-medium">{t("invoicesReports.belege")}</th></tr></thead>
            <tbody>{vat.rows.length ? vat.rows.map((r: any, i: number) => <tr key={i} className="border-t border-[var(--separator)]"><td className="py-2 text-fg-strong">{r.label}</td><td className="text-fg-muted">{r.kz}</td><td className="text-right tabular-nums">{eur(r.net_cents)}</td><td className="text-right tabular-nums">{eur(r.tax_cents)}</td><td className="text-right tabular-nums text-fg-muted">{r.count}</td></tr>)
              : <tr><td colSpan={5} className="py-4 text-fg-muted">{t("invoicesReports.keine_finalisierten_rechnungen_oder_gutschriften")}</td></tr>}</tbody>
            <tfoot><tr className="border-t border-[var(--separator)] font-semibold text-fg-strong"><td className="py-2" colSpan={2}>{t("calendarTimeExtras.summe")}</td><td className="text-right tabular-nums">{eur(vat.net_cents)}</td><td className="text-right tabular-nums">{eur(vat.tax_cents)}</td><td className="text-right tabular-nums">{vat.doc_count}</td></tr></tfoot>
          </table></div>)}
        {vat && <p className="text-[11.5px] text-fg-muted mt-2">{t("invoicesReports.hint_kennzahlen_nur_zur_orientierung", { hint: vat.hint })}</p>}
      </section>

      <section className="surface p-4">
        <div className="flex items-center gap-2 mb-3 flex-wrap"><FileSpreadsheet size={16} className="text-fg-muted" /><div className="section-label">{t("invoicesReports.datev_buchungsstapel")}</div><Badge tone="warn">{t("invoicesReports.export_hilfe")}</Badge><div className="flex-1" />
          <Switch checked={pay} onChange={setPay} label={t("invoicesReports.zahlungseingaenge_mitexportieren")} />
          <Button size="sm" icon={<Download size={14} />} disabled={!datev?.count} onClick={() => dl(`reports/datev.csv?${q}${pay ? "&payments=1" : ""}`, datev?.filename ?? "datev.csv")}>{t("invoicesReports.csv_herunterladen")}</Button></div>
        {loading && !datev ? <SkelRows n={2} h="h-8" /> : datev && <>
          <div className="text-[13px] text-fg-muted mb-2"><b className="text-fg-strong">{datev.count}</b> Buchungszeilen aus {datev.doc_count} Belegen. Konten (SKR {datev.skr}), Berater- und Mandantennummer stellst du unter Einstellungen → DATEV ein.</div>
          <ul className="text-[12.5px] text-fg-muted list-disc pl-5 space-y-1">{datev.hints.map((h: string, i: number) => <li key={i}>{h}</li>)}</ul>
          {datev.preview && <pre className="surface p-3 mt-3 text-[11px] leading-snug overflow-auto max-h-[150px] text-fg-muted whitespace-pre">{datev.preview}</pre>}</>}
      </section>

      <section className="surface p-4">
        <div className="section-label mb-3">{t("invoicesReports.weitere_csv_exporte")}</div>
        <div className="flex gap-2 flex-wrap">
          <Button size="sm" kind="secondary" icon={<Download size={14} />} onClick={() => dl(`documents/export.csv`, "belege.csv")}>{t("invoicesReports.alle_belege")}</Button>
          <Button size="sm" kind="secondary" icon={<Download size={14} />} onClick={() => dl(`products/export.csv`, "katalog.csv")}>{t("invoicesCatalog.katalog")}</Button>
        </div>
      </section>
    </div>
  );
}
