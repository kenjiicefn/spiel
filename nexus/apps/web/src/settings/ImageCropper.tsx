// Zuschnitt-Dialog für Avatar (rund) und Banner (3:1): Bild ziehen zum Verschieben, Zoom per Regler, Mausrad oder +/−.
// GIFs werden nicht zugeschnitten (sonst ginge die Animation verloren) – das entscheidet der Aufrufer.
import { t } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { ZoomIn, ZoomOut, Move } from "lucide-react";
import { Modal, Button } from "../components/ui";
import { Slider } from "./kit";

export type CropKind = "avatar" | "banner";
const SPEC: Record<CropKind, { w: number; h: number; outW: number; outH: number; type: string; title: string }> = {
  avatar: { w: 300, h: 300, outW: 512, outH: 512, type: "image/png", title: t("settingsImageCropper.avatar_zuschneiden") },
  banner: { w: 540, h: 180, outW: 1500, outH: 500, type: "image/jpeg", title: t("settingsImageCropper.banner_zuschneiden") },
};

export function ImageCropper({ file, kind, onDone, onCancel }: { file: File; kind: CropKind; onDone: (f: File) => void; onCancel: () => void }) {
  const s = SPEC[kind];
  const [src] = useState(() => URL.createObjectURL(file));
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  useEffect(() => () => URL.revokeObjectURL(src), [src]);

  const base = nat ? Math.max(s.w / nat.w, s.h / nat.h) : 1;
  const scale = base * zoom;
  const clamp = (o: { x: number; y: number }, z = zoom) => {
    if (!nat) return o;
    const sc = base * z;
    const mx = Math.max(0, (nat.w * sc - s.w) / 2), my = Math.max(0, (nat.h * sc - s.h) / 2);
    return { x: Math.min(mx, Math.max(-mx, o.x)), y: Math.min(my, Math.max(-my, o.y)) };
  };
  const setZ = (z: number) => { const nz = Math.min(4, Math.max(1, z)); setZoom(nz); setOff((o) => clamp(o, nz)); };

  const apply = async () => {
    if (!nat || !imgRef.current) return;
    setBusy(true);
    const c = document.createElement("canvas");
    c.width = s.outW; c.height = s.outH;
    const ctx = c.getContext("2d")!;
    const r = s.outW / s.w;
    const dw = nat.w * scale * r, dh = nat.h * scale * r;
    const dx = (s.w / 2 + off.x) * r - dw / 2, dy = (s.h / 2 + off.y) * r - dh / 2;
    ctx.imageSmoothingQuality = "high";
    if (s.type === "image/jpeg") { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(imgRef.current, dx, dy, dw, dh);
    const blob: Blob | null = await new Promise((res) => c.toBlob(res, s.type, 0.92));
    setBusy(false);
    if (!blob) return onCancel();
    const name = file.name.replace(/\.[^.]+$/, "") + (s.type === "image/png" ? ".png" : ".jpg");
    onDone(new File([blob], name, { type: s.type }));
  };

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 30 : 8;
    if (e.key === "ArrowLeft") setOff((o) => clamp({ ...o, x: o.x + step }));
    else if (e.key === "ArrowRight") setOff((o) => clamp({ ...o, x: o.x - step }));
    else if (e.key === "ArrowUp") setOff((o) => clamp({ ...o, y: o.y + step }));
    else if (e.key === "ArrowDown") setOff((o) => clamp({ ...o, y: o.y - step }));
    else if (e.key === "+" || e.key === "=") setZ(zoom + 0.1);
    else if (e.key === "-") setZ(zoom - 0.1);
    else return;
    e.preventDefault();
  };

  return (
    <Modal title={s.title} subtitle={t("settingsImageCropper.ziehe_das_bild_zurecht_und")} size={kind === "banner" ? "lg" : "md"} onClose={onCancel}
      footer={<><Button kind="secondary" onClick={onCancel}>{t("chatChatDialogs.abbrechen")}</Button><Button onClick={apply} loading={busy} disabled={!nat}>{t("chatClaudeSessions.uebernehmen")}</Button></>}>
      <div className="flex flex-col items-center gap-4 pt-1">
        <div className="rounded-2xl p-5 w-full flex justify-center" style={{ background: "repeating-conic-gradient(color-mix(in oklab, var(--fg-muted) 10%, transparent) 0 25%, transparent 0 50%) 0 0/18px 18px" }}>
          <div tabIndex={0} role="application" aria-label={t("settingsImageCropper.bildausschnitt_pfeiltasten_verschieben_plus_und")} onKeyDown={onKey}
            className="relative overflow-hidden cursor-grab active:cursor-grabbing touch-none select-none outline-none focus-visible:ring-2 ring-brand rounded-[14px] max-w-full"
            style={{ width: s.w, height: s.h, boxShadow: "0 12px 40px -12px rgb(0 0 0 / .5)" }}
            onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y }; }}
            onPointerMove={(e) => { const d = drag.current; if (d) setOff(clamp({ x: d.ox + e.clientX - d.x, y: d.oy + e.clientY - d.y })); }}
            onPointerUp={() => { drag.current = null; }}
            onWheel={(e) => setZ(zoom - e.deltaY * 0.0015)}>
            <img ref={imgRef} src={src} alt="" draggable={false} onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              className="absolute left-1/2 top-1/2 max-w-none pointer-events-none"
              style={nat ? { width: nat.w * scale, height: nat.h * scale, transform: `translate(calc(-50% + ${off.x}px), calc(-50% + ${off.y}px))` } : { opacity: 0 }} />
            {kind === "avatar" && <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(circle closest-side at center, transparent 99.5%, rgb(0 0 0 / .55) 100%)" }} />}
            {kind === "avatar" && <div className="absolute inset-0 rounded-full pointer-events-none" style={{ boxShadow: "inset 0 0 0 2px rgb(255 255 255 / .85)" }} />}
            {kind === "banner" && <div className="absolute inset-0 rounded-[14px] pointer-events-none" style={{ boxShadow: "inset 0 0 0 2px rgb(255 255 255 / .7)" }} />}
          </div>
        </div>
        <div className="flex items-center gap-3 w-full max-w-[380px]">
          <button type="button" aria-label={t("settingsImageCropper.verkleinern")} onClick={() => setZ(zoom - 0.2)} className="press text-fg-muted hover:text-fg-strong"><ZoomOut size={16} /></button>
          <Slider label="Zoom" value={Math.round(zoom * 100)} min={100} max={400} step={5} width="100%" onChange={(v) => setZ(v / 100)} format={(v) => `${v} %`} />
          <button type="button" aria-label={t("settingsImageCropper.vergroessern")} onClick={() => setZ(zoom + 0.2)} className="press text-fg-muted hover:text-fg-strong"><ZoomIn size={16} /></button>
        </div>
        <p className="text-[12px] text-fg-subtle flex items-center gap-1.5"><Move size={12} />{t("settingsImageCropper.ziehen_zum_verschieben_mausrad_zum")}</p>
      </div>
    </Modal>
  );
}
