// Dialoge: Kontakt, Firma, Deal anlegen/bearbeiten, Verlustgrund, CSV-Import.
import { useEffect, useState } from "react";
import { AlertTriangle, Building2, Handshake, Upload, UserPlus, XCircle } from "lucide-react";
import { api } from "../../api";
import { Button, Input, Modal, Select, Textarea, toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { parseMoney } from "../invoices/calc";
import { TagInput, useMembers, contactName, usePipelines, type Stage } from "./shared";

const useList = (gid: string, path: string) => {
  const [list, setList] = useState<any[]>([]);
  useEffect(() => { api<any[]>(`/guilds/${gid}/${path}`).then(setList).catch(() => {}); }, [gid, path]);
  return list;
};

function OwnerSelect({ guildId, value, onChange }: { guildId: string; value: string; onChange: (v: string) => void }) {
  const { members } = useMembers(guildId);
  return (
    <Select label="Verantwortlich" value={value} onChange={(e: any) => onChange(e.target.value)}>
      {members.filter((m: any) => !m.is_bot).map((m: any) => <option key={m.id} value={m.id}>{m.nick ?? m.display_name}</option>)}
    </Select>
  );
}

/** Hinweis auf mögliche Duplikate beim Anlegen (Server prüft Name/E-Mail/Telefon/USt-IdNr.). */
function useDupGuard(guildId: string, kind: "company" | "contact", editing: boolean) {
  const [dups, setDups] = useState<any[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const check = async (body: any): Promise<boolean> => {
    if (editing || confirmed) return true;
    try {
      const r = await api<any[]>(`/guilds/${guildId}/crm/duplicates/check`, { body: { kind, ...body } });
      if (r.length) { setDups(r); return false; }
    } catch { /* Prüfung ist optional */ }
    return true;
  };
  const banner = dups.length > 0 && (
    <div className="col-span-2 mb-3 rounded-xl p-3 text-[13px]" role="alert" style={{ background: "color-mix(in oklab, var(--warn) 12%, var(--glass))", boxShadow: "inset 0 0 0 1px color-mix(in oklab, var(--warn) 35%, transparent)" }}>
      <div className="flex items-center gap-2 font-medium text-fg-strong"><AlertTriangle size={15} className="text-warn" />Das gibt es vielleicht schon</div>
      <ul className="mt-1.5 space-y-0.5 text-fg-muted">{dups.map((d) => <li key={d.id}><span className="text-fg-strong">{d.name}</span> · {d.reason}{d.company_name ? ` · ${d.company_name}` : d.city ? ` · ${d.city}` : ""}</li>)}</ul>
      <div className="mt-2 flex gap-2"><Button size="sm" kind="secondary" onClick={() => { setConfirmed(true); setDups([]); }}>Trotzdem neu anlegen</Button><Button size="sm" kind="ghost" onClick={() => setDups([])}>Eingaben ändern</Button></div>
    </div>
  );
  return { check, banner, confirmed };
}

export function ContactModal({ guildId, initial, presetCompanyId, onClose, onSaved }: { guildId: string; initial?: any; presetCompanyId?: string; onClose: () => void; onSaved: (c: any) => void }) {
  const companies = useList(guildId, "companies");
  const [f, setF] = useState<any>(() => ({
    first_name: "", last_name: "", email: "", phone: "", position: "", company_id: presetCompanyId ?? "", tags: [], source: "", birthday: "", notes: "", street: "", zip: "", city: "",
    ...(initial ?? {}), owner_id: initial?.owner_id ?? "",
  }));
  const [busy, setBusy] = useState(false);
  const dup = useDupGuard(guildId, "contact", !!initial?.id);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.first_name.trim() && !f.last_name.trim() && !f.email.trim()) return toast("Bitte Name oder E-Mail eingeben", { kind: "error" });
    setBusy(true);
    try {
      if (!(await dup.check({ first_name: f.first_name, last_name: f.last_name, email: f.email, phone: f.phone }))) { setBusy(false); return; }
      const body = { first_name: f.first_name, last_name: f.last_name, email: f.email, phone: f.phone, position: f.position, company_id: f.company_id || null, tags: f.tags, source: f.source, birthday: f.birthday || null, notes: f.notes, street: f.street, zip: f.zip, city: f.city, ...(f.owner_id ? { owner_id: f.owner_id } : {}) };
      const r = initial?.id ? await api(`/guilds/${guildId}/contacts/${initial.id}`, { method: "PATCH", body }) : await api(`/guilds/${guildId}/contacts`, { body });
      toast(initial?.id ? "Kontakt gespeichert" : "Kontakt erstellt", { kind: "success" });
      onSaved(r); onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial?.id ? "Kontakt bearbeiten" : "Neuer Kontakt"} icon={<UserPlus size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>Abbrechen</Button><Button loading={busy} onClick={save}>{initial?.id ? "Speichern" : "Kontakt erstellen"}</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="grid grid-cols-2 gap-x-3">
        {dup.banner}
        <Input label="Vorname" value={f.first_name} onChange={set("first_name")} autoFocus />
        <Input label="Nachname" value={f.last_name} onChange={set("last_name")} />
        <Input label="E-Mail" type="email" value={f.email} onChange={set("email")} />
        <Input label="Telefon" value={f.phone} onChange={set("phone")} />
        <Select label="Firma" value={f.company_id ?? ""} onChange={set("company_id")}>
          <option value="">– keine –</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Input label="Position" value={f.position} onChange={set("position")} placeholder="z. B. Geschäftsführerin" />
        <Input label="Quelle" value={f.source} onChange={set("source")} placeholder="Empfehlung, Website, Messe …" />
        <Input label="Geburtstag" type="date" value={f.birthday ?? ""} onChange={set("birthday")} hint="optional" />
        <div className="col-span-2 grid grid-cols-[2fr_1fr_2fr] gap-x-3">
          <Input label="Straße" value={f.street} onChange={set("street")} hint="für Rechnungen ohne Firma" />
          <Input label="PLZ" value={f.zip} onChange={set("zip")} />
          <Input label="Ort" value={f.city} onChange={set("city")} />
        </div>
        <div className="col-span-2"><TagInput value={f.tags ?? []} onChange={(tags) => setF({ ...f, tags })} /></div>
        {initial?.id && <OwnerSelect guildId={guildId} value={f.owner_id} onChange={(owner_id) => setF({ ...f, owner_id })} />}
        <div className="col-span-2"><Textarea label="Notizen" value={f.notes} onChange={set("notes")} rows={3} /></div>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

export function CompanyModal({ guildId, initial, onClose, onSaved }: { guildId: string; initial?: any; onClose: () => void; onSaved: (c: any) => void }) {
  const [f, setF] = useState<any>(() => ({ name: "", website: "", industry: "", email: "", phone: "", street: "", zip: "", city: "", country: "Deutschland", vat_id: "", notes: "", tags: [], ...(initial ?? {}) }));
  const [busy, setBusy] = useState(false);
  const dup = useDupGuard(guildId, "company", !!initial?.id);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.name.trim()) return toast("Bitte einen Firmennamen eingeben", { kind: "error" });
    setBusy(true);
    try {
      if (!(await dup.check({ name: f.name, vat_id: f.vat_id }))) { setBusy(false); return; }
      const body = { name: f.name, website: f.website, industry: f.industry, email: f.email, phone: f.phone, street: f.street, zip: f.zip, city: f.city, country: f.country, vat_id: f.vat_id, notes: f.notes, tags: f.tags, ...(f.owner_id ? { owner_id: f.owner_id } : {}) };
      const r = initial?.id ? await api(`/guilds/${guildId}/companies/${initial.id}`, { method: "PATCH", body }) : await api(`/guilds/${guildId}/companies`, { body });
      toast(initial?.id ? "Firma gespeichert" : "Firma erstellt", { kind: "success" });
      onSaved(r); onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial?.id ? "Firma bearbeiten" : "Neue Firma"} icon={<Building2 size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>Abbrechen</Button><Button loading={busy} onClick={save}>{initial?.id ? "Speichern" : "Firma erstellen"}</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="grid grid-cols-2 gap-x-3">
        {dup.banner}
        <div className="col-span-2"><Input label="Firmenname" value={f.name} onChange={set("name")} autoFocus /></div>
        <Input label="Website" value={f.website} onChange={set("website")} placeholder="beispiel.de" />
        <Input label="Branche" value={f.industry} onChange={set("industry")} />
        <Input label="E-Mail" type="email" value={f.email} onChange={set("email")} />
        <Input label="Telefon" value={f.phone} onChange={set("phone")} />
        <div className="col-span-2 grid grid-cols-[2fr_1fr_2fr] gap-x-3">
          <Input label="Straße" value={f.street} onChange={set("street")} />
          <Input label="PLZ" value={f.zip} onChange={set("zip")} />
          <Input label="Ort" value={f.city} onChange={set("city")} />
        </div>
        <Input label="Land" value={f.country} onChange={set("country")} />
        <Input label="USt-IdNr." value={f.vat_id} onChange={set("vat_id")} placeholder="DE123456789" />
        <div className="col-span-2"><TagInput value={f.tags ?? []} onChange={(tags) => setF({ ...f, tags })} /></div>
        {initial?.id && <OwnerSelect guildId={guildId} value={f.owner_id ?? ""} onChange={(owner_id) => setF({ ...f, owner_id })} />}
        <div className="col-span-2"><Textarea label="Notizen" value={f.notes} onChange={set("notes")} rows={3} /></div>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

export function DealModal({ guildId, initial, presetStage, presetPipelineId, presetCompanyId, presetContactId, onClose, onSaved }: {
  guildId: string; initial?: any; presetStage?: Stage; presetPipelineId?: string; presetCompanyId?: string; presetContactId?: string; onClose: () => void; onSaved: (d: any) => void;
}) {
  const { pipelines } = usePipelines(guildId);
  const companies = useList(guildId, "companies");
  const contacts = useList(guildId, "contacts");
  const [f, setF] = useState<any>(() => ({
    title: "", value: initial ? (initial.value_cents / 100).toLocaleString("de-DE", { minimumFractionDigits: 2 }) : "",
    stage: presetStage ?? "", pipeline_id: presetPipelineId ?? "", company_id: presetCompanyId ?? "", contact_id: presetContactId ?? "", expected_close: "", notes: "",
    ...(initial ?? {}), owner_id: initial?.owner_id ?? "", probability: initial?.probability ?? "",
  }));
  const [busy, setBusy] = useState(false);
  const pipelineId = f.pipeline_id || initial?.pipeline_id || pipelines[0]?.id || "";
  const pipeline = pipelines.find((p) => p.id === pipelineId) ?? pipelines[0];
  const stage = f.stage && pipeline?.stages.some((x) => x.key === f.stage) ? f.stage : pipeline?.stages[0]?.key ?? "";
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.title.trim()) return toast("Bitte einen Titel eingeben", { kind: "error" });
    const cents = f.value === "" ? 0 : parseMoney(String(f.value));
    if (!pipeline) return toast("Pipelines werden noch geladen", { kind: "error" });
    if (cents == null || cents < 0) return toast("Wert ist ungültig", { kind: "error" });
    setBusy(true);
    try {
      const body: any = { title: f.title, value_cents: cents, stage, pipeline_id: pipelineId || undefined, company_id: f.company_id || null, contact_id: f.contact_id || null, expected_close: f.expected_close || null, notes: f.notes };
      if (f.owner_id) body.owner_id = f.owner_id;
      if (initial?.id && f.probability !== "" && stage === initial.stage) body.probability = Math.max(0, Math.min(100, Number(f.probability)));
      const r = initial?.id ? await api(`/guilds/${guildId}/deals/${initial.id}`, { method: "PATCH", body }) : await api(`/guilds/${guildId}/deals`, { body });
      if (!initial?.id) playUi("success");
      onSaved(r); onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const visibleContacts = f.company_id ? contacts.filter((c) => c.company_id === f.company_id) : contacts;
  return (
    <Modal title={initial?.id ? "Deal bearbeiten" : "Neuer Deal"} icon={<Handshake size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>Abbrechen</Button><Button loading={busy} onClick={save}>{initial?.id ? "Speichern" : "Deal erstellen"}</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="grid grid-cols-2 gap-x-3">
        <div className="col-span-2"><Input label="Titel" value={f.title} onChange={set("title")} autoFocus placeholder="z. B. Website-Relaunch" /></div>
        <Input label="Wert (netto)" value={f.value} onChange={set("value")} placeholder="0,00 €" inputMode="decimal" />
        {pipelines.length > 1 && <Select label="Pipeline" value={pipelineId} onChange={(e: any) => setF({ ...f, pipeline_id: e.target.value, stage: "" })}>{pipelines.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>}
        <Select label="Phase" value={stage} onChange={set("stage")}>{(pipeline?.stages ?? []).map((s) => <option key={s.key} value={s.key}>{s.label} · {s.probability} %</option>)}</Select>
        <Select label="Firma" value={f.company_id ?? ""} onChange={(e: any) => setF({ ...f, company_id: e.target.value, contact_id: "" })}>
          <option value="">– keine –</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Select label="Kontakt" value={f.contact_id ?? ""} onChange={set("contact_id")}>
          <option value="">– keiner –</option>{visibleContacts.map((c) => <option key={c.id} value={c.id}>{contactName(c)}</option>)}
        </Select>
        <Input label="Erwarteter Abschluss" type="date" value={f.expected_close ?? ""} onChange={set("expected_close")} />
        {initial?.id ? <Input label="Wahrscheinlichkeit (%)" type="number" min={0} max={100} value={f.probability} onChange={set("probability")} />
          : <div />}
        {initial?.id && <OwnerSelect guildId={guildId} value={f.owner_id} onChange={(owner_id) => setF({ ...f, owner_id })} />}
        <div className="col-span-2"><Textarea label="Notizen" value={f.notes} onChange={set("notes")} rows={3} /></div>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

const REASONS = ["Zu teuer", "Konkurrenz gewählt", "Kein Budget", "Kein Bedarf mehr", "Keine Rückmeldung"];
export function LostReasonModal({ guildId, deal, onClose }: { guildId: string; deal: any; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const save = async () => {
    if (reason.trim()) await api(`/guilds/${guildId}/deals/${deal.id}`, { method: "PATCH", body: { lost_reason: reason.trim() } }).catch(() => {});
    onClose();
  };
  return (
    <Modal title="Warum ist der Deal verloren?" subtitle={deal.title} icon={<XCircle size={18} />} size="sm" onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>Überspringen</Button><Button onClick={save}>Speichern</Button></>}>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {REASONS.map((r) => <button key={r} onClick={() => setReason(r)} className={`press h-7 px-2.5 rounded-full text-[12.5px] border ${reason === r ? "bg-brand text-brand-fg border-transparent" : "border-[var(--separator)] text-fg hover:bg-bg-hover"}`}>{r}</button>)}
      </div>
      <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Eigener Grund …" onKeyDown={(e) => e.key === "Enter" && save()} />
      <p className="text-[12.5px] text-fg-muted">Hilft dir später zu sehen, woran Deals scheitern.</p>
    </Modal>
  );
}

const FIELD_LABEL: Record<string, string> = { name: "Name (komplett)", first_name: "Vorname", last_name: "Nachname", email: "E-Mail", phone: "Telefon", company: "Firma", position: "Position" };
export function ImportModal({ guildId, onClose }: { guildId: string; onClose: () => void }) {
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState("");
  const [prev, setPrev] = useState<any>(null);
  const [mapping, setMapping] = useState<Record<string, number | null>>({});
  const [busy, setBusy] = useState(false);
  const load = async (file: File) => {
    const text = await file.text();
    setCsv(text); setFileName(file.name);
    try { const p = await api(`/guilds/${guildId}/contacts/import`, { body: { csv: text, dry_run: true } }); setPrev(p); setMapping(p.mapping); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const refresh = async (m: Record<string, number | null>) => {
    setMapping(m);
    try { setPrev(await api(`/guilds/${guildId}/contacts/import`, { body: { csv, dry_run: true, mapping: m } })); } catch { /* */ }
  };
  const run = async () => {
    setBusy(true);
    try {
      const r = await api(`/guilds/${guildId}/contacts/import`, { body: { csv, mapping } });
      toast(`${r.created} Kontakte importiert${r.skipped ? `, ${r.skipped} übersprungen` : ""}${r.companies_created ? `, ${r.companies_created} Firmen angelegt` : ""}`, { kind: "success" });
      onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Modal title="Kontakte importieren" subtitle="CSV-Datei aus Excel, Google Sheets oder einem anderen CRM" icon={<Upload size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>Abbrechen</Button><Button disabled={!prev?.total} loading={busy} onClick={run}>{prev?.total ? `${prev.total} Zeilen importieren` : "Importieren"}</Button></>}>
      <label className="surface flex flex-col items-center justify-center gap-1.5 py-7 cursor-pointer hover:bg-bg-hover transition-colors border border-dashed border-[var(--separator)]">
        <Upload size={20} className="text-brand" />
        <span className="text-[14px] font-medium text-fg-strong">{fileName || "CSV-Datei auswählen"}</span>
        <span className="text-[12.5px] text-fg-muted">Spalten wie Name, E-Mail, Telefon, Firma werden automatisch erkannt</span>
        <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} />
      </label>
      {prev && (
        <div className="mt-4">
          <div className="section-label mb-2">Spalten zuordnen</div>
          <div className="grid grid-cols-2 gap-x-3">
            {(["name", "first_name", "last_name", "email", "phone", "company", "position"] as const).map((k) => (
              <Select key={k} label={FIELD_LABEL[k]} value={mapping[k] ?? ""} onChange={(e: any) => refresh({ ...mapping, [k]: e.target.value === "" ? null : Number(e.target.value) })}>
                <option value="">– nicht importieren –</option>
                {prev.headers.map((h: string, i: number) => <option key={i} value={i}>{h || `Spalte ${i + 1}`}</option>)}
              </Select>
            ))}
          </div>
          <div className="section-label mt-2 mb-2">Vorschau</div>
          <div className="surface overflow-hidden">
            <table className="w-full text-[12.5px]">
              <thead><tr className="text-fg-muted text-left"><th className="px-3 py-2 font-medium">Name</th><th className="px-3 py-2 font-medium">E-Mail</th><th className="px-3 py-2 font-medium">Telefon</th><th className="px-3 py-2 font-medium">Firma</th></tr></thead>
              <tbody>{prev.preview.map((r: any, i: number) => (
                <tr key={i} className="border-t border-[var(--separator)]">{r ? <><td className="px-3 py-1.5 text-fg-strong">{[r.first_name, r.last_name].filter(Boolean).join(" ")}</td><td className="px-3 py-1.5">{r.email}</td><td className="px-3 py-1.5">{r.phone}</td><td className="px-3 py-1.5">{r.company}</td></> : <td colSpan={4} className="px-3 py-1.5 text-fg-muted">wird übersprungen (kein Name/E-Mail)</td>}</tr>
              ))}</tbody>
            </table>
          </div>
          <p className="text-[12px] text-fg-muted mt-2">Kontakte mit bereits vorhandener E-Mail werden übersprungen. Unbekannte Firmen werden angelegt.</p>
        </div>
      )}
    </Modal>
  );
}

/** Firmen aus CSV importieren (Spalten werden am Kopf erkannt; vorhandene Namen werden übersprungen). */
export function CompanyImportModal({ guildId, onClose }: { guildId: string; onClose: () => void }) {
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState("");
  const [prev, setPrev] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const load = async (file: File) => {
    const text = await file.text();
    setCsv(text); setFileName(file.name);
    try { setPrev(await api(`/guilds/${guildId}/companies/import`, { body: { csv: text, dry_run: true } })); } catch (e: any) { setPrev(null); toast(e.message, { kind: "error" }); }
  };
  const run = async () => {
    setBusy(true);
    try { const r = await api(`/guilds/${guildId}/companies/import`, { body: { csv } }); playUi("success"); toast(`${r.created} Firmen importiert${r.skipped ? `, ${r.skipped} übersprungen` : ""}`, { kind: "success" }); onClose(); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Modal title="Firmen importieren" subtitle="CSV mit Spalten wie Name, Straße, PLZ, Ort, USt-IdNr." icon={<Upload size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>Abbrechen</Button><Button disabled={!prev?.new} loading={busy} onClick={run}>{prev?.new ? `${prev.new} Firmen importieren` : "Importieren"}</Button></>}>
      <label className="surface flex flex-col items-center justify-center gap-1.5 py-7 cursor-pointer hover:bg-bg-hover transition-colors border border-dashed border-[var(--separator)]">
        <Upload size={20} className="text-brand" />
        <span className="text-[14px] font-medium text-fg-strong">{fileName || "CSV-Datei auswählen"}</span>
        <span className="text-[12.5px] text-fg-muted">Tipp: Exportiere zuerst die Firmenliste – dann siehst du das Format.</span>
        <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} />
      </label>
      {prev && (
        <div className="mt-4">
          <div className="text-[13px] text-fg-muted mb-2">{prev.total} Zeilen · <span className="text-fg-strong">{prev.new} neu</span>{prev.skipped > 0 && <> · {prev.skipped} schon vorhanden (werden übersprungen)</>}</div>
          <div className="surface overflow-hidden"><table className="w-full text-[12.5px]"><thead><tr className="text-fg-muted text-left"><th className="px-3 py-2 font-medium">Firma</th><th className="px-3 py-2 font-medium">Ort</th><th className="px-3 py-2 font-medium">E-Mail</th></tr></thead>
            <tbody>{prev.preview.map((r: any, i: number) => <tr key={i} className="border-t border-[var(--separator)]"><td className="px-3 py-1.5 text-fg-strong">{r.name}</td><td className="px-3 py-1.5">{[r.zip, r.city].filter(Boolean).join(" ")}</td><td className="px-3 py-1.5">{r.email}</td></tr>)}</tbody></table></div>
        </div>
      )}
    </Modal>
  );
}
