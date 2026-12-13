import { useEffect, useRef, useState, type ReactNode } from "react";
import { Track, ConnectionQuality, type Participant, type TrackPublication } from "livekit-client";
import { Volume2, Mic2, Maximize2, MicOff, PhoneOff, Video, VideoOff, ScreenShare, ScreenShareOff, Mic, Music, MessageSquare, Sparkles, Pin, PinOff, Users, Phone } from "lucide-react";
import { useStore, type Channel } from "../store";
import { useVoice, joinVoice, leaveVoice, toggleMute, toggleVideo, toggleScreen, setUserVolume, setVideoBg } from "../voice";
import { Avatar, Button, Badge, toast, PageHeader, IconTile, useIsMobile } from "../components/ui";
import { motion, AnimatePresence, spring, springSnappy, tween, DUR } from "../design/motion";
import ChatView from "./ChatView";
import { SoundboardPanel, SoundboardActivity } from "../sound/Soundboard";

type TileT = { key: string; p: Participant; pub?: TrackPublication; screen?: boolean };

export default function VoiceView({ channel }: { channel: Channel }) {
  const v = useVoice();
  const { guilds, guildId, members, voice, openModal, dms, me } = useStore();
  const guild = guilds.find((g) => g.id === guildId);
  const inThis = v.channelId === channel.id && v.room;
  const isDm = channel.type === "dm" || channel.type === "group_dm";
  const memberMap: Record<string, any> = Object.fromEntries([...(members[guildId ?? ""] ?? []), ...dms.flatMap((d) => d.recipients ?? []), ...(me ? [me] : [])].map((m: any) => [m.id, m]));
  const title = channel.name || (channel.recipients ?? []).filter((r: any) => r.id !== me?.id).map((r: any) => r.display_name).join(", ") || "Anruf";
  const [chat, setChat] = useState(false);
  const [pinned, setPinned] = useState<string | null>(null);
  const Icon = isDm ? Phone : channel.type === "stage" ? Mic2 : Volume2;
  const mob = useIsMobile();

  if (!inThis) {
    const present = voice[channel.id] ?? [];
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center p-8 max-md:px-5 relative overflow-hidden">
        <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(60% 50% at 50% 40%, color-mix(in oklab, var(--ok) 14%, transparent), transparent 70%)" }} />
        <motion.div className="relative flex flex-col items-center gap-4 max-w-sm w-full" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
          <IconTile icon={Icon} color="var(--ok)" size={68} className="shadow-2" />
          <h2 className="text-[26px] max-md:text-[23px] font-semibold text-fg-strong tracking-tight break-words max-w-full" style={{ fontFamily: "var(--font-display)" }}>{title}</h2>
          {present.length ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex -space-x-2.5">{present.slice(0, 6).map((s) => <div key={s.userId} className="rounded-full" style={{ boxShadow: "0 0 0 3px var(--status-ring)" }}><Avatar user={memberMap[s.userId]} size={40} /></div>)}</div>
              <p className="text-fg-muted text-[13.5px]">{present.length === 1 ? `${memberMap[present[0].userId]?.display_name ?? "Jemand"} ist hier` : `${present.length} Personen im Kanal`}</p>
            </div>
          ) : <p className="text-fg-muted text-[13.5px]">Niemand ist gerade hier. Tritt bei – die anderen sehen dich sofort in der Seitenleiste.</p>}
          <Button kind="success" size="lg" icon={<Phone size={17} />} loading={v.connecting} onClick={() => joinVoice(channel.id, title, guildId)} className="mt-2 w-full min-w-56 max-md:min-w-0">
            {v.connecting ? "Verbinde …" : "Sprachkanal beitreten"}
          </Button>
          <p className="text-[12px] text-fg-subtle">Mikrofon, Kamera und Bildschirm schaltest du im Call ein und aus.</p>
          {v.error && <div className="text-danger text-[13px]">{v.error}</div>}
        </motion.div>
      </div>
    );
  }

  const room = v.room!;
  const participants: Participant[] = [room.localParticipant, ...room.remoteParticipants.values()];
  const tiles: TileT[] = [];
  for (const p of participants) {
    const cam = p.getTrackPublication(Track.Source.Camera);
    const scr = p.getTrackPublication(Track.Source.ScreenShare);
    if (scr?.track) tiles.push({ key: p.identity + ":s", p, pub: scr, screen: true });
    tiles.push({ key: p.identity + ":c", p, pub: cam?.track && !cam.isMuted ? cam : undefined });
  }
  // Bühne: angeheftete Kachel, sonst die erste Bildschirmfreigabe
  const stage = tiles.find((t) => t.key === pinned) ?? tiles.find((t) => t.screen);
  const rest = stage ? tiles.filter((t) => t !== stage) : tiles;
  const n = tiles.length;
  const cols = mob ? (n <= 2 ? 1 : 2) : n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const user = (p: Participant) => memberMap[p.identity] ?? { display_name: p.name || "Gast" };
  const tileProps = (t: TileT) => ({ t, user: user(t.p), speaking: !!v.speaking[t.p.identity] && !t.screen, local: t.p === room.localParticipant, pinned: pinned === t.key, onPin: () => setPinned(pinned === t.key ? null : t.key) });

  return (
    <div className="flex-1 flex min-w-0 relative">
      <div className={`flex-1 flex flex-col min-w-0 relative ${chat ? "max-md:hidden" : ""}`}>
        <PageHeader title={title} icon={Icon} color="var(--ok)" className="max-md:[&_.page-header-row]:pt-3.5 max-md:[&_.page-header-row]:!gap-y-2"
          subtitle={<span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-ok" />Verbunden · <CallTimer since={v.joinedAt} /></span>}
          actions={<>
            <Badge><Users size={11} />{participants.length}</Badge>
            <span className="md:hidden text-[12px] text-fg-muted inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-ok" /><CallTimer since={v.joinedAt} /></span>
            <div className="flex-1" />
            <QualityIndicator q={room.localParticipant.connectionQuality} withLabel />
            <button onClick={() => setChat(!chat)} aria-pressed={chat} className={`press h-8 max-md:h-11 px-3 rounded-[10px] text-[13px] font-medium flex items-center gap-1.5 transition-colors ${chat ? "bg-bg-active text-fg-strong" : "text-fg-muted hover:text-fg-strong hover:bg-bg-hover"}`}>
              <MessageSquare size={15} />Chat
            </button>
          </>} />

        {stage ? (
          <div className="flex-1 min-h-0 flex gap-3 px-4 max-md:px-3 pb-28 max-md:flex-col">
            <div className="flex-1 min-w-0 min-h-0 flex"><Tile {...tileProps(stage)} big /></div>
            {rest.length > 0 && (
              <div className="w-56 shrink-0 flex flex-col gap-3 overflow-y-auto pr-0.5 max-md:w-full max-md:flex-row max-md:overflow-x-auto max-md:overflow-y-hidden max-md:[scrollbar-width:none] max-md:h-24">
                {rest.map((t) => <div key={t.key} className="aspect-video shrink-0 flex max-md:h-full"><Tile {...tileProps(t)} /></div>)}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto px-4 max-md:px-3 pb-28 flex">
            <div className={`grid gap-3 w-full m-auto auto-rows-fr ${n === 1 ? "max-w-4xl" : n === 2 ? "max-w-6xl" : ""}`}
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
              <AnimatePresence initial={false}>
                {tiles.map((t) => (
                  <motion.div key={t.key} layout className="flex aspect-video" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }} transition={spring}>
                    <Tile {...tileProps(t)} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        )}

        <SoundboardActivity channelId={channel.id} guildSounds={guild?.sounds ?? []} nameOf={(uid) => (uid === me?.id ? "Du" : memberMap[uid ?? ""]?.nick ?? memberMap[uid ?? ""]?.display_name ?? "Jemand")} />
        <ControlPill guildSounds={guild?.sounds ?? []} onScreen={() => (v.screen ? toggleScreen() : openModal("screenShare"))} />
      </div>
      <AnimatePresence>
        {chat && (
          <motion.div className="flex divider-y overflow-hidden max-md:flex-1 max-md:min-w-0" initial={mob ? { opacity: 0, y: 24 } : { width: 0, opacity: 0 }} animate={mob ? { opacity: 1, y: 0 } : { width: 384, opacity: 1 }} exit={mob ? { opacity: 0, y: 24 } : { width: 0, opacity: 0 }} transition={spring}>
            <div className="w-96 max-md:w-full flex shrink-0 max-md:flex-1 max-md:min-w-0 flex-col md:flex-row">
              {mob && <button onClick={() => setChat(false)} className="press h-14 pl-14 pr-4 flex items-center gap-2 text-[13.5px] font-medium text-fg-strong shrink-0" style={{ borderBottom: "1px solid var(--separator)" }}>← Zurück zum Call</button>}
              <ChatView channel={channel} compact />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------------------------------------------------------------- Timer & Qualität
export function CallTimer({ since }: { since: number | null }) {
  const [, setT] = useState(0);
  useEffect(() => { const h = setInterval(() => setT((x) => x + 1), 1000); return () => clearInterval(h); }, []);
  if (!since) return <span className="tabular-nums">0:00</span>;
  const s = Math.max(0, Math.floor((Date.now() - since) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return <span className="tabular-nums">{h ? `${h}:${String(m).padStart(2, "0")}` : m}:{String(sec).padStart(2, "0")}</span>;
}

const QUALITY: Record<string, { bars: number; label: string; color: string }> = {
  [ConnectionQuality.Excellent]: { bars: 3, label: "Ausgezeichnet", color: "var(--ok)" },
  [ConnectionQuality.Good]: { bars: 2, label: "Gut", color: "var(--ok)" },
  [ConnectionQuality.Poor]: { bars: 1, label: "Schwach", color: "var(--warn)" },
  [ConnectionQuality.Lost]: { bars: 0, label: "Unterbrochen", color: "var(--danger)" },
};
function QualityIndicator({ q, withLabel, onDark }: { q: ConnectionQuality; withLabel?: boolean; onDark?: boolean }) {
  const info = QUALITY[q] ?? { bars: 3, label: "Wird gemessen", color: onDark ? "rgb(255 255 255 / .7)" : "var(--fg-muted)" };
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12px] ${onDark ? "text-white/85" : "text-fg-muted"}`} title={`Verbindung: ${info.label}`} aria-label={`Verbindung: ${info.label}`}>
      <span className="inline-flex items-end gap-[2px] h-3">
        {[1, 2, 3].map((b) => <span key={b} className="w-[3px] rounded-full transition-colors" style={{ height: 4 + b * 2.5, background: b <= info.bars ? info.color : onDark ? "rgb(255 255 255 / .28)" : "color-mix(in oklab, var(--fg-muted) 35%, transparent)" }} />)}
      </span>
      {withLabel && info.label}
    </span>
  );
}

// ---------------------------------------------------------------- Steuerleiste
function CtrlTip({ label, children, hide }: { label: string; children: ReactNode; hide?: boolean }) {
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
function CtrlBtn({ label, title, active, off, hideTip, onClick, children }: { label: string; title?: string; active?: boolean; off?: boolean; hideTip?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <CtrlTip label={label} hide={hideTip}>
      <button onClick={onClick} aria-label={label} aria-pressed={active ?? undefined} title={title}
        className={`press w-12 h-12 max-md:w-11 max-md:h-11 rounded-full flex items-center justify-center transition-colors ${off ? "bg-danger/15 text-danger hover:bg-danger/25" : active ? "hover:brightness-110" : "bg-bg-3 text-fg-strong hover:bg-bg-active"}`}
        style={active && !off ? { background: "var(--brand)", color: "var(--brand-fg)", boxShadow: "0 6px 16px -6px color-mix(in oklab, var(--brand) 70%, transparent)" } : undefined}>
        {children}
      </button>
    </CtrlTip>
  );
}

function ControlPill({ guildSounds, onScreen }: { guildSounds: any[]; onScreen: () => void }) {
  const v = useVoice();
  const [pop, setPop] = useState<"" | "sounds" | "fx">("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pop) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setPop(""); };
    window.addEventListener("mousedown", h); return () => window.removeEventListener("mousedown", h);
  }, [pop]);
  const fx = async (mode: "none" | "blur", blur?: number) => {
    try { await setVideoBg(mode === "none" ? { mode } : { mode, blur }); } catch (e: any) { toast(e.message, { kind: "error" }); }
    setPop("");
  };
  return (
    <div className="absolute bottom-5 max-md:bottom-3 inset-x-0 z-10 flex justify-center pointer-events-none" ref={ref}>
      <motion.div className="glass-strong shadow-3 rounded-full p-2 max-md:p-1.5 flex items-center gap-2 max-md:gap-1.5 pointer-events-auto max-w-full" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring}>
        <CtrlBtn label={v.muted ? "Mikrofon einschalten" : "Stummschalten"} off={v.muted} onClick={() => toggleMute()}>{v.muted ? <MicOff size={20} /> : <Mic size={20} />}</CtrlBtn>
        <CtrlBtn label={v.video ? "Kamera ausschalten" : "Kamera einschalten"} title="Kamera" active={v.video} onClick={toggleVideo}>{v.video ? <Video size={20} /> : <VideoOff size={20} />}</CtrlBtn>
        <CtrlBtn label={v.screen ? "Freigabe beenden" : "Bildschirm teilen"} active={v.screen} onClick={onScreen}>{v.screen ? <ScreenShareOff size={20} /> : <ScreenShare size={20} />}</CtrlBtn>
        <div className="relative max-md:static">
          <CtrlBtn label="Hintergrund-Effekte" hideTip={pop === "fx"} active={pop === "fx" || v.videoBg.mode !== "none"} onClick={() => setPop(pop === "fx" ? "" : "fx")}><Sparkles size={20} /></CtrlBtn>
          <AnimatePresence>
            {pop === "fx" && (
              <motion.div className="absolute bottom-[60px] max-md:bottom-[64px] left-1/2 -translate-x-1/2 glass-strong shadow-3 rounded-2xl p-2 w-60" initial={{ opacity: 0, y: 8, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.96 }} transition={springSnappy}>
                <div className="section-label px-2 pt-1 pb-1.5">Video-Hintergrund</div>
                {([["Kein Effekt", "none", undefined], ["Leicht weichzeichnen", "blur", 6], ["Stark weichzeichnen", "blur", 16]] as const).map(([l, m, b]) => {
                  const on = v.videoBg.mode === m && (m === "none" || (v.videoBg.blur ?? 12) === b);
                  return <button key={l} onClick={() => fx(m, b)} className={`w-full text-left px-2.5 h-9 rounded-lg text-[13.5px] flex items-center justify-between ${on ? "bg-bg-active text-fg-strong" : "text-fg hover:bg-bg-hover"}`}>{l}{on && <span className="w-1.5 h-1.5 rounded-full bg-brand" />}</button>;
                })}
                {!v.video && <div className="text-[11.5px] text-fg-subtle px-2 pt-1.5 pb-1">Wirkt, sobald deine Kamera an ist.</div>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="relative max-md:static">
          <CtrlBtn label="Soundboard" hideTip={pop === "sounds"} active={pop === "sounds"} onClick={() => setPop(pop === "sounds" ? "" : "sounds")}><Music size={20} /></CtrlBtn>
          <AnimatePresence>
            {pop === "sounds" && (
              <motion.div className="absolute bottom-[60px] max-md:bottom-[64px] left-1/2 -translate-x-1/2" initial={{ opacity: 0, y: 8, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.96 }} transition={springSnappy}>
                <SoundboardPanel guildSounds={guildSounds} onClose={() => setPop("")} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <span className="w-px h-7 bg-[var(--separator)] mx-1 max-md:mx-0.5" />
        <CtrlTip label="Call verlassen">
          <button onClick={leaveVoice} aria-label="Auflegen" className="press h-12 px-5 max-md:h-11 max-md:w-11 max-md:px-0 max-md:justify-center rounded-full bg-danger text-white flex items-center gap-2 font-semibold text-[14px] hover:brightness-110"
            style={{ boxShadow: "inset 0 1px 0 rgb(255 255 255 / .2), 0 8px 22px -8px color-mix(in oklab, var(--danger) 80%, transparent)" }}>
            <PhoneOff size={19} /><span className="max-md:hidden">Verlassen</span>
          </button>
        </CtrlTip>
      </motion.div>
    </div>
  );
}

// ---------------------------------------------------------------- Kachel
function Tile({ t, user, speaking, local, big, pinned, onPin }: { t: TileT; user: any; speaking: boolean; local: boolean; big?: boolean; pinned: boolean; onPin: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const v = useVoice();
  const [menu, setMenu] = useState(false);
  const track = t.pub?.track;
  useEffect(() => {
    const el = ref.current;
    if (track && el) { track.attach(el); return () => { track.detach(el); }; }
  }, [track]);
  const name = user?.nick ?? user?.display_name ?? "Gast";
  const micOff = !t.p.isMicrophoneEnabled && !t.screen;
  const accent = user?.accent_color ?? "var(--brand)";
  return (
    <div className={`group relative flex-1 rounded-2xl overflow-hidden flex items-center justify-center transition-shadow duration-300 ${big ? "" : "min-h-40"} ${speaking ? "speaking" : ""}`}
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
      {/* Namen-Pille */}
      <div className="absolute bottom-2.5 left-2.5 max-w-[calc(100%-20px)] h-7 pl-2.5 pr-2.5 rounded-full flex items-center gap-1.5 text-white text-[12.5px] font-medium"
        style={{ background: "rgb(10 10 14 / .5)", backdropFilter: "blur(12px) saturate(1.4)", WebkitBackdropFilter: "blur(12px) saturate(1.4)" }}>
        {t.screen && <ScreenShare size={13} className="text-ok shrink-0" />}
        {micOff && <MicOff size={13} className="text-danger shrink-0" />}
        <span className="truncate">{name}{local ? " (Du)" : ""}{t.screen ? " – Bildschirm" : ""}</span>
      </div>
      {/* Aktionen oben rechts */}
      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
        {!t.screen && <span className="h-7 px-2 rounded-full flex items-center" style={{ background: "rgb(10 10 14 / .5)", backdropFilter: "blur(12px)" }}><QualityIndicator q={t.p.connectionQuality} onDark /></span>}
        <TileBtn label={pinned ? "Lösen" : "Anheften"} onClick={onPin}>{pinned ? <PinOff size={14} /> : <Pin size={14} />}</TileBtn>
        {track && <TileBtn label="Vollbild" onClick={() => ref.current?.requestFullscreen()}><Maximize2 size={14} /></TileBtn>}
      </div>
      <AnimatePresence>
        {menu && (
          <motion.div className="absolute top-2.5 left-2.5 glass-strong shadow-2 rounded-xl p-3 text-[13px] w-56" onMouseLeave={() => setMenu(false)}
            initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={springSnappy}>
            <div className="flex justify-between mb-1.5 text-fg"><span>Lautstärke</span><span className="tabular-nums text-fg-muted">{v.volumes[t.p.identity] ?? 100}%</span></div>
            <input type="range" min={0} max={200} value={v.volumes[t.p.identity] ?? 100} onChange={(e) => setUserVolume(t.p.identity, Number(e.target.value))} className="w-full accent-[var(--brand)]" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
const TileBtn = ({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) => (
  <button onClick={(e) => { e.stopPropagation(); onClick(); }} aria-label={label} title={label}
    className="press w-7 h-7 max-md:w-11 max-md:h-11 rounded-full text-white flex items-center justify-center hover:bg-black/70" style={{ background: "rgb(10 10 14 / .5)", backdropFilter: "blur(12px)" }}>{children}</button>
);
