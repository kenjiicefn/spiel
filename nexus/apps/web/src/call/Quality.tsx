import { t as tr } from "../i18n";
import { useEffect, useState } from "react";
import { ConnectionQuality, Track, type Participant } from "livekit-client";

export const QUALITY: Record<string, { bars: number; label: string; color: string }> = {
  [ConnectionQuality.Excellent]: { bars: 3, label: tr("callQuality.ausgezeichnet"), color: "var(--ok)" },
  [ConnectionQuality.Good]: { bars: 2, label: tr("callQuality.gut"), color: "var(--ok)" },
  [ConnectionQuality.Poor]: { bars: 1, label: tr("callQuality.schwach"), color: "var(--warn)" },
  [ConnectionQuality.Lost]: { bars: 0, label: tr("callQuality.unterbrochen"), color: "var(--danger)" },
};

export function QualityIndicator({ q, withLabel, onDark }: { q: ConnectionQuality; withLabel?: boolean; onDark?: boolean }) {
  const info = QUALITY[q] ?? { bars: 3, label: tr("callQuality.wird_gemessen"), color: onDark ? "rgb(255 255 255 / .7)" : "var(--fg-muted)" };
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12px] ${onDark ? "text-white/85" : "text-fg-muted"}`} title={`Verbindung: ${info.label}`} aria-label={`Verbindung: ${info.label}`}>
      <span className="inline-flex items-end gap-[2px] h-3">
        {[1, 2, 3].map((b) => <span key={b} className="w-[3px] rounded-full transition-colors" style={{ height: 4 + b * 2.5, background: b <= info.bars ? info.color : onDark ? "rgb(255 255 255 / .28)" : "color-mix(in oklab, var(--fg-muted) 35%, transparent)" }} />)}
      </span>
      {withLabel && info.label}
    </span>
  );
}

type Stats = { kbps?: number; loss?: number; jitter?: number; rtt?: number };
/** Misst Bitrate, Paketverlust, Jitter und Laufzeit des Mikrofon-Streams (lokal: gesendet, remote: empfangen). */
export function useAudioStats(p: Participant, local: boolean, active: boolean): Stats | null {
  const [st, setSt] = useState<Stats | null>(null);
  useEffect(() => {
    if (!active) return;
    let prev: { bytes: number; at: number } | null = null;
    let stop = false;
    const tick = async () => {
      const t: any = p.getTrackPublication(Track.Source.Microphone)?.audioTrack;
      if (!t) { if (!stop) setSt({}); return; }
      try {
        const r: any = local ? await t.getSenderStats?.() : await t.getReceiverStats?.();
        if (!r || stop) return;
        const bytes = Number(r.bytesSent ?? r.bytesReceived ?? 0), now = Date.now();
        const kbps = prev && now > prev.at ? ((bytes - prev.bytes) * 8) / (now - prev.at) : undefined;
        prev = { bytes, at: now };
        const pk = Number(r.packetsSent ?? r.packetsReceived ?? 0), lost = Number(r.packetsLost ?? 0);
        setSt({ kbps, loss: pk + lost > 0 ? (lost / (pk + lost)) * 100 : 0, jitter: r.jitter != null ? r.jitter * 1000 : undefined, rtt: r.roundTripTime != null ? r.roundTripTime * 1000 : undefined });
      } catch { /* Statistik nicht verfügbar */ }
    };
    tick();
    const h = setInterval(tick, 2000);
    return () => { stop = true; clearInterval(h); };
  }, [p, local, active]);
  return st;
}

export function QualityDetails({ p, local }: { p: Participant; local: boolean }) {
  const s = useAudioStats(p, local, true);
  const info = QUALITY[p.connectionQuality] ?? { label: tr("callQuality.wird_gemessen") };
  const row = (l: string, v: string | undefined) => <div className="flex justify-between gap-6"><span className="text-fg-muted">{l}</span><span className="tabular-nums text-fg-strong">{v ?? "–"}</span></div>;
  return (
    <div className="text-[12.5px] space-y-1 min-w-44" data-testid="quality-details">
      <div className="flex justify-between gap-6 mb-1"><span className="font-semibold text-fg-strong">{tr("callQuality.verbindung")}</span><span style={{ color: (QUALITY[p.connectionQuality] ?? { color: "var(--fg-muted)" }).color }}>{info.label}</span></div>
      {row(local ? tr("callQuality.senderate") : tr("callQuality.empfangsrate"), s?.kbps != null ? `${s.kbps.toFixed(0)} kbit/s` : undefined)}
      {row(tr("callQuality.paketverlust"), s?.loss != null ? `${s.loss.toFixed(1)} %` : undefined)}
      {row("Jitter", s?.jitter != null ? `${s.jitter.toFixed(0)} ms` : undefined)}
      {local && row(tr("callQuality.laufzeit"), s?.rtt != null ? `${s.rtt.toFixed(0)} ms` : undefined)}
    </div>
  );
}
