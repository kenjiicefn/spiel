// Vollbild-Arbeitsfläche für ein Dokument: links Editor (Entwurf) bzw. Aktionen (finalisiert), rechts Live-Vorschau der A4-Seite.
import { t as tr, getLocale } from "../../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Ban, Building2, CheckCircle2, Copy, CreditCard, FileCheck2, GripVertical, Lock, Mail, Plus, Printer, Search, Trash2, User, X, XCircle, ArrowRightLeft, Save, Info, FileCode2, AlarmClock, Undo2, ClipboardCheck } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import { api } from "../../api";
import { Badge, Button, IconButton, Input, Modal, Segmented, Select, Spinner, Textarea, confirmDialog, toast, useIsMobile } from "../../components/ui";
import { motion, spring, AnimatePresence, springSnappy } from "../../design/motion";
import { playUi } from "../../design/sounds";
import { calcDocument, lineNet, parseMoney } from "./calc";
import { Paper, ScaledPaper, PrintStyles, KIND_TITLE, titleOf } from "./Paper";
import { ProductPicker } from "./Catalog";
import { DunningResult } from "./Dunning";
import { SendTemplateModal } from "../crm/Templates";
import { AssistMenu } from "../assist/AssistMenu";
import { eur, fmtDate, todayIso, contactName, InitialsAvatar } from "../crm/shared";

export const STATUS: Record<string, { label: string; tone: "neutral" | "info" | "ok" | "danger" | "warn" | "brand" }> = {
  draft: { label: tr("invoicesPaper.entwurf"), tone: "neutral" }, sent: { label: tr("insights.offen"), tone: "info" }, paid: { label: tr("invoicesView.bezahlt"), tone: "ok" }, overdue: { label: tr("insights.ueberfaellig"), tone: "danger" },
  canceled: { label: tr("invoicesWorkspace.storniert"), tone: "neutral" }, accepted: { label: tr("invoicesView.angenommen"), tone: "ok" }, declined: { label: tr("chatCodeCards.abgelehnt"), tone: "danger" },
};
export function statusOf(d: any) {
  if ((d.kind === "quote" || d.kind === "order_confirmation") && d.status === "sent") return { label: tr("invoicesView.versendet"), tone: "info" as const };
  if (d.kind === "credit_note" && d.status === "sent") return { label: tr("invoicesWorkspace.gebucht"), tone: "neutral" as const };
  if (d.kind === "invoice" && d.dunning_level > 0 && (d.status === "sent" || d.status === "overdue") && !(d.paid_cents > 0)) return { label: d.status === "overdue" ? tr("invoicesWorkspace.ueberfaellig_stufe_dunning_level", { dunning_level: d.dunning_level }) : tr("insights.offen"), tone: d.status === "overdue" ? "danger" as const : "info" as const };
  if (d.kind === "invoice" && (d.status === "sent" || d.status === "overdue") && d.paid_cents > 0) return { label: d.status === "overdue" ? tr("invoicesWorkspace.ueberfaellig_teilbezahlt") : tr("invoicesWorkspace.teilbezahlt"), tone: "warn" as const };
  return STATUS[d.status] ?? { label: d.status, tone: "neutral" as const };
}

const UNITS = ["Stk.", "Std.", "Tag", "Pauschal", "Monat", "km", "m²", "Seite"];
let keySeq = 0;
const withKeys = (items: any[]) => items.map((it) => ({ ...it, _k: it.id ?? `k${++keySeq}` }));
const emptyItem = () => ({ _k: `k${++keySeq}`, title: "", description: "", quantity: 1, unit: tr("invoicesCatalog.std"), unit_price_cents: 0, tax_rate: 19, discount_percent: 0 });

