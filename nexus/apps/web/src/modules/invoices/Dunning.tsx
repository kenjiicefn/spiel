// Mahnwesen: überfällige Rechnungen, Mahnstufen mit Frist/Gebühr, Text aus Vorlage.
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
            {data.documents.length ? <><b className="text-fg-strong">{data.documents.length}</b> überfällige {data.documents.length === 1 ? "Rechnung" : "Rechnungen"} mit <b className="text-danger tabular-nums">{eur(data.total_open_cents)}</b> offen</> : "Alles im grünen Bereich."}
          </div>
          <div className="text-[12px] text-fg-muted">Stufen: {data.levels.map((l: any) => `${l.name} ab ${l.after_days} T.${l.fee_cents ? ` (${eur(l.fee_cents)})` : ""}`).join(" → ")}</div>
        </div>
        {!data.documents.length ? <HubEmpty icon={<ShieldAlert size={28} />} color="#30d158" title="Keine überfälligen Rechnungen" text="Sobald eine Rechnung ihr Zahlungsziel überschreitet, erscheint sie hier mit der passenden Mahnstufe." />
          : <div className="surface overflow-hidden">{data.documents.map((d: any, i: number) => {
            const who = d.recipient?.company || d.recipient?.name || "–";
            return (
              <div key={d.id} style={rise(i).style} className={`${rise(i).className} px-3.5 py-3 flex items-center gap-3 border-b border-[var(--separator)] last:border-0 ${mobile ? "flex-wrap" : ""}`}>
                <InitialsAvatar name={who} size={34} square={!!d.recipient?.company} />
                <button onClick={() => onOpenDoc(d.id)} className="min-w-0 flex-1 text-left" style={{ minWidth: mobile ? "55%" : undefined }}>
                  <div className="text-[14px] font-medium text-fg-strong truncate">{who}</div>
                  <div className="text-[12.5px] text-fg-muted truncate"><span className="tabular-nums">{d.number}</span> · fällig {fmtDate(d.due_date)} · <span className="text-danger font-medium">{d.days_overdue} Tage überfällig</span></div>
                </button>
                <div className="text-right"><div className="text-[14px] font-semibold tabular-nums text-fg-strong">{eur(d.open_cents)}</div>{d.level_name && <Badge tone="warn">{d.level_name}</Badge>}</div>
                {canWrite && (d.suggestion
                  ? <Button size="sm" icon={<AlarmClock size={14} />} loading={busy === d.id} onClick={() => run(d)}>{d.suggestion.name}</Button>
                  : <span className="text-[12px] text-fg-muted text-right min-w-[120px]">{d.next_in_days != null ? `nächste Stufe in ${d.next_in_days} Tg.` : "höchste Stufe erreicht"}{d.next_in_days != null && <Button kind="ghost" size="sm" className="ml-1" loading={busy === d.id} onClick={() => run(d, d.dunning_level + 1)}>jetzt</Button>}</span>)}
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
  const copy = async () => { await navigator.clipboard?.writeText(`${subject}\n\n${body}`); toast("Text kopiert", { kind: "success" }); };
  return (
    <Modal title={r.level_name} subtitle={`Neue Frist ${fmtDate(r.new_due_date)}`} icon={<AlarmClock size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="ghost" onClick={() => { onClose(); onOpenDoc(r.document.id); }}>Rechnung öffnen</Button><div className="flex-1" /><Button kind="secondary" icon={<Copy size={14} />} onClick={copy}>Kopieren</Button><Button icon={<Send size={14} />} onClick={mail}>In Mailprogramm öffnen</Button></>}>
      <div className="grid grid-cols-4 gap-2 mb-4 max-md:grid-cols-2">
        {[["Offen", r.open_cents], ["Gebühr", r.fee_cents], ["Zinsen", r.interest_cents], ["Gesamt", r.total_cents]].map(([l, v]) => (
          <div key={l as string} className="surface px-3 py-2"><div className="text-[11.5px] text-fg-muted">{l}</div><div className={`text-[15px] font-semibold tabular-nums ${l === "Gesamt" ? "text-fg-strong" : "text-fg"}`}>{eur(v as number)}</div></div>
        ))}
      </div>
      <Input label="An" value={to} onChange={(e) => setTo(e.target.value)} placeholder="empfaenger@beispiel.de" />
      <Input label="Betreff" value={subject} onChange={(e) => setSubject(e.target.value)} />
      <Textarea label="Text (aus Vorlage – du kannst ihn anpassen)" rows={11} value={body} onChange={(e: any) => setBody(e.target.value)} />
      <p className="text-[12px] text-fg-muted">Die Mahnung ist im Verlauf der Rechnung festgehalten. Versand erfolgt über dein Mailprogramm; hänge die Rechnung als PDF an.</p>
    </Modal>
  );
}
