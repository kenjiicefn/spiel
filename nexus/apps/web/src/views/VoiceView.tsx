import { t as tr } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { Track, type Participant } from "livekit-client";
import { Volume2, Mic2, MessageSquare, Users, Phone, Link2, Hand, Headphones, NotebookPen } from "lucide-react";
import { useStore, type Channel } from "../store";
import { useVoice, toggleMute, toggleVideo, toggleScreen } from "../voice";
import { Avatar, Badge, toast, PageHeader, useIsMobile } from "../components/ui";
import { motion, AnimatePresence, spring } from "../design/motion";
import ChatView from "./ChatView";
import { SoundboardActivity } from "../sound/Soundboard";
import { Tile, type TileT } from "../call/Tile";
import { QualityIndicator } from "../call/Quality";
import { ControlPill } from "../call/Controls";
import { Lobby } from "../call/Lobby";
import { Roster } from "../call/Roster";
import { ReactionLayer, ShortcutsHelp } from "../call/Overlay";
import { CallTimer } from "../call/Timer";
import { useCallUi, setLayout, togglePanel, setPanel, setHelp, type Layout } from "../call/ui";
import { useCallFx, handOf, handQueue, toggleHand, isRecording } from "../call/features";
import { callLink } from "../call/link";
import { MeetingBanner, MeetingPanel } from "../call/MeetingPanel";
import { initMeetingLive, useMeeting } from "../call/meeting";

export { CallTimer };

