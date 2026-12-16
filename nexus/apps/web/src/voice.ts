/** Voice/video/screen-share session (LiveKit). One active call at a time. */
import { t as tr } from "./i18n";
import { Room, RoomEvent, Track, VideoPresets, type RemoteTrack, type Participant, ScreenSharePresets } from "livekit-client";
import { handleCallData, handleAttrChange, resetCallFeatures } from "./call/features";
import "./call/link";
import { create } from "zustand";
import { api, getSocket } from "./api";
import { playUi } from "./design/sounds";
import { toast } from "./components/ui";
import { playIncomingSound } from "./sound/soundboardState";

interface VoiceStore {
  room: Room | null; channelId: string | null; channelName: string; guildId: string | null;
  muted: boolean; deafened: boolean; video: boolean; screen: boolean; noiseSuppression: boolean;
  speaking: Record<string, boolean>; volumes: Record<string, number>; tick: number;
  connecting: boolean; error: string | null; pttKey: string | null; pttActive: boolean;
  videoBg: VideoBg; audioBitrate: number;
  /** Zeitpunkt des eigenen Beitritts (ms) – für den Call-Timer. */
  joinedAt: number | null;
  /** Rechte aus dem Token (Server-geprüft). */
  canSpeak: boolean; canStream: boolean; canModerate: boolean; canManageStage: boolean; channelType: string;
  /** Geräte und Audio-Verarbeitung (Browser-eigen). */
  echoCancellation: boolean; autoGain: boolean; micId: string; camId: string; spkId: string; screenAudio: boolean;
}
/** Video-Hintergrund (Premium): aus, weichzeichnen oder eigenes Bild. */
export type VideoBg = { mode: "none" | "blur" | "image"; blur?: number; image?: string };
export const useVoice = create<VoiceStore>(() => ({
  room: null, channelId: null, channelName: "", guildId: null, muted: false, deafened: false, video: false, screen: false,
  noiseSuppression: localStorage.getItem("nexus.ns") !== "0", speaking: {}, volumes: JSON.parse(localStorage.getItem("nexus.volumes") ?? "{}"),
  tick: 0, connecting: false, error: null, pttKey: localStorage.getItem("nexus.ptt"), pttActive: false,
  videoBg: JSON.parse(localStorage.getItem("nexus.videobg") ?? '{"mode":"none"}'), audioBitrate: 0, joinedAt: null,
  canSpeak: true, canStream: true, canModerate: false, canManageStage: false, channelType: "voice",
  echoCancellation: localStorage.getItem("nexus.echo") !== "0", autoGain: localStorage.getItem("nexus.agc") !== "0",
  micId: localStorage.getItem("nexus.micId") ?? "", camId: localStorage.getItem("nexus.camId") ?? "", spkId: localStorage.getItem("nexus.spkId") ?? "",
  screenAudio: localStorage.getItem("nexus.screenAudio") !== "0",
}));
const set = useVoice.setState;
const bump = () => set((s) => ({ tick: s.tick + 1 }));
const audioEls = new Map<string, HTMLMediaElement>();

/** Ereignisse rund um Direktanrufe (z. B. "declined"), ausgewertet in call/calls.ts. */
export const callEvents = new EventTarget();

/** getUserMedia-Constraints für das Mikrofon (Browser-eigene Rauschunterdrückung, Echo, Auto-Pegel). */
export function audioConstraints() {
  const s = useVoice.getState();
  return { noiseSuppression: s.noiseSuppression, echoCancellation: s.echoCancellation, autoGainControl: s.autoGain, ...(s.micId ? { deviceId: s.micId } : {}) };
}

