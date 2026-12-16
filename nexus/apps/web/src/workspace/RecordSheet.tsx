// Datensatz-Details als Schublade rechts – alle Felder bearbeitbar.
import { t } from "../i18n";
import { useRef, useState } from "react";
import { Trash2, Upload, ExternalLink, X } from "lucide-react";
import { Sheet, Button, Avatar, toast, Spinner } from "../components/ui";
import { fileUrl, fmtTime } from "../api";
import { uploadFile } from "../upload";
import { type Field, type Row, fieldIcon, OptionPill, CheckBox, isImageUrl, fileNameOf, optionColor, isCalc } from "./dbShared";
import { RelationPicker, CalcCell } from "./DbExtras";

export function FieldInput({ f, value, onChange, people, guildId, autoFocus, tableId, row }: { f: Field; value: any; onChange: (v: any) => void; people: any[]; guildId: string | null; autoFocus?: boolean; tableId?: string; row?: Row }) {
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const base = "field h-9";
  switch (f.type) {
    case "formula": case "rollup": return row ? <div className="-mx-3"><CalcCell r={row} f={f} /></div> : <span className="text-[12.5px] text-fg-subtle">{t("workspaceRecordSheet.wird_automatisch_berechnet")}</span>;
    case "relation": return tableId ? <RelationPicker tableId={tableId} field={f} value={Array.isArray(value) ? value : []} links={row?.links?.[f.id] ?? []} onChange={onChange} /> : <span className="text-[12.5px] text-fg-subtle">{t("workspaceRecordSheet.im_formular_nicht_verfuegbar")}</span>;
    case "checkbox": return <div className="h-9 flex items-center"><CheckBox checked={!!value} onChange={onChange} label={f.name} /></div>;
    case "select": return (
      <div className="flex flex-wrap gap-1.5 py-1">
        {(f.options ?? []).map((o) => (
          <button key={o} onClick={() => onChange(value === o ? null : o)} className={`press rounded-full transition-opacity ${value === o ? "" : "opacity-45 hover:opacity-80"}`}
            style={value === o ? { boxShadow: `0 0 0 1.5px ${optionColor(o, f.options)}` } : undefined}><OptionPill value={o} options={f.options} /></button>
        ))}
        {!f.options?.length && <span className="text-[12.5px] text-fg-subtle">{t("workspaceRecordSheet.keine_optionen_lege_sie_unter")}</span>}
      </div>
    );
    case "multiselect": {
      const arr: string[] = Array.isArray(value) ? value : [];
      const opts = [...new Set([...(f.options ?? []), ...arr])];
      return (
        <div className="flex flex-wrap gap-1.5 py-1">
          {opts.map((o) => {
            const on = arr.includes(o);
            return <button key={o} onClick={() => onChange(on ? arr.filter((x) => x !== o) : [...arr, o])} className={`press rounded-full ${on ? "" : "opacity-45 hover:opacity-80"}`}><OptionPill value={o} options={f.options} /></button>;
          })}
          {!opts.length && <input className={base} placeholder={t("workspaceRecordSheet.werte_mit_komma_trennen")} onBlur={(e) => e.target.value && onChange(e.target.value)} />}
        </div>
      );
    }
    case "person": return (
      <select className={base} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">{t("socialEditor.niemand")}</option>
        {people.map((p) => <option key={p.id} value={p.id}>{p.nick ?? p.display_name}</option>)}
      </select>
    );
    case "date": return <input type="date" className={base} defaultValue={value ?? ""} onChange={(e) => onChange(e.target.value || null)} />;
    case "number": return <input type="number" className={base + " tabular-nums"} defaultValue={value ?? ""} autoFocus={autoFocus} onBlur={(e) => String(value ?? "") !== e.target.value && onChange(e.target.value === "" ? null : e.target.value)} />;
    case "url": return (
      <div className="flex gap-1.5">
        <input className={base} defaultValue={value ?? ""} placeholder="https://" autoFocus={autoFocus} onBlur={(e) => e.target.value !== (value ?? "") && onChange(e.target.value)} />
        {value && <a href={value} target="_blank" rel="noreferrer" className="w-9 h-9 shrink-0 rounded-[10px] flex items-center justify-center text-fg-muted hover:text-fg-strong hover:bg-bg-hover" aria-label={t("databaseView.link_oeffnen")}><ExternalLink size={15} /></a>}
      </div>
    );
    case "file": return (
      <div className="flex flex-col gap-2">
        {value && (isImageUrl(value)
          ? <img src={value} alt="" className="rounded-xl max-h-48 object-cover w-full border border-[var(--separator)]" />
          : <a href={value} target="_blank" rel="noreferrer" className="text-[13px] text-brand truncate">{fileNameOf(value)}</a>)}
        <div className="flex gap-2">
          <Button kind="secondary" size="sm" icon={busy ? <Spinner size={13} /> : <Upload size={13} />} onClick={() => fileRef.current?.click()}>{value ? t("workspaceRecordSheet.ersetzen") : t("workspaceRecordSheet.datei_hochladen")}</Button>
          {value && <Button kind="ghost" size="sm" icon={<X size={13} />} onClick={() => onChange(null)}>{t("callRoster.entfernen")}</Button>}
        </div>
        <input ref={fileRef} type="file" hidden onChange={async (e) => {
          const file = e.target.files?.[0]; if (!file) return;
          setBusy(true);
          try { const r = await uploadFile(file, { guildId, asset: true }); onChange(fileUrl(r.id, r.name)); } catch (err: any) { toast(err.message, { kind: "error" }); }
          finally { setBusy(false); e.target.value = ""; }
        }} />
      </div>
    );
    default: return <input className={base} defaultValue={value ?? ""} autoFocus={autoFocus} onBlur={(e) => e.target.value !== (value ?? "") && onChange(e.target.value)} />;
  }
}

