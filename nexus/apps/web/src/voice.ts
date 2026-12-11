/** Voice/video/screen-share session (LiveKit). One active call at a time. */
import { Room, RoomEvent, Track, VideoPresets, type RemoteTrack, type Participant, ScreenSharePresets } from "livekit-client";
import { create } from "zustand";
import { api, getSocket } from "./api";

interface VoiceStore {
  room: Room | null; channelId: string | null; channelName: string; guildId: string | null;
  muted: boolean; deafened: boolean; video: boolean; screen: boolean; noiseSuppression: boolean;
  speaking: Record<string, boolean>; volumes: Record<string, number>; tick: number;
  connecting: boolean; error: string | null; pttKey: string | null; pttActive: boolean;
}
export const useVoice = create<VoiceStore>(() => ({
  room: null, channelId: null, channelName: "", guildId: null, muted: false, deafened: false, video: false, screen: false,
  noiseSuppression: localStorage.getItem("nexus.ns") !== "0", speaking: {}, volumes: JSON.parse(localStorage.getItem("nexus.volumes") ?? "{}"),
  tick: 0, connecting: false, error: null, pttKey: localStorage.getItem("nexus.ptt"), pttActive: false,
}));
const set = useVoice.setState;
const bump = () => set((s) => ({ tick: s.tick + 1 }));
const audioEls = new Map<string, HTMLMediaElement>();

function syncState() {
  const s = useVoice.getState();
  getSocket().emit("voice:state", { muted: s.muted, deafened: s.deafened, streaming: s.screen, video: s.video });
}

export async function joinVoice(channelId: string, channelName: string, guildId: string | null) {
  if (useVoice.getState().channelId === channelId) return;
  await leaveVoice();
  set({ connecting: true, error: null, channelId, channelName, guildId });
  try {
    const { token, url } = await api(`/channels/${channelId}/voice-token`, { method: "POST", body: {} });
    const room = new Room({
      adaptiveStream: true, dynacast: true,
      audioCaptureDefaults: { noiseSuppression: useVoice.getState().noiseSuppression, echoCancellation: true, autoGainControl: true },
      videoCaptureDefaults: { resolution: VideoPresets.h1080.resolution },
      publishDefaults: { videoSimulcastLayers: [VideoPresets.h360, VideoPresets.h720], screenShareEncoding: ScreenSharePresets.h1080fps30.encoding },
    });
    room
      .on(RoomEvent.TrackSubscribed, (track: RemoteTrack, _pub, p: Participant) => {
        if (track.kind === Track.Kind.Audio) {
          const el = track.attach();
          el.volume = Math.min(1, (useVoice.getState().volumes[p.identity] ?? 100) / 100);
          el.muted = useVoice.getState().deafened;
          audioEls.set(p.identity + track.sid, el);
          document.body.appendChild(el);
        }
        bump();
      })
      .on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack, _pub, p: Participant) => {
        track.detach().forEach((e) => e.remove());
        audioEls.delete(p.identity + track.sid);
        bump();
      })
      .on(RoomEvent.ActiveSpeakersChanged, (sp: Participant[]) => set({ speaking: Object.fromEntries(sp.map((p) => [p.identity, true])) }))
      .on(RoomEvent.ParticipantConnected, bump).on(RoomEvent.ParticipantDisconnected, bump)
      .on(RoomEvent.LocalTrackPublished, bump).on(RoomEvent.LocalTrackUnpublished, bump).on(RoomEvent.TrackMuted, bump).on(RoomEvent.TrackUnmuted, bump)
      .on(RoomEvent.Disconnected, () => { if (useVoice.getState().room === room) cleanup(); });
    await room.connect(url, token);
    set({ room, connecting: false });
    getSocket().emit("voice:join", { channelId });
    const ptt = !!useVoice.getState().pttKey;
    await room.localParticipant.setMicrophoneEnabled(!ptt).catch((e) => set({ error: "Mikrofon nicht verfügbar: " + e.message }));
    set({ muted: ptt });
    syncState();
    playSfx("join");
  } catch (e: any) {
    set({ connecting: false, error: e.message, channelId: null });
  }
}