/** Audio-Verarbeitung ändern; wirkt sofort auch bei laufendem Mikrofon. */
export async function setAudioProcessing(patch: { noiseSuppression?: boolean; echoCancellation?: boolean; autoGain?: boolean }) {
  if (patch.noiseSuppression !== undefined) localStorage.setItem("nexus.ns", patch.noiseSuppression ? "1" : "0");
  if (patch.echoCancellation !== undefined) localStorage.setItem("nexus.echo", patch.echoCancellation ? "1" : "0");
  if (patch.autoGain !== undefined) localStorage.setItem("nexus.agc", patch.autoGain ? "1" : "0");
  set(patch as any);
  const pub = useVoice.getState().room?.localParticipant.getTrackPublication(Track.Source.Microphone);
  const t: any = pub?.audioTrack;
  if (t?.restartTrack) await t.restartTrack(audioConstraints()).catch((e: any) => console.warn(tr("voice.mikrofon_neustart"), e));
}

/** Gerät wählen (Mikrofon, Kamera, Lautsprecher); merkt es sich und schaltet im Call sofort um. */
export async function setDevice(kind: "audioinput" | "videoinput" | "audiooutput", id: string) {
  const key = { audioinput: "micId", videoinput: "camId", audiooutput: "spkId" }[kind] as "micId" | "camId" | "spkId";
  localStorage.setItem("nexus." + key, id);
  set({ [key]: id } as any);
  const room = useVoice.getState().room;
  if (room) await room.switchActiveDevice(kind, id || "default").catch((e) => toastErr(e));
}
function toastErr(e: any) { console.warn(tr("voice.geraetewechsel"), e); }

export function setScreenAudio(on: boolean) { localStorage.setItem("nexus.screenAudio", on ? "1" : "0"); set({ screenAudio: on }); }

function syncState() {
  const s = useVoice.getState();
  getSocket().emit("voice:state", { muted: s.muted, deafened: s.deafened, streaming: s.screen, video: s.video });
}

