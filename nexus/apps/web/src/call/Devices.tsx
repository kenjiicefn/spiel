/** Geräte-Auswahl, Audio-Optionen und Mikrofon-Test mit Pegelanzeige (Lobby und Einstellungen im Call). */
import { t as tr } from "../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Video, Play } from "lucide-react";
import { useVoice, setDevice, setAudioProcessing, audioConstraints } from "../voice";
import { Select, Switch, Button } from "../components/ui";

export function useDevices() {
  const [list, setList] = useState<MediaDeviceInfo[]>([]);
  const refresh = useCallback(() => navigator.mediaDevices?.enumerateDevices().then(setList).catch(() => {}), []);
  useEffect(() => {
    refresh();
    navigator.mediaDevices?.addEventListener?.("devicechange", refresh);
    return () => navigator.mediaDevices?.removeEventListener?.("devicechange", refresh);
  }, [refresh]);
  return { list, refresh, mics: list.filter((d) => d.kind === "audioinput"), cams: list.filter((d) => d.kind === "videoinput"), spks: list.filter((d) => d.kind === "audiooutput") };
}

/** Pegelanzeige: zeigt Lautstärke eines MediaStreams (0..1). */
export function LevelMeter({ level }: { level: number }) {
  const bars = 24;
  return (
    <div className="flex items-end gap-[3px] h-5" role="meter" aria-label={tr("callDevices.mikrofon_pegel")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)} data-testid="mic-level">
      {Array.from({ length: bars }, (_, i) => {
        const on = level * bars > i;
        return <span key={i} className="flex-1 rounded-full transition-[background,opacity] duration-75" style={{ height: 6 + (i / bars) * 14, background: on ? (i > bars * 0.8 ? "var(--danger)" : i > bars * 0.6 ? "var(--warn)" : "var(--ok)") : "color-mix(in oklab, var(--fg-muted) 25%, transparent)" }} />;
      })}
    </div>
  );
}

/** Mikrofon-Test: öffnet das gewählte Mikrofon mit den aktuellen Audio-Optionen, optional mit Mithören. */
export function useMicTest() {
  const [on, setOn] = useState(false);
  const [level, setLevel] = useState(0);
  const [err, setErr] = useState("");
  const [monitor, setMonitor] = useState(false);
  const ref = useRef<{ stream: MediaStream; ctx: AudioContext; raf: number; gain: GainNode } | null>(null);
  const stop = useCallback(() => {
    const r = ref.current; if (!r) return;
    cancelAnimationFrame(r.raf); r.stream.getTracks().forEach((t) => t.stop()); r.ctx.close().catch(() => {});
    ref.current = null; setOn(false); setLevel(0);
  }, []);
  const start = useCallback(async () => {
    stop(); setErr("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints() });
      const ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser(); an.fftSize = 512;
      const gain = ctx.createGain(); gain.gain.value = 0;
      src.connect(an); src.connect(gain); gain.connect(ctx.destination);
      const buf = new Uint8Array(an.fftSize);
      let smooth = 0;
      const loop = () => {
        an.getByteTimeDomainData(buf);
        let sum = 0; for (const b of buf) { const x = (b - 128) / 128; sum += x * x; }
        smooth = Math.max(Math.sqrt(sum / buf.length) * 3.2, smooth * 0.85);
        setLevel(Math.min(1, smooth));
        if (ref.current) ref.current.raf = requestAnimationFrame(loop);
      };
      ref.current = { stream, ctx, raf: 0, gain };
      ref.current.raf = requestAnimationFrame(loop);
      setOn(true);
      navigator.mediaDevices.enumerateDevices().then(() => window.dispatchEvent(new Event("nx-devices"))).catch(() => {});
    } catch (e: any) { setErr(e?.name === "NotAllowedError" ? tr("callDevices.zugriff_aufs_mikrofon_wurde_blockiert") : tr("callDevices.mikrofon_nicht_verfuegbar") + (e?.message ?? e)); }
  }, [stop]);
  useEffect(() => { if (ref.current) ref.current.gain.gain.value = monitor ? 1 : 0; }, [monitor, on]);
  useEffect(() => stop, [stop]);
  return { on, level, err, start, stop, monitor, setMonitor };
}

