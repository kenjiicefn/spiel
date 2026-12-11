import { useEffect, useRef, useState } from "react";
import { Track, type Participant, type TrackPublication } from "livekit-client";
import { Volume2, Mic2, Maximize2, MicOff, PhoneOff, Video, ScreenShare, Mic, Music } from "lucide-react";
import { useStore, type Channel } from "../store";
import { useVoice, joinVoice, leaveVoice, toggleMute, toggleVideo, toggleScreen, setUserVolume, playSound } from "../voice";
import { Avatar, Btn } from "../components/ui";
import ChatView from "./ChatView";

export default function VoiceView({ channel }: { channel: Channel }) {
  const v = useVoice();
  const { guilds, guildId, members, voice, openModal, dms } = useStore();
  const guild = guilds.find((g) => g.id === guildId);
  const inThis = v.channelId === channel.id && v.room;
  const memberMap = Object.fromEntries([...(members[guildId ?? ""] ?? []), ...dms.flatMap((d) => d.recipients ?? [])].map((m: any) => [m.id, m]));
  const [chat, setChat] = useState(false);
  const [sounds, setSounds] = useState(false);
  const Icon = channel.type === "stage" ? Mic2 : Volume2;
  if (!inThis) {
    const present = voice[channel.id] ?? [];
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-black/90 text-center gap-4">
        <Icon size={48} className="text-fg-muted" />
        <h2 className="text-2xl font-bold text-fg-strong">{channel.name}</h2>
        <div className="flex -space-x-2">{present.map((s) => <Avatar key={s.userId} user={memberMap[s.userId]} size={40} />)}</div>
        <p className="text-fg-muted">{present.length ? `${present.length} im Kanal` : "Niemand ist gerade hier."}</p>
        <Btn className="bg-ok" onClick={() => joinVoice(channel.id, channel.name, guildId)} disabled={v.connecting}>{v.connecting ? "Verbinde …" : "Sprachkanal beitreten"}</Btn>
        {v.error && <div className="text-danger text-sm">{v.error}</div>}
      </div>
    );
  }
  const room = v.room!;
  const participants: Participant[] = [room.localParticipant, ...room.remoteParticipants.values()];
  const tiles: { p: Participant; pub?: TrackPublication; screen?: boolean }[] = [];
  for (const p of participants) {
    const cam = p.getTrackPublication(Track.Source.Camera);
    const scr = p.getTrackPublication(Track.Source.ScreenShare);
    if (scr?.track) tiles.push({ p, pub: scr, screen: true });
    tiles.push({ p, pub: cam?.track && !cam.isMuted ? cam : undefined });
  }
  const allSounds = [...(guild?.sounds ?? [])];
  return (
    <div className="flex-1 flex min-w-0">
      <div className="flex-1 flex flex-col bg-black min-w-0">
        <div className="h-12 px-4 flex items-center gap-2 text-fg-strong font-semibold"><Icon size={20} className="text-fg-muted" />{channel.name}
          <div className="flex-1" /><button className="text-sm text-fg-muted hover:text-fg" onClick={() => setChat(!chat)}>Chat {chat ? "ausblenden" : "anzeigen"}</button></div>
        <div className="flex-1 p-4 grid gap-3 auto-rows-fr overflow-y-auto" style={{ gridTemplateColumns: `repeat(${Math.min(3, Math.ceil(Math.sqrt(tiles.length)))}, minmax(0, 1fr))` }}>
          {tiles.map((t) => (
            <Tile key={t.p.identity + (t.screen ? "s" : "c")} t={t} user={memberMap[t.p.identity] ?? { display_name: t.p.name }} speaking={!!v.speaking[t.p.identity]} local={t.p === room.localParticipant} />
          ))}
        </div>
        <div className="h-20 flex items-center justify-center gap-3">
          <RoundBtn on={!v.muted} onClick={() => toggleMute()} title="Mikrofon">{v.muted ? <MicOff /> : <Mic />}</RoundBtn>
          <RoundBtn on={v.video} onClick={toggleVideo} title="Kamera"><Video /></RoundBtn>
          <RoundBtn on={v.screen} onClick={() => (v.screen ? toggleScreen() : openModal("screenShare"))} title="Bildschirm teilen (bis 4K/60)"><ScreenShare /></RoundBtn>
          <div className="relative">
            <RoundBtn on={sounds} onClick={() => setSounds(!sounds)} title="Soundboard"><Music /></RoundBtn>
            {sounds && (
              <div className="absolute bottom-14 left-1/2 -translate-x-1/2 bg-bg-1 rounded-lg p-3 w-72 grid grid-cols-3 gap-2 shadow-xl">
                {allSounds.map((s: any) => <button key={s.id} onClick={() => playSound(s.url)} className="bg-bg-3 rounded p-2 text-xs hover:bg-brand truncate">{s.emoji} {s.name}</button>)}
                {!allSounds.length && <div className="col-span-3 text-xs text-fg-muted">Noch keine Sounds. Füge welche in den Server-Einstellungen hinzu.</div>}
              </div>
            )}
          </div>
          <button onClick={leaveVoice} className="w-14 h-14 rounded-full bg-danger text-white flex items-center justify-center hover:brightness-110" title="Auflegen"><PhoneOff /></button>
        </div>
      </div>
      {chat && channel.guild_id && <div className="w-96 flex border-l border-bg-0"><ChatView channel={channel} compact /></div>}
    </div>
  );
}

