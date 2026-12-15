import { useEffect, useRef, useState, type ReactNode } from "react";
import { Mic, MicOff, Video, VideoOff, ScreenShare, ScreenShareOff, Music, Sparkles, PhoneOff, Hand, Smile, MoreHorizontal, Circle, Square, Settings2, Link2, Keyboard, Maximize, Volume2 } from "lucide-react";
import { useVoice, toggleMute, toggleVideo, setVideoBg, leaveVoice, setScreenAudio } from "../voice";
import { Button, Modal, Segmented, Switch, toast } from "../components/ui";
import { motion, AnimatePresence, spring, springSnappy, tween, DUR } from "../design/motion";
import { SoundboardPanel } from "../sound/Soundboard";
import { useCallFx, REACTION_EMOJIS, sendReaction, toggleHand, handOf, startRecording, stopRecording } from "./features";
import { useCallUi, setLayout, setHelp, type Layout } from "./ui";
import { DevicePanel } from "./Devices";
import { callLink } from "./link";
import { CallTimer } from "./Timer";

export function CtrlTip({ label, children, hide }: { label: string; children: ReactNode; hide?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}>
      {children}
      <AnimatePresence>
        {open && !hide && <motion.span role="tooltip" className="absolute bottom-full mb-2.5 left-1/2 -translate-x-1/2 z-[60] pointer-events-none whitespace-nowrap px-2 py-1 rounded-lg text-[12px] font-medium text-fg-strong glass-strong shadow-2"
          initial={{ opacity: 0, y: 4, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={tween(DUR.instant)}>{label}</motion.span>}
      </AnimatePresence>
    </span>
  );
}
function CtrlBtn({ label, title, active, off, hideTip, onClick, children, disabled, className = "", testid }: { label: string; title?: string; active?: boolean; off?: boolean; hideTip?: boolean; onClick: () => void; children: ReactNode; disabled?: boolean; className?: string; testid?: string }) {
  return (
    <CtrlTip label={label} hide={hideTip}>
      <button onClick={onClick} aria-label={label} aria-pressed={active ?? undefined} title={title} disabled={disabled} data-testid={testid}
        className={`press w-12 h-12 max-md:w-11 max-md:h-11 rounded-full flex items-center justify-center transition-colors disabled:opacity-40 ${className} ${off ? "bg-danger/15 text-danger hover:bg-danger/25" : active ? "hover:brightness-110" : "bg-bg-3 text-fg-strong hover:bg-bg-active"}`}
        style={active && !off ? { background: "var(--brand)", color: "var(--brand-fg)", boxShadow: "0 6px 16px -6px color-mix(in oklab, var(--brand) 70%, transparent)" } : undefined}>
        {children}
      </button>
    </CtrlTip>
  );
}

type Pop = "" | "sounds" | "fx" | "react" | "more";
const popAnim = { initial: { opacity: 0, y: 8, scale: 0.94 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: 6, scale: 0.96 }, transition: springSnappy };
const POP_POS = "absolute bottom-[60px] max-md:bottom-[64px] left-1/2 -translate-x-1/2 max-w-[94vw]";

export function ControlPill({ guildSounds, onScreen, channelId, canStream, container }: { guildSounds: any[]; onScreen: () => void; channelId: string; canStream: boolean; container: () => HTMLElement | null }) {
  const v = useVoice();
  const fx = useCallFx();
  const ui = useCallUi();
  const [pop, setPop] = useState<Pop>("");
  const [settings, setSettings] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pop) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setPop(""); };
    window.addEventListener("mousedown", h); return () => window.removeEventListener("mousedown", h);
  }, [pop]);
  const room = v.room;
  const hand = room ? handOf(room.localParticipant) > 0 : false;
  const listener = !v.canSpeak;
  const setBg = async (mode: "none" | "blur", blur?: number) => {
    try { await setVideoBg(mode === "none" ? { mode } : { mode, blur }); } catch (e: any) { toast(e.message, { kind: "error" }); }
    setPop("");
  };
  const copy = async () => { try { await navigator.clipboard.writeText(callLink(channelId)); toast("Link zum Call kopiert", { kind: "success" }); } catch { toast("Kopieren nicht möglich", { kind: "error" }); } setPop(""); };
  const rec = async () => { setPop(""); if (fx.recording) stopRecording(); else await startRecording().catch((e) => toast("Aufnahme nicht möglich: " + e.message, { kind: "error" })); };
  const fullscreen = () => { const el = container(); if (document.fullscreenElement) document.exitFullscreen(); else el?.requestFullscreen?.().catch(() => {}); setPop(""); };
  const Row = ({ icon, label, onClick, right, testid }: { icon: ReactNode; label: string; onClick: () => void; right?: ReactNode; testid?: string }) => (
    <button onClick={onClick} data-testid={testid} className="w-full text-left px-2.5 h-10 rounded-lg text-[13.5px] flex items-center gap-2.5 text-fg hover:bg-bg-hover">
      <span className="text-fg-muted">{icon}</span><span className="flex-1">{label}</span>{right}
    </button>
  );
  const ReactRow = ({ onPick }: { onPick: () => void }) => (
    <div className="flex gap-1 flex-wrap justify-center" data-testid="react-row">
      {REACTION_EMOJIS.map((e) => <button key={e} onClick={() => { sendReaction(e); onPick(); }} aria-label={`Reaktion ${e}`} className="press w-10 h-10 rounded-xl text-[22px] hover:bg-bg-hover flex items-center justify-center">{e}</button>)}
    </div>
  );
  return (
    <div className="absolute bottom-5 max-md:bottom-3 inset-x-0 z-10 flex justify-center pointer-events-none" ref={ref}>
      <motion.div className="glass-strong shadow-3 rounded-full p-2 max-md:p-1.5 flex items-center gap-2 max-md:gap-1.5 pointer-events-auto max-w-full" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring}>
        {!listener && <CtrlBtn label={v.muted ? "Mikrofon einschalten" : "Stummschalten"} title="Mikrofon (M)" off={v.muted} onClick={() => toggleMute()}>{v.muted ? <MicOff size={20} /> : <Mic size={20} />}</CtrlBtn>}
        {!listener && <CtrlBtn label={v.video ? "Kamera ausschalten" : "Kamera einschalten"} title="Kamera" active={v.video} onClick={toggleVideo}>{v.video ? <Video size={20} /> : <VideoOff size={20} />}</CtrlBtn>}
        {!listener && canStream && <CtrlBtn label={v.screen ? "Freigabe beenden" : "Bildschirm teilen"} title="Bildschirm (S)" active={v.screen} onClick={onScreen}>{v.screen ? <ScreenShareOff size={20} /> : <ScreenShare size={20} />}</CtrlBtn>}
        <CtrlBtn label={hand ? "Hand senken" : "Hand heben"} title="Hand heben (H)" active={hand} onClick={() => toggleHand()} testid="btn-hand"><Hand size={20} /></CtrlBtn>
        <div className="relative max-md:static max-md:hidden">
          <CtrlBtn label="Reaktion senden" hideTip={pop === "react"} active={pop === "react"} onClick={() => setPop(pop === "react" ? "" : "react")}><Smile size={20} /></CtrlBtn>
          <AnimatePresence>{pop === "react" && <motion.div className={`${POP_POS} glass-strong shadow-3 rounded-2xl p-2 w-[236px]`} {...popAnim}><ReactRow onPick={() => {}} /></motion.div>}</AnimatePresence>
        </div>
        {!listener && (
          <div className="relative max-md:static max-md:hidden">
            <CtrlBtn label="Hintergrund-Effekte" hideTip={pop === "fx"} active={pop === "fx" || v.videoBg.mode !== "none"} onClick={() => setPop(pop === "fx" ? "" : "fx")}><Sparkles size={20} /></CtrlBtn>
            <AnimatePresence>
              {pop === "fx" && (
                <motion.div className={`${POP_POS} glass-strong shadow-3 rounded-2xl p-2 w-60`} {...popAnim}>
                  <div className="section-label px-2 pt-1 pb-1.5">Video-Hintergrund</div>
                  {([["Kein Effekt", "none", undefined], ["Leicht weichzeichnen", "blur", 6], ["Stark weichzeichnen", "blur", 16]] as const).map(([l, m, b]) => {
                    const on = v.videoBg.mode === m && (m === "none" || (v.videoBg.blur ?? 12) === b);
                    return <button key={l} onClick={() => setBg(m, b)} className={`w-full text-left px-2.5 h-9 rounded-lg text-[13.5px] flex items-center justify-between ${on ? "bg-bg-active text-fg-strong" : "text-fg hover:bg-bg-hover"}`}>{l}{on && <span className="w-1.5 h-1.5 rounded-full bg-brand" />}</button>;
                  })}
                  {!v.video && <div className="text-[11.5px] text-fg-subtle px-2 pt-1.5 pb-1">Wirkt, sobald deine Kamera an ist.</div>}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
        <div className="relative max-md:static max-md:hidden">
          <CtrlBtn label="Soundboard" hideTip={pop === "sounds"} active={pop === "sounds"} onClick={() => setPop(pop === "sounds" ? "" : "sounds")}><Music size={20} /></CtrlBtn>
          <AnimatePresence>{pop === "sounds" && <motion.div className={POP_POS} {...popAnim}><SoundboardPanel guildSounds={guildSounds} onClose={() => setPop("")} /></motion.div>}</AnimatePresence>
        </div>
        {fx.recording && (
          <CtrlTip label="Aufnahme beenden"><button onClick={rec} aria-label="Aufnahme beenden" data-testid="btn-rec-stop" className="press h-12 max-md:h-11 px-3.5 rounded-full bg-danger/15 text-danger flex items-center gap-2 text-[13px] font-semibold tabular-nums">
            <span className="w-2.5 h-2.5 rounded-full bg-danger animate-pulse" /><CallTimer since={fx.recStartedAt} /><Square size={13} fill="currentColor" />
          </button></CtrlTip>
        )}
        <div className="relative max-md:static">
          <CtrlBtn label="Mehr" hideTip={pop === "more"} active={pop === "more"} onClick={() => setPop(pop === "more" ? "" : "more")} testid="btn-more"><MoreHorizontal size={20} /></CtrlBtn>
          <AnimatePresence>
            {pop === "more" && (
              <motion.div className={`${POP_POS} glass-strong shadow-3 rounded-2xl p-2 w-72 max-h-[70vh] overflow-y-auto`} {...popAnim} data-testid="more-menu">
                <div className="md:hidden pb-1.5 mb-1.5" style={{ borderBottom: "1px solid var(--separator)" }}><ReactRow onPick={() => setPop("")} /></div>
                <div className="px-2.5 pt-1 pb-2"><div className="section-label pb-1.5">Layout</div>
                  <Segmented<Layout> size="sm" value={ui.layout} onChange={setLayout} options={[{ value: "grid", label: "Raster" }, { value: "speaker", label: "Sprecher" }, { value: "side", label: "Seitenleiste" }]} /></div>
                {!fx.recording ? <Row icon={<Circle size={16} className="text-danger" />} label="Aufnahme starten" onClick={rec} testid="btn-rec" /> : <Row icon={<Square size={15} className="text-danger" />} label="Aufnahme beenden" onClick={rec} />}
                <Row icon={<Settings2 size={16} />} label="Geräte & Audio" onClick={() => { setSettings(true); setPop(""); }} testid="btn-devices" />
                {!!v.channelId && v.channelType !== "dm" && v.channelType !== "group_dm" && <Row icon={<Link2 size={16} />} label="Link zum Call kopieren" onClick={copy} testid="btn-copylink" />}
                <Row icon={<Maximize size={16} />} label="Vollbild" onClick={fullscreen} />
                <Row icon={<Keyboard size={16} />} label="Tastenkürzel" onClick={() => { setHelp(true); setPop(""); }} right={<kbd className="kbd">?</kbd>} />
                <div className="md:hidden">
                  {!listener && <Row icon={<Sparkles size={16} />} label={v.videoBg.mode === "none" ? "Hintergrund weichzeichnen" : "Hintergrund-Effekt aus"} onClick={() => setBg(v.videoBg.mode === "none" ? "blur" : "none", 12)} />}
                  <Row icon={<Music size={16} />} label="Soundboard" onClick={() => setPop("sounds")} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>{pop === "sounds" && <motion.div className={`${POP_POS} md:hidden`} {...popAnim}><SoundboardPanel guildSounds={guildSounds} onClose={() => setPop("")} /></motion.div>}</AnimatePresence>
        </div>
        <span className="w-px h-7 bg-[var(--separator)] mx-1 max-md:mx-0.5" />
        <CtrlTip label="Call verlassen">
          <button onClick={leaveVoice} aria-label="Auflegen" className="press h-12 px-5 max-md:h-11 max-md:w-11 max-md:px-0 max-md:justify-center rounded-full bg-danger text-white flex items-center gap-2 font-semibold text-[14px] hover:brightness-110"
            style={{ boxShadow: "inset 0 1px 0 rgb(255 255 255 / .2), 0 8px 22px -8px color-mix(in oklab, var(--danger) 80%, transparent)" }}>
            <PhoneOff size={19} /><span className="max-md:hidden">Verlassen</span>
          </button>
        </CtrlTip>
      </motion.div>
      {settings && (
        <div className="pointer-events-auto">
          <Modal title="Geräte & Audio" subtitle="Gilt sofort, auch während des Calls" icon={<Volume2 size={18} />} onClose={() => setSettings(false)} footer={<Button onClick={() => setSettings(false)}>Fertig</Button>}>
            <DevicePanel compact />
            <div className="flex items-center gap-3 mt-1">
              <div className="flex-1"><div className="text-[13.5px] text-fg-strong">Systemton bei Bildschirmfreigabe</div><div className="text-[12px] text-fg-muted">Teilt den Ton des Fensters oder Tabs, falls der Browser es anbietet.</div></div>
              <Switch checked={v.screenAudio} label="Systemton teilen" onChange={setScreenAudio} />
            </div>
          </Modal>
        </div>
      )}
    </div>
  );
}
