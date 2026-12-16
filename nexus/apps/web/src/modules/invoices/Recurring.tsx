// Wiederkehrende Rechnungen: Vorlage mit Intervall → legt automatisch Entwürfe an (nie automatisch versendet).
import { t, getLocale } from "../../i18n";
import { useEffect, useState } from "react";
import { Play, Plus, Repeat, Trash2 } from "lucide-react";
import { api } from "../../api";
import { Badge, Button, Input, Modal, Select, Switch, Textarea, confirmDialog, toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { HubEmpty, SkelRows, rise } from "../tasks/hubkit";
import { InitialsAvatar, eur, fmtDate, todayIso, useHubData } from "../crm/shared";
import { calcDocument, parseMoney } from "./calc";

export function RecurringTab({ guildId, canWrite, onOpenDoc }: { guildId: string; canWrite: boolean; onOpenDoc: (id: string) => void }) {
  const list = useHubData<any[]>(guildId, ["invoices"], `/guilds/${guildId}/recurring`, []);
  const [edit, setEdit] = useState<any | null>(null);
  const run = async (r: any) => {
    try { const x = await api(`/guilds/${guildId}/recurring/${r.id}/run`, { body: {} }); toast(x.created ? `${x.created} Entwurf${x.created > 1 ? "e" : ""} angelegt` : t("invoicesRecurring.noch_nichts_faellig"), { kind: x.created ? "success" : "info" }); list.reload(); if (x.documents?.length === 1) onOpenDoc(x.documents[0]); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const newOne = () => setEdit({ name: "", items: [{ title: "", description: "", quantity: 1, unit: t("invoicesRecurring.pauschal"), unit_price_cents: 0, tax_rate: 19, discount_percent: 0 }], interval_unit: "month", interval_count: 1, start_date: todayIso(), end_date: "", subject: "Rechnung {{monat}}", active: true });
  return (
    <div className="p-4 md:p-5 pt-4">
      <div className="flex items-center gap-3 mb-3"><div className="text-[13px] text-fg-muted flex-1">{t("invoicesRecurring.zum_termin_wird_automatisch_ein")} <b className="text-fg-strong">{t("invoicesPaper.entwurf")}</b> {t("invoicesRecurring.angelegt_du_pruefst_finalisierst_und")}</div>{canWrite && <Button icon={<Plus size={15} />} onClick={newOne}>{t("invoicesRecurring.wiederkehrende_rechnung")}</Button>}</div>
      {list.loading && !list.data.length ? <SkelRows n={3} h="h-16" />
        : !list.data.length ? <HubEmpty icon={<Repeat size={28} />} color="#ff9f0a" title={t("invoicesRecurring.keine_wiederkehrenden_rechnungen")} text={t("invoicesRecurring.fuer_wartungsvertraege_abos_oder_retainer")} actions={canWrite && <Button icon={<Plus size={15} />} onClick={newOne}>{t("onboarding.einrichten")}</Button>} />
        : <div className="surface overflow-hidden">{list.data.map((r, i) => {
          const gross = calcDocument({ items: r.items, discount_percent: r.discount_percent }).gross_cents;
          const who = r.company_name || r.contact_name || "–";
          return (
            <div key={r.id} style={rise(i).style} className={`${rise(i).className} px-3.5 py-3 flex items-center gap-3 border-b border-[var(--separator)] last:border-0 flex-wrap ${r.active ? "" : "opacity-60"}`}>
              <InitialsAvatar name={who} size={34} square />
              <button onClick={() => canWrite && setEdit({ ...r, end_date: r.end_date ?? "" })} className="min-w-0 flex-1 text-left" style={{ minWidth: "50%" }}>
                <div className="text-[14px] font-medium text-fg-strong truncate">{r.name}</div>
                <div className="text-[12.5px] text-fg-muted truncate">{who} · alle {r.interval_label} · {r.run_count}× erzeugt{r.next_run ? t("invoicesRecurring.naechster_lauf_v", { v: fmtDate(r.next_run) }) : ""}</div>
              </button>
              <div className="text-right"><div className="text-[14px] font-semibold tabular-nums text-fg-strong">{eur(gross)}</div><Badge tone={r.active ? "ok" : "neutral"}>{r.active ? t("userSettings.aktiv") : r.next_run ? t("connectorsProviderSheet.pausiert") : t("chatMessageItem.beendet")}</Badge></div>
              {canWrite && <Button size="sm" kind="secondary" icon={<Play size={13} />} onClick={() => run(r)} disabled={!r.active || !r.next_run || r.next_run > todayIso()} title={t("invoicesRecurring.faellige_entwuerfe_jetzt_anlegen")}>{t("invoicesRecurring.jetzt")}</Button>}
            </div>
          );
        })}</div>}
      {edit && <RecurringModal guildId={guildId} r={edit} onClose={() => { setEdit(null); list.reload(); }} />}
    </div>
  );
}

function RecurringModal({ guildId, r, onClose }: { guildId: string; r: any; onClose: () => void }) {
  const [f, setF] = useState<any>({ ...r, items: r.items.map((i: any) => ({ ...i })) });
  const [customers, setCustomers] = useState<any>({ companies: [], contacts: [] });
  const [busy, setBusy] = useState(false);
  useEffect(() => { Promise.all([api<any[]>(`/guilds/${guildId}/companies`), api<any[]>(`/guilds/${guildId}/contacts`)]).then(([companies, contacts]) => setCustomers({ companies, contacts })).catch(() => {}); }, []);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const setItem = (i: number, p: any) => setF({ ...f, items: f.items.map((x: any, j: number) => (j === i ? { ...x, ...p } : x)) });
  const total = calcDocument({ items: f.items.map((i: any) => ({ ...i, quantity: Number(i.quantity) || 0 })), discount_percent: Number(f.discount_percent) || 0 }).gross_cents;
  const save = async () => {
    if (!f.name.trim()) return toast(t("crmTemplates.bitte_einen_namen_eingeben"), { kind: "error" });
    if (!f.company_id && !f.contact_id) return toast(t("invoicesRecurring.bitte_einen_kunden_waehlen"), { kind: "error" });
    setBusy(true);
    try {
      const body = { name: f.name, company_id: f.company_id || null, contact_id: f.contact_id || null, subject: f.subject, intro_text: f.intro_text ?? "", outro_text: f.outro_text ?? "", discount_percent: Number(f.discount_percent) || 0,
        items: f.items.filter((i: any) => i.title.trim()).map((i: any) => ({ title: i.title, description: i.description ?? "", quantity: Number(i.quantity) || 1, unit: i.unit || t("invoicesCatalog.stk"), unit_price_cents: i.unit_price_cents, tax_rate: Number(i.tax_rate), discount_percent: Number(i.discount_percent) || 0 })),
        interval_unit: f.interval_unit, interval_count: Number(f.interval_count) || 1, start_date: f.start_date, end_date: f.end_date || null, active: !!f.active };
      if (r.id) await api(`/guilds/${guildId}/recurring/${r.id}`, { method: "PATCH", body }); else await api(`/guilds/${guildId}/recurring`, { body });
      playUi("success"); toast(t("chatChatPanel.gespeichert"), { kind: "success" }); onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const del = async () => { if (!(await confirmDialog({ title: "Wiederkehrende Rechnung löschen?", text: t("invoicesRecurring.bereits_erzeugte_rechnungen_bleiben_erhalten"), confirm: t("chatChatPanel.loeschen"), danger: true }))) return; await api(`/guilds/${guildId}/recurring/${r.id}`, { method: "DELETE" }); onClose(); };
  return (
    <Modal title={r.id ? t("invoicesRecurring.wiederkehrende_rechnung") : t("invoicesRecurring.neue_wiederkehrende_rechnung")} icon={<Repeat size={18} />} size="lg" onClose={onClose}
      footer={<>{r.id && <Button kind="ghost" icon={<Trash2 size={14} />} onClick={del}>{t("chatChatPanel.loeschen")}</Button>}<div className="flex-1" /><span className="text-[13px] text-fg-muted mr-2">{t("invoicesRecurring.pro_rechnung")} <b className="text-fg-strong tabular-nums">{eur(total)}</b> brutto</span><Button kind="secondary" onClick={onClose}>{t("chatChatDialogs.abbrechen")}</Button><Button loading={busy} onClick={save}>{t("chatMessageItem.speichern")}</Button></>}>
      <div className="grid grid-cols-2 gap-x-3">
        <Input label={t("invoicesRecurring.name_intern")} value={f.name} onChange={set("name")} autoFocus placeholder={t("invoicesRecurring.z_b_wartungsvertrag_muster_gmbh")} />
        <Select label={t("calendarTimeExtras.kunde")} value={f.company_id ? `c:${f.company_id}` : f.contact_id ? `p:${f.contact_id}` : ""} onChange={(e: any) => { const v = e.target.value; setF({ ...f, company_id: v.startsWith("c:") ? v.slice(2) : null, contact_id: v.startsWith("p:") ? v.slice(2) : null }); }}>
          <option value="">{t("invoicesRecurring.waehlen")}</option>
          <optgroup label={t("crmView.firmen")}>{customers.companies.map((c: any) => <option key={c.id} value={`c:${c.id}`}>{c.name}</option>)}</optgroup>
          <optgroup label={t("crmView.kontakte")}>{customers.contacts.map((c: any) => <option key={c.id} value={`p:${c.id}`}>{[c.first_name, c.last_name].filter(Boolean).join(" ") || c.email}</option>)}</optgroup>
        </Select>
        <Input label={t("invoicesRecurring.wiederholen_alle")} type="number" min={1} value={f.interval_count} onChange={set("interval_count")} />
        <Select label={t("calendarEventDialog.intervall")} value={f.interval_unit} onChange={set("interval_unit")}><option value="week">Woche(n)</option><option value="month">Monat(e)</option><option value="quarter">Quartal(e)</option><option value="year">Jahr(e)</option></Select>
        <Input label={t("invoicesRecurring.erster_termin")} type="date" value={f.start_date} onChange={set("start_date")} disabled={r.run_count > 0} hint={r.run_count > 0 ? "gesperrt, da schon gelaufen" : ""} />
        <Input label={t("invoicesRecurring.letzter_termin")} type="date" value={f.end_date ?? ""} onChange={set("end_date")} hint="optional" />
        <div className="col-span-2"><Input label={t("crmTemplates.betreff")} value={f.subject} onChange={set("subject")} hint="{{monat}} {{jahr}} {{quartal}} {{zeitraum}}" /></div>
      </div>
      <div className="section-label mb-2">{t("invoicesRecurring.positionen")}</div>
      <div className="space-y-2">
        {f.items.map((it: any, i: number) => (
          <div key={i} className="surface p-2.5 grid grid-cols-[1fr_70px_80px_110px_74px_auto] gap-2 items-center max-md:grid-cols-2" style={{ borderRadius: 14 }}>
            <input className="field h-8 max-md:col-span-2" aria-label={t("invoicesCatalog.bezeichnung")} placeholder="Bezeichnung, z. B. Wartung {{monat}}" value={it.title} onChange={(e) => setItem(i, { title: e.target.value })} />
            <input className="field h-8 text-right tabular-nums" aria-label={t("invoicesRecurring.menge")} value={String(it.quantity).replace(".", ",")} onChange={(e) => setItem(i, { quantity: e.target.value.replace(",", ".") })} />
            <input className="field h-8" aria-label={t("invoicesCatalog.einheit")} value={it.unit} onChange={(e) => setItem(i, { unit: e.target.value })} />
            <input className="field h-8 text-right tabular-nums" aria-label={t("invoicesRecurring.einzelpreis_netto")} defaultValue={(it.unit_price_cents / 100).toLocaleString(getLocale(), { minimumFractionDigits: 2 })} onBlur={(e) => { const c = parseMoney(e.target.value); if (c != null) setItem(i, { unit_price_cents: c }); }} />
            <select className="field h-8" aria-label={t("invoicesCatalog.ust_satz")} value={it.tax_rate} onChange={(e) => setItem(i, { tax_rate: Number(e.target.value) })}><option value={19}>19 %</option><option value={7}>7 %</option><option value={0}>0 %</option></select>
            <Button kind="ghost" size="sm" onClick={() => setF({ ...f, items: f.items.filter((_: any, j: number) => j !== i) })} disabled={f.items.length < 2} aria-label={t("invoicesRecurring.position_entfernen")}>×</Button>
          </div>
        ))}
      </div>
      <Button kind="secondary" size="sm" className="mt-2" icon={<Plus size={14} />} onClick={() => setF({ ...f, items: [...f.items, { title: "", description: "", quantity: 1, unit: t("invoicesRecurring.pauschal"), unit_price_cents: 0, tax_rate: 19, discount_percent: 0 }] })}>Position</Button>
      <div className="mt-4"><Textarea label={t("invoicesRecurring.einleitung_optional_sonst_standardtext")} rows={2} value={f.intro_text ?? ""} onChange={set("intro_text")} /></div>
      {r.id && <div className="mt-2"><Switch checked={!!f.active} onChange={(v: boolean) => setF({ ...f, active: v })} label={t("userSettings.aktiv")} /></div>}
    </Modal>
  );
}
