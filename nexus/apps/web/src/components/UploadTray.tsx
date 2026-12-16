// Upload-Fortschritt: Glas-Karte unten rechts mit animierten Balken, Pause/Fortsetzen und Abbrechen.
import { t } from "../i18n";
import { Pause, Play, X, Check, AlertTriangle, UploadCloud } from "lucide-react";
import { useUploads, pauseUpload, resumeUpload, cancelUpload } from "../upload";
import { fmtBytes } from "../api";
import { motion, AnimatePresence, spring, tween, DUR } from "../design/motion";
import { fileKind } from "../chat/util";

const fmtEta = (s: number) => (s > 3600 ? `${Math.round(s / 3600)} h` : s > 60 ? `${Math.round(s / 60)} min` : `${s} s`);

export default function UploadTray() {
  const jobs = Object.values(useUploads((s) => s.jobs));
  const running = jobs.filter((j) => j.state === "running" || j.state === "paused");
  const total = jobs.reduce((a, j) => a + j.size, 0), sent = jobs.reduce((a, j) => a + j.sent, 0);
  return (
    <AnimatePresence>
      {jobs.length > 0 && (
        <motion.div key="tray" className="fixed bottom-4 right-4 z-40 w-[340px] glass-strong edge rounded-2xl overflow-hidden max-md:left-3 max-md:right-3 max-md:w-auto max-md:bottom-[calc(var(--tabbar-h,60px)+var(--sab,0px)+12px)]"
          initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.97, transition: tween(DUR.fast) }} transition={spring}>
          <div className="h-11 px-4 flex items-center gap-2 border-b border-[var(--separator)]">
            <UploadCloud size={16} className="text-brand" />
            <span className="text-[13px] font-semibold text-fg-strong flex-1">
              {running.length ? `${running.length} ${running.length === 1 ? t("uploadTray.datei_wird") : t("uploadTray.dateien_werden")} hochgeladen` : t("uploadTray.uploads_abgeschlossen")}
            </span>
            {total > 0 && <span className="text-[12px] text-fg-muted tabular-nums">{Math.round((sent / total) * 100)} %</span>}
          </div>
          <div className="max-h-72 max-md:max-h-[40dvh] overflow-y-auto p-1.5">
            <AnimatePresence initial={false}>
              {jobs.map((j) => {
                const pct = j.size ? (j.sent / j.size) * 100 : 100;
                const eta = j.speed > 0 ? Math.round((j.size - j.sent) / j.speed) : 0;
                const k = fileKind(j.name); const Icon = k.icon;
                const color = j.state === "error" ? "var(--danger)" : j.state === "done" ? "var(--ok)" : j.state === "paused" ? "var(--warn)" : "var(--brand)";
                return (
                  <motion.div key={j.key} layout className="rounded-xl px-2.5 py-2 hover:bg-bg-hover transition-colors"
                    initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0, transition: tween(DUR.fast) }} transition={spring}>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0" style={{ background: `color-mix(in oklab, ${k.color} 15%, transparent)`, color: k.color }}>
                        {j.state === "done" ? <Check size={16} className="text-ok animate-pop" /> : j.state === "error" ? <AlertTriangle size={15} className="text-danger" /> : <Icon size={16} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-medium text-fg-strong truncate">{j.name}</div>
                        <div className="text-[11.5px] text-fg-muted tabular-nums truncate">
                          {j.state === "error" ? <span className="text-danger">{j.error}</span> : j.state === "done" ? `Fertig · ${fmtBytes(j.size)}` : j.state === "paused" ? t("uploadTray.pausiert_v_von_v2", { v: fmtBytes(j.sent), v2: fmtBytes(j.size) }) :
                            `${fmtBytes(j.sent)} von ${fmtBytes(j.size)} · ${fmtBytes(j.speed)}/s${eta ? t("uploadTray.noch_v", { v: fmtEta(eta) }) : ""}`}
                        </div>
                      </div>
                      <div className="flex items-center shrink-0">
                        {j.state === "running" && <TrayBtn label={t("chatVoiceMessage.pausieren")} onClick={() => pauseUpload(j.key)}><Pause size={14} /></TrayBtn>}
                        {j.state === "paused" && <TrayBtn label={t("uploadTray.fortsetzen")} onClick={() => resumeUpload(j.key)}><Play size={14} /></TrayBtn>}
                        {(j.state === "running" || j.state === "paused")
                          ? <TrayBtn label={t("uploadTray.upload_abbrechen")} danger onClick={() => cancelUpload(j.key)}><X size={15} /></TrayBtn>
                          : <TrayBtn label={t("chatChatPanel.ausblenden")} onClick={() => useUploads.getState().remove(j.key)}><X size={15} /></TrayBtn>}
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-bg-3 mt-2 overflow-hidden relative">
                      <motion.div className="h-full rounded-full relative overflow-hidden" style={{ background: color }} initial={false} animate={{ width: `${Math.max(2, pct)}%` }} transition={{ type: "spring", stiffness: 120, damping: 24 }}>
                        {j.state === "running" && <span className="absolute inset-0" style={{ background: "linear-gradient(90deg, transparent, rgb(255 255 255 / .35), transparent)", backgroundSize: "200% 100%", animation: "nx-shimmer 1.4s linear infinite" }} />}
                      </motion.div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function TrayBtn({ label, onClick, children, danger }: { label: string; onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick}
      className={`press w-7 h-7 max-md:w-11 max-md:h-11 rounded-lg flex items-center justify-center transition-colors ${danger ? "text-fg-muted hover:text-danger hover:bg-danger/12" : "text-fg-muted hover:text-fg-strong hover:bg-bg-active"}`}>{children}</button>
  );
}
