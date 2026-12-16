import { t as tr } from "../i18n";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { type Participant, type TrackPublication } from "livekit-client";
import { Maximize2, MicOff, Pin, PinOff, PictureInPicture2, ScreenShare, Hand } from "lucide-react";
import { useVoice, setUserVolume } from "../voice";
import { Avatar } from "../components/ui";
import { motion, AnimatePresence, springSnappy } from "../design/motion";
import { QualityIndicator, QualityDetails } from "./Quality";

export type TileT = { key: string; p: Participant; pub?: TrackPublication; screen?: boolean };

export function Tile({ t, user, speaking, local, big, pinned, onPin, hand }: { t: TileT; user: any; speaking: boolean; local: boolean; big?: boolean; pinned: boolean; onPin: () => void; hand?: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  const v = useVoice();
  const [menu, setMenu] = useState(false);
  const [det, setDet] = useState(false);
  const track = t.pub?.track;
  useEffect(() => {
    const el = ref.current;
    if (track && el) { track.attach(el); return () => { track.detach(el); }; }
  }, [track]);
  const name = user?.nick ?? user?.display_name ?? "Gast";
  const micOff = !t.p.isMicrophoneEnabled && !t.screen;
  const accent = user?.accent_color ?? "var(--brand)";
  const canPip = !!track && typeof document !== "undefined" && "pictureInPictureEnabled" in document && (document as any).pictureInPictureEnabled;
  return (
    <div className={`group relative flex-1 rounded-2xl overflow-hidden flex items-center justify-center transition-shadow duration-300 ${big ? "" : "min-h-40"} ${speaking ? "speaking" : ""}`} data-tile={t.key}
      style={{ background: track ? "#0b0c10" : `radial-gradient(120% 120% at 50% 30%, color-mix(in oklab, ${accent} 30%, var(--bg-2)), var(--bg-2) 70%)`, border: "1px solid var(--separator)" }}
      onContextMenu={(e) => { e.preventDefault(); if (!local) setMenu(!menu); }} onDoubleClick={onPin}>
      {track ? (
        <video ref={ref} autoPlay playsInline muted={local} className={`w-full h-full ${t.screen ? "object-contain" : "object-cover"} ${local && !t.screen ? "-scale-x-100" : ""}`} />
      ) : (
        <div className="relative flex items-center justify-center">
          <AnimatePresence>
            {speaking && [0, 1].map((i) => (
              <motion.span key={i} aria-hidden className="absolute rounded-full" style={{ inset: -6, border: "2px solid var(--ok)" }}
                initial={{ scale: 1, opacity: 0.6 }} animate={{ scale: 1.35, opacity: 0 }} exit={{ opacity: 0 }}
                transition={{ duration: 1.4, repeat: Infinity, ease: "easeOut", delay: i * 0.7 }} />
            ))}
          </AnimatePresence>
          <div className="rounded-full transition-shadow duration-300" style={{ boxShadow: speaking ? "0 0 0 3px var(--ok), 0 0 28px 4px color-mix(in oklab, var(--ok) 40%, transparent)" : "0 10px 30px -10px rgb(0 0 0 / .45)" }}>
            <Avatar user={user} size={big ? 112 : 84} />
          </div>
        </div>
      )}
      <div className="absolute bottom-2.5 left-2.5 max-w-[calc(100%-20px)] h-7 pl-2.5 pr-2.5 rounded-full flex items-center gap-1.5 text-white text-[12.5px] font-medium"
        style={{ background: "rgb(10 10 14 / .5)", backdropFilter: "blur(12px) saturate(1.4)", WebkitBackdropFilter: "blur(12px) saturate(1.4)" }}>
        {t.screen && <ScreenShare size={13} className="text-ok shrink-0" />}
        {micOff && <MicOff size={13} className="text-danger shrink-0" />}
        <span className="truncate">{name}{local ? " (Du)" : ""}{t.screen ? " – Bildschirm" : ""}</span>
      </div>
      {!!hand && !t.screen && (
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={springSnappy} data-testid="hand-badge" title={`Hand gehoben (Platz ${hand})`}
          className="absolute top-2.5 left-2.5 h-7 px-2.5 rounded-full flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ background: "var(--warn)", color: "#1a1204" }}>
          <Hand size={13} />{hand}
        </motion.div>
      )}
      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 max-md:opacity-100 transition-opacity">
        {!t.screen && (
          <span className="relative">
            <button onClick={(e) => { e.stopPropagation(); setDet(!det); }} aria-label={tr("callTile.verbindungsdetails")} className="press h-7 px-2 rounded-full flex items-center" style={{ background: "rgb(10 10 14 / .5)", backdropFilter: "blur(12px)" }}>
              <QualityIndicator q={t.p.connectionQuality} onDark />
            </button>
            <AnimatePresence>
              {det && (
                <motion.div className="absolute right-0 top-9 z-20 glass-strong shadow-2 rounded-xl p-3" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={springSnappy} onMouseLeave={() => setDet(false)} onClick={(e) => e.stopPropagation()}>
                  <QualityDetails p={t.p} local={local} />
                </motion.div>
              )}
            </AnimatePresence>
          </span>
        )}
        <TileBtn noMobile label={pinned ? tr("callTile.loesen") : tr("callTile.anheften")} onClick={onPin}>{pinned ? <PinOff size={14} /> : <Pin size={14} />}</TileBtn>
        {canPip && <TileBtn noMobile label={tr("callTile.bild_in_bild")} onClick={() => { const el = ref.current; if (!el) return; if ((document as any).pictureInPictureElement) (document as any).exitPictureInPicture(); else el.requestPictureInPicture?.().catch(() => {}); }}><PictureInPicture2 size={14} /></TileBtn>}
        {track && <TileBtn label={tr("callControls.vollbild")} onClick={() => ref.current?.requestFullscreen()}><Maximize2 size={14} /></TileBtn>}
      </div>
      <AnimatePresence>
        {menu && (
          <motion.div className="absolute top-12 left-2.5 glass-strong shadow-2 rounded-xl p-3 text-[13px] w-56 z-10" onMouseLeave={() => setMenu(false)}
            initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={springSnappy}>
            <div className="flex justify-between mb-1.5 text-fg"><span>{tr("callTile.lautstaerke")}</span><span className="tabular-nums text-fg-muted">{v.volumes[t.p.identity] ?? 100}%</span></div>
            <input type="range" min={0} max={200} value={v.volumes[t.p.identity] ?? 100} onChange={(e) => setUserVolume(t.p.identity, Number(e.target.value))} className="w-full accent-[var(--brand)]" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
const TileBtn = ({ label, onClick, children, noMobile }: { label: string; onClick: () => void; children: ReactNode; noMobile?: boolean }) => (
  <button onClick={(e) => { e.stopPropagation(); onClick(); }} aria-label={label} title={label}
    className={`press w-7 h-7 max-md:w-9 max-md:h-9 ${noMobile ? "max-md:hidden" : ""} rounded-full text-white flex items-center justify-center hover:bg-black/70`} style={{ background: "rgb(10 10 14 / .5)", backdropFilter: "blur(12px)" }}>{children}</button>
);
