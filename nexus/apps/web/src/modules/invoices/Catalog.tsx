// Produkt-/Leistungskatalog: Verwaltung (Tab) und Auswahl im Rechnungseditor.
import { t as tr, getLocale } from "../../i18n";
import { useEffect, useRef, useState } from "react";
import { Download, Package, Plus, Search, Trash2, Upload } from "lucide-react";
import { api } from "../../api";
import { Button, IconButton, Input, Modal, Select, Textarea, confirmDialog, toast } from "../../components/ui";
import { AnimatePresence, motion, springSnappy } from "../../design/motion";
import { playUi } from "../../design/sounds";
import { HubEmpty, SkelRows, rise } from "../tasks/hubkit";
import { downloadCsv, eur, useHubData } from "../crm/shared";
import { parseMoney } from "./calc";

export function CatalogTab({ guildId, canEdit }: { guildId: string; canEdit: boolean }) {
  const [q, setQ] = useState("");
  const list = useHubData<any[]>(guildId, ["invoices"], `/guilds/${guildId}/products?all=1`, []);
  const [edit, setEdit] = useState<any | null>(null);
  const [imp, setImp] = useState(false);
  const rows = list.data.filter((p) => !q.trim() || `${p.name} ${p.sku} ${p.category} ${p.description}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="p-4 md:p-5 pt-4">
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        <div className="relative w-full md:w-[260px]"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("invoicesCatalog.name_artikelnr")} className="field h-10 md:h-8 pl-9 text-[13px]" aria-label={tr("invoicesCatalog.katalog_durchsuchen")} /></div>
        <div className="flex-1" />
        <IconButton label={tr("invoicesCatalog.katalog_importieren_csv")} onClick={() => setImp(true)}><Upload size={16} /></IconButton>
        <IconButton label={tr("invoicesCatalog.katalog_exportieren_csv")} onClick={() => downloadCsv(`/guilds/${guildId}/products/export.csv`, "katalog.csv")}><Download size={16} /></IconButton>
        <Button icon={<Plus size={15} />} onClick={() => setEdit({ name: "", sku: "", description: "", unit: tr("invoicesCatalog.std"), unit_price_cents: 0, tax_rate: 19, category: "", active: true })}>{tr("invoicesCatalog.produkt")}</Button>
      </div>
      {list.loading && !list.data.length ? <SkelRows n={4} h="h-14" />
        : !list.data.length ? <HubEmpty icon={<Package size={28} />} color="#ff9f0a" title={tr("invoicesCatalog.dein_katalog_ist_leer")} text={tr("invoicesCatalog.lege_produkte_und_leistungen_mit")} actions={<Button icon={<Plus size={15} />} onClick={() => setEdit({ name: "", sku: "", description: "", unit: tr("invoicesCatalog.std"), unit_price_cents: 0, tax_rate: 19, category: "", active: true })}>{tr("invoicesCatalog.erstes_produkt_anlegen")}</Button>} />
        : <div className="surface overflow-hidden">{rows.map((p, i) => (
          <button key={p.id} onClick={() => setEdit(p)} style={rise(i).style} className={`${rise(i).className} row-interactive w-full min-h-[56px] px-3.5 py-2 flex items-center gap-3 text-left border-b border-[var(--separator)] last:border-0 ${p.active ? "" : "opacity-55"}`}>
            <span className="w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0" style={{ background: "color-mix(in oklab, #ff9f0a 16%, transparent)", color: "#ff9f0a" }}><Package size={16} /></span>
            <span className="min-w-0 flex-1"><span className="block text-[14px] font-medium text-fg-strong truncate">{p.name}</span><span className="block text-[12.5px] text-fg-muted truncate">{[p.sku, p.category, p.description].filter(Boolean).join(" · ") || "–"}</span></span>
            <span className="text-right shrink-0"><span className="block text-[14px] font-semibold tabular-nums text-fg-strong">{eur(p.unit_price_cents)}</span><span className="block text-[11.5px] text-fg-muted">{tr("invoicesCatalog.pro_unit_tax_rate_ust", { unit: p.unit, tax_rate: p.tax_rate })}</span></span>
          </button>))}</div>}
      {edit && <ProductModal guildId={guildId} p={edit} canEdit={canEdit} onClose={() => setEdit(null)} />}
      {imp && <ImportProducts guildId={guildId} onClose={() => setImp(false)} />}
    </div>
  );
}

function ProductModal({ guildId, p, canEdit, onClose }: { guildId: string; p: any; canEdit: boolean; onClose: () => void }) {
  const [f, setF] = useState({ ...p, price: (p.unit_price_cents / 100).toLocaleString(getLocale(), { minimumFractionDigits: 2 }) });
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.name.trim()) return toast(tr("crmTemplates.bitte_einen_namen_eingeben"), { kind: "error" });
    const c = parseMoney(String(f.price));
    if (c == null) return toast(tr("invoicesCatalog.preis_ist_ungueltig"), { kind: "error" });
    setBusy(true);
    try {
      const body = { name: f.name, sku: f.sku, description: f.description, unit: f.unit || tr("invoicesCatalog.stk"), unit_price_cents: c, tax_rate: Number(f.tax_rate), category: f.category, active: !!f.active };
      if (p.id) await api(`/guilds/${guildId}/products/${p.id}`, { method: "PATCH", body }); else await api(`/guilds/${guildId}/products`, { body });
      playUi("success"); toast(tr("invoicesCatalog.produkt_gespeichert"), { kind: "success" }); onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const del = async () => {
    if (!(await confirmDialog({ title: "Produkt löschen?", text: tr("invoicesCatalog.bestehende_rechnungen_bleiben_unveraendert"), confirm: tr("chatChatPanel.loeschen"), danger: true }))) return;
    try { await api(`/guilds/${guildId}/products/${p.id}`, { method: "DELETE" }); onClose(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  return (
    <Modal title={p.id ? tr("invoicesCatalog.produkt_bearbeiten") : tr("invoicesCatalog.neues_produkt")} icon={<Package size={18} />} size="md" onClose={onClose}
      footer={<>{p.id && <Button kind="ghost" icon={<Trash2 size={14} />} onClick={del}>{tr("chatChatPanel.loeschen")}</Button>}<div className="flex-1" /><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button loading={busy} onClick={save} disabled={!canEdit && false}>{tr("chatMessageItem.speichern")}</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="grid grid-cols-2 gap-x-3">
        <div className="col-span-2"><Input label={tr("invoicesCatalog.bezeichnung")} value={f.name} onChange={set("name")} autoFocus placeholder={tr("invoicesCatalog.z_b_webdesign_stundensatz")} /></div>
        <Input label={tr("invoicesCatalog.artikelnummer")} value={f.sku} onChange={set("sku")} hint="optional" />
        <Input label={tr("invoicesCatalog.kategorie")} value={f.category} onChange={set("category")} hint="optional" />
        <Input label={tr("invoicesCatalog.preis_netto")} value={f.price} onChange={set("price")} inputMode="decimal" />
        <Input label={tr("invoicesCatalog.einheit")} value={f.unit} onChange={set("unit")} list="nx-units-cat" placeholder={tr("invoicesCatalog.std_stk_pauschal")} />
        <Select label={tr("invoicesCatalog.ust_satz")} value={f.tax_rate} onChange={set("tax_rate")}><option value={19}>19 %</option><option value={7}>7 %</option><option value={0}>0 %</option></Select>
        <Select label="Status" value={f.active ? "1" : "0"} onChange={(e: any) => setF({ ...f, active: e.target.value === "1" })}><option value="1">{tr("userSettings.aktiv")}</option><option value="0">{tr("invoicesCatalog.archiviert_nicht_auswaehlbar")}</option></Select>
        <div className="col-span-2"><Textarea label={tr("invoicesCatalog.beschreibung_erscheint_auf_dem_beleg")} rows={2} value={f.description} onChange={set("description")} /></div>
        <datalist id="nx-units-cat">{["Stk.", "Std.", "Tag", "Pauschal", "Monat", "km", "m²"].map((u) => <option key={u} value={u} />)}</datalist>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

function ImportProducts({ guildId, onClose }: { guildId: string; onClose: () => void }) {
  const [csv, setCsv] = useState(""), [name, setName] = useState(""), [prev, setPrev] = useState<any>(null), [busy, setBusy] = useState(false);
  const load = async (file: File) => { const t = await file.text(); setCsv(t); setName(file.name); try { setPrev(await api(`/guilds/${guildId}/products/import`, { body: { csv: t, dry_run: true } })); } catch (e: any) { setPrev(null); toast(e.message, { kind: "error" }); } };
  const run = async () => { setBusy(true); try { const r = await api(`/guilds/${guildId}/products/import`, { body: { csv } }); toast(`${r.created} Produkte importiert`, { kind: "success" }); onClose(); } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); } };
  return (
    <Modal title={tr("invoicesCatalog.katalog_importieren")} subtitle={tr("invoicesCatalog.csv_mit_spalten_name_preis")} icon={<Upload size={18} />} size="md" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button disabled={!prev?.total} loading={busy} onClick={run}>{prev?.total ? `${prev.total} importieren` : tr("calendarFeedDialog.importieren")}</Button></>}>
      <label className="surface flex flex-col items-center gap-1.5 py-7 cursor-pointer hover:bg-bg-hover border border-dashed border-[var(--separator)]"><Upload size={20} className="text-brand" /><span className="text-[14px] font-medium text-fg-strong">{name || tr("crmForms.csv_datei_auswaehlen")}</span>
        <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} /></label>
      {prev && <div className="surface mt-3 overflow-hidden"><table className="w-full text-[12.5px]"><tbody>{prev.preview.map((r: any, i: number) => <tr key={i} className="border-t first:border-0 border-[var(--separator)]"><td className="px-3 py-1.5 text-fg-strong">{r.name}</td><td className="px-3 py-1.5 text-right tabular-nums">{eur(r.unit_price_cents)}</td><td className="px-3 py-1.5 text-fg-muted">{r.unit} · {r.tax_rate} %</td></tr>)}</tbody></table></div>}
    </Modal>
  );
}

/** Popover im Rechnungseditor: Produkt suchen und in die Position übernehmen. */
export function ProductPicker({ guildId, onPick }: { guildId: string; onPick: (p: any) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [res, setRes] = useState<any[] | null>(null);
  const [hi, setHi] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => api<any[]>(`/guilds/${guildId}/products?q=${encodeURIComponent(q)}`).then((r) => { setRes(r); setHi(0); }).catch(() => setRes([])), 100);
    return () => clearTimeout(t);
  }, [open, q]);
  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 30); }, [open]);
  const pick = (p: any) => { onPick(p); setOpen(false); setQ(""); playUi("tap"); };
  return (
    <span className="relative inline-block">
      <button type="button" onClick={() => setOpen(!open)} className="press inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11.5px] border border-[var(--separator)] text-fg-muted hover:text-fg-strong hover:bg-bg-hover" aria-label={tr("invoicesCatalog.aus_katalog_waehlen")} title={tr("invoicesCatalog.aus_produktkatalog_waehlen")}><Package size={12} />{tr("invoicesCatalog.katalog")}</button>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
            <motion.div className="absolute z-40 left-0 top-full mt-1 w-[300px] max-w-[80vw] glass-strong rounded-xl p-1.5" initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={springSnappy} role="listbox" aria-label={tr("invoicesCatalog.produkte")}>
              <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("invoicesCatalog.produkt_suchen_2")} className="field h-8 text-[13px] mb-1" aria-label={tr("invoicesCatalog.produkt_suchen")}
                onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min((res?.length ?? 1) - 1, h + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); } else if (e.key === "Enter" && res?.[hi]) { e.preventDefault(); pick(res[hi]); } else if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } }} />
              <div className="max-h-[240px] overflow-y-auto">
                {res && !res.length && <div className="text-[12.5px] text-fg-muted px-2.5 py-3 text-center">{q ? tr("chatChatDialogs.nichts_gefunden") : tr("invoicesCatalog.katalog_ist_leer_unter_katalog")}</div>}
                {res?.map((p, i) => (
                  <button key={p.id} type="button" role="option" aria-selected={i === hi} onMouseEnter={() => setHi(i)} onClick={() => pick(p)} className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left ${i === hi ? "bg-bg-hover" : ""}`}>
                    <span className="min-w-0 flex-1"><span className="block text-[13px] text-fg-strong truncate">{p.name}</span><span className="block text-[11.5px] text-fg-muted truncate">{[p.sku, `${p.unit} · ${p.tax_rate} %`].filter(Boolean).join(" · ")}</span></span>
                    <span className="text-[12.5px] tabular-nums text-fg-strong">{eur(p.unit_price_cents)}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </span>
  );
}
