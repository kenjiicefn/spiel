// Firmenprofil für Angebote & Rechnungen – mit Live-Vorschau.
import { useEffect, useState } from "react";
import { ImagePlus, Save, Trash2 } from "lucide-react";
import { api, fileUrl } from "../../api";
import { uploadFile } from "../../upload";
import { Button, Input, Textarea, Toggle, toast } from "../../components/ui";
import { ScaledPaper } from "./Paper";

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
