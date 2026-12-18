// Dateien Plus: Freigabelinks, Papierkorb, Speicher-Übersicht, Verschieben.
import { t, getLocale } from "../i18n";
import { useEffect, useState } from "react";
import { Link2, Copy, Trash2, Lock, Clock, Download, HardDrive, RotateCcw, FolderInput, Share2, Eraser } from "lucide-react";
import { api, fmtBytes, fmtTime } from "../api";
import { Modal, Button, IconButton, Input, Select, Badge, EmptyState, Spinner, toast, confirmDialog } from "../components/ui";
import { playUi } from "../design/sounds";
import { kindOf, KindTile } from "./fileKinds";

const EXPIRY: [string, string, number][] = [["never", "Nie", 0], ["1h", "1 Stunde", 1 / 24], ["1d", "1 Tag", 1], ["7d", t("charts.7_tage"), 7], ["30d", t("charts.30_tage"), 30]];

export function ShareModal({ file, onClose }: { file: any; onClose: () => void }) {
  const [shares, setShares] = useState<any[] | null>(null);
  const [pw, setPw] = useState("");
  const [exp, setExp] = useState("7d");
  const [max, setMax] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const load = () => api(`/files/${file.id}/shares`).then(setShares).catch((e) => { toast(e.message, { kind: "error" }); setShares([]); });
  useEffect(() => { load(); }, [file.id]);
  const url = (s: any) => location.origin + s.path;
  const copy = (s: any) => { navigator.clipboard?.writeText(url(s)); toast(t("calendarFeedDialog.link_kopiert"), { kind: "success" }); };
  const create = async () => {
    setBusy(true);
    try {
      const days = EXPIRY.find((e) => e[0] === exp)?.[2] ?? 0;
      const s = await api(`/files/${file.id}/shares`, { body: { password: pw || undefined, expiresAt: days ? new Date(Date.now() + days * 86400_000).toISOString() : undefined, maxDownloads: max ? Math.max(1, Math.round(Number(max))) : undefined, note } });
      playUi("success"); setFresh(url(s)); navigator.clipboard?.writeText(url(s)).catch(() => {}); setPw(""); setMax(""); setNote(""); load();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Modal title={t("workspaceFilesExtras.datei_teilen")} subtitle={t("workspaceFilesExtras.name_per_link_freigeben_auch", { name: file.name })} icon={<Share2 size={18} />} size="lg" onClose={onClose} footer={<Button kind="secondary" onClick={onClose}>{t("callRoster.schliessen")}</Button>}>
      <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
        <Input label={t("workspaceFilesExtras.passwort_optional")} type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} hint={t("workspaceFilesExtras.mindestens_4_zeichen")} />
        <Select label={t("settingsAdminPages.gueltig_fuer")} value={exp} onChange={(e: any) => setExp(e.target.value)}>{EXPIRY.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        <Input label={t("workspaceFilesExtras.max_downloads_optional")} type="number" min={1} value={max} onChange={(e) => setMax(e.target.value)} />
        <Input label={t("workspaceFilesExtras.notiz_nur_fuer_dich")} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
      </div>
      <Button className="mt-3" icon={<Link2 size={14} />} loading={busy} onClick={create}>{t("calendarFeedDialog.link_erstellen")}</Button>
      {fresh && <div className="mt-3 rounded-xl p-3 bg-ok/10 border border-ok/30"><div className="text-[13px] font-medium text-fg-strong mb-1">{t("workspaceFilesExtras.link_erstellt_und_kopiert")}</div>
        <input readOnly className="field !h-8 font-mono text-[12.5px]" value={fresh} onFocus={(e) => e.target.select()} aria-label={t("workspaceFilesExtras.freigabelink")} /></div>}
      <div className="section-label mt-5 mb-2">{t("workspaceFilesExtras.aktive_links")}</div>
      {!shares ? <div className="p-4 flex justify-center"><Spinner /></div> : !shares.length ? <div className="text-[13px] text-fg-muted">{t("workspaceFilesExtras.noch_kein_link_erstellt")}</div> : (
        <div className="flex flex-col gap-2">
          {shares.map((s) => (
            <div key={s.id} className="surface rounded-xl p-3 flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[12.5px]">
                  {s.hasPassword && <Badge tone="info"><Lock size={10} className="inline mr-1" />{t("settingsSecurityPage.passwort")}</Badge>}
                  <Badge>{s.downloads}{s.maxDownloads ? ` / ${s.maxDownloads}` : ""} Downloads</Badge>
                  {s.expiresAt && <Badge tone={s.problem === "expired" ? "danger" : "neutral"}><Clock size={10} className="inline mr-1" />{s.problem === "expired" ? "abgelaufen" : "bis " + new Date(s.expiresAt).toLocaleString(getLocale(), { dateStyle: "short", timeStyle: "short" })}</Badge>}
                  {s.problem === "limit" && <Badge tone="danger">{t("workspaceFilesExtras.limit_erreicht")}</Badge>}
                </div>
                <div className="text-[12px] text-fg-subtle mt-1 truncate">{s.note || "…" + s.token.slice(-8)} · erstellt {fmtTime(s.createdAt)}</div>
              </div>
              <IconButton label={t("callLobby.link_kopieren")} size="sm" onClick={() => copy(s)}><Copy size={14} /></IconButton>
              <IconButton label={t("workspaceFilesExtras.link_widerrufen")} size="sm" tone="danger" onClick={async () => { if (await confirmDialog({ title: "Link widerrufen?", text: t("workspaceFilesExtras.der_link_funktioniert_danach_nicht"), confirm: t("userSettings.widerrufen"), danger: true })) { await api(`/shares/${s.id}`, { method: "DELETE" }); load(); } }}><Trash2 size={14} /></IconButton>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

export function TrashModal({ guildId, canManage, onClose, onChanged }: { guildId: string; canManage: boolean; onClose: () => void; onChanged: () => void }) {
  const [data, setData] = useState<{ days: number; items: any[] } | null>(null);
  const load = () => api(`/guilds/${guildId}/trash`).then(setData).catch((e) => toast(e.message, { kind: "error" }));
  useEffect(() => { load(); }, [guildId]);
  return (
    <Modal title={t("filesView.papierkorb")} subtitle={data ? t("workspaceFilesExtras.geloeschte_dateien_bleiben_days_tage", { days: data.days }) : undefined} icon={<Trash2 size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>{t("callRoster.schliessen")}</Button>{canManage && !!data?.items.length && <Button kind="danger" icon={<Eraser size={14} />} onClick={async () => { if (await confirmDialog({ title: "Papierkorb leeren?", text: t("workspaceFilesExtras.alle_dateien_werden_endgueltig_geloescht"), confirm: t("workspaceFilesExtras.endgueltig_loeschen"), danger: true })) { await api(`/guilds/${guildId}/trash/empty`, { body: {} }); load(); onChanged(); } }}>{t("workspaceFilesExtras.papierkorb_leeren")}</Button>}</>}>
      {!data ? <div className="p-8 flex justify-center"><Spinner /></div> : !data.items.length ? <EmptyState icon={<Trash2 size={22} />} title={t("workspaceFilesExtras.der_papierkorb_ist_leer")} text={t("workspaceFilesExtras.geloeschte_dateien_und_ordner_landen")} /> : (
        <div className="flex flex-col">
          {data.items.map((f) => (
            <div key={f.id} className="flex items-center gap-3 py-2.5" style={{ borderBottom: "1px solid var(--separator)" }}>
              <KindTile kind={kindOf(f)} size={34} />
              <div className="min-w-0 flex-1"><div className="text-[13.5px] text-fg-strong truncate">{f.name}</div>
                <div className="text-[12px] text-fg-muted truncate">aus {f.folder === "/" ? t("modals.datentraeger") : f.folder} · {fmtBytes(f.total_size)}{f.versions > 1 ? ` · ${f.versions} Versionen` : ""} · gelöscht {fmtTime(f.deleted_at)}{f.deleted_by_name ? ` von ${f.deleted_by_name}` : ""}</div></div>
              <Button size="sm" kind="secondary" icon={<RotateCcw size={13} />} onClick={async () => { try { await api(`/files/${f.id}/restore`, { body: {} }); playUi("success"); toast(`„${f.name}“ wiederhergestellt`, { kind: "success" }); load(); onChanged(); } catch (e: any) { toast(e.message, { kind: "error" }); } }}>{t("tasksProjects.wiederherstellen")}</Button>
              <IconButton label={t("workspaceFilesExtras.endgueltig_loeschen")} tone="danger" size="sm" onClick={async () => { if (await confirmDialog({ title: t("workspaceFilesExtras.name_endgueltig_loeschen", { name: f.name }), text: t("workspaceFilesExtras.das_laesst_sich_nicht_rueckgaengig"), confirm: t("chatChatPanel.loeschen"), danger: true })) { await api(`/files/${f.id}/permanent`, { method: "DELETE" }).catch((e) => toast(e.message, { kind: "error" })); load(); onChanged(); } }}><Trash2 size={14} /></IconButton>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

const CAT_COLOR: Record<string, string> = { images: "#e64980", video: "#7c6cff", audio: "#f59f00", documents: "#4c6ef5", archives: "#868e96", other: "#12b886" };
export function StorageModal({ guildId, onClose, onTrash }: { guildId: string; onClose: () => void; onTrash: () => void }) {
  const [d, setD] = useState<any>(null);
  useEffect(() => { api(`/guilds/${guildId}/files/storage`).then(setD).catch((e) => toast(e.message, { kind: "error" })); }, [guildId]);
  const total = d ? d.totalBytes + d.trash.bytes : 0;
  return (
    <Modal title={t("filesView.speicher")} subtitle={t("workspaceFilesExtras.wofuer_euer_datentraeger_platz_braucht")} icon={<HardDrive size={18} />} size="lg" onClose={onClose} footer={<Button kind="secondary" onClick={onClose}>{t("callRoster.schliessen")}</Button>}>
      {!d ? <div className="p-8 flex justify-center"><Spinner /></div> : (
        <div className="flex flex-col gap-4">
          <div><div className="flex items-baseline gap-2"><span className="text-[26px] font-semibold text-fg-strong tabular-nums" style={{ fontFamily: "var(--font-display)" }}>{fmtBytes(d.totalBytes)}</span><span className="text-[13px] text-fg-muted">in {d.count} Dateien{d.trash.bytes > 0 ? t("workspaceFilesExtras.v_im_papierkorb", { v: fmtBytes(d.trash.bytes) }) : ""}</span></div>
            <div className="mt-2 h-3 rounded-full overflow-hidden bg-bg-3 flex" role="img" aria-label={t("workspaceFilesExtras.speicherverteilung")}>
              {d.categories.map((c: any) => c.bytes > 0 && <div key={c.kind} title={`${c.label}: ${fmtBytes(c.bytes)}`} style={{ width: `${(c.bytes / Math.max(1, total)) * 100}%`, background: CAT_COLOR[c.kind] }} />)}
              {d.trash.bytes > 0 && <div title={`Papierkorb: ${fmtBytes(d.trash.bytes)}`} style={{ width: `${(d.trash.bytes / Math.max(1, total)) * 100}%`, background: "var(--fg-subtle)", opacity: 0.5 }} />}
            </div></div>
          <div className="grid grid-cols-3 gap-2 max-sm:grid-cols-2">
            {d.categories.map((c: any) => <div key={c.kind} className="surface rounded-xl p-2.5"><div className="flex items-center gap-1.5 text-[12.5px] text-fg-muted"><span className="w-2 h-2 rounded-full" style={{ background: CAT_COLOR[c.kind] }} />{c.label}</div><div className="text-[15px] font-semibold text-fg-strong tabular-nums">{fmtBytes(c.bytes)}</div><div className="text-[11.5px] text-fg-subtle">{t("workspaceFilesExtras.count_dateien", { count: c.count })}</div></div>)}
          </div>
          <div className="flex gap-2 flex-wrap text-[12.5px]">
            {d.oldVersions.count > 0 && <Badge>{d.oldVersions.count} ältere Versionen · {fmtBytes(d.oldVersions.bytes)}</Badge>}
            {d.trash.count > 0 && <button onClick={onTrash}><Badge tone="warn">{d.trash.count} im Papierkorb · {fmtBytes(d.trash.bytes)} – ansehen</Badge></button>}
            {d.disk?.total > 0 && <Badge tone="info">Server-Festplatte: {fmtBytes(d.disk.free)} frei von {fmtBytes(d.disk.total)}</Badge>}
          </div>
          {!!d.biggest.length && <div><div className="section-label mb-1">{t("workspaceFilesExtras.groesste_dateien")}</div>
            {d.biggest.map((f: any) => <div key={f.id} className="flex items-center gap-3 h-9 text-[13px]" style={{ borderBottom: "1px solid var(--separator)" }}><span className="flex-1 truncate text-fg-strong">{f.name}</span><span className="text-fg-subtle truncate max-w-40">{f.folder}</span><span className="tabular-nums text-fg-muted w-20 text-right">{fmtBytes(f.size)}</span></div>)}</div>}
        </div>
      )}
    </Modal>
  );
}

export function MoveModal({ count, folders, current, onClose, onMove }: { count: number; folders: string[]; current: string; onClose: () => void; onMove: (to: string) => void }) {
  const [to, setTo] = useState(current === "/" ? "/" : current);
  return (
    <Modal title={`${count} ${count === 1 ? t("chatChatPanel.datei") : t("chatCodeCards.dateien")} verschieben`} icon={<FolderInput size={18} />} size="sm" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>{t("chatChatDialogs.abbrechen")}</Button><Button onClick={() => onMove(to.trim() || "/")}>{t("filesView.verschieben")}</Button></>}>
      <Input autoFocus label={t("workspaceFilesExtras.zielordner")} list="move-targets" value={to} onChange={(e) => setTo(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") onMove(to.trim() || "/"); }} hint={t("workspaceFilesExtras.pfad_wie_vertraege_2026_fehlende")} />
      <datalist id="move-targets"><option value="/" />{folders.map((f) => <option key={f} value={f} />)}</datalist>
    </Modal>
  );
}
void Download;