export default function VoiceView({ channel }: { channel: Channel }) {
  const v = useVoice();
  const { guilds, guildId, members, voice, openModal, dms, me } = useStore();
  const ui = useCallUi();
  const fx = useCallFx();
  const guild = guilds.find((g) => g.id === guildId);
  const inThis = v.channelId === channel.id && v.room;
  const isDm = channel.type === "dm" || channel.type === "group_dm";
  const isStage = channel.type === "stage";
  const memberMap: Record<string, any> = Object.fromEntries([...(members[guildId ?? ""] ?? []), ...dms.flatMap((d) => d.recipients ?? []), ...(me ? [me] : [])].map((m: any) => [m.id, m]));
  const title = channel.name || (channel.recipients ?? []).filter((r: any) => r.id !== me?.id).map((r: any) => r.display_name).join(", ") || "Anruf";
  const [pinned, setPinned] = useState<string | null>(null);
  const Icon = isDm ? Phone : isStage ? Mic2 : Volume2;
  const mob = useIsMobile();
  const root = useRef<HTMLDivElement>(null);
  const lastSpeaker = useRef<string | null>(null);

  useEffect(() => { initMeetingLive(); }, []);
  const meetingLive = useMeeting((s) => !!s.meeting && s.meeting.status === "live");
  // Panels beim Verlassen schließen
  useEffect(() => { if (!inThis) setPanel(""); }, [inThis]);

  // Tastenkürzel
  useEffect(() => {
    if (!inThis) return;
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest?.("input,textarea,select,[contenteditable=true],[role=dialog]")) return;
      const s = useVoice.getState();
      const k = e.key.toLowerCase();
      if (k === "m" && s.canSpeak) toggleMute();
      else if (k === "v" && s.canSpeak) toggleVideo();
      else if (k === "s" && s.canSpeak) (s.screen ? toggleScreen() : openModal("screenShare"));
      else if (k === "h") toggleHand();
      else if (k === "c") togglePanel("chat");
      else if (k === "p") togglePanel("people");
      else if (k === "f") { if (document.fullscreenElement) document.exitFullscreen(); else root.current?.requestFullscreen?.().catch(() => {}); }
      else if (k === "g") { const o: Layout[] = ["grid", "speaker", "side"]; setLayout(o[(o.indexOf(useCallUi.getState().layout) + 1) % 3]); }
      else if (e.key === "?") setHelp(true);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [inThis, openModal]);

  if (!inThis) return <Lobby channelId={channel.id} title={title} guildId={guildId} Icon={Icon} present={voice[channel.id] ?? []} memberMap={memberMap} isStage={isStage} isDm={isDm} />;

  const room = v.room!;
  const participants: Participant[] = [room.localParticipant, ...room.remoteParticipants.values()];
  const onStage = (p: Participant) => !isStage || !!p.permissions?.canPublish;
  const speakers = participants.filter(onStage);
  const listeners = participants.filter((p) => !onStage(p));
  const hands = handQueue(participants);
  const nameOf = (p: Participant) => memberMap[p.identity]?.nick ?? memberMap[p.identity]?.display_name ?? p.name ?? "Gast";
  const user = (p: Participant) => memberMap[p.identity] ?? { display_name: p.name || tr("callRoster.gast") };
  const tiles: TileT[] = [];
  for (const p of speakers) {
    const cam = p.getTrackPublication(Track.Source.Camera);
    const scr = p.getTrackPublication(Track.Source.ScreenShare);
    if (scr?.track) tiles.push({ key: p.identity + ":s", p, pub: scr, screen: true });
    tiles.push({ key: p.identity + ":c", p, pub: cam?.track && !cam.isMuted ? cam : undefined });
  }
  const speakingNow = tiles.find((t) => !t.screen && v.speaking[t.p.identity] && t.p !== room.localParticipant) ?? tiles.find((t) => !t.screen && v.speaking[t.p.identity]);
  if (speakingNow) lastSpeaker.current = speakingNow.key;
  const pinnedTile = tiles.find((t) => t.key === pinned);
  const screenTile = tiles.find((t) => t.screen);
  let focus: TileT | undefined = pinnedTile ?? screenTile;
  if (!focus && ui.layout === "speaker") focus = tiles.find((t) => t.key === (speakingNow?.key ?? lastSpeaker.current)) ?? tiles.find((t) => t.p !== room.localParticipant && !t.screen) ?? tiles[0];
  if (!focus && ui.layout === "side") focus = tiles.find((t) => t.p !== room.localParticipant && !t.screen) ?? tiles[0];
  if (tiles.length < 2 && !screenTile) focus = undefined;
  const rest = focus ? tiles.filter((t) => t !== focus) : tiles;
  const n = tiles.length;
  const cols = mob ? (n <= 2 ? 1 : 2) : n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const handOfTile = (t: TileT) => { const i = hands.indexOf(t.p); return i >= 0 ? i + 1 : 0; };
  const tileProps = (t: TileT) => ({ t, user: user(t.p), speaking: !!v.speaking[t.p.identity] && !t.screen, local: t.p === room.localParticipant, pinned: pinned === t.key, onPin: () => setPinned(pinned === t.key ? null : t.key), hand: handOfTile(t) });
  const horizontalStrip = ui.layout === "speaker";
  const recorders = participants.filter(isRecording);
  const copy = async () => { try { await navigator.clipboard.writeText(callLink(channel.id)); toast(tr("callControls.link_zum_call_kopiert"), { kind: "success" }); } catch { toast(tr("callControls.kopieren_nicht_moeglich"), { kind: "error" }); } };
  const panel = ui.panel;
  const myHand = handOf(room.localParticipant) > 0;

  return (
    <div ref={root} className="flex-1 flex min-w-0 relative bg-[var(--bg-0)]/0" data-testid="call-root">
      <div className={`flex-1 flex flex-col min-w-0 relative ${panel ? "max-md:hidden" : ""}`}>
        <PageHeader title={title} icon={Icon} color="var(--ok)" className="max-md:[&_.page-header-row]:pt-3.5 max-md:[&_.page-header-row]:!gap-y-2"
          subtitle={<span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-ok" />{tr("voiceView.verbunden")} <span data-testid="call-timer"><CallTimer since={v.joinedAt} /></span>{isStage && <> · {listeners.length} {listeners.length === 1 ? tr("callRoster.zuhoerer") : tr("callRoster.zuhoerer")}</>}</span>}
          actions={<>
            <span className="md:hidden text-[12px] text-fg-muted inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-ok" /><CallTimer since={v.joinedAt} /></span>
            <div className="flex-1" />
            <QualityIndicator q={room.localParticipant.connectionQuality} withLabel={!panel} />
            {!isDm && <HeaderBtn label={tr("callControls.link_zum_call_kopieren")} onClick={copy}><Link2 size={15} /></HeaderBtn>}
            <HeaderBtn label={tr("callRoster.teilnehmer")} active={panel === "people"} onClick={() => togglePanel("people")} testid="btn-people">
              <Users size={15} /><span className="tabular-nums">{participants.length}</span>
              {hands.length > 0 && <span className="inline-flex items-center gap-0.5 text-warn" title={`${hands.length} Hand gehoben`}><Hand size={12} />{hands.length}</span>}
            </HeaderBtn>
            {!isDm && <HeaderBtn label={tr("meetings.panel_title")} active={panel === "meeting"} onClick={() => togglePanel("meeting")} testid="btn-meeting"><NotebookPen size={15} /><span className="max-md:hidden">{tr("meetings.panel_short")}</span>{meetingLive && <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "#e0527a" }} />}</HeaderBtn>}
            <HeaderBtn label="Chat" active={panel === "chat"} onClick={() => togglePanel("chat")} testid="btn-chat"><MessageSquare size={15} /><span>Chat</span></HeaderBtn>
          </>} />

        {(recorders.length > 0 || fx.recording) && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={spring} data-testid="rec-banner" role="status"
            className="mx-4 max-md:mx-3 mb-2 h-8 px-3 rounded-full bg-danger/15 text-danger text-[12.5px] font-medium inline-flex items-center gap-2 self-start">
            <span className="w-2 h-2 rounded-full bg-danger animate-pulse" />
            {fx.recording ? tr("voiceView.du_nimmst_diesen_call_lokal") : tr("voiceView.v_v2_diesen_call_auf", { v: recorders.map(nameOf).join(", "), v2: recorders.length > 1 ? "nehmen" : "nimmt" })}
          </motion.div>
        )}

        {!isDm && <MeetingBanner />}

        {isStage && !v.canSpeak && (
          <div className="mx-4 max-md:mx-3 mb-2 px-3.5 py-2.5 rounded-xl glass-subtle flex items-center gap-3 text-[13px]" data-testid="stage-listener-note">
            <Headphones size={16} className="text-fg-muted shrink-0" />
            <span className="flex-1 text-fg">Du hörst zu. {myHand ? tr("voiceView.deine_hand_ist_gehoben_platz", { v: hands.indexOf(room.localParticipant) + 1 }) : tr("voiceView.hebe_die_hand_wenn_du")}</span>
            <button onClick={() => toggleHand()} className="press h-8 px-3 rounded-lg bg-bg-3 hover:bg-bg-active text-fg-strong text-[12.5px] font-medium shrink-0">{myHand ? tr("callControls.hand_senken") : tr("callControls.hand_heben")}</button>
          </div>
        )}

        {focus ? (
          <div className={`flex-1 min-h-0 flex gap-3 px-4 max-md:px-3 pb-28 ${horizontalStrip ? "flex-col" : "max-md:flex-col"}`}>
            <div className="flex-1 min-w-0 min-h-0 flex"><Tile {...tileProps(focus)} big /></div>
            {rest.length > 0 && (
              <div className={`shrink-0 flex gap-3 ${horizontalStrip ? "flex-row overflow-x-auto h-32 max-md:h-24" : "w-56 flex-col overflow-y-auto pr-0.5 max-md:w-full max-md:flex-row max-md:overflow-x-auto max-md:overflow-y-hidden max-md:[scrollbar-width:none] max-md:h-24"}`}>
                {rest.map((t) => <div key={t.key} className={`aspect-video shrink-0 flex ${horizontalStrip ? "h-full" : "max-md:h-full"}`}><Tile {...tileProps(t)} /></div>)}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto px-4 max-md:px-3 pb-28 flex">
            <div className={`grid gap-3 w-full m-auto auto-rows-fr ${n === 1 ? "max-w-4xl" : n === 2 ? "max-w-6xl" : ""}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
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

        {isStage && listeners.length > 0 && (
          <div className="absolute bottom-24 max-md:bottom-[72px] left-4 max-md:left-3 right-4 max-md:right-3 flex items-center gap-2 pointer-events-none z-[4]" data-testid="stage-listeners">
            <Badge className="pointer-events-auto"><Headphones size={11} />{listeners.length} {listeners.length === 1 ? tr("callRoster.zuhoerer") : tr("callRoster.zuhoerer")}</Badge>
            <div className="flex -space-x-2 overflow-hidden">{listeners.slice(0, 8).map((p) => <div key={p.identity} className="rounded-full relative shrink-0" style={{ boxShadow: "0 0 0 2px var(--status-ring)" }}><Avatar user={user(p)} size={26} />{handOf(p) > 0 && <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-warn flex items-center justify-center"><Hand size={8} color="#1a1204" /></span>}</div>)}</div>
          </div>
        )}

        <ReactionLayer nameOf={(id) => { const p = participants.find((x) => x.identity === id); return p ? (p === room.localParticipant ? tr("teamTaskWork.du") : nameOf(p)) : "Jemand"; }} />
        <SoundboardActivity channelId={channel.id} guildSounds={guild?.sounds ?? []} nameOf={(uid) => (uid === me?.id ? tr("teamTaskWork.du") : memberMap[uid ?? ""]?.nick ?? memberMap[uid ?? ""]?.display_name ?? tr("callLobby.jemand"))} />
        <ControlPill guildSounds={guild?.sounds ?? []} channelId={channel.id} canStream={v.canStream} container={() => root.current} onScreen={() => (v.screen ? toggleScreen() : openModal("screenShare"))} />
      </div>
      <AnimatePresence>
        {panel && (
          <motion.div className="flex divider-y overflow-hidden max-md:flex-1 max-md:min-w-0" initial={mob ? { opacity: 0, y: 24 } : { width: 0, opacity: 0 }} animate={mob ? { opacity: 1, y: 0 } : { width: 384, opacity: 1 }} exit={mob ? { opacity: 0, y: 24 } : { width: 0, opacity: 0 }} transition={spring}>
            <div className="w-96 max-md:w-full flex shrink-0 max-md:flex-1 max-md:min-w-0 flex-col md:flex-row">
              {mob && <button onClick={() => setPanel("")} className="press h-14 pl-14 pr-4 flex items-center gap-2 text-[13.5px] font-medium text-fg-strong shrink-0" style={{ borderBottom: "1px solid var(--separator)" }}>{tr("voiceView.zurueck_zum_call")}</button>}
              {panel === "chat" ? <ChatView channel={channel} compact /> : panel === "meeting" ? <MeetingPanel channelId={channel.id} guildId={guildId} /> : <div className="flex-1 flex flex-col min-w-0"><Roster channelId={channel.id} participants={participants} userOf={user} isStage={isStage} /></div>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <ShortcutsHelp />
    </div>
  );
}

function HeaderBtn({ label, active, onClick, children, testid }: { label: string; active?: boolean; onClick: () => void; children: React.ReactNode; testid?: string }) {
  return (
    <button onClick={onClick} aria-pressed={active} aria-label={label} title={label} data-testid={testid}
      className={`press h-8 max-md:h-11 px-3 rounded-[10px] text-[13px] font-medium flex items-center gap-1.5 transition-colors ${active ? "bg-bg-active text-fg-strong" : "text-fg-muted hover:text-fg-strong hover:bg-bg-hover"}`}>{children}</button>
  );
}