export function DevicePanel({ compact }: { compact?: boolean }) {
  const v = useVoice();
  const d = useDevices();
  const test = useMicTest();
  useEffect(() => { const h = () => d.refresh(); window.addEventListener("nx-devices", h); return () => window.removeEventListener("nx-devices", h); }, [d]);
  // Beim Ändern der Optionen den Test neu starten, damit man den Unterschied hört
  useEffect(() => { if (test.on) test.start(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [v.noiseSuppression, v.echoCancellation, v.autoGain, v.micId]);
  const opt = (x: MediaDeviceInfo, i: number, what: string) => <option key={x.deviceId + i} value={x.deviceId}>{x.label || `${what} ${i + 1}`}</option>;
  const sinkOk = "setSinkId" in HTMLMediaElement.prototype;
  return (
    <div className="space-y-3.5 text-left">
      <Select label={tr("callDevices.mikrofon")} value={v.micId} onChange={(e: any) => setDevice("audioinput", e.target.value)} data-testid="sel-mic">
        <option value="">{tr("callDevices.standard")}</option>{d.mics.filter((x) => x.deviceId && x.deviceId !== "default").map((x, i) => opt(x, i, "Mikrofon"))}
      </Select>
      <div>
        <div className="flex items-center gap-3">
          <Button kind="secondary" size="sm" icon={<Mic size={14} />} onClick={() => (test.on ? test.stop() : test.start())}>{test.on ? tr("callDevices.test_beenden") : tr("callDevices.mikrofon_testen")}</Button>
          <div className="flex-1 min-w-0"><LevelMeter level={test.level} /></div>
        </div>
        {test.on && <label className="flex items-center gap-2 mt-2 text-[12.5px] text-fg-muted cursor-pointer"><Switch checked={test.monitor} onChange={test.setMonitor} label={tr("callDevices.mich_selbst_hoeren_kopfhoerer_empfohlen")} />{tr("callDevices.mich_selbst_hoeren_kopfhoerer_empfohlen")}</label>}
        {test.err && <div className="text-danger text-[12.5px] mt-1.5">{test.err}</div>}
      </div>
      {sinkOk && (
        <Select label={tr("callDevices.lautsprecher")} value={v.spkId} onChange={(e: any) => setDevice("audiooutput", e.target.value)}>
          <option value="">{tr("callDevices.standard")}</option>{d.spks.filter((x) => x.deviceId && x.deviceId !== "default").map((x, i) => opt(x, i, "Lautsprecher"))}
        </Select>
      )}
      <Select label={tr("callControls.kamera")} value={v.camId} onChange={(e: any) => setDevice("videoinput", e.target.value)}>
        <option value="">{tr("callDevices.standard")}</option>{d.cams.filter((x) => x.deviceId).map((x, i) => opt(x, i, "Kamera"))}
      </Select>
      <div className={`rounded-xl ${compact ? "" : "surface"} space-y-2.5`}>
        {([[tr("userSettings.rauschunterdrueckung"), "noiseSuppression", v.noiseSuppression, tr("userSettings.filtert_tastatur_luefter_und_hintergrundgeraeusche")], [tr("callDevices.echounterdrueckung"), "echoCancellation", v.echoCancellation, tr("callDevices.verhindert_rueckkopplung_wenn_du_lautsprecher")], [tr("callDevices.automatische_lautstaerke"), "autoGain", v.autoGain, tr("callDevices.gleicht_leises_und_lautes_sprechen")]] as const).map(([l, k, val, hint]) => (
          <div key={k} className="flex items-center gap-3">
            <div className="flex-1 min-w-0"><div className="text-[13.5px] text-fg-strong">{l}</div><div className="text-[12px] text-fg-muted">{hint}</div></div>
            <Switch checked={val} label={l} onChange={(x) => setAudioProcessing({ [k]: x })} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Kamera-Vorschau für die Lobby. */
export function CameraPreview() {
  const v = useVoice();
  const ref = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!on) return;
    let stream: MediaStream | null = null, dead = false;
    navigator.mediaDevices.getUserMedia({ video: v.camId ? { deviceId: { exact: v.camId } } : true }).then((s) => {
      if (dead) { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s; if (ref.current) ref.current.srcObject = s;
    }).catch((e) => { setErr(tr("callDevices.kamera_nicht_verfuegbar") + (e?.message ?? e)); setOn(false); });
    return () => { dead = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [on, v.camId]);
  return (
    <div>
      <div className="relative aspect-video rounded-xl overflow-hidden flex items-center justify-center" style={{ background: "var(--bg-2)", border: "1px solid var(--separator)" }}>
        {on ? <video ref={ref} autoPlay playsInline muted className="w-full h-full object-cover -scale-x-100" /> : <div className="text-fg-muted text-[12.5px] flex flex-col items-center gap-2"><Video size={22} />{tr("callDevices.kamera_vorschau_aus")}</div>}
      </div>
      <div className="mt-2 flex justify-center"><Button kind="secondary" size="sm" icon={on ? <Play size={14} /> : <Video size={14} />} onClick={() => setOn(!on)}>{on ? tr("callDevices.vorschau_beenden") : tr("callDevices.kamera_ansehen")}</Button></div>
      {err && <div className="text-danger text-[12.5px] mt-1.5">{err}</div>}
    </div>
  );
}