export function RecordSheet({ row, fields, people, guildId, tableId, onUpdate, onDelete, onClose }: {
  tableId?: string; row: Row; fields: Field[]; people: any[]; guildId: string | null; onUpdate: (fid: string, v: any) => void; onDelete: () => void; onClose: () => void;
}) {
  const titleF = fields[0];
  void isCalc;
  const creator = people.find((p) => p.id === (row as any).created_by);
  return (
    <Sheet title={t("calendarTimeView.eintrag")} width={480} onClose={onClose}
      footer={<><Button kind="ghost" icon={<Trash2 size={14} />} className="!text-danger mr-auto" onClick={onDelete}>{t("chatChatPanel.loeschen")}</Button><Button kind="secondary" onClick={onClose}>{t("callControls.fertig")}</Button></>}>
      {titleF && (
        <input key={row.id + ":t"} defaultValue={row.data[titleF.id] ?? ""} placeholder={t("socialMediaLibrary.ohne_titel")} aria-label={titleF.name}
          onBlur={(e) => e.target.value !== (row.data[titleF.id] ?? "") && onUpdate(titleF.id, e.target.value)}
          className="w-full bg-transparent outline-none text-[22px] font-semibold text-fg-strong tracking-tight mb-5 placeholder:text-fg-subtle" style={{ fontFamily: "var(--font-display)" }} />
      )}
      <div className="flex flex-col gap-3.5">
        {fields.slice(1).map((f) => {
          const I = fieldIcon(f.type);
          return (
            <div key={f.id} className="grid grid-cols-[130px_1fr] gap-3 items-start">
              <div className="h-9 flex items-center gap-2 text-[13px] text-fg-muted min-w-0"><I size={14} className="shrink-0 text-fg-subtle" /><span className="truncate">{f.name}</span></div>
              <div className="min-w-0"><FieldInput key={row.id + f.id + JSON.stringify(row.data[f.id] ?? null) + JSON.stringify(row.computed?.[f.id] ?? null)} tableId={tableId} row={row} f={f} value={row.data[f.id]} onChange={(v) => onUpdate(f.id, v)} people={people} guildId={guildId} /></div>
            </div>
          );
        })}
      </div>
      {(row.created_at || creator) && (
        <div className="mt-8 pt-4 text-[12px] text-fg-subtle flex items-center gap-2" style={{ borderTop: "1px solid var(--separator)" }}>
          {creator && <Avatar user={creator} size={18} />}
          <span>{creator ? t("workspaceRecordSheet.angelegt_von_v", { v: creator.nick ?? creator.display_name }) : t("insights.angelegt")}{row.created_at ? ` · ${fmtTime(row.created_at)}` : ""}{row.updated_at && row.updated_at !== row.created_at ? ` · geändert ${fmtTime(row.updated_at)}` : ""}</span>
        </div>
      )}
    </Sheet>
  );
}
