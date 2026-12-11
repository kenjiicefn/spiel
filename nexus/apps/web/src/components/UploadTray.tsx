import { Pause, Play, X } from "lucide-react";
import { useUploads, pauseUpload, resumeUpload } from "../upload";
import { fmtBytes } from "../api";

export default function UploadTray() {
  const jobs = Object.values(useUploads((s) => s.jobs));
  if (!jobs.length) return null;
  return (
    <div className="fixed bottom-4 right-4 z-40 w-80 space-y-2">
      {jobs.map((j) => {
        const pct = j.size ? (j.sent / j.size) * 100 : 100;
        const eta = j.speed > 0 ? Math.round((j.size - j.sent) / j.speed) : 0;
        return (
          <div key={j.key} className="bg-bg-0 rounded-lg p-3 shadow-xl text-sm">
            <div className="flex items-center gap-2">
              <span className="truncate flex-1 font-medium">{j.name}</span>
              {j.state === "running" && <button onClick={() => pauseUpload(j.key)}><Pause size={16} /></button>}
              {j.state === "paused" && <button onClick={() => resumeUpload(j.key)}><Play size={16} /></button>}
              {(j.state === "error" || j.state === "done") && <button onClick={() => useUploads.getState().remove(j.key)}><X size={16} /></button>}
            </div>
            <div className="h-1.5 bg-bg-3 rounded mt-2 overflow-hidden"><div className={`h-full ${j.state === "error" ? "bg-danger" : j.state === "done" ? "bg-ok" : "bg-brand"}`} style={{ width: `${pct}%` }} /></div>
            <div className="text-xs text-fg-muted mt-1">
              {j.state === "error" ? j.error : j.state === "done" ? "Fertig" : j.state === "paused" ? `Pausiert · ${fmtBytes(j.sent)} / ${fmtBytes(j.size)}` :
                `${fmtBytes(j.sent)} / ${fmtBytes(j.size)} · ${fmtBytes(j.speed)}/s${eta ? ` · noch ${eta > 3600 ? Math.round(eta / 3600) + " h" : eta > 60 ? Math.round(eta / 60) + " min" : eta + " s"}` : ""}`}
            </div>
          </div>
        );
      })}
    </div>
  );
}