export function Workspace({ guildId, docId, profile, onClose, onOpenDoc }: { guildId: string; docId: string; profile: any; onClose: () => void; onOpenDoc: (id: string) => void }) {
  const [doc, setDoc] = useState<any>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pay, setPay] = useState(false);
  const mobile = useIsMobile();
  const [mview, setMview] = useState<"edit" | "preview">("edit");
  const previewRef = useRef<HTMLDivElement>(null);
  const [pw, setPw] = useState(560);
  const base = `/guilds/${guildId}/documents/${docId}`;

  const load = async () => { try { const d = await api(base); setDoc({ ...d, items: withKeys(d.items) }); setDirty(false); } catch (e: any) { toast(e.message, { kind: "error" }); onClose(); } };
  useEffect(() => { load(); }, [docId]);
  useEffect(() => {
    const el = previewRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setPw(Math.min(720, Math.max(280, el.clientWidth - (window.innerWidth < 768 ? 24 : 64)))));
    ro.observe(el); return () => ro.disconnect();
  }, [doc != null]);

  const isDraft = doc?.status === "draft";
  const upd = (patch: any) => { setDoc((d: any) => ({ ...d, ...patch })); setDirty(true); };

  const save = async (quiet = false) => {
    if (!doc || !isDraft) return doc;
    setSaving(true);
    try {
      const body = {
        company_id: doc.company_id, contact_id: doc.contact_id, recipient: doc.recipient, subject: doc.subject, issue_date: doc.issue_date || null, due_date: doc.due_date || null,
        tax_mode: doc.tax_mode || "standard", buyer_reference: doc.buyer_reference ?? "", order_reference: doc.order_reference ?? "",
        service_date: doc.service_date || null, service_end: doc.service_end || null, intro_text: doc.intro_text, outro_text: doc.outro_text, discount_percent: Number(doc.discount_percent) || 0,
        items: doc.items.filter((i: any) => i.title.trim() || i.unit_price_cents).map(({ _k, id: _id, document_id: _d, position: _p, ...i }: any) => ({ ...i, quantity: Number(i.quantity) || 0, discount_percent: Number(i.discount_percent) || 0 })),
      };
      const d = await api(base, { method: "PATCH", body });
      setDoc({ ...d, items: withKeys(d.items) }); setDirty(false);
      if (!quiet) toast(tr("invoicesWorkspace.entwurf_gespeichert"), { kind: "success" });
      return d;
    } catch (e: any) { toast(e.message, { kind: "error" }); return null; } finally { setSaving(false); }
  };

  const close = async () => {
    if (dirty && isDraft) {
      const keep = await confirmDialog({ title: "Änderungen speichern?", text: tr("invoicesWorkspace.du_hast_ungespeicherte_aenderungen_an"), confirm: tr("chatMessageItem.speichern") });
      if (keep) { if (!(await save(true))) return; }
    }
    // leere, unberührte Entwürfe still entfernen
    if (isDraft && !doc.items.some((i: any) => i.title.trim() || i.unit_price_cents) && !dirty) await api(base, { method: "DELETE" }).catch(() => {});
    onClose();
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") { e.preventDefault(); save(); }
      else if ((e.metaKey || e.ctrlKey) && e.key === "p") { e.preventDefault(); window.print(); }
      else if (e.key === "Escape" && document.querySelectorAll("[role=dialog]").length <= 1) close();
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  });

  const act = async (path: string, body: any = {}, msg?: string) => {
    try {
      if (isDraft && dirty) await save(true);
      const d = await api(`${base}/${path}`, { body });
      if (msg) toast(msg, { kind: "success" });
      return d;
    } catch (e: any) { toast(e.message, { kind: "error" }); return null; }
  };
  const finalize = async () => {
    if (!doc.items.some((i: any) => i.title.trim())) return toast(tr("invoicesWorkspace.fuege_mindestens_eine_position_hinzu"), { kind: "error" });
    if (!doc.recipient?.name && !doc.recipient?.company && !doc.recipient?.contact) return toast(tr("invoicesWorkspace.bitte_einen_empfaenger_waehlen"), { kind: "error" });
    const ok = await confirmDialog({ title: `${titleOf(doc)} finalisieren?`, text: doc.kind === "invoice" ? tr("invoicesWorkspace.die_rechnung_erhaelt_eine_fortlaufende") : doc.kind === "credit_note" ? tr("invoicesWorkspace.die_gutschrift_erhaelt_eine_nummer") : tr("invoicesWorkspace.v_erhaelt_eine_nummer_und", { v: KIND_TITLE[doc.kind] }), confirm: tr("invoicesWorkspace.finalisieren") });
    if (!ok) return;
    if (dirty && !(await save(true))) return;
    const d = await act("finalize");
    if (d) { setDoc({ ...d, items: withKeys(d.items) }); playUi("success"); toast(`${titleOf(d)} ${d.number} erstellt`, { kind: "success" }); }
  };
  const mail = async () => {
    const r = doc.recipient ?? {};
    const totals = calcDocument({ items: doc.items, discount_percent: doc.discount_percent, small_business: doc.small_business, tax_mode: doc.tax_mode });
    const name = r.contact || (!r.company ? r.name : "");
    const subj = `${titleOf(doc)} ${doc.number ?? ""}${doc.subject && !doc.subject.startsWith(KIND_TITLE[doc.kind]) ? ` – ${doc.subject}` : ""}`.trim();
    const body = `${name ? `Guten Tag ${name}` : tr("invoicesWorkspace.guten_tag")},\n\nanbei erhalten Sie ${doc.kind === "quote" ? "unser Angebot" : doc.kind === "order_confirmation" ? tr("invoicesWorkspace.unsere_auftragsbestaetigung") : doc.kind === "credit_note" ? "unsere Gutschrift" : "unsere Rechnung"} ${doc.number ?? ""} über ${eur(totals.gross_cents)}${doc.kind === "invoice" && doc.due_date ? `, zahlbar bis ${fmtDate(doc.due_date)}` : doc.kind === "quote" && doc.due_date ? tr("invoicesWorkspace.gueltig_bis_v", { v: fmtDate(doc.due_date) }) : ""}.\n\nBei Fragen melden Sie sich gern.\n\nViele Grüße\n${profile?.owner_name || profile?.company_name || ""}`;
    window.location.href = `mailto:${encodeURIComponent(r.email ?? "")}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
    toast(tr("invoicesWorkspace.tipp_speichere_vorher_die_pdf"), { kind: "info", duration: 6000 });
    if (doc.status !== "draft") await api(`${base}/status`, { body: { status: "sent" } }).catch(() => {});
  };

  const effProfile = doc?.status === "draft" ? profile : doc?.profile ?? profile;

  return createPortal(
    <motion.div className="fixed inset-0 z-50 flex flex-col" style={{ background: "var(--overlay)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <PrintStyles />
      <motion.div className="glass-strong m-3 max-md:m-0 max-md:rounded-none flex-1 min-h-0 rounded-2xl flex flex-col overflow-hidden" initial={{ opacity: 0, scale: 0.97, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={spring} role="dialog" aria-label={tr("chatutil.dokument")}>
        {!doc ? <div className="flex-1 flex items-center justify-center"><Spinner size={22} /></div> : <>
          {/* Kopfzeile */}
          <div className="min-h-14 px-4 max-md:pt-[max(8px,var(--sat))] max-md:pb-2 flex items-center gap-3 max-md:gap-2 max-md:flex-wrap shrink-0" style={{ borderBottom: "1px solid var(--separator)" }}>
            <IconButton label={tr("chatChatDialogs.zurueck")} onClick={close}><ArrowLeft size={17} /></IconButton>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-[16px] font-semibold text-fg-strong tracking-tight truncate" style={{ fontFamily: "var(--font-display)" }}>{titleOf(doc)} {doc.number ?? ""}</h2>
                <Badge tone={statusOf(doc).tone}>{statusOf(doc).label}</Badge>
                {!isDraft && <span title={tr("invoicesWorkspace.festgeschrieben")}><Lock size={13} className="text-fg-subtle" /></span>}
                {dirty && <span className="text-[12px] text-fg-muted">{tr("invoicesWorkspace.ungespeichert")}</span>}
              </div>
              <div className="text-[12px] text-fg-muted truncate">{doc.recipient?.company || doc.recipient?.name || tr("invoicesWorkspace.kein_empfaenger")}</div>
            </div>
            <div className="flex-1" />
            {mobile && <div className="order-last w-full"><Segmented size="sm" value={mview} onChange={setMview} options={[{ value: "edit", label: isDraft ? tr("chatMessageItem.bearbeiten") : tr("commandPalette.aktionen") }, { value: "preview", label: tr("commandPalette.vorschau") }]} /></div>}
            <Button kind="glass" size="sm" icon={<Printer size={14} />} onClick={() => window.print()} title={tr("invoicesWorkspace.drucken_als_pdf_speichern")}><span className="max-md:hidden">{tr("invoicesWorkspace.drucken_als_pdf_speichern")}</span></Button>
            <Button kind="glass" size="sm" icon={<Mail size={14} />} onClick={mail} title={tr("invoicesWorkspace.per_e_mail_senden")}><span className="max-md:hidden">{tr("invoicesWorkspace.per_e_mail_senden")}</span></Button>
            {isDraft && <>
              <Button kind="secondary" size="sm" icon={<Save size={14} />} loading={saving} onClick={() => save()}>{tr("invoicesWorkspace.entwurf_speichern")}</Button>
              <Button size="sm" icon={<FileCheck2 size={14} />} onClick={finalize}>{tr("invoicesWorkspace.finalisieren")}</Button>
            </>}
          </div>

          <div className="flex-1 min-h-0 flex">
            <div className={`w-[min(640px,52%)] max-md:w-full shrink-0 overflow-y-auto p-5 max-md:p-4 ${mobile && mview === "preview" ? "hidden" : ""}`} style={{ borderRight: mobile ? undefined : "1px solid var(--separator)" }}>
              {isDraft ? <Editor guildId={guildId} doc={doc} upd={upd} profile={profile} onDelete={async () => {
                if (!(await confirmDialog({ title: "Entwurf löschen?", danger: true, confirm: tr("chatChatPanel.loeschen") }))) return;
                await api(base, { method: "DELETE" }); toast(tr("invoicesWorkspace.entwurf_geloescht"), { kind: "success" }); onClose();
              }} /> : <Actions doc={doc} guildId={guildId} profile={profile} onPay={() => setPay(true)} onChanged={(d) => d && setDoc({ ...d, items: withKeys(d.items) })} onOpenDoc={onOpenDoc} act={act} />}
            </div>
            <div ref={previewRef} className={`flex-1 min-w-0 overflow-y-auto flex flex-col items-center py-8 px-8 max-md:py-4 max-md:px-3 ${mobile && mview === "edit" ? "hidden" : ""}`} style={{ background: "color-mix(in oklab, var(--bg-0) 55%, transparent)" }}>
              <ScaledPaper doc={doc} profile={effProfile} width={pw} />
              <p className="text-[11.5px] text-fg-muted mt-4 max-w-[480px] text-center">Pflichtangaben je nach Fall prüfen (§ 14 UStG); kein Ersatz für Steuerberatung.</p>
            </div>
          </div>
        </>}
      </motion.div>
      {doc && createPortal(<div id="nx-print-root"><Paper doc={doc} profile={effProfile} /></div>, document.body)}
      {pay && doc && <PayModal doc={doc} onClose={() => setPay(false)} onPaid={(d) => setDoc({ ...d, items: withKeys(d.items) })} base={base} />}
    </motion.div>,
    document.body,
  );
}

// ------------------------------------------------------------------ Editor (Entwurf)
function Editor({ guildId, doc, upd, profile, onDelete }: { guildId: string; doc: any; upd: (p: any) => void; profile: any; onDelete: () => void }) {
  const totals = useMemo(() => calcDocument({ items: doc.items, discount_percent: doc.discount_percent, small_business: profile?.small_business, tax_mode: doc.tax_mode }), [doc.items, doc.discount_percent, profile?.small_business, doc.tax_mode]);
  const setItem = (k: string, patch: any) => upd({ items: doc.items.map((i: any) => (i._k === k ? { ...i, ...patch } : i)) });
  const r = doc.recipient ?? {};
  const setR = (patch: any) => upd({ recipient: { ...r, ...patch } });
  return (
    <div className="space-y-5">
      <section>
        <div className="section-label mb-2">{tr("invoicesPaper.empfaenger")}</div>
        <CustomerPicker guildId={guildId} doc={doc} onPick={(p) => upd(p)} />
        <div className="grid grid-cols-2 gap-x-3 mt-3">
          <Input label={tr("crmDetail.firma")} value={r.company ?? ""} onChange={(e) => setR({ company: e.target.value, name: e.target.value || r.contact || "" })} />
          <Input label={tr("invoicesWorkspace.ansprechpartner")} value={r.contact ?? ""} onChange={(e) => setR({ contact: e.target.value, name: r.company || e.target.value })} />
          <div className="col-span-2"><Input label={tr("crmForms.strasse")} value={r.street ?? ""} onChange={(e) => setR({ street: e.target.value })} /></div>
          <div className="col-span-2 grid grid-cols-[1fr_2fr_1.3fr] gap-x-3">
            <Input label={tr("crmForms.plz")} value={r.zip ?? ""} onChange={(e) => setR({ zip: e.target.value })} />
            <Input label={tr("calendarEventDialog.ort")} value={r.city ?? ""} onChange={(e) => setR({ city: e.target.value })} />
            <Input label={tr("crmForms.land")} value={r.country ?? ""} onChange={(e) => setR({ country: e.target.value })} placeholder={tr("crmForms.deutschland")} />
          </div>
          <Input label={tr("crmDetail.e_mail")} value={r.email ?? ""} onChange={(e) => setR({ email: e.target.value })} />
          <Input label={tr("invoicesWorkspace.ust_idnr_kunde")} value={r.vat_id ?? ""} onChange={(e) => setR({ vat_id: e.target.value })} hint="optional" />
        </div>
      </section>

      <section>
        <div className="section-label mb-2">{tr("invoicesWorkspace.eckdaten")}</div>
        <Input label={tr("crmTemplates.betreff")} value={doc.subject ?? ""} onChange={(e) => upd({ subject: e.target.value })} />
        <div className="grid grid-cols-2 gap-x-3">
          <Input label={doc.kind === "order_confirmation" ? tr("invoicesWorkspace.datum_der_bestaetigung") : doc.kind === "credit_note" ? tr("invoicesWorkspace.gutschriftsdatum") : `${KIND_TITLE[doc.kind]}sdatum`} type="date" value={doc.issue_date ?? ""} onChange={(e) => upd({ issue_date: e.target.value })} hint={doc.issue_date ? "" : "heute"} />
          <Input label={doc.kind === "quote" ? tr("invoicesPaper.gueltig_bis") : doc.kind === "order_confirmation" ? tr("invoicesWorkspace.liefertermin") : doc.kind === "credit_note" ? tr("invoicesWorkspace.erstattung_bis") : tr("crmDetail.faellig_am")} type="date" value={doc.due_date ?? ""} onChange={(e) => upd({ due_date: e.target.value })}
            hint={doc.due_date ? "" : doc.kind === "quote" ? tr("insights.v_tage", { v: profile?.quote_valid_days ?? 30 }) : tr("insights.v_tage", { v: profile?.payment_days ?? 14 })} />
          {(doc.kind === "invoice" || doc.kind === "credit_note") && <>
            <Input label={tr("invoicesWorkspace.leistungsdatum_beginn")} type="date" value={doc.service_date ?? ""} onChange={(e) => upd({ service_date: e.target.value })} />
            <Input label={tr("invoicesWorkspace.leistungsende")} type="date" value={doc.service_end ?? ""} onChange={(e) => upd({ service_end: e.target.value })} hint={tr("invoicesWorkspace.bei_zeitraum")} />
          </>}
        </div>
        <div className="grid grid-cols-2 gap-x-3">
            <Select label={tr("invoicesWorkspace.steuerfall")} value={doc.tax_mode ?? "standard"} onChange={(e: any) => upd({ tax_mode: e.target.value })} hint={tr("invoicesWorkspace.hinweistext_erscheint_auf_dem_beleg")}>
              <option value="standard">{tr("invoicesWorkspace.normal_mit_ust")}</option><option value="reverse_charge">{tr("invoicesWorkspace.reverse_charge_13b")}</option><option value="eu_delivery">{tr("invoicesWorkspace.eu_lieferung_steuerfrei")}</option><option value="export">{tr("invoicesWorkspace.ausfuhr_steuerfrei")}</option>
            </Select>
            <Input label={tr("invoicesWorkspace.leitweg_id_kaeuferreferenz")} value={doc.buyer_reference ?? ""} onChange={(e) => upd({ buyer_reference: e.target.value })} hint={tr("invoicesWorkspace.fuer_xrechnung_behoerden")} />
            <Input label={tr("invoicesWorkspace.bestellnummer_des_kunden")} value={doc.order_reference ?? ""} onChange={(e) => upd({ order_reference: e.target.value })} hint="optional" />
          </div>
        <Textarea label={tr("invoicesWorkspace.einleitung")} value={doc.intro_text ?? ""} onChange={(e: any) => upd({ intro_text: e.target.value })} rows={2} />
      </section>

      <section>
        <div className="flex items-center mb-2"><div className="section-label">{tr("invoicesRecurring.positionen")}</div><div className="flex-1" /><span className="text-[12px] text-fg-muted">{tr("invoicesWorkspace.ziehen_zum_sortieren")}</span></div>
        <Reorder.Group axis="y" values={doc.items} onReorder={(items) => upd({ items })} className="space-y-2">
          {doc.items.map((it: any, i: number) => (
            <ItemRow key={it._k} guildId={guildId} it={it} idx={i} small={!!profile?.small_business} onChange={(p) => setItem(it._k, p)} onRemove={() => upd({ items: doc.items.filter((x: any) => x._k !== it._k) })} />
          ))}
        </Reorder.Group>
        <Button kind="secondary" size="sm" className="mt-2" icon={<Plus size={14} />} onClick={() => upd({ items: [...doc.items, emptyItem()] })}>{tr("invoicesWorkspace.position_hinzufuegen")}</Button>
      </section>

      <section className="surface p-4">
        <div className="flex items-center gap-3 mb-2">
          <span className="text-[13px] text-fg-muted">{tr("invoicesWorkspace.gesamtrabatt")}</span>
          <input className="field h-8 w-20 text-right tabular-nums" inputMode="decimal" value={doc.discount_percent ?? 0} aria-label={tr("invoicesWorkspace.gesamtrabatt_in_prozent")}
            onChange={(e) => upd({ discount_percent: e.target.value.replace(",", ".") })} />
          <span className="text-[13px] text-fg-muted">%</span>
        </div>
        <Totals totals={totals} kind={doc.kind} />
      </section>

      <section>
        <Textarea label={tr("invoicesWorkspace.schlusstext")} value={doc.outro_text ?? ""} onChange={(e: any) => upd({ outro_text: e.target.value })} rows={2} />
      </section>
      <div className="flex items-center gap-2 text-[12px] text-fg-muted"><Info size={13} />{tr("invoicesWorkspace.nummer_wird_beim_finalisieren_fortlaufend")}<div className="flex-1" /><Button kind="ghost" size="sm" icon={<Trash2 size={14} />} onClick={onDelete}>{tr("invoicesWorkspace.entwurf_loeschen")}</Button></div>
    </div>
  );
}

function Totals({ totals, kind }: { totals: ReturnType<typeof calcDocument>; kind: string }) {
  const Row = ({ l, v, strong, muted }: { l: string; v: string; strong?: boolean; muted?: boolean }) => (
    <div className={`flex justify-between py-0.5 tabular-nums ${strong ? "text-[16px] font-semibold text-fg-strong pt-2 mt-1 border-t border-[var(--separator)]" : muted ? "text-[13px] text-fg-muted" : "text-[13.5px] text-fg"}`}><span>{l}</span><span>{v}</span></div>
  );
  return (
    <div>
      {totals.discount_cents !== 0 && <><Row l="Zwischensumme" v={eur(totals.subtotal_cents)} /><Row l="Rabatt" v={`−${eur(totals.discount_cents)}`} muted /></>}
      <Row l="Netto" v={eur(totals.net_cents)} />
      {totals.tax_groups.filter((g) => g.rate > 0).map((g) => <Row key={g.rate} l={`USt. ${g.rate} %`} v={eur(g.tax_cents)} muted />)}
      <Row l={kind === "quote" ? tr("invoicesPaper.angebotssumme") : tr("calendarTimeView.gesamt")} v={eur(totals.gross_cents)} strong />
      {totals.tax_note && <div className="text-[12px] text-fg-muted mt-1.5">{totals.tax_note}</div>}
    </div>
  );
}

function MoneyInput({ cents, onChange, className = "", label }: { cents: number; onChange: (c: number) => void; className?: string; label: string }) {
  const fmt = (c: number) => (c / 100).toLocaleString(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const [txt, setTxt] = useState(fmt(cents));
  const [focus, setFocus] = useState(false);
  useEffect(() => { if (!focus) setTxt(fmt(cents)); }, [cents, focus]);
  return <input aria-label={label} className={`field h-8 text-right tabular-nums ${className}`} inputMode="decimal" value={txt}
    onFocus={(e) => { setFocus(true); setTimeout(() => e.target.select(), 0); }}
    onChange={(e) => { setTxt(e.target.value); const c = parseMoney(e.target.value); if (c != null) onChange(c); }}
    onBlur={() => { setFocus(false); const c = parseMoney(txt); setTxt(fmt(c ?? cents)); }} />;
}

function ItemRow({ guildId, it, idx, small, onChange, onRemove }: { guildId: string; it: any; idx: number; small: boolean; onChange: (p: any) => void; onRemove: () => void }) {
  const controls = useDragControls();
  const net = lineNet(it).net_cents;
  return (
    <Reorder.Item value={it} dragListener={false} dragControls={controls} className="surface p-2.5 relative" style={{ borderRadius: 14 }}
      whileDrag={{ scale: 1.02, boxShadow: "0 16px 36px -12px rgb(0 0 0 / .4)", zIndex: 5 }} transition={springSnappy}>
      <div className="flex gap-2">
        <div className="flex flex-col items-center pt-1.5 gap-1">
          <button className="cursor-grab active:cursor-grabbing text-fg-muted hover:text-fg touch-none" onPointerDown={(e) => controls.start(e)} aria-label={tr("invoicesWorkspace.position_verschieben")}><GripVertical size={15} /></button>
          <span className="text-[11px] text-fg-muted tabular-nums">{idx + 1}</span>
        </div>
        <div className="flex-1 min-w-0">
          <input className="w-full bg-transparent outline-none text-[14px] font-medium text-fg-strong placeholder:text-fg-subtle h-7 pr-[84px]" placeholder={tr("invoicesWorkspace.bezeichnung_z_b_webdesign")} value={it.title}
            onChange={(e) => onChange({ title: e.target.value })} aria-label={tr("invoicesCatalog.bezeichnung")} />
          <div className="absolute right-9 top-2"><ProductPicker guildId={guildId} onPick={(p) => onChange({ title: p.name ?? p.title, description: p.description ?? it.description, unit: p.unit || it.unit, unit_price_cents: p.unit_price_cents ?? 0, tax_rate: p.tax_rate ?? 19 })} /></div>
          <textarea className="w-full bg-transparent outline-none text-[12.5px] text-fg-muted placeholder:text-fg-subtle resize-none" rows={it.description ? Math.min(4, it.description.split("\n").length) : 1}
            placeholder={tr("invoicesWorkspace.beschreibung_optional")} value={it.description} onChange={(e) => onChange({ description: e.target.value })} aria-label={tr("guildSettings.beschreibung")} />
          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap max-md:grid max-md:grid-cols-6 max-md:gap-2">
            <input aria-label={tr("invoicesRecurring.menge")} className="field h-8 w-[68px] text-right tabular-nums max-md:w-full max-md:col-span-2 max-md:h-10" inputMode="decimal" value={String(it.quantity).replace(".", ",")}
              onChange={(e) => onChange({ quantity: e.target.value.replace(",", ".") })} />
            <input aria-label={tr("invoicesCatalog.einheit")} list="nx-units" className="field h-8 w-[84px] max-md:w-full max-md:col-span-4 max-md:h-10" value={it.unit} onChange={(e) => onChange({ unit: e.target.value })} />
            <span className="text-fg-muted text-[12px] max-md:hidden">×</span>
            <div className="flex items-center gap-1.5 max-md:col-span-3 min-w-0"><MoneyInput label={tr("invoicesWorkspace.einzelpreis")} cents={it.unit_price_cents} onChange={(c) => onChange({ unit_price_cents: c })} className="w-[104px] max-md:w-full max-md:min-w-0 max-md:h-10" />
            <span className="text-fg-muted text-[12px]">€</span></div>
            {!small && <select aria-label={tr("invoicesCatalog.ust_satz")} className="field h-8 w-[72px] max-md:w-full max-md:col-span-3 max-md:h-10" value={it.tax_rate} onChange={(e) => onChange({ tax_rate: Number(e.target.value) })}>
              <option value={19}>19 %</option><option value={7}>7 %</option><option value={0}>0 %</option></select>}
            <input aria-label={tr("invoicesWorkspace.rabatt")} title={tr("invoicesWorkspace.positionsrabatt_in")} className="field h-8 w-[58px] text-right tabular-nums max-md:w-full max-md:col-span-3 max-md:h-10" inputMode="decimal" placeholder={tr("invoicesWorkspace.rabatt")} value={Number(it.discount_percent) ? String(it.discount_percent).replace(".", ",") : ""}
              onChange={(e) => onChange({ discount_percent: e.target.value.replace(",", ".") || 0 })} />
            <div className="flex-1 max-md:hidden" />
            <span className="text-[13.5px] font-semibold tabular-nums text-fg-strong max-md:col-span-3 max-md:text-right">{eur(net)}</span>
          </div>
        </div>
        <IconButton label={tr("invoicesRecurring.position_entfernen")} size="sm" tone="danger" onClick={onRemove}><X size={14} /></IconButton>
      </div>
      <datalist id="nx-units">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
    </Reorder.Item>
  );
}

function CustomerPicker({ guildId, doc, onPick }: { guildId: string; doc: any; onPick: (p: any) => void }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => api(`/guilds/${guildId}/crm/search?q=${encodeURIComponent(q)}`).then(setRes).catch(() => {}), 120);
    return () => clearTimeout(t);
  }, [q, open]);
  const options = res ? [...res.companies.map((c: any) => ({ type: "company", ...c })), ...res.contacts.map((c: any) => ({ type: "contact", ...c }))] : [];
  const pick = async (o: any) => {
    setOpen(false); setQ("");
    const company = o.type === "company" ? await api(`/guilds/${guildId}/companies/${o.id}`) : o.company_id ? await api(`/guilds/${guildId}/companies/${o.company_id}`) : null;
    const contact = o.type === "contact" ? o : company?.contacts?.[0] && company.contacts.length === 1 ? company.contacts[0] : null;
    const addr = company?.street ? company : contact?.street ? contact : company ?? contact;
    onPick({
      company_id: company?.id ?? null, contact_id: contact?.id ?? null,
      recipient: { company: company?.name ?? "", contact: contact ? contactName(contact) : "", name: company?.name ?? (contact ? contactName(contact) : ""), street: addr?.street ?? "", zip: addr?.zip ?? "", city: addr?.city ?? "",
        country: addr?.country && addr.country !== "Deutschland" ? addr.country : "", email: contact?.email || company?.email || "", vat_id: company?.vat_id ?? "" },
    });
    playUi("tap");
  };
  const linked = doc.company_id || doc.contact_id;
  return (
    <div className="relative">
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
        <input className="field pl-9" placeholder={linked ? tr("invoicesWorkspace.anderen_kunden_aus_dem_crm") : tr("invoicesWorkspace.kunde_aus_dem_crm_suchen")} value={q}
          onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} onChange={(e) => { setQ(e.target.value); setHi(0); setOpen(true); }}
          onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(options.length - 1, h + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); } else if (e.key === "Enter" && options[hi]) { e.preventDefault(); pick(options[hi]); } }}
          aria-label={tr("invoicesWorkspace.kunde_suchen")} />
      </div>
      {linked && <div className="text-[12px] text-fg-muted mt-1.5 flex items-center gap-1.5"><CheckCircle2 size={13} className="text-ok" />{tr("invoicesWorkspace.mit_dem_crm_verknuepft_felder")}</div>}
      <AnimatePresence>
        {open && options.length > 0 && (
          <motion.div className="absolute z-20 left-0 right-0 mt-1 glass-strong rounded-xl p-1 max-h-[280px] overflow-y-auto" initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={springSnappy}>
            {options.map((o: any, i: number) => (
              <button key={o.type + o.id} onMouseDown={(e) => { e.preventDefault(); pick(o); }} onMouseEnter={() => setHi(i)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left ${i === hi ? "bg-bg-hover" : ""}`}>
                <InitialsAvatar name={o.type === "company" ? o.name : o.name} size={26} square={o.type === "company"} />
                <span className="min-w-0 flex-1"><span className="block text-[13.5px] text-fg-strong truncate">{o.name}</span>
                  <span className="block text-[12px] text-fg-muted truncate">{o.type === "company" ? [o.city, o.email].filter(Boolean).join(" · ") || tr("crmDetail.firma") : [o.company_name, o.email].filter(Boolean).join(" · ") || tr("calendarEventDialog.kontakt")}</span></span>
                {o.type === "company" ? <Building2 size={14} className="text-fg-subtle" /> : <User size={14} className="text-fg-subtle" />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ------------------------------------------------------------------ Aktionen (finalisiert)
function Actions({ doc, guildId, profile, onPay, onChanged, onOpenDoc, act }: { doc: any; guildId: string; profile: any; onPay: () => void; onChanged: (d: any) => void; onOpenDoc: (id: string) => void; act: (p: string, b?: any, m?: string) => Promise<any> }) {
  const open = doc.kind === "invoice" && (doc.status === "sent" || doc.status === "overdue");
  const rest = doc.gross_cents - doc.paid_cents;
  const [credit, setCredit] = useState(false);
  const [xr, setXr] = useState<any>(null);
  const [dun, setDun] = useState<any>(null);
  const [tpl, setTpl] = useState(false);
  const base = `/guilds/${guildId}/documents/${doc.id}`;
  const markPaid = async () => { const d = await act("pay", {}); if (d) { onChanged(d); playUi("cash"); toast(`${doc.number} als bezahlt markiert`, { kind: "success" }); } };
  const cancel = async () => {
    if (!(await confirmDialog({ title: doc.kind === "invoice" ? `Rechnung ${doc.number} stornieren?` : `${KIND_TITLE[doc.kind]} als abgelehnt markieren?`, text: doc.kind === "invoice" ? tr("invoicesWorkspace.es_wird_eine_stornorechnung_mit") : undefined, danger: true, confirm: doc.kind === "invoice" ? tr("invoicesWorkspace.stornieren") : tr("callIncomingCall.ablehnen") }))) return;
    const d = await act("cancel", {}, doc.kind === "invoice" ? tr("invoicesWorkspace.rechnung_storniert") : tr("chatCodeCards.abgelehnt"));
    if (d) { if (d.id !== doc.id) onOpenDoc(d.id); else onChanged(d); }
  };
  const convert = async (target: "invoice" | "order_confirmation") => { const d = await act("convert", { target }, target === "invoice" ? tr("invoicesWorkspace.rechnungsentwurf_erstellt") : tr("invoicesWorkspace.auftragsbestaetigung_als_entwurf_erstellt")); if (d) onOpenDoc(d.id); };
  const showXr = async () => { try { setXr(await api(`${base}/xrechnung`)); } catch (e: any) { toast(e.message, { kind: "error" }); } };
  const dunn = async () => { try { setDun(await api(`${base}/dunning`, { body: {} })); onChanged(await api(base)); } catch (e: any) { toast(e.message, { kind: "error" }); } };
  const delPay = async (pid: string) => {
    if (!(await confirmDialog({ title: "Zahlung löschen?", text: tr("invoicesWorkspace.die_zahlung_wird_entfernt_und"), danger: true, confirm: tr("chatChatPanel.loeschen") }))) return;
    try { await api(`${base}/payments/${pid}`, { method: "DELETE" }); onChanged(await api(base)); toast(tr("invoicesWorkspace.zahlung_geloescht"), { kind: "success" }); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const canCancelQuote = (doc.kind === "quote" || doc.kind === "order_confirmation") && !["declined", "accepted"].includes(doc.status);
  const label = doc.kind === "quote" ? tr("invoicesPaper.angebotssumme") : doc.kind === "order_confirmation" ? tr("invoicesPaper.auftragssumme") : doc.kind === "credit_note" ? tr("invoicesWorkspace.gutschriftbetrag") : open ? tr("insights.offen") : "Gesamtbetrag";
  return (
    <div className="space-y-5">
      <div className="surface p-4">
        <div className="text-[12.5px] text-fg-muted">{label}</div>
        <div className="text-[30px] font-semibold text-fg-strong tabular-nums tracking-tight leading-tight" style={{ fontFamily: "var(--font-display)" }}>{eur(open ? rest : doc.gross_cents)}</div>
        <div className="text-[12.5px] text-fg-muted mt-1">
          {doc.kind === "invoice" && doc.due_date && doc.status !== "paid" && doc.status !== "canceled" && <>Fällig am {fmtDate(doc.due_date)}{doc.status === "overdue" && <span className="text-danger font-medium"> {tr("invoicesWorkspace.ueberfaellig")}</span>}</>}
          {doc.status === "paid" && doc.paid_at && <span className="text-ok">Bezahlt am {fmtDate(doc.paid_at)}</span>}
          {doc.kind === "quote" && doc.due_date && <>Gültig bis {fmtDate(doc.due_date)}</>}
        </div>
        {doc.kind === "invoice" && doc.paid_cents > 0 && doc.status !== "paid" && (
          <div className="mt-3">
            <div className="h-1.5 rounded-full bg-bg-3 overflow-hidden"><motion.div className="h-full bg-ok rounded-full" initial={{ width: 0 }} animate={{ width: `${Math.min(100, (doc.paid_cents / doc.gross_cents) * 100)}%` }} transition={spring} /></div>
            <div className="text-[12px] text-fg-muted mt-1">{eur(doc.paid_cents)} von {eur(doc.gross_cents)} bezahlt</div>
          </div>
        )}
        {doc.dunning_level > 0 && <div className="text-[12.5px] text-warn mt-2">Mahnstufe {doc.dunning_level}{doc.last_dunned_on ? ` · zuletzt ${fmtDate(doc.last_dunned_on)}` : ""}</div>}
      </div>

      <div className="flex flex-wrap gap-2">
        {open && <>
          <Button kind="success" icon={<CheckCircle2 size={15} />} onClick={markPaid}>{tr("invoicesWorkspace.als_bezahlt_markieren")}</Button>
          <Button kind="secondary" icon={<CreditCard size={15} />} onClick={onPay}>{tr("invoicesWorkspace.teilzahlung_erfassen")}</Button>
        </>}
        {doc.kind === "invoice" && doc.status === "overdue" && <Button kind="secondary" icon={<AlarmClock size={15} />} onClick={dunn}>{tr("invoicesWorkspace.mahnung_erstellen")}</Button>}
        {open && <AssistMenu guildId={guildId} size="md" testId="assist-invoice" items={[{ action: "crm.dunning_text", ref: { document_id: doc.id } }]} />}
        {doc.kind === "quote" && doc.status !== "declined" && <>
          <Button kind="secondary" icon={<ClipboardCheck size={15} />} onClick={() => convert("order_confirmation")}>{tr("invoicesView.auftragsbestaetigung_erstellen")}</Button>
          <Button icon={<ArrowRightLeft size={15} />} onClick={() => convert("invoice")}>{tr("invoicesWorkspace.in_rechnung_umwandeln")}</Button>
        </>}
        {doc.kind === "order_confirmation" && doc.status !== "declined" && <Button icon={<ArrowRightLeft size={15} />} onClick={() => convert("invoice")}>{tr("invoicesWorkspace.in_rechnung_umwandeln")}</Button>}
        {(doc.kind === "quote" || doc.kind === "order_confirmation") && doc.status === "sent" && <Button kind="secondary" icon={<CheckCircle2 size={15} />} onClick={async () => { const d = await act("status", { status: "accepted" }, "Angenommen"); if (d) { onChanged(d); playUi("success"); } }}>{tr("invoicesView.angenommen")}</Button>}
        {doc.kind === "invoice" && doc.status !== "canceled" && <Button kind="secondary" icon={<Undo2 size={15} />} onClick={() => setCredit(true)}>{tr("invoicesWorkspace.gutschrift_erstellen")}</Button>}
        {(doc.kind === "invoice" || doc.kind === "credit_note") && <Button kind="secondary" icon={<FileCode2 size={15} />} onClick={showXr}>XRechnung</Button>}
        <Button kind="secondary" icon={<Mail size={15} />} onClick={() => setTpl(true)}>{tr("crmDetail.mit_vorlage_mailen")}</Button>
        <Button kind="secondary" icon={<Copy size={15} />} onClick={async () => { const d = await act("duplicate", {}, "Kopie als Entwurf erstellt"); if (d) onOpenDoc(d.id); }}>{tr("invoicesWorkspace.duplizieren")}</Button>
        {((doc.kind === "invoice" && doc.status !== "canceled") || canCancelQuote) &&
          <Button kind="ghost" icon={doc.kind === "invoice" ? <Ban size={15} /> : <XCircle size={15} />} onClick={cancel}>{doc.kind === "invoice" ? tr("invoicesWorkspace.stornieren") : tr("chatCodeCards.abgelehnt")}</Button>}
      </div>

      <div className="surface p-1.5 text-[13.5px]">
        {[
          ["Nummer", doc.number], ["Datum", fmtDate(doc.issue_date)], ["Kundennr.", doc.customer_no || "–"], ["Netto", eur(doc.net_cents)], ["USt.", eur(doc.tax_cents)],
          ...(doc.tax_mode && doc.tax_mode !== "standard" ? [["Steuerfall", ({ reverse_charge: tr("invoicesWorkspace.reverse_charge"), eu_delivery: tr("invoicesWorkspace.eu_lieferung"), export: tr("invoicesWorkspace.ausfuhr") } as any)[doc.tax_mode] ?? doc.tax_mode]] : []),
          ...(doc.buyer_reference ? [["Leitweg-ID", doc.buyer_reference]] : []),
          ["Finalisiert", doc.finalized_at ? new Date(doc.finalized_at).toLocaleString(getLocale(), { dateStyle: "medium", timeStyle: "short" }) : "–"],
        ].map(([l, v]) => <div key={l} className="flex px-3 py-1.5"><span className="w-[110px] text-fg-muted shrink-0">{l}</span><span className="text-fg-strong tabular-nums break-all">{v}</span></div>)}
      </div>

      {doc.payments?.length > 0 && (
        <div>
          <div className="section-label mb-2">{tr("connectorsshared.zahlungen")}</div>
          <div className="surface p-1.5">
            {doc.payments.map((p: any) => <div key={p.id} className="flex items-center px-3 py-1.5 text-[13.5px]"><CreditCard size={14} className="text-ok mr-2.5" /><span className="text-fg">{fmtDate(p.paid_on)}</span>{p.kind === "credit" && <Badge tone="neutral" className="ml-2">{tr("invoicesPaper.gutschrift")}</Badge>}{p.note && <span className="text-fg-muted ml-2 truncate">{p.note}</span>}<span className="ml-auto tabular-nums font-medium text-fg-strong">{eur(p.amount_cents)}</span>
              {p.kind !== "credit" && doc.kind === "invoice" && <IconButton label={tr("invoicesWorkspace.zahlung_loeschen")} size="sm" tone="danger" onClick={() => delPay(p.id)}><Trash2 size={13} /></IconButton>}</div>)}
          </div>
        </div>
      )}
      {doc.dunnings?.length > 0 && (
        <div>
          <div className="section-label mb-2">{tr("invoicesWorkspace.mahnungen")}</div>
          <div className="surface p-1.5">{doc.dunnings.map((d: any) => <div key={d.id} className="flex items-center px-3 py-1.5 text-[13.5px]"><AlarmClock size={14} className="text-warn mr-2.5" /><span className="text-fg">{d.level_name}</span><span className="text-fg-muted ml-2">{fmtDate(d.sent_on)}</span>{d.fee_cents > 0 && <span className="ml-auto tabular-nums text-fg-strong">{eur(d.fee_cents)} Gebühr</span>}</div>)}</div>
        </div>
      )}
      {doc.related?.length > 0 && (
        <div>
          <div className="section-label mb-2">{tr("invoicesWorkspace.verknuepft")}</div>
          <div className="surface p-1">
            {doc.related.map((r: any) => (
              <button key={r.id} onClick={() => onOpenDoc(r.id)} className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] hover:bg-bg-hover text-left text-[13.5px]">
                <FileCheck2 size={15} className="text-fg-muted" /><span className="text-fg-strong">{titleOf(r)} {r.number ?? "(Entwurf)"}</span><span className="ml-auto"><Badge tone={statusOf(r).tone}>{statusOf(r).label}</Badge></span>
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="text-[12px] text-fg-muted flex gap-1.5"><Lock size={13} className="shrink-0 mt-0.5" />{tr("invoicesWorkspace.festgeschriebene_dokumente_lassen_sich_nicht")}</p>
      {credit && <CreditModal doc={doc} base={base} onClose={() => setCredit(false)} onCreated={(id) => { setCredit(false); onOpenDoc(id); }} />}
      {xr && <XrModal xr={xr} onClose={() => setXr(null)} />}
      {dun && <DunningResult r={dun} onClose={() => setDun(null)} onOpenDoc={onOpenDoc} />}
      {tpl && <SendTemplateModal guildId={guildId} ctx={{ document_id: doc.id }} onClose={() => setTpl(false)} />}
    </div>
  );
}

function CreditModal({ doc, base, onClose, onCreated }: { doc: any; base: string; onClose: () => void; onCreated: (id: string) => void }) {
  const [qty, setQty] = useState<Record<number, string>>(() => Object.fromEntries(doc.items.map((it: any, i: number) => [i, String(it.quantity).replace(".", ",")])));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const lines = doc.items.map((it: any, i: number) => ({ position: i, quantity: parseFloat((qty[i] ?? "0").replace(",", ".")) || 0 })).filter((l: any) => l.quantity > 0);
  const total = calcDocument({ items: lines.map((l: any) => ({ ...doc.items[l.position], quantity: l.quantity })), discount_percent: doc.discount_percent, small_business: doc.small_business, tax_mode: doc.tax_mode }).gross_cents;
  const submit = async () => {
    if (!lines.length) return toast(tr("invoicesWorkspace.waehle_mindestens_eine_position"), { kind: "error" });
    setBusy(true);
    try { const full = lines.length === doc.items.length && lines.every((l: any) => l.quantity === Number(doc.items[l.position].quantity)); const d = await api(`${base}/credit-note`, { body: { ...(full ? {} : { lines }), reason: reason || undefined } }); playUi("success"); toast(tr("invoicesWorkspace.gutschrift_als_entwurf_angelegt"), { kind: "success" }); onCreated(d.id); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Modal title={tr("invoicesWorkspace.gutschrift_erstellen")} subtitle={`zu ${doc.number}`} icon={<Undo2 size={18} />} size="md" onClose={onClose}
      footer={<><span className="text-[13px] text-fg-muted mr-auto">{tr("invoicesWorkspace.gutschrift_ca")} <b className="text-fg-strong tabular-nums">{eur(total)}</b></span><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button loading={busy} onClick={submit}>{tr("invoicesWorkspace.entwurf_anlegen")}</Button></>}>
      <div className="text-[12.5px] text-fg-muted mb-2">Menge je Position anpassen (0 = nicht gutschreiben). Die Gutschrift wird als Entwurf angelegt, beim Finalisieren mit der Rechnung verrechnet.</div>
      <div className="space-y-1.5 mb-3">{doc.items.map((it: any, i: number) => (
        <div key={i} className="flex items-center gap-2"><span className="flex-1 min-w-0 truncate text-[13.5px] text-fg-strong">{it.title}</span><span className="text-[12px] text-fg-muted">von {String(it.quantity).replace(".", ",")}</span>
          <input className="field h-8 w-20 text-right tabular-nums" aria-label={`Menge Position ${i + 1}`} inputMode="decimal" value={qty[i] ?? ""} onChange={(e) => setQty({ ...qty, [i]: e.target.value })} /></div>))}</div>
      <Input label={tr("invoicesWorkspace.grund_optional")} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={tr("invoicesWorkspace.z_b_retoure_preisnachlass")} />
    </Modal>
  );
}

function XrModal({ xr, onClose }: { xr: any; onClose: () => void }) {
  const download = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([xr.xml], { type: "application/xml" })); a.download = xr.filename ?? "xrechnung.xml"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  const tone = (l: string) => (l === "error" ? "text-danger" : l === "warn" ? "text-warn" : "text-fg-muted");
  return (
    <Modal title={tr("invoicesWorkspace.xrechnung_export_hilfe")} subtitle={xr.format} icon={<FileCode2 size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>{tr("callRoster.schliessen")}</Button><Button icon={<Printer size={14} />} onClick={download}>{tr("invoicesWorkspace.xml_herunterladen")}</Button></>}>
      <div className="surface p-3 mb-3 text-[12.5px] text-fg-muted" style={{ background: "color-mix(in oklab, var(--warn) 8%, var(--glass))" }}>{tr("invoicesWorkspace.die_xml_datei_ubl_2")} <b className="text-fg-strong">nicht</b> {tr("invoicesWorkspace.mit_dem_offiziellen_kosit_validator")}</div>
      {xr.issues.length === 0 ? <div className="text-[13.5px] text-ok mb-2">{tr("invoicesWorkspace.keine_auffaelligkeiten_bei_den_eigenen")}</div>
        : <ul className="space-y-1.5 mb-3">{xr.issues.map((i: any, k: number) => <li key={k} className="text-[13px] flex gap-2"><span className={`font-medium w-14 shrink-0 ${tone(i.level)}`}>{i.level === "error" ? tr("designsounds.fehler") : i.level === "warn" ? tr("invoicesWorkspace.hinweis") : "Info"}</span><span className="text-fg">{i.text}</span></li>)}</ul>}
      <pre className="surface p-3 text-[11.5px] leading-snug overflow-auto max-h-[240px] text-fg-muted whitespace-pre-wrap break-all">{xr.xml.slice(0, 3000)}{xr.xml.length > 3000 ? "\n…" : ""}</pre>
    </Modal>
  );
}

function PayModal({ doc, base, onClose, onPaid }: { doc: any; base: string; onClose: () => void; onPaid: (d: any) => void }) {
  const rest = doc.gross_cents - doc.paid_cents;
  const [amount, setAmount] = useState((rest / 100).toLocaleString(getLocale(), { minimumFractionDigits: 2 }));
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    const c = parseMoney(amount);
    if (!c || c <= 0) return toast(tr("invoicesWorkspace.betrag_ist_ungueltig"), { kind: "error" });
    setBusy(true);
    try {
      const d = await api(`${base}/pay`, { body: { amount_cents: c, paid_on: date, note } });
      playUi("cash");
      toast(d.fully_paid ? tr("invoicesWorkspace.number_vollstaendig_bezahlt", { number: doc.number }) : tr("invoicesWorkspace.zahlung_ueber_v_erfasst", { v: eur(c) }), { kind: "success" });
      onPaid(d); onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Modal title={tr("invoicesWorkspace.zahlung_erfassen")} subtitle={`${doc.number} · offen ${eur(rest)}`} icon={<CreditCard size={18} />} size="sm" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button kind="success" loading={busy} onClick={submit}>{tr("invoicesWorkspace.zahlung_buchen")}</Button></>}>
      <Input label={tr("invoicesWorkspace.betrag")} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" autoFocus onKeyDown={(e) => e.key === "Enter" && submit()} />
      <Input label={tr("invoicesWorkspace.zahlungsdatum")} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <Input label={tr("crmDetail.notiz")} value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr("invoicesWorkspace.z_b_ueberweisung_sparkasse")} hint="optional" />
    </Modal>
  );
}
