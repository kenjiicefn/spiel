// Sprachnachrichten: Aufnahme (MediaRecorder + Live-Wellenform) und Player mit Wellenform, Suchen und Tempo.
import { t as tr, getLocale } from "../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { Mic, Trash2, SendHorizontal, Play, Pause } from "lucide-react";
import { fileUrl } from "../api";
import { toast } from "../components/ui";
import { playUi } from "../design/sounds";
import { motion, spring } from "../design/motion";

const BARS = 48;
const MAX_SECONDS = 600;
export const fmtDur = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export const canRecord = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";

/** Peaks (0–255) auf n Balken verdichten. */
export function downsample(peaks: number[], n = BARS): number[] {
  if (!peaks.length) return new Array(n).fill(20);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i * peaks.length) / n), b = Math.max(a + 1, Math.floor(((i + 1) * peaks.length) / n));
    let m = 0; for (let j = a; j < b && j < peaks.length; j++) m = Math.max(m, peaks[j]);
    out.push(m);
  }
  const top = Math.max(...out, 1);
  return out.map((v) => Math.round(Math.max(14, (v / top) * 255)));
}

export function VoiceRecorder({ onSend, onCancel }: { onSend: (r: { file: File; duration: number; waveform: number[] }) => void; onCancel: () => void }) {
  const [secs, setSecs] = useState(0);
  const [live, setLive] = useState<number[]>([]);
  const [ready, setReady] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const peaks = useRef<number[]>([]);
  const stream = useRef<MediaStream | null>(null);
  const t0 = useRef(0);
  const cancelled = useRef(false);
  const sendOnStop = useRef(false);

  useEffect(() => {
    let raf = 0, timer: any, ctx: AudioContext | null = null, lastPeak = 0;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        if (cancelled.current) { s.getTracks().forEach((t) => t.stop()); return; }
        stream.current = s;
        const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported?.(t));
        const r = new MediaRecorder(s, type ? { mimeType: type } : undefined);
        rec.current = r;
        r.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
        r.onstop = () => {
          s.getTracks().forEach((t) => t.stop());
          if (cancelled.current || !sendOnStop.current) return;
          const mime = (r.mimeType || "audio/webm").split(";")[0];
          const ext = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
          const duration = Math.max(1, Math.round((Date.now() - t0.current) / 1000));
          const file = new File(chunks.current, `Sprachnachricht ${new Date().toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" }).replace(":", "-")}.${ext}`, { type: mime });
          onSend({ file, duration, waveform: downsample(peaks.current) });
        };
        ctx = new AudioContext();
        const an = ctx.createAnalyser(); an.fftSize = 512;
        ctx.createMediaStreamSource(s).connect(an);
        const buf = new Uint8Array(an.fftSize);
        t0.current = Date.now();
        r.start(250);
        setReady(true);
        const tick = (now: number) => {
          an.getByteTimeDomainData(buf);
          let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
          const lvl = Math.min(255, Math.round((peak / 128) * 255 * 1.6));
          if (now - lastPeak > 90) { lastPeak = now; peaks.current.push(lvl); setLive((l) => [...l.slice(-39), lvl]); }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        timer = setInterval(() => { const sec = Math.floor((Date.now() - t0.current) / 1000); setSecs(sec); if (sec >= MAX_SECONDS) finish(true); }, 250);
      } catch (e: any) {
        toast(e?.name === "NotAllowedError" ? tr("chatVoiceMessage.mikrofon_zugriff_wurde_nicht_erlaubt") : tr("chatVoiceMessage.aufnahme_konnte_nicht_gestartet_werden"), { kind: "error" });
        onCancel();
      }
    })();
    return () => {
      cancelAnimationFrame(raf); clearInterval(timer); ctx?.close().catch(() => {});
      cancelled.current = !sendOnStop.current;
      if (rec.current && rec.current.state !== "inactive") rec.current.stop(); else stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const finish = (send: boolean) => {
    sendOnStop.current = send; cancelled.current = !send;
    if (rec.current && rec.current.state !== "inactive") rec.current.stop();
    if (!send) onCancel();
  };

  return (
    <motion.div className="flex items-center gap-2 px-2 py-1.5 min-h-[48px]" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={spring} role="group" aria-label={tr("chatVoiceMessage.sprachnachricht_aufnehmen")}>
      <button type="button" title={tr("chatVoiceMessage.aufnahme_verwerfen")} aria-label={tr("chatVoiceMessage.aufnahme_verwerfen")} onClick={() => finish(false)}
        className="press w-9 h-9 pointer-coarse:w-11 pointer-coarse:h-11 rounded-full flex items-center justify-center text-fg-muted hover:text-danger hover:bg-danger/12 shrink-0"><Trash2 size={18} /></button>
      <span className="flex items-center gap-2 text-[13px] font-semibold tabular-nums text-fg-strong shrink-0 w-14">
        <span className={`w-2.5 h-2.5 rounded-full bg-danger ${ready ? "animate-pulse" : "opacity-40"}`} />{fmtDur(secs)}
      </span>
      <div className="flex-1 min-w-0 h-8 flex items-center justify-end gap-[3px] overflow-hidden" aria-hidden>
        {live.length === 0 && <span className="text-[12.5px] text-fg-subtle mr-auto">{ready ? tr("chatVoiceMessage.sprich_jetzt") : tr("chatVoiceMessage.mikrofon_wird_gestartet")}</span>}
        {live.map((v, i) => <span key={i} className="w-[3px] rounded-full bg-danger/80 shrink-0" style={{ height: `${Math.max(12, (v / 255) * 100)}%` }} />)}
      </div>
      <button type="button" title={tr("chatVoiceMessage.sprachnachricht_senden")} aria-label={tr("chatVoiceMessage.sprachnachricht_senden")} disabled={!ready || secs < 1} onClick={() => finish(true)}
        className="press w-9 h-9 pointer-coarse:w-11 pointer-coarse:h-11 rounded-full flex items-center justify-center text-brand-fg shadow-1 shrink-0 disabled:opacity-40"
        style={{ background: "linear-gradient(180deg, color-mix(in oklab, var(--brand) 85%, white), var(--brand))" }}><SendHorizontal size={17} /></button>
    </motion.div>
  );
}

