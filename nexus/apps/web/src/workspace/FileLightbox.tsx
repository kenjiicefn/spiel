// Vollbild-Vorschau für Dateien (Bild, PDF, Video, Audio, Text) mit Blättern per Pfeiltasten.
import { useFocusTrap } from "../a11y/focus";
import { t } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, Download, ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { fileUrl, fmtBytes, fmtTime } from "../api";
import { motion, AnimatePresence, spring, tween, DUR } from "../design/motion";
import { playUi } from "../design/sounds";
import { toast, Spinner } from "../components/ui";
import { kindOf, KIND_STYLE, KindTile, textLike } from "./fileKinds";

export function FileLightbox({ files, index, onIndex, onClose }: { files: any[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const f = files[index];
  const dlgRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dlgRef, { active: !!f });
  const [text, setText] = useState<string | null>(null);
  const kind = f ? kindOf(f) : "other";
  const url = f ? fileUrl(f.id, f.name) : "";
  useEffect(() => { playUi("open"); return () => playUi("close"); }, []);
  useEffect(() => {
    setText(null);
    if (f && textLike(kind) && f.size < 2e6) fetch(url, { credentials: "include" }).then((r) => r.text()).then(setText).catch(() => setText(t("workspaceFileLightbox.konnte_nicht_geladen_werden")));
  }, [f?.id]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      else if (e.key === "ArrowRight" && index < files.length - 1) onIndex(index + 1);
      else if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [index, files.length]);
  if (!f) return null;
  const nav = (d: number) => { const i = index + d; if (i >= 0 && i < files.length) onIndex(i); };
  const btn = "press w-10 h-10 rounded-full flex items-center justify-center text-white/85 hover:text-white hover:bg-white/12 transition-colors";
  return createPortal(
    <motion.div className="fixed inset-0 z-[70] flex flex-col" style={{ background: "rgb(8 8 12 / .82)", backdropFilter: "blur(18px) saturate(1.2)", WebkitBackdropFilter: "blur(18px) saturate(1.2)" }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={tween(DUR.fast)} ref={dlgRef} data-focus-trap role="dialog" aria-modal="true" aria-label={`Vorschau ${f.name}`}>
      <div className="h-16 px-5 flex items-center gap-3 shrink-0 text-white">
        <KindTile kind={kind} size={34} />
        <div className="min-w-0 flex-1">
          <div className="font-semibold truncate text-[14.5px]">{f.name}</div>
          <div className="text-[12px] text-white/60">{KIND_STYLE[kind].label} · {fmtBytes(f.size)} · {f.uploader_name} · {fmtTime(f.created_at)}{files.length > 1 ? ` · ${index + 1} von ${files.length}` : ""}</div>
        </div>
        <button className={btn} aria-label={t("callLobby.link_kopieren")} title={t("callLobby.link_kopieren")} onClick={() => { navigator.clipboard?.writeText(location.origin + url); toast(t("calendarFeedDialog.link_kopiert"), { kind: "success" }); }}><Copy size={18} /></button>
        <a className={btn} aria-label={t("chatLightbox.herunterladen")} title={t("chatLightbox.herunterladen")} href={url + "?download=1"}><Download size={18} /></a>
        <button className={btn} aria-label={t("callRoster.schliessen")} title={t("workspaceFileLightbox.schliessen_esc")} onClick={onClose}><X size={20} /></button>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center relative px-20 pb-10" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        {index > 0 && <button className={`${btn} absolute left-5 top-1/2 -translate-y-1/2 !w-12 !h-12 bg-white/8`} aria-label={t("workspaceFileLightbox.vorherige_datei")} onClick={() => nav(-1)}><ChevronLeft size={24} /></button>}
        {index < files.length - 1 && <button className={`${btn} absolute right-5 top-1/2 -translate-y-1/2 !w-12 !h-12 bg-white/8`} aria-label={t("workspaceFileLightbox.naechste_datei")} onClick={() => nav(1)}><ChevronRight size={24} /></button>}
        <AnimatePresence mode="wait">
          <motion.div key={f.id} className="max-w-full max-h-full flex items-center justify-center w-full h-full" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={spring}
            onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            {kind === "image" ? <img src={url} alt={f.name} className="max-w-full max-h-full object-contain rounded-xl shadow-3" />
              : kind === "video" ? <video src={url} controls autoPlay className="max-w-full max-h-full rounded-xl shadow-3 bg-black" />
              : kind === "audio" ? (
                <div className="glass-strong rounded-2xl p-6 w-[420px] max-w-full flex flex-col items-center gap-4 shadow-3">
                  <KindTile kind="audio" size={72} />
                  <div className="font-semibold text-fg-strong text-center truncate max-w-full">{f.name}</div>
                  <audio src={url} controls autoPlay className="w-full" />
                </div>
              )
              : kind === "pdf" ? <iframe src={url} title={f.name} className="w-full max-w-5xl h-full rounded-xl bg-white shadow-3" />
              : textLike(kind) ? (
                <pre className="glass-strong rounded-2xl p-5 w-full max-w-4xl max-h-full overflow-auto text-[13px] leading-relaxed text-fg font-mono whitespace-pre-wrap shadow-3">{text ?? <span className="flex items-center gap-2 text-fg-muted"><Spinner />{t("workspaceFileLightbox.lade")}</span>}</pre>
              ) : (
                <div className="glass-strong rounded-2xl p-8 flex flex-col items-center gap-4 text-center shadow-3">
                  <KindTile kind={kind} size={72} />
                  <div className="text-fg-strong font-semibold">{t("workspaceFileLightbox.keine_vorschau_fuer_diesen_dateityp")}</div>
                  <a href={url + "?download=1"} className="press h-9 px-4 rounded-[10px] bg-brand text-brand-fg font-medium text-[13.5px] flex items-center gap-2"><Download size={15} />Herunterladen ({fmtBytes(f.size)})</a>
                </div>
              )}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>,
    document.body,
  );
}
