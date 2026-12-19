// Medienbibliothek: Bilder und Videos des Servers mit Verwendung in Beiträgen und Eignung je Plattform; Hochladen.
import { t as tr, getLocale } from "../../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, Film, Search, X, Check, Ban, Upload } from "lucide-react";
import { api, fileUrl, getSocket } from "../../api";
import { uploadFile } from "../../upload";
import { Button, Modal, Skeleton, toast } from "../../components/ui";
import { HubEmpty } from "../tasks/hubkit";
import { playUi } from "../../design/sounds";
import { PLATFORM, PlatformDot, API_PLATFORM_IDS, cx, type PlatformId } from "./shared";

type Item = { id: string; name: string; mime: string; size: number; created_at: string; usedIn: { id: string; title: string }[]; fits: Record<string, boolean> };
const size = (n: number) => n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

export default function MediaLibrary({ gid, onOpenPost }: { gid: string; onOpenPost: (id: string) => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(0);
  const [sel, setSel] = useState<Item | null>(null);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const load = useCallback(() => api<Item[]>(`/guilds/${gid}/social/media${q ? `?q=${encodeURIComponent(q)}` : ""}`).then(setItems).catch(() => setItems([])), [gid, q]);
  useEffect(() => { const t = setTimeout(load, q ? 200 : 0); return () => clearTimeout(t); }, [load, q]);
  useEffect(() => {
    const s = getSocket();
    const h = (e: any) => { if (e?.guildId === gid && e?.module === "social") load(); };
    s.on("hub:update", h);
    return () => { s.off("hub:update", h); };
  }, [gid, load]);
  const add = async (files: FileList | File[] | null) => {
    if (!files?.length) return;
    for (const f of Array.from(files)) {
      if (!/^(image|video)\//.test(f.type)) { toast(`„${f.name}“ ist kein Bild oder Video`, { kind: "warn" }); continue; }
      setBusy((n) => n + 1);
      try { await uploadFile(f, { guildId: gid, folder: "/Social-Planer" }); playUi("success"); } catch (e: any) { toast(`Upload fehlgeschlagen: ${e.message}`, { kind: "error" }); } finally { setBusy((n) => n - 1); }
    }
    load();
  };
  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-5" data-testid="media-view"
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}>
      <div className="flex items-center gap-2 mb-4">
        <div className="relative w-full max-w-[280px]"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("socialMediaLibrary.medien_suchen_2")} aria-label={tr("socialMediaLibrary.medien_suchen")} className="field h-9 pl-8 text-[13px]" /></div>
        <div className="flex-1" />
        <Button icon={<Upload size={15} />} loading={busy > 0} onClick={() => fileRef.current?.click()} data-testid="media-upload">{tr("guildSettings.hochladen")}</Button>
        <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} data-testid="media-input" />
      </div>
      <div className={cx("rounded-2xl transition-colors", drag && "ring-2 ring-brand bg-brand/5")}>
        {!items ? <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">{Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="aspect-square !rounded-2xl" />)}</div>
          : !items.length ? <HubEmpty icon={<ImagePlus size={28} />} color="#bf5af2" title={q ? tr("chatChatDialogs.nichts_gefunden") : tr("socialMediaLibrary.noch_keine_medien")} text={q ? tr("socialMediaLibrary.versuch_einen_anderen_suchbegriff") : tr("socialMediaLibrary.lade_bilder_und_videos_hoch")} actions={!q && <Button icon={<Upload size={15} />} onClick={() => fileRef.current?.click()}>{tr("socialMediaLibrary.erstes_medium_hochladen")}</Button>} />
          : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {items.map((m) => (
                <button key={m.id} onClick={() => setSel(m)} data-testid="media-item" className="press surface lift text-left overflow-hidden p-0">
                  <div className="aspect-square bg-bg-3 relative">
                    {m.mime.startsWith("image/") ? <img src={fileUrl(m.id)} alt={m.name} loading="lazy" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-fg-muted"><Film size={26} /></div>}
                    {m.usedIn.length > 0 && <span className="absolute top-1.5 right-1.5 h-5 px-1.5 rounded-full text-[11px] font-semibold bg-black/60 text-white flex items-center">{m.usedIn.length}×</span>}
                  </div>
                  <div className="p-2"><div className="text-[12px] font-medium text-fg-strong truncate">{m.name}</div><div className="text-[11px] text-fg-muted">{size(m.size)}</div></div>
                </button>
              ))}
            </div>
          )}
      </div>
      {sel && (
        <Modal title={sel.name} onClose={() => setSel(null)} size="md" icon={sel.mime.startsWith("image/") ? <ImagePlus size={18} /> : <Film size={18} />}>
          <div className="rounded-xl overflow-hidden bg-bg-3 mb-3 max-h-[320px] flex items-center justify-center">
            {sel.mime.startsWith("image/") ? <img src={fileUrl(sel.id)} alt={sel.name} className="max-h-[320px] object-contain" /> : <video src={fileUrl(sel.id)} controls className="max-h-[320px] w-full" />}
          </div>
          <div className="text-[12px] text-fg-muted mb-3">{sel.mime} · {size(sel.size)} · {new Date(sel.created_at).toLocaleDateString(getLocale())}</div>
          <div className="section-label mb-1.5">{tr("socialMediaLibrary.eignung_fuer_direktes_veroeffentlichen")}</div>
          <div className="flex flex-wrap gap-1.5 mb-4">{API_PLATFORM_IDS.map((p: PlatformId) => (
            <span key={p} className={cx("inline-flex items-center gap-1.5 h-7 pl-1 pr-2 rounded-full text-[12px] border", sel.fits[p] ? "border-[var(--separator)] text-fg" : "border-transparent text-fg-muted opacity-60")} title={sel.fits[p] ? "passt" : tr("socialMediaLibrary.wird_nicht_unterstuetzt_format_groesse")}>
              <PlatformDot id={p} size={18} />{PLATFORM[p].label}{sel.fits[p] ? <Check size={12} className="text-ok" /> : <Ban size={12} />}</span>))}</div>
          <div className="section-label mb-1.5">{tr("socialMediaLibrary.verwendet_in")}</div>
          {sel.usedIn.length ? <ul className="grid gap-1">{sel.usedIn.map((u) => <li key={u.id}><button className="text-[13px] text-brand hover:underline" onClick={() => { setSel(null); onOpenPost(u.id); }}>{u.title || tr("socialMediaLibrary.ohne_titel")}</button></li>)}</ul> : <div className="text-[12.5px] text-fg-muted">{tr("socialMediaLibrary.noch_in_keinem_beitrag")}</div>}
          <div className="flex justify-end mt-4"><Button kind="secondary" icon={<X size={14} />} onClick={() => setSel(null)}>{tr("callRoster.schliessen")}</Button></div>
        </Modal>
      )}
    </div>
  );
}