export function RecordButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" title={tr("chatVoiceMessage.sprachnachricht")} aria-label={tr("chatVoiceMessage.sprachnachricht")} onClick={onClick}
      className="press w-9 h-9 pointer-coarse:w-11 pointer-coarse:h-11 rounded-full flex items-center justify-center text-fg-muted hover:text-fg-strong hover:bg-bg-hover transition-colors"><Mic size={18} /></button>
  );
}

// ---------------------------------------------------------------- Player
function pseudoBars(seed: string, n = BARS) {
  let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return Array.from({ length: n }, (_, i) => { h = Math.imul(h ^ (h >>> 13), 1274126177); return 40 + (Math.abs(h) % 180) * (0.5 + 0.5 * Math.sin(i / 4)); });
}
const SPEEDS = [1, 1.5, 2];

export function VoicePlayer({ attachment, voice }: { attachment: { id: string; name: string }; voice?: { duration?: number; waveform?: number[] } }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(voice?.duration ?? 0);
  const [speed, setSpeed] = useState(1);
  const bars = useMemo(() => (voice?.waveform?.length ? voice.waveform : pseudoBars(attachment.id)), [voice, attachment.id]);
  const url = fileUrl(attachment.id, attachment.name);
  const frac = dur ? Math.min(1, pos / dur) : 0;

  useEffect(() => { const a = audio.current; if (a) a.playbackRate = speed; }, [speed]);
  const toggle = () => {
    const a = audio.current; if (!a) return;
    if (a.paused) { document.querySelectorAll("audio[data-voice]").forEach((x) => { if (x !== a) (x as HTMLAudioElement).pause(); }); a.play().catch(() => toast(tr("chatVoiceMessage.wiedergabe_nicht_moeglich"), { kind: "error" })); playUi("tap"); }
    else a.pause();
  };
  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const a = audio.current; if (!a || !dur) return;
    const r = e.currentTarget.getBoundingClientRect();
    a.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur;
    setPos(a.currentTime);
  };
  return (
    <div className="mt-1.5 surface !rounded-2xl flex items-center gap-2.5 pl-2 pr-3 py-2 w-[320px] max-w-full" data-voice-msg>
      <audio ref={audio} data-voice src={url} preload="metadata"
        onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setDur(d); }}
        onDurationChange={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setDur(d); }}
        onTimeUpdate={(e) => setPos(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setPos(0); }} />
      <button type="button" onClick={toggle} aria-label={playing ? tr("chatVoiceMessage.pausieren") : tr("chatVoiceMessage.abspielen")} title={playing ? tr("chatVoiceMessage.pausieren") : tr("chatVoiceMessage.abspielen")}
        className="press w-9 h-9 rounded-full flex items-center justify-center text-brand-fg shrink-0 shadow-1" style={{ background: "linear-gradient(180deg, color-mix(in oklab, var(--brand) 85%, white), var(--brand))" }}>
        {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="ml-0.5" />}
      </button>
      <div className="flex-1 min-w-0">
        <div className="h-8 flex items-center gap-[2px] cursor-pointer" onClick={seek} role="slider" aria-label="Position" aria-valuemin={0} aria-valuemax={Math.round(dur)} aria-valuenow={Math.round(pos)}>
          {bars.map((v, i) => (
            <span key={i} className="flex-1 rounded-full min-w-[2px]" style={{ height: `${Math.max(12, (v / 255) * 100)}%`, background: i / bars.length < frac ? "var(--brand)" : "color-mix(in oklab, var(--fg-muted) 45%, transparent)" }} />
          ))}
        </div>
      </div>
      <div className="flex flex-col items-end shrink-0 leading-tight">
        <span className="text-[12px] tabular-nums text-fg-muted">{fmtDur(playing || pos > 0 ? pos : dur)}</span>
        <button type="button" onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])} title={tr("chatVoiceMessage.wiedergabetempo")} aria-label={`Tempo ${speed}x`}
          className="press text-[11px] font-semibold text-fg-muted hover:text-fg-strong rounded-md px-1 bg-bg-3 tabular-nums">{speed}×</button>
      </div>
    </div>
  );
}