const RoundBtn = ({ on, children, ...p }: any) => (
  <button {...p} className={`w-14 h-14 rounded-full flex items-center justify-center ${on ? "bg-white text-black" : "bg-bg-3 text-fg hover:brightness-125"}`}>{children}</button>
);

function Tile({ t, user, speaking, local }: { t: { p: Participant; pub?: TrackPublication; screen?: boolean }; user: any; speaking: boolean; local: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const v = useVoice();
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const track = t.pub?.track;
    if (track && ref.current) { track.attach(ref.current); return () => { track.detach(ref.current!); }; }
  }, [t.pub?.track]);
  return (
    <div className={`relative rounded-lg overflow-hidden bg-bg-1 flex items-center justify-center min-h-40 ${speaking && !t.screen ? "ring-2 ring-ok" : ""}`}
      onContextMenu={(e) => { e.preventDefault(); if (!local) setMenu(!menu); }}>
      {t.pub?.track ? <video ref={ref} autoPlay playsInline muted={local} className={`w-full h-full ${t.screen ? "object-contain" : "object-cover"} ${local && !t.screen ? "-scale-x-100" : ""}`} />
        : <div className="flex flex-col items-center" style={{ background: user?.banner_url ? undefined : user?.accent_color }}><Avatar user={user} size={80} /></div>}
      <div className="absolute bottom-2 left-2 bg-black/60 text-white text-sm px-2 py-0.5 rounded flex items-center gap-1">
        {t.screen && <span className="bg-danger text-[10px] font-bold px-1 rounded">LIVE</span>}
        {user?.nick ?? user?.display_name}{!t.p.isMicrophoneEnabled && !t.screen && <MicOff size={14} className="text-danger" />}
      </div>
      {t.pub?.track && <button className="absolute top-2 right-2 bg-black/60 p-1 rounded text-white" onClick={() => ref.current?.requestFullscreen()}><Maximize2 size={16} /></button>}
      {menu && (
        <div className="absolute top-2 left-2 bg-bg-0 rounded p-3 text-sm w-56" onMouseLeave={() => setMenu(false)}>
          <div className="mb-1">Lautstärke: {v.volumes[t.p.identity] ?? 100}%</div>
          <input type="range" min={0} max={200} value={v.volumes[t.p.identity] ?? 100} onChange={(e) => setUserVolume(t.p.identity, Number(e.target.value))} className="w-full" />
        </div>
      )}
    </div>
  );
}
