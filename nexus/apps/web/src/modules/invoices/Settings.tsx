// Firmenprofil für Angebote & Rechnungen – mit Live-Vorschau.
import { useEffect, useState } from "react";
import { ImagePlus, Save, Trash2 } from "lucide-react";
import { api, fileUrl } from "../../api";
import { uploadFile } from "../../upload";
import { Button, Input, Select, Textarea, Toggle, toast } from "../../components/ui";
import { eur } from "../crm/shared";
import { ScaledPaper } from "./Paper";

const DEF_DUNNING = [
  { level: 1, name: "Zahlungserinnerung", after_days: 1, fee_cents: 0, deadline_days: 7 },
  { level: 2, name: "1. Mahnung", after_days: 15, fee_cents: 500, deadline_days: 7 },
  { level: 3, name: "2. Mahnung", after_days: 29, fee_cents: 1000, deadline_days: 5 },
];
const DATEV_FIELDS: [string, string][] = [["berater", "Beraternummer"], ["mandant", "Mandantennummer"], ["debitor_default", "Sammeldebitor"], ["bank", "Bankkonto"], ["erloes19", "Erlöse 19 %"], ["erloes7", "Erlöse 7 %"], ["erloes0", "Erlöse 0 %"], ["erloes_eu", "EU-Lieferung"], ["erloes_export", "Ausfuhr"], ["erloes_rc", "Reverse-Charge"], ["erloes_small", "Kleinunternehmer"]];

