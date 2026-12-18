// Konflikt-Warnung (nur Dateinamen und Namen): im Code-Kanal vor dem Pushen und im Team-Stand.
import { t as tr } from "../../i18n";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { api } from "../../api";
import { useHubUpdates } from "../tasks/shared";

export type ChannelConflicts = { guildId?: string; files: { file: string; names: string[] }[]; sameTask: { key: string; names: string[] }[] };

/** Lädt die Konflikte der eigenen Arbeit des Code-Kanals; aktualisiert sich live über hub:update. */
export function useChannelConflicts(channelId: string) {
  const [c, setC] = useState<ChannelConflicts | null>(null);
  const load = useCallback(() => { api<ChannelConflicts>(`/channels/${channelId}/team/conflicts`).then(setC).catch(() => setC(null)); }, [channelId]);
  useEffect(() => { load(); }, [load]);
  useHubUpdates(c?.guildId ?? "", ["team"], load);
  return { conflicts: c, reload: load, has: !!c && (c.files.length > 0 || c.sameTask.length > 0) };
}

export function ConflictBanner({ conflicts }: { conflicts: ChannelConflicts }) {
  if (!conflicts.files.length && !conflicts.sameTask.length) return null;
  return (
    <div role="alert" aria-label={tr("teamConflictBanner.konflikt_warnung")} className="mb-3 rounded-xl p-3 border text-[13px]"
      style={{ borderColor: "color-mix(in oklab, var(--warn) 45%, transparent)", background: "color-mix(in oklab, var(--warn) 12%, transparent)" }}>
      <div className="flex items-center gap-2 font-semibold text-fg-strong"><AlertTriangle size={15} className="text-warn shrink-0" />{tr("teamConflictBanner.achtung_ueberschneidung_im_team")}</div>
      <div className="text-fg-muted mt-1">{tr("teamConflictBanner.bevor_du_pushst_diese_dateien")}</div>
      {conflicts.files.length > 0 && (
        <ul className="mt-2 space-y-1">
          {conflicts.files.slice(0, 8).map((f) => (
            <li key={f.file} className="flex items-baseline gap-2 min-w-0"><code className="font-mono text-[12px] text-fg-strong truncate" title={f.file}>{f.file}</code><span className="text-fg-muted text-[12px] shrink-0">auch: {f.names.join(", ")}</span></li>
          ))}
          {conflicts.files.length > 8 && <li className="text-fg-muted text-[12px]">… und {conflicts.files.length - 8} weitere</li>}
        </ul>
      )}
      {conflicts.sameTask.map((t) => <div key={t.key} className="mt-1 text-[12.5px] text-fg-muted">{tr("calendarEventDialog.aufgabe")} <b className="text-fg-strong">{t.key}</b> bearbeitet auch {t.names.join(", ")}.</div>)}
    </div>
  );
}
