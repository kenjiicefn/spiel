// Mahnwesen: überfällige Rechnungen, Mahnstufen mit Frist/Gebühr, Text aus Vorlage.
import { t } from "../../i18n";
import { useState } from "react";
import { AlarmClock, Copy, Send, ShieldAlert } from "lucide-react";
import { api } from "../../api";
import { Badge, Button, Input, Modal, Textarea, toast, useIsMobile } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { HubEmpty, SkelRows, rise } from "../tasks/hubkit";
import { InitialsAvatar, eur, fmtDate, useHubData } from "../crm/shared";

export function DunningTab({ guildId, canWrite, onOpenDoc, onChanged }: { guildId: string; canWrite: boolean; onOpenDoc: (id: string) => void; onChanged: () => void }) {
  const o = useHubData<any>(guildId, ["invoices"], `/guilds/${guildId}/dunning/overdue`, null);
  const [busy, setBusy] = useState<string | null>(null);
  const [res, setRes] = useState<any>(null);
  const mobile = useIsMobile();
  const run = async (d: any, level?: number) => {
    setBusy(d.id);
    try { const r = await api(`/guilds/${guildId}/documents/${d.id}/dunning`, { body: level ? { level } : {} }); playUi("success"); setRes(r); o.reload(); onChanged(); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(null); }
  };
  const data = o.data;
  return (
    <div className="p-4 md:p-5 pt-4">
      {!data ? <SkelRows n={4} h="h-14" /> : <>
        <div className="flex items-center gap-3 flex-wrap mb-3">
          <div className="text-[13.5px] text-fg-muted flex-1 min-w-[220px]">
            {data.documents.length ? <><b className="text-fg-strong">{data.documents.length}</b> überfällige {data.documents.length === 1 ? t("invoicesDunning.rechnung") : t("invoicesDunning.rechnungen")} mit <b className="text-danger tabular-nums">{eur(data.total_open_cents)}</b> offen</> : t("invoicesDunning.alles_im_gruenen_bereich")}
          </div>
          <div className="text-[12px] text-fg-muted">Stufen: {data.levels.map((l: any) => `${l.name} ab ${l.after_days} T.${l.fee_cents ? ` (${eur(l.fee_cents)})` : ""}`).join(" → ")}</div>
        </div>
        {!data.documents.length ? <HubEmpty icon={<ShieldAlert size={28} />} color="#30d158" title={t("invoicesDunning.keine_ueberfaelligen_rechnungen")} text={t("invoicesDunning.sobald_eine_rechnung_ihr_zahlungsziel")} />
          : <div className="surface overflow-hidden">{data.documents.map((d: any, i: number) => {
            const who = d.recipient?.company || d.recipient?.name || "–";
            return (
              <div key={d.id} style={rise(i).style} className={`${rise(i).className} px-3.5 py-3 flex items-center gap-3 border-b border-[var(--separator)] last:border-0 ${mobile ? "flex-wrap" : ""}`}>
                <InitialsAvatar name={who} size={34} square={!!d.recipient?.company} />
                <button onClick={() => onOpenDoc(d.id)} className="min-w-0 flex-1 text-left" style={{ minWidth: mobile ? "55%" : undefined }}>
                  <div className="text-[14px] font-medium text-fg-strong truncate">{who}</div>
                  <div className="text-[12.5px] text-fg-muted truncate"><span className="tabular-nums">{d.number}</span> · fällig {fmtDate(d.due_date)} · <span className="text-danger font-medium">{t("invoicesDunning.days_overdue_tage_ueberfaellig", { days_overdue: d.days_overdue })}</span></div>
                </button>
                <div className="text-right"><div className="text-[14px] font-semibold tabular-nums text-fg-strong">{eur(d.open_cents)}</div>{d.level_name && <Badge tone="warn">{d.level_name}</Badge>}</div>
                {canWrite && (d.suggestion
                  ? <Button size="sm" icon={<AlarmClock size={14} />} loading={busy === d.id} onClick={() => run(d)}>{d.suggestion.name}</Button>
                  : <span className="text-[12px] text-fg-muted text-right min-w-[120px]">{d.next_in_days != null ? t("invoicesDunning.naechste_stufe_in_next_in", { next_in_days: d.next_in_days }) : t("invoicesDunning.hoechste_stufe_erreicht")}{d.next_in_days != null && <Button kind="ghost" size="sm" className="ml-1" loading={busy === d.id} onClick={() => run(d, d.dunning_level + 1)}>jetzt</Button>}</span>)}
              </div>
            );
          })}</div>}
        <p className="text-[11.5px] text-fg-muted mt-3">Hinweis: Mahngebühren und Verzugszinsen müssen vertraglich/gesetzlich zulässig sein – bitte im Zweifel rechtlich prüfen. Stufen, Fristen, Gebühren und Zinssatz stellst du unter Einstellungen → Mahnwesen ein.</p>
      </>}
      {res && <DunningResult r={res} onClose={() => setRes(null)} onOpenDoc={onOpenDoc} />}
    </div>
  );
}

export function DunningResult({ r, onClose, onOpenDoc }: { r: any; onClose: () => void; onOpenDoc: (id: string) => void }) {
  const [subject, setSubject] = useState(r.subject), [body, setBody] = useState(r.body), [to, setTo] = useState(r.to ?? "");
  const mail = () => { window.location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`; };
  const copy = async () => { await navigator.clipboard?.writeText(`${subject}\n\n${body}`); toast(t("chatMessageItem.text_kopiert"), { kind: "success" }); };
  return (
    <Modal title={r.level_name} subtitle={`Neue Frist ${fmtDate(r.new_due_date)}`} icon={<AlarmClock size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="ghost" onClick={() => { onClose(); onOpenDoc(r.document.id); }}>{t("invoicesDunning.rechnung_oeffnen")}</Button><div className="flex-1" /><Button kind="secondary" icon={<Copy size={14} />} onClick={copy}>{t("modals.kopieren")}</Button><Button icon={<Send size={14} />} onClick={mail}>{t("crmTemplates.in_mailprogramm_oeffnen")}</Button></>}>
      <div className="grid grid-cols-4 gap-2 mb-4 max-md:grid-cols-2">
        {[["Offen", r.open_cents], [t("crmTemplates.gebuehr"), r.fee_cents], ["Zinsen", r.interest_cents], ["Gesamt", r.total_cents]].map(([l, v]) => (
          <div key={l as string} className="surface px-3 py-2"><div className="text-[11.5px] text-fg-muted">{l}</div><div className={`text-[15px] font-semibold tabular-nums ${l === "Gesamt" ? "text-fg-strong" : "text-fg"}`}>{eur(v as number)}</div></div>
        ))}
      </div>
      <Input label={t("crmTemplates.an")} value={to} onChange={(e) => setTo(e.target.value)} placeholder="empfaenger@beispiel.de" />
      <Input label={t("crmTemplates.betreff")} value={subject} onChange={(e) => setSubject(e.target.value)} />
      <Textarea label={t("invoicesDunning.text_aus_vorlage_du_kannst")} rows={11} value={body} onChange={(e: any) => setBody(e.target.value)} />
      <p className="text-[12px] text-fg-muted">Die Mahnung ist im Verlauf der Rechnung festgehalten. Versand erfolgt über dein Mailprogramm; hänge die Rechnung als PDF an.</p>
    </Modal>
  );
}
