// Bildansicht im Vollbild mit Zoom-Animation, Blättern und Download.
import { t } from "../i18n";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Download, ExternalLink, X } from "lucide-react";
import { motion, AnimatePresence, spring, tween, DUR } from "../design/motion";
import { playUi } from "../design/sounds";
import { fmtBytes } from "../api";

export type LightboxItem = { url: string; name: string; size?: number; from?: DOMRect };

export function Lightbox({ items, index: start, onClose }: { items: LightboxItem[]; index: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const [zoom, setZoom] = useState(false);
  const it = items[i];
  useEffect(() => { playUi("open"); }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      if (e.key === "ArrowRight" && i < items.length - 1) { setI(i + 1); setZoom(false); }
      if (e.key === "ArrowLeft" && i > 0) { setI(i - 1); setZoom(false); }
    };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  }, [i, items.length]);
  // Startet an der Position des Vorschaubilds und „zoomt“ in die Mitte
  const from = it.from && i === start ? {
    x: it.from.left + it.from.width / 2 - window.innerWidth / 2,
    y: it.from.top + it.from.height / 2 - window.innerHeight / 2,
    scale: Math.max(0.15, Math.min(0.6, it.from.width / Math.min(window.innerWidth * 0.9, 1400))),
  } : { scale: 0.94, x: 0, y: 0 };

  return createPortal(
    <motion.div className="fixed inset-0 z-[80] flex flex-col" style={{ background: "rgb(6 7 12 / .86)", backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)" }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: tween(DUR.fast) }} transition={tween(DUR.base)}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="h-14 px-4 flex items-center gap-3 text-white/90 shrink-0" onMouseDown={(e) => e.stopPropagation()}>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-medium truncate">{it.name}</div>
          <div className="text-[12px] text-white/55">{items.length > 1 ? `${i + 1} von ${items.length}` : ""}{it.size ? `${items.length > 1 ? " · " : ""}${fmtBytes(it.size)}` : ""}</div>
        </div>
        <a href={it.url} target="_blank" rel="noreferrer" title={t("chatLightbox.im_neuen_tab_oeffnen")} className="press w-9 h-9 rounded-[10px] flex items-center justify-center hover:bg-white/10"><ExternalLink size={18} /></a>
        <a href={it.url + "?download=1"} title={t("chatLightbox.herunterladen")} className="press w-9 h-9 rounded-[10px] flex items-center justify-center hover:bg-white/10"><Download size={18} /></a>
        <button onClick={onClose} title={t("chatLightbox.zurueck_zum_chat_esc")} aria-label={t("chatLightbox.zurueck_zum_chat")} className="press w-9 h-9 rounded-[10px] flex items-center justify-center hover:bg-white/10"><X size={20} /></button>
      </div>
      <div className="flex-1 min-h-0 relative flex items-center justify-center p-6 overflow-hidden" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <AnimatePresence mode="popLayout" initial={true}>
          <motion.img key={it.url} src={it.url} alt={it.name} draggable={false}
            onClick={() => setZoom(!zoom)}
            className={`max-w-full max-h-full rounded-xl shadow-3 select-none ${zoom ? "cursor-zoom-out" : "cursor-zoom-in"}`}
            style={{ objectFit: "contain" }}
            initial={{ opacity: 0, ...from }} animate={{ opacity: 1, x: 0, y: 0, scale: zoom ? 1.8 : 1 }} exit={{ opacity: 0, scale: 0.96, transition: tween(DUR.fast) }}
            transition={spring} />
        </AnimatePresence>
        {i > 0 && <button aria-label={t("chatLightbox.vorheriges_bild")} onClick={() => { setI(i - 1); setZoom(false); }} className="press absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"><ChevronLeft size={22} /></button>}
        {i < items.length - 1 && <button aria-label={t("chatLightbox.naechstes_bild")} onClick={() => { setI(i + 1); setZoom(false); }} className="press absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"><ChevronRight size={22} /></button>}
      </div>
    </motion.div>,
    document.body,
  );
}