export async function joinVoice(channelId: string, channelName: string, guildId: string | null) {
  if (useVoice.getState().channelId === channelId) return;
  await leaveVoice();
  set({ connecting: true, error: null, channelId, channelName, guildId });
  try {
    const { token, url, audioBitrate, canStream, canSpeak, canModerate, canManageStage, channelType } = await api(`/channels/${channelId}/voice-token`, { method: "POST", body: {} });
    const br = Math.min(510_000, Math.max(32_000, Number(audioBitrate) || 64_000));
    set({ audioBitrate: br, canSpeak: canSpeak !== false, canStream: canStream !== false, canModerate: !!canModerate, canManageStage: !!canManageStage, channelType: channelType ?? "voice" });
    const room = new Room({
      adaptiveStream: true, dynacast: true,
      audioCaptureDefaults: audioConstraints(),
      videoCaptureDefaults: { resolution: VideoPresets.h1080.resolution, ...(useVoice.getState().camId ? { deviceId: useVoice.getState().camId } : {}) },
      ...(useVoice.getState().spkId ? { audioOutput: { deviceId: useVoice.getState().spkId } } : {}),
      publishDefaults: {
        videoSimulcastLayers: [VideoPresets.h360, VideoPresets.h720], screenShareEncoding: ScreenSharePresets.h1080fps30.encoding,
        // Studio-Audio (Boost-Vorteil): Bitrate aus den Server-Einstellungen, ab 128 kbps ohne Pausen-Kompression
        audioPreset: { maxBitrate: br }, dtx: br < 128_000, red: true,
      },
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
      .on(RoomEvent.ParticipantConnected, () => { playUi("join"); bump(); })
      .on(RoomEvent.ParticipantDisconnected, () => { playUi("leave"); bump(); })
      .on(RoomEvent.ConnectionQualityChanged, bump)
      .on(RoomEvent.DataReceived, (payload, p, _k, topic) => handleCallData(payload, p?.identity, topic))
      .on(RoomEvent.ParticipantAttributesChanged, (changed, p) => { handleAttrChange(changed, p); bump(); })
      .on(RoomEvent.ParticipantPermissionsChanged, (_prev, p) => {
        if (p && p === room.localParticipant) {
          const can = !!p.permissions?.canPublish;
          set({ canSpeak: can });
          if (!can) set({ muted: true, video: false, screen: false }); else if (!useVoice.getState().muted) set({ muted: true });
          if (can) playUi("success");
          syncState();
        }
        bump();
      })
      .on(RoomEvent.ActiveDeviceChanged, bump)
      .on(RoomEvent.LocalTrackPublished, bump).on(RoomEvent.LocalTrackUnpublished, bump).on(RoomEvent.TrackMuted, (pub, p) => { onMicMuteChange(pub, p, true); bump(); }).on(RoomEvent.TrackUnmuted, (pub, p) => { onMicMuteChange(pub, p, false); bump(); })
      .on(RoomEvent.Disconnected, () => { if (useVoice.getState().room === room) cleanup(); });
    await room.connect(url, token);
    set({ room, connecting: false, joinedAt: Date.now() });
    getSocket().emit("voice:join", { channelId });
    const ptt = !!useVoice.getState().pttKey;
    const mayTalk = useVoice.getState().canSpeak;
    await (mayTalk ? room.localParticipant.setMicrophoneEnabled(!ptt) : Promise.resolve()).catch((e) => set({ error: tr("callDevices.mikrofon_nicht_verfuegbar") + e.message }));
    set({ muted: ptt || !mayTalk });
    syncState();
    playUi("callConnect");
  } catch (e: any) {
    set({ connecting: false, error: e.message, channelId: null });
  }
}

/** Moderator schaltet das Mikrofon stumm: eigenen Zustand nachführen. */
function onMicMuteChange(pub: any, p: Participant, muted: boolean) {
  const room = useVoice.getState().room;
  if (!room || p !== room.localParticipant || pub.source !== Track.Source.Microphone) return;
  if (useVoice.getState().muted === muted) return;
  set({ muted });
  if (muted) toastMuted();
  syncState();
}
function toastMuted() { try { toast(tr("voice.dein_mikrofon_wurde_stummgeschaltet"), { kind: "info" }); } catch { /* */ } }

function cleanup() {
  audioEls.forEach((el) => el.remove());
  audioEls.clear();
  resetCallFeatures();
  set({ room: null, channelId: null, video: false, screen: false, speaking: {}, joinedAt: null });
  getSocket().emit("voice:leave");
}

export async function leaveVoice() {
  const r = useVoice.getState().room;
  if (r) { playUi("hangup"); await r.disconnect(); }
  cleanup();
}

/** Mikro an/aus. `silent` unterdrückt den Ton (Push-to-Talk, Taub-Schalten). */
export async function toggleMute(force?: boolean, silent = false) {
  const s = useVoice.getState();
  const muted = force ?? !s.muted;
  if (!silent && s.room && muted !== s.muted) playUi(muted ? "mute" : "unmute");
  await s.room?.localParticipant.setMicrophoneEnabled(!muted);
  set({ muted });
  syncState();
}

export function toggleDeafen() {
  const deafened = !useVoice.getState().deafened;
  audioEls.forEach((el) => (el.muted = deafened));
  set({ deafened });
  playUi(deafened ? "mute" : "unmute");
  if (deafened && !useVoice.getState().muted) toggleMute(true, true); else syncState();
}

export async function toggleVideo() {
  const s = useVoice.getState();
  if (!s.room) return;
  await s.room.localParticipant.setCameraEnabled(!s.video);
  set({ video: !s.video });
  if (!s.video) applyVideoBg().catch((e) => console.warn(tr("voice.video_hintergrund"), e));
  syncState();
}

let bgProcessor: any = null;
/** Setzt den Video-Hintergrund und wendet ihn auf eine laufende Kamera an. */
export async function setVideoBg(bg: VideoBg) {
  localStorage.setItem("nexus.videobg", JSON.stringify(bg));
  set({ videoBg: bg });
  await applyVideoBg();
}
async function applyVideoBg() {
  const s = useVoice.getState();
  const track = s.room?.localParticipant.getTrackPublication(Track.Source.Camera)?.track as any;
  if (!track) return;
  const bg = s.videoBg;
  if (bg.mode === "none") { if (bgProcessor) { await track.stopProcessor(); bgProcessor = null; } return; }
  const tp = await import("@livekit/track-processors");
  if (!tp.supportsBackgroundProcessors()) throw new Error(tr("voice.dieser_browser_unterstuetzt_keine_video"));
  const opts = bg.mode === "blur" ? { mode: "background-blur" as const, blurRadius: bg.blur ?? 12 } : { mode: "virtual-background" as const, imagePath: bg.image! };
  if (bgProcessor && track.getProcessor?.() === bgProcessor) { await bgProcessor.switchTo(opts); return; }
  bgProcessor = tp.BackgroundProcessor({ ...opts, assetPaths: { tasksVisionFileSet: `${location.origin}/mediapipe/wasm`, modelAssetPath: `${location.origin}/mediapipe/selfie_segmenter.tflite` } });
  await track.setProcessor(bgProcessor);
}

/** Screen share in up to 4K / 60 fps (premium quality for everyone). */
export async function toggleScreen(quality: "720p30" | "1080p60" | "4k60" = "1080p60") {
  const s = useVoice.getState();
  if (!s.room) return;
  if (s.screen) { await s.room.localParticipant.setScreenShareEnabled(false); set({ screen: false }); syncState(); return; }
  const q = { "720p30": { w: 1280, h: 720, fps: 30, br: 2_500_000 }, "1080p60": { w: 1920, h: 1080, fps: 60, br: 6_000_000 }, "4k60": { w: 3840, h: 2160, fps: 60, br: 16_000_000 } }[quality];
  await s.room.localParticipant.setScreenShareEnabled(true,
    { audio: s.screenAudio ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false } : false, systemAudio: "include", selfBrowserSurface: "exclude", resolution: { width: q.w, height: q.h, frameRate: q.fps }, contentHint: "motion" } as any,
    { screenShareEncoding: { maxBitrate: q.br, maxFramerate: q.fps } } as any);
  set({ screen: true });
  playUi("screenShare");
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

/** Called whenever the realtime socket is (re)created. */
export function bindVoiceSocket(s: ReturnType<typeof getSocket>) {
  s.on("soundboard", ({ url, entrance, userId, channelId }: { url: string; entrance?: boolean; userId?: string; channelId?: string }) => {
    if (useVoice.getState().deafened) return;
    playIncomingSound(url, { entrance, userId, channelId });
  });
  s.on("call:declined", (p: { channelId: string; userId: string }) => callEvents.dispatchEvent(new CustomEvent("declined", { detail: p })));
}

// push-to-talk: in-browser key handling (desktop app adds a global hotkey)
window.addEventListener("keydown", (e) => {
  const k = useVoice.getState().pttKey;
  if (k && e.code === k && !useVoice.getState().pttActive && useVoice.getState().room && !(e.target as HTMLElement).closest("input,textarea")) { set({ pttActive: true }); toggleMute(false, true); }
});
window.addEventListener("keyup", (e) => {
  const k = useVoice.getState().pttKey;
  if (k && e.code === k && useVoice.getState().pttActive) { set({ pttActive: false }); toggleMute(true, true); }
});
// Desktop-App: PTT-Taste an den globalen Tastatur-Hook melden
(window as any).nexusDesktop?.setPushToTalkKey?.(useVoice.getState().pttKey);
useVoice.subscribe((st, prev) => { if (st.pttKey !== prev.pttKey) (window as any).nexusDesktop?.setPushToTalkKey?.(st.pttKey); });
(window as any).nexusDesktop?.onPushToTalk?.((down: boolean) => { if (useVoice.getState().room) { set({ pttActive: down }); toggleMute(!down, true); } });
