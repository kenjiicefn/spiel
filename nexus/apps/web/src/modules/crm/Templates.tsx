// Text-/E-Mail-Vorlagen mit Platzhaltern: Verwaltung (Tab) und „Vorlage verwenden“-Dialog (Mail öffnen / kopieren).
import { t as tr } from "../../i18n";
import { useEffect, useRef, useState } from "react";
import { Copy, FileText, Mail, Plus, Send, Trash2 } from "lucide-react";
import { api } from "../../api";
import { Badge, Button, Input, Modal, Segmented, Select, Skeleton, Textarea, confirmDialog, toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { HubEmpty, rise } from "../tasks/hubkit";
import { useHubData } from "./shared";

const PLACEHOLDERS: [string, string][] = [
  ["anrede", "Anrede"], ["kunde", "Kunde"], ["ansprechpartner", "Ansprechpartner"], ["vorname", "Vorname"], ["nachname", "Nachname"], ["rechnungsnummer", "Dokumentnr."], ["betrag", "Betrag"], ["offen", "Offen"],
  ["faellig", tr("crmDetail.faellig")], ["tage_ueberfaellig", tr("crmTemplates.tage_ueberfaellig")], ["mahnstufe", "Mahnstufe"], ["gebuehr", tr("crmTemplates.gebuehr")], ["zinsen", "Zinsen"], ["gesamt", "Gesamtforderung"], ["neue_frist", "Neue Frist"],
  ["iban", "IBAN"], ["bic", "BIC"], ["firma", "Meine Firma"], ["absender", "Absender"], ["datum", "Heute"], ["deal", "Deal"],
];
const KIND_LABEL: Record<string, string> = { email: tr("crmDetail.e_mail"), text: tr("crmTemplates.kurztext"), dunning: tr("crmTemplates.mahnwesen"), document: tr("chatutil.dokument") };

export function TemplatesTab({ guildId }: { guildId: string }) {
  const t = useHubData<any[]>(guildId, ["crm"], `/guilds/${guildId}/templates`, []);
  const [edit, setEdit] = useState<any | null>(null);
  return (
    <div className="flex-1 overflow-y-auto px-4 md:px-5 pb-6 pt-3">
      <div className="flex items-center gap-2 mb-3">
        <div className="text-[13px] text-fg-muted flex-1">{tr("crmTemplates.vorlagen_mit_platzhaltern_wie")} <code className="text-fg-strong">{"{{kunde}}"}</code> {tr("crmTemplates.beim_verwenden_werden_sie_aus")}</div>
        <Button icon={<Plus size={15} />} onClick={() => setEdit({ kind: "email", name: "", subject: "", body: "" })}>{tr("modals.vorlage")}</Button>
      </div>
      {t.loading && !t.data.length ? <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>
        : !t.data.length ? <HubEmpty icon={<FileText size={28} />} color="#bf5af2" title={tr("crmTemplates.noch_keine_vorlagen")} text={tr("crmTemplates.lege_texte_fuer_angebote_nachfassen")} />
        : <div className="surface overflow-hidden">{t.data.map((x, i) => (
          <button key={x.id} onClick={() => setEdit(x)} style={rise(i).style} className={`${rise(i).className} row-interactive w-full px-3.5 py-2.5 flex items-center gap-3 text-left border-b border-[var(--separator)] last:border-0`}>
            <span className="w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0" style={{ background: "color-mix(in oklab, #bf5af2 16%, transparent)", color: "#bf5af2" }}><Mail size={15} /></span>
            <span className="min-w-0 flex-1"><span className="block text-[14px] font-medium text-fg-strong truncate">{x.name}</span><span className="block text-[12.5px] text-fg-muted truncate">{x.subject || x.body.split("\n")[0]}</span></span>
            <Badge tone={x.kind === "dunning" ? "warn" : "neutral"}>{KIND_LABEL[x.kind] ?? x.kind}</Badge>
          </button>))}</div>}
      {edit && <TemplateEditor guildId={guildId} tpl={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function TemplateEditor({ guildId, tpl, onClose }: { guildId: string; tpl: any; onClose: () => void }) {
  const [f, setF] = useState({ kind: tpl.kind, name: tpl.name, subject: tpl.subject, body: tpl.body });
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const insert = (k: string) => {
    const el = bodyRef.current; const ins = `{{${k}}}`;
    if (!el) return setF({ ...f, body: f.body + ins });
    const a = el.selectionStart ?? f.body.length, b = el.selectionEnd ?? a;
    setF({ ...f, body: f.body.slice(0, a) + ins + f.body.slice(b) });
    setTimeout(() => { el.focus(); el.setSelectionRange(a + ins.length, a + ins.length); }, 0);
  };
  const save = async () => {
    if (!f.name.trim()) return toast(tr("crmTemplates.bitte_einen_namen_eingeben"), { kind: "error" });
    setBusy(true);
    try {
      if (tpl.id) await api(`/guilds/${guildId}/templates/${tpl.id}`, { method: "PATCH", body: tpl.key ? { name: f.name, subject: f.subject, body: f.body } : f });
      else await api(`/guilds/${guildId}/templates`, { body: f });
      playUi("success"); toast(tr("crmTemplates.vorlage_gespeichert"), { kind: "success" }); onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const del = async () => {
    if (!(await confirmDialog({ title: "Vorlage löschen?", confirm: tr("chatChatPanel.loeschen"), danger: true }))) return;
    try { await api(`/guilds/${guildId}/templates/${tpl.id}`, { method: "DELETE" }); onClose(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  return (
    <Modal title={tpl.id ? tr("crmTemplates.vorlage_bearbeiten") : tr("crmTemplates.neue_vorlage")} icon={<FileText size={18} />} size="lg" onClose={onClose}
      footer={<>{tpl.id && !tpl.key && <Button kind="ghost" icon={<Trash2 size={14} />} onClick={del}>{tr("chatChatPanel.loeschen")}</Button>}<div className="flex-1" /><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button loading={busy} onClick={save}>{tr("chatMessageItem.speichern")}</Button></>}>
      <div className="grid grid-cols-2 gap-x-3">
        <Input label="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />
        <Select label={tr("calendarPlusDialogs.art")} value={f.kind} disabled={!!tpl.key} onChange={(e: any) => setF({ ...f, kind: e.target.value })}>{Object.entries(KIND_LABEL).filter(([k]) => k !== "document").map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        <div className="col-span-2"><Input label={tr("crmTemplates.betreff")} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} hint={tr("crmTemplates.bei_e_mail")} /></div>
        <div className="col-span-2"><Textarea label="Text" ref={bodyRef as any} rows={9} value={f.body} onChange={(e: any) => setF({ ...f, body: e.target.value })} /></div>
      </div>
      <div className="section-label mb-1.5">{tr("crmTemplates.platzhalter_einfuegen")}</div>
      <div className="flex flex-wrap gap-1.5">{PLACEHOLDERS.map(([k, l]) => <button key={k} type="button" onClick={() => insert(k)} className="press h-6 px-2 rounded-full text-[12px] border border-[var(--separator)] text-fg hover:bg-bg-hover" title={`{{${k}}}`}>{l}</button>)}</div>
      {tpl.key && <p className="text-[12px] text-fg-muted mt-3">{tr("crmTemplates.system_vorlage_fuer_das_mahnwesen")}</p>}
    </Modal>
  );
}

/** Vorlage auswählen, mit Daten füllen, prüfen, im Mailprogramm öffnen oder kopieren. */
export function SendTemplateModal({ guildId, ctx, kinds = ["email", "text"], onClose, onSent }: {
  guildId: string; ctx: { document_id?: string; contact_id?: string | null; company_id?: string | null; deal_id?: string | null }; kinds?: string[]; onClose: () => void; onSent?: (r: { subject: string; body: string }) => void;
}) {
  const list = useHubData<any[]>(guildId, ["crm"], `/guilds/${guildId}/templates`, []);
  const [sel, setSel] = useState("");
  const [r, setR] = useState<any>(null);
  const [subject, setSubject] = useState(""), [body, setBody] = useState(""), [to, setTo] = useState("");
  const options = list.data.filter((x) => kinds.includes(x.kind));
  useEffect(() => { if (!sel && options.length) setSel(options[0].id); }, [options.length]);
  useEffect(() => {
    if (!sel) return;
    let live = true;
    api(`/guilds/${guildId}/templates/${sel}/render`, { body: ctx }).then((x: any) => { if (!live) return; setR(x); setSubject(x.subject); setBody(x.body); setTo(x.to ?? ""); }).catch((e) => toast(e.message, { kind: "error" }));
    return () => { live = false; };
  }, [sel]);
  const open = () => { window.location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`; onSent?.({ subject, body }); toast(tr("crmTemplates.mailprogramm_geoeffnet_anhang_bitte_selbst"), { kind: "info" }); };
  const copy = async () => { await navigator.clipboard?.writeText(`${subject ? subject + "\n\n" : ""}${body}`); toast(tr("chatMessageItem.text_kopiert"), { kind: "success" }); };
  return (
    <Modal title={tr("crmTemplates.vorlage_verwenden")} subtitle={tr("crmTemplates.platzhalter_sind_bereits_gefuellt_pruefe")} icon={<Mail size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="secondary" icon={<Copy size={14} />} onClick={copy} disabled={!r}>{tr("modals.kopieren")}</Button><Button icon={<Send size={14} />} onClick={open} disabled={!r}>{tr("crmTemplates.in_mailprogramm_oeffnen")}</Button></>}>
      {!options.length ? <div className="text-[13px] text-fg-muted">{tr("crmTemplates.keine_passenden_vorlagen_vorhanden")}</div> : <>
        <div className="mb-3"><Segmented size="sm" value={sel} onChange={setSel} options={options.map((o) => ({ value: o.id, label: o.name }))} /></div>
        {r?.missing?.length > 0 && <div className="text-[12.5px] mb-3 rounded-lg p-2.5" style={{ background: "color-mix(in oklab, var(--warn) 12%, transparent)" }}>Nicht gefüllt: {r.missing.map((m: string) => `{{${m}}}`).join(", ")} – bitte von Hand ergänzen.</div>}
        <Input label={tr("crmTemplates.an")} value={to} onChange={(e) => setTo(e.target.value)} placeholder="empfaenger@beispiel.de" />
        <Input label={tr("crmTemplates.betreff")} value={subject} onChange={(e) => setSubject(e.target.value)} />
        <Textarea label="Text" rows={10} value={body} onChange={(e: any) => setBody(e.target.value)} />
      </>}
    </Modal>
  );
}