function cleanup() {
  audioEls.forEach((el) => el.remove());
  audioEls.clear();
  set({ room: null, channelId: null, video: false, screen: false, speaking: {} });
  getSocket().emit("voice:leave");
}

export async function leaveVoice() {
  const r = useVoice.getState().room;
  if (r) { playSfx("leave"); await r.disconnect(); }
  cleanup();
}

export async function toggleMute(force?: boolean) {
  const s = useVoice.getState();
  const muted = force ?? !s.muted;
  await s.room?.localParticipant.setMicrophoneEnabled(!muted);
  set({ muted });
  syncState();
}

export function toggleDeafen() {
  const deafened = !useVoice.getState().deafened;
  audioEls.forEach((el) => (el.muted = deafened));
  set({ deafened });
  if (deafened && !useVoice.getState().muted) toggleMute(true); else syncState();
}

export async function toggleVideo() {
  const s = useVoice.getState();
  if (!s.room) return;
  await s.room.localParticipant.setCameraEnabled(!s.video);
  set({ video: !s.video });
  syncState();
}

/** Screen share in up to 4K / 60 fps (premium quality for everyone). */
export async function toggleScreen(quality: "720p30" | "1080p60" | "4k60" = "1080p60") {
  const s = useVoice.getState();
  if (!s.room) return;
  if (s.screen) { await s.room.localParticipant.setScreenShareEnabled(false); set({ screen: false }); syncState(); return; }
  const q = { "720p30": { w: 1280, h: 720, fps: 30, br: 2_500_000 }, "1080p60": { w: 1920, h: 1080, fps: 60, br: 6_000_000 }, "4k60": { w: 3840, h: 2160, fps: 60, br: 16_000_000 } }[quality];
  await s.room.localParticipant.setScreenShareEnabled(true,
    { audio: true, resolution: { width: q.w, height: q.h, frameRate: q.fps }, contentHint: "motion" } as any,
    { screenShareEncoding: { maxBitrate: q.br, maxFramerate: q.fps } } as any);
  set({ screen: true });
  syncState();
}

export function setUserVolume(identity: string, vol: number) {
  const volumes = { ...useVoice.getState().volumes, [identity]: vol };
  localStorage.setItem("nexus.volumes", JSON.stringify(volumes));
  set({ volumes });
  audioEls.forEach((el, k) => { if (k.startsWith(identity)) el.volume = Math.min(1, vol / 100); });
}

export function playSound(url: string) {
  const ch = useVoice.getState().channelId;
  if (ch) getSocket().emit("soundboard", { channelId: ch, url });
}

const sfx: Record<string, number[]> = { join: [520, 780], leave: [780, 520] };
function playSfx(kind: string) {
  try {
    const ctx = new AudioContext();
    sfx[kind].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f; g.gain.value = 0.06;
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.12); o.stop(ctx.currentTime + i * 0.12 + 0.1);
    });
  } catch { /* ignore */ }
}

/** Called whenever the realtime socket is (re)created. */
export function bindVoiceSocket(s: ReturnType<typeof getSocket>) {
  s.on("soundboard", ({ url }: { url: string }) => { if (!useVoice.getState().deafened) new Audio(url).play().catch(() => {}); });
}

// push-to-talk: in-browser key handling (desktop app adds a global hotkey)
window.addEventListener("keydown", (e) => {
  const k = useVoice.getState().pttKey;
  if (k && e.code === k && !useVoice.getState().pttActive && useVoice.getState().room && !(e.target as HTMLElement).closest("input,textarea")) { set({ pttActive: true }); toggleMute(false); }
});
window.addEventListener("keyup", (e) => {
  const k = useVoice.getState().pttKey;
  if (k && e.code === k && useVoice.getState().pttActive) { set({ pttActive: false }); toggleMute(true); }
});
// Desktop-App: PTT-Taste an den globalen Tastatur-Hook melden
(window as any).nexusDesktop?.setPushToTalkKey?.(useVoice.getState().pttKey);
useVoice.subscribe((st, prev) => { if (st.pttKey !== prev.pttKey) (window as any).nexusDesktop?.setPushToTalkKey?.(st.pttKey); });
(window as any).nexusDesktop?.onPushToTalk?.((down: boolean) => { if (useVoice.getState().room) { set({ pttActive: down }); toggleMute(!down); } });