function NumberingBox({ guildId, canEdit, refreshKey }: { guildId: string; canEdit: boolean; refreshKey: string }) {
  const [n, setN] = useState<any>(null);
  const [next, setNext] = useState<Record<string, string>>({});
  const load = () => api(`/guilds/${guildId}/invoices/numbering`).then(setN).catch(() => {});
  useEffect(() => { load(); }, [guildId, refreshKey]);
  if (!n) return null;
  const apply = async (kind: string) => {
    const v = Number(next[kind]); if (!v) return;
    try { setN(await api(`/guilds/${guildId}/invoices/numbering`, { method: "PUT", body: { kind, next: v } })); setNext({ ...next, [kind]: "" }); toast("Nächste Nummer gesetzt", { kind: "success" }); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const rows = [...n.kinds.map((k: any) => ({ kind: k.kind, label: k.label, preview: k.next_number, last: k.last })), { kind: "customer", label: "Kundennummern", preview: n.customer.next, last: n.customer.last }];
  return (
    <div className="col-span-2 mt-1">
      <div className="text-[12.5px] text-fg-muted mb-1.5">Nächste Nummern (gespeicherte Präfixe). Aus Gründen der Lückenlosigkeit kann die Zählung nur erhöht werden.</div>
      <div className="space-y-1.5">{rows.map((r: any) => (
        <div key={r.kind} className="flex items-center gap-2 text-[13px]"><span className="w-44 text-fg-muted truncate">{r.label}</span><span className="tabular-nums text-fg-strong w-32">{r.preview}</span>
          {canEdit && <><input className="field h-8 w-24 text-right tabular-nums" aria-label={`Nächste Nummer ${r.label}`} inputMode="numeric" placeholder="ab …" value={next[r.kind] ?? ""} onChange={(e) => setNext({ ...next, [r.kind]: e.target.value.replace(/\D/g, "") })} /><Button size="sm" kind="secondary" disabled={!next[r.kind]} onClick={() => apply(r.kind)}>Setzen</Button></>}</div>))}</div>
    </div>
  );
}

const SAMPLE = {
  kind: "invoice", status: "sent", number: "RE-2026-0042", customer_no: "10007", subject: "Rechnung", issue_date: null, due_date: null, discount_percent: 0, paid_cents: 0,
  recipient: { company: "Musterkunde GmbH", contact: "Erika Mustermann", street: "Beispielweg 5", zip: "10115", city: "Berlin" },
  items: [
    { title: "Konzeption & Workshop", description: "Zielgruppen, Struktur, Moodboard", quantity: 1, unit: "Pauschal", unit_price_cents: 90000, tax_rate: 19, discount_percent: 0 },
    { title: "Umsetzung", quantity: 12, unit: "Std.", unit_price_cents: 8500, tax_rate: 19, discount_percent: 0 },
  ],
};

function Sec({ title, children, cols = 2 }: { title: string; children: React.ReactNode; cols?: number }) {
  return (
    <section className="surface p-4"><div className="section-label mb-3">{title}</div><div className={cols === 2 ? "grid grid-cols-2 gap-x-3" : ""}>{children}</div></section>
  );
}

export function Settings({ guildId, profile, onSaved, canEdit }: { guildId: string; profile: any; onSaved: (p: any) => void; canEdit: boolean }) {
  const [f, setF] = useState<any>(profile);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  useEffect(() => setF(profile), [profile]);
  if (!f) return null;
  const L = f.layout ?? {};
  const dl = Array.isArray(f.dunning) && f.dunning.length ? f.dunning : DEF_DUNNING;
  const dv = f.datev ?? {};
  const setL = (k: string) => (e: any) => setF({ ...f, layout: { ...L, [k]: e.target.value } });
  const setLevel = (i: number, p: any) => setF({ ...f, dunning: dl.map((x: any, j: number) => (j === i ? { ...x, ...p } : x)) });
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f, payment_days: Number(f.payment_days) || 0, quote_valid_days: Number(f.quote_valid_days) || 30 };
      for (const k of ["guild_id", "updated_at", "configured"]) delete body[k];
      const p = await api(`/guilds/${guildId}/invoices/profile`, { method: "PUT", body });
      onSaved(p); toast("Firmenprofil gespeichert", { kind: "success" });
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const upload = async (file: File) => {
    setUploading(true);
    try { const r = await uploadFile(file, { guildId }); setF({ ...f, logo_file_id: r.id }); } catch (e: any) { toast(e.message ?? "Upload fehlgeschlagen", { kind: "error" }); } finally { setUploading(false); }
  };
  return (
    <div className="flex gap-8 items-start">
      <fieldset disabled={!canEdit} className="flex-1 min-w-0 max-w-[640px] space-y-4">
        {!canEdit && <div className="text-[13px] text-fg-muted surface p-3">Nur Personen mit dem Recht „Server verwalten“ können das Firmenprofil ändern.</div>}
        <Sec title="Firma">
          <div className="col-span-2"><Input label="Firmenname" value={f.company_name} onChange={set("company_name")} /></div>
          <Input label="Inhaber·in / Geschäftsführung" value={f.owner_name} onChange={set("owner_name")} />
          <Input label="Website" value={f.website} onChange={set("website")} />
          <div className="col-span-2"><Input label="Straße und Hausnummer" value={f.street} onChange={set("street")} /></div>
          <Input label="PLZ" value={f.zip} onChange={set("zip")} />
          <Input label="Ort" value={f.city} onChange={set("city")} />
          <Input label="E-Mail" value={f.email} onChange={set("email")} />
          <Input label="Telefon" value={f.phone} onChange={set("phone")} />
          <div className="col-span-2 flex items-center gap-3 mb-1">
            <div className="w-14 h-14 rounded-xl surface flex items-center justify-center overflow-hidden shrink-0">{f.logo_file_id ? <img src={fileUrl(f.logo_file_id)} alt="Logo" className="max-w-full max-h-full object-contain" /> : <ImagePlus size={20} className="text-fg-subtle" />}</div>
            <label className="press inline-flex items-center gap-2 h-8 px-3 rounded-[10px] bg-bg-3 border border-[var(--separator)] text-[13px] font-medium text-fg-strong cursor-pointer hover:bg-bg-active">
              <ImagePlus size={14} />{uploading ? "Lädt hoch …" : f.logo_file_id ? "Logo ersetzen" : "Logo hochladen"}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            </label>
            {f.logo_file_id && <Button kind="ghost" size="sm" icon={<Trash2 size={14} />} onClick={() => setF({ ...f, logo_file_id: null })}>Entfernen</Button>}
            <div className="flex-1" />
            <label className="flex items-center gap-2 text-[13px] text-fg-muted">Akzentfarbe<input type="color" value={f.accent_color} onChange={set("accent_color")} className="w-8 h-8 rounded-lg bg-transparent cursor-pointer" /></label>
          </div>
        </Sec>
        <Sec title="Steuer">
          <Input label="Steuernummer" value={f.tax_number} onChange={set("tax_number")} placeholder="12/345/67890" />
          <Input label="USt-IdNr." value={f.vat_id} onChange={set("vat_id")} placeholder="DE123456789" />
          <div className="col-span-2"><Toggle checked={!!f.small_business} onChange={(v) => setF({ ...f, small_business: v })} label="Kleinunternehmer·in (§ 19 UStG)" description="Keine Umsatzsteuer ausweisen; Hinweis wird automatisch auf jedes Dokument gesetzt." /></div>
        </Sec>
        <Sec title="Bankverbindung">
          <div className="col-span-2"><Input label="Bank" value={f.bank_name} onChange={set("bank_name")} /></div>
          <Input label="IBAN" value={f.iban} onChange={set("iban")} placeholder="DE00 0000 0000 0000 0000 00" />
          <Input label="BIC" value={f.bic} onChange={set("bic")} />
        </Sec>
        <Sec title="Nummern & Fristen">
          <Input label="Präfix Angebote" value={f.quote_prefix} onChange={set("quote_prefix")} hint={`${f.quote_prefix}2026-0001`} />
          <Input label="Präfix Rechnungen" value={f.invoice_prefix} onChange={set("invoice_prefix")} hint={`${f.invoice_prefix}2026-0001`} />
          <Input label="Zahlungsziel (Tage)" type="number" min={0} value={f.payment_days} onChange={set("payment_days")} />
          <Input label="Angebote gültig (Tage)" type="number" min={1} value={f.quote_valid_days} onChange={set("quote_valid_days")} />
          <Input label="Präfix Stornorechnungen" value={f.credit_prefix} onChange={set("credit_prefix")} />
        </Sec>
        <Sec title="Nummernkreise">
          <Input label="Präfix Auftragsbestätigungen" value={f.confirmation_prefix ?? "AB-"} onChange={set("confirmation_prefix")} />
          <Input label="Präfix Kundennummern" value={f.customer_prefix ?? ""} onChange={set("customer_prefix")} hint="z. B. K- → K-10001" />
          <Input label="Stellen des Zählers" type="number" min={1} max={8} value={f.number_digits ?? 4} onChange={(e) => setF({ ...f, number_digits: Math.min(8, Math.max(1, Number(e.target.value) || 4)) })} />
          <div className="flex items-end pb-2"><Toggle checked={f.number_with_year !== false} onChange={(v) => setF({ ...f, number_with_year: v })} label="Jahr in der Nummer" description="Zähler startet jedes Jahr neu" /></div>
          <NumberingBox guildId={guildId} canEdit={canEdit} refreshKey={`${profile?.updated_at}`} />
        </Sec>
        <Sec title="PDF-Layout">
          <Select label="Schrift" value={L.font ?? "sans"} onChange={setL("font")}><option value="sans">Sans-Serif</option><option value="serif">Serif</option><option value="mono">Monospace</option></Select>
          <Select label="Tabellenstil" value={L.table_style ?? "lines"} onChange={setL("table_style")}><option value="lines">Linien</option><option value="zebra">Zebra</option><option value="minimal">Minimal</option></Select>
          <Select label="Logo-Position" value={L.logo_align ?? "right"} onChange={setL("logo_align")}><option value="right">Rechts</option><option value="left">Links</option></Select>
          <Select label="Seitenrand" value={L.margin ?? "normal"} onChange={setL("margin")}><option value="compact">Schmal</option><option value="normal">Normal</option><option value="wide">Breit</option></Select>
          <Input label="Logo-Höhe (mm)" type="number" min={8} max={40} value={L.logo_height ?? 16} onChange={(e) => setF({ ...f, layout: { ...L, logo_height: Number(e.target.value) || 16 } })} />
          <div className="flex items-end pb-2"><Toggle checked={L.show_bank !== false} onChange={(v) => setF({ ...f, layout: { ...L, show_bank: v } })} label="Bankdaten im Fuß" /></div>
          <div className="col-span-2"><Input label="Kopfzeile (optional)" value={L.header_text ?? ""} onChange={setL("header_text")} placeholder="z. B. Slogan oder Handelsregister" /></div>
          {[0, 1, 2].map((i) => <div key={i} className={i === 2 ? "col-span-2" : ""}><Textarea label={`Fußzeile Spalte ${i + 1}`} rows={2} value={(L.footer_columns ?? [])[i] ?? ""} onChange={(e: any) => { const c = [...(L.footer_columns ?? ["", "", ""])]; while (c.length < 3) c.push(""); c[i] = e.target.value; setF({ ...f, layout: { ...L, footer_columns: c } }); }} /></div>)}
          <p className="col-span-2 text-[11.5px] text-fg-muted">Leere Fußspalten = automatische Fußzeile aus Firmenprofil. Das PDF entsteht über den Druckdialog des Browsers („Als PDF speichern“).</p>
        </Sec>
        <Sec title="Mahnwesen" cols={1}>
          <div className="space-y-2">{dl.map((l: any, i: number) => (
            <div key={i} className="grid grid-cols-[1fr_80px_90px_80px] gap-2 items-end max-md:grid-cols-2">
              <Input label={`Stufe ${i + 1}`} value={l.name} onChange={(e) => setLevel(i, { name: e.target.value })} />
              <Input label="ab Tag" type="number" min={0} value={l.after_days} onChange={(e) => setLevel(i, { after_days: Number(e.target.value) })} />
              <Input label="Gebühr €" inputMode="decimal" defaultValue={(l.fee_cents / 100).toFixed(2).replace(".", ",")} onBlur={(e) => setLevel(i, { fee_cents: Math.round((parseFloat(e.target.value.replace(",", ".")) || 0) * 100) })} />
              <Input label="Frist (Tage)" type="number" min={1} value={l.deadline_days} onChange={(e) => setLevel(i, { deadline_days: Number(e.target.value) })} />
            </div>))}</div>
          <div className="flex gap-2 mt-2">{dl.length < 5 && <Button size="sm" kind="secondary" onClick={() => setF({ ...f, dunning: [...dl, { level: dl.length + 1, name: `${dl.length}. Mahnung`, after_days: 40, fee_cents: 1000, deadline_days: 5 }] })}>Stufe hinzufügen</Button>}{dl.length > 1 && <Button size="sm" kind="ghost" onClick={() => setF({ ...f, dunning: dl.slice(0, -1) })}>Letzte entfernen</Button>}</div>
          <div className="mt-3 max-w-[200px]"><Input label="Verzugszinsen % p. a." inputMode="decimal" defaultValue={String(f.interest_percent ?? 0).replace(".", ",")} onBlur={(e) => setF({ ...f, interest_percent: Math.max(0, parseFloat(e.target.value.replace(",", ".")) || 0) })} hint="0 = keine Zinsen" /></div>
          <p className="text-[11.5px] text-fg-muted">Tage nach Fälligkeit. Gebühren (aktuell z. B. {eur(dl[1]?.fee_cents ?? 0)}) und Zinsen müssen zulässig sein – keine Rechtsberatung. Texte stehen im CRM unter Vorlagen (dunning_1 … dunning_3).</p>
        </Sec>
        <Sec title="DATEV-Export (Export-Hilfe)">
          <Select label="Kontenrahmen" value={dv.skr ?? "03"} onChange={(e: any) => setF({ ...f, datev: { skr: e.target.value } })}><option value="03">SKR 03</option><option value="04">SKR 04</option></Select>
          <div />
          {DATEV_FIELDS.map(([k, label]) => <Input key={`${dv.skr}-${k}`} label={label} type="number" min={0} value={dv[k] ?? ""} onChange={(e) => setF({ ...f, datev: { ...dv, [k]: Number(e.target.value) } })} />)}
          <p className="col-span-2 text-[11.5px] text-fg-muted">Leere Felder = Standardwerte des Kontenrahmens. Nicht gegen DATEV geprüft – bitte mit deinem Steuerberater abstimmen.</p>
        </Sec>
        <Sec title="Standardtexte" cols={1}>
          <Textarea label="Einleitung Angebot" value={f.quote_intro} onChange={set("quote_intro")} rows={2} />
          <Textarea label="Schlusstext Angebot" value={f.quote_outro} onChange={set("quote_outro")} rows={2} />
          <Textarea label="Einleitung Rechnung" value={f.invoice_intro} onChange={set("invoice_intro")} rows={2} />
          <Textarea label="Schlusstext Rechnung" value={f.invoice_outro} onChange={set("invoice_outro")} rows={2} />
          <Textarea label="Fußzeile (z. B. Handelsregister, Geschäftsführung)" value={f.footer} onChange={set("footer")} rows={2} />
        </Sec>
        {canEdit && <div className="flex justify-end sticky bottom-0 py-3"><Button icon={<Save size={15} />} loading={busy} onClick={save}>Firmenprofil speichern</Button></div>}
      </fieldset>
      <div className="hidden xl:block sticky top-0">
        <div className="section-label mb-2">Vorschau</div>
        <ScaledPaper doc={SAMPLE} profile={f} width={400} />
      </div>
    </div>
  );
}
