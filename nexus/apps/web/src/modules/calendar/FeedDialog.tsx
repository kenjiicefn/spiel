// Kalender abonnieren (geheimer ICS-Link) und .ics-Dateien importieren.
import { t, getLocale } from "../../i18n";
import { useEffect, useRef, useState } from "react";
import { Copy, Link as LinkIcon, RefreshCw, Upload, FileUp, Rss } from "lucide-react";
import { Modal, Button, Segmented, toast, confirmDialog, Spinner } from "../../components/ui";
import { api, BASE } from "../../api";
import { TZ, cx } from "./lib";

export function FeedDialog({ guild, onClose }: { guild: any; onClose: () => void }) {
  const [path, setPath] = useState<string | null | undefined>(undefined);
  const [scope, setScope] = useState<"all" | "mine">("all");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api(`/guilds/${guild.id}/calendar/feed`).then((r) => { if (r.path) { setPath(r.path); setScope(r.scope); } else setPath(null); }).catch(() => setPath(null));
  }, []);
  const origin = BASE || location.origin;
  const url = path ? origin + path : "";
  const webcal = url.replace(/^https?:/, "webcal:");
  const create = async (renew = false, sc = scope) => {
    setBusy(true);
    try { const r = await api(`/guilds/${guild.id}/calendar/feed`, { method: "POST", body: { scope: sc, renew } }); setPath(r.path); setScope(r.scope); if (renew) toast(t("calendarFeedDialog.neuer_link_erstellt_der_alte"), { kind: "success" }); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
    finally { setBusy(false); }
  };
  const renew = async () => {
    if (await confirmDialog({ title: "Link erneuern?", text: t("calendarFeedDialog.alle_bisherigen_abos_mit_diesem"), confirm: t("calendarFeedDialog.erneuern"), danger: true })) create(true);
  };
  const copy = async () => { await navigator.clipboard.writeText(url).catch(() => {}); toast(t("calendarFeedDialog.link_kopiert")); };
  return (
    <Modal title={t("calendarFeedDialog.kalender_abonnieren")} subtitle={t("calendarFeedDialog.zeig_deine_nexus_termine_in")} icon={<Rss size={18} />} onClose={onClose}
      footer={<Button kind="secondary" onClick={onClose}>{t("callControls.fertig")}</Button>}>
      {path === undefined ? <div className="py-8 flex justify-center"><Spinner /></div> : (
        <div className="flex flex-col gap-4">
          <div>
            <div className="section-label mb-1.5">Welche Termine?</div>
            <Segmented value={scope} onChange={(v) => { setScope(v); if (path) create(false, v); }} options={[{ value: "all", label: t("calendarFeedDialog.alle_im_server") }, { value: "mine", label: t("calendarFeedDialog.nur_meine") }]} />
          </div>
          {path ? (
            <>
              <div>
                <div className="section-label mb-1.5">{t("calendarFeedDialog.dein_privater_abo_link")}</div>
                <div className="flex gap-2">
                  <input readOnly value={url} className="field h-9 font-mono text-[12px]" onFocus={(e) => e.currentTarget.select()} aria-label={t("calendarFeedDialog.abo_link")} />
                  <Button kind="secondary" icon={<Copy size={14} />} onClick={copy}>{t("modals.kopieren")}</Button>
                </div>
                <div className="text-[12px] text-fg-muted mt-1.5">{t("calendarFeedDialog.behandle_den_link_wie_ein")}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href={webcal} className="press inline-flex items-center gap-2 h-9 px-3.5 text-[13.5px] rounded-[10px] font-medium glass-subtle text-fg-strong hover:bg-bg-hover"><LinkIcon size={14} />{t("calendarFeedDialog.in_kalender_app_oeffnen")}</a>
                <a href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`} target="_blank" rel="noreferrer" className="press inline-flex items-center gap-2 h-9 px-3.5 text-[13.5px] rounded-[10px] font-medium glass-subtle text-fg-strong hover:bg-bg-hover">{t("calendarFeedDialog.google_kalender")}</a>
                <Button kind="ghost" icon={<RefreshCw size={14} />} onClick={renew} loading={busy}>{t("calendarFeedDialog.link_erneuern")}</Button>
              </div>
              <ol className="text-[12.5px] text-fg-muted list-decimal pl-5 space-y-0.5">
                <li><b className="text-fg">Apple:</b> {t("calendarFeedDialog.ablage_neues_kalenderabonnement_link_einfuegen")}</li>
                <li><b className="text-fg">Google:</b> {t("calendarFeedDialog.weitere_kalender_per_url_link")}</li>
                <li><b className="text-fg">Outlook:</b> {t("calendarFeedDialog.kalender_hinzufuegen_aus_dem_internet")}</li>
              </ol>
            </>
          ) : (
            <div className="surface p-4 flex items-center gap-4">
              <div className="flex-1 text-[13px] text-fg-muted">{t("calendarFeedDialog.erstelle_einen_geheimen_link_den")}</div>
              <Button onClick={() => create(false)} loading={busy}>{t("calendarFeedDialog.link_erstellen")}</Button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

export function ImportDialog({ guild, onClose }: { guild: any; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [ics, setIcs] = useState("");
  const [prev, setPrev] = useState<{ total: number; series: number; lossy: number; preview: { title: string; start: string; all_day: boolean }[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const pick = async (f: File | null | undefined) => {
    setPrev(null); setIcs(""); setFile(f ?? null);
    if (!f) return;
    if (f.size > 4_000_000) { toast(t("calendarFeedDialog.datei_zu_gross_max_4"), { kind: "error" }); setFile(null); return; }
    setBusy(true);
    try {
      const text = await f.text();
      setIcs(text);
      setPrev(await api(`/guilds/${guild.id}/events/import`, { method: "POST", body: { ics: text, tz: TZ, dry_run: true } }));
    } catch (e: any) { toast(e.message, { kind: "error" }); setFile(null); }
    finally { setBusy(false); }
  };
  const run = async () => {
    if (!file || !ics) return;
    setBusy(true);
    try {
      const r = await api(`/guilds/${guild.id}/events/import`, { method: "POST", body: { ics, tz: TZ } });
      const extra = [r.skipped ? `${r.skipped} schon vorhanden` : "", r.failed?.length ? `${r.failed.length} fehlerhaft` : ""].filter(Boolean).join(" · ");
      toast(r.imported ? `${r.imported} Termin${r.imported === 1 ? "" : "e"} importiert${extra ? ` · ${extra}` : ""}` : r.skipped ? t("calendarFeedDialog.alle_termine_waren_schon_vorhanden") : t("calendarFeedDialog.keine_termine_in_der_datei"), { kind: r.imported ? "success" : "info" });
      onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); }
    finally { setBusy(false); }
  };
  return (
    <Modal title={t("calendarFeedDialog.kalender_importieren")} subtitle={t("calendarFeedDialog.uebernimm_termine_aus_einer_ics")} icon={<FileUp size={18} />} onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>{t("chatChatDialogs.abbrechen")}</Button><Button onClick={run} disabled={!prev || !prev.total} loading={busy} icon={<Upload size={14} />}>{t("calendarFeedDialog.importieren")}</Button></>}>
      <button type="button" onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]); }}
        className={cx("w-full rounded-2xl border-2 border-dashed py-10 px-6 flex flex-col items-center gap-2 transition-colors",
          over ? "border-[var(--cal-accent)] bg-bg-hover" : "border-[var(--separator)] hover:bg-bg-hover")}>
        <Upload size={22} className="text-fg-muted" />
        <div className="text-[14px] font-medium text-fg-strong">{file ? file.name : ".ics-Datei hierher ziehen oder auswählen"}</div>
        <div className="text-[12px] text-fg-muted">{file ? `${Math.max(1, Math.round(file.size / 1024))} KB` : t("calendarFeedDialog.bereits_importierte_termine_werden_uebersprungen")}</div>
      </button>
      <input ref={input} type="file" accept=".ics,text/calendar" hidden onChange={(e) => pick(e.target.files?.[0])} data-testid="ics-input" />
      {prev && (
        <div className="mt-3 text-[13px]" data-testid="ics-preview">
          <div className="text-fg-strong font-medium">{prev.total ? `${prev.total} Termin${prev.total === 1 ? "" : "e"} gefunden${prev.series ? `, davon ${prev.series} Serie${prev.series === 1 ? "" : "n"}` : ""}` : t("calendarFeedDialog.keine_termine_in_der_datei")}</div>
          {prev.preview.slice(0, 5).map((p, i) => <div key={i} className="text-fg-muted truncate">{new Date(p.start).toLocaleDateString(getLocale(), { day: "2-digit", month: "2-digit", year: "numeric", ...(p.all_day ? { timeZone: "UTC" } : {}) })} · {p.title}</div>)}
          {prev.lossy > 0 && <div className="text-warn mt-1">{prev.lossy} Serie{prev.lossy === 1 ? "" : "n"} nutzen Regeln, die Nexus nur näherungsweise abbildet.</div>}
        </div>
      )}
    </Modal>
  );
}
