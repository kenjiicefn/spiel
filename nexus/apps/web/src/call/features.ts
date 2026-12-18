/**
 * Call-Zusatzfunktionen über LiveKit: Hand heben (Teilnehmer-Attribut "hand" = Zeitstempel → Reihenfolge),
 * Reaktionen (Datennachricht, Topic "nx-react"), Aufnahme-Hinweis (Attribut "rec").
 */
import { t as tr } from "../i18n";
import { create } from "zustand";
import type { Participant } from "livekit-client";
import { useVoice } from "../voice";
import { playUi } from "../design/sounds";
import { toast } from "../components/ui";

export type Reaction = { id: string; emoji: string; identity: string; x: number; at: number };
interface FX { reactions: Reaction[]; recording: boolean; recStartedAt: number | null }
export const useCallFx = create<FX>(() => ({ reactions: [], recording: false, recStartedAt: null }));

export const REACTION_EMOJIS = ["👍", "👏", "❤️", "😂", "😮", "🎉", "🔥", "🙏"];
const enc = new TextEncoder(), dec = new TextDecoder();

let rid = 0;
function pushReaction(emoji: string, identity: string) {
  const r: Reaction = { id: `${Date.now()}-${rid++}`, emoji, identity, x: 8 + Math.random() * 84, at: Date.now() };
  useCallFx.setState((s) => ({ reactions: [...s.reactions.slice(-40), r] }));
  setTimeout(() => useCallFx.setState((s) => ({ reactions: s.reactions.filter((x) => x.id !== r.id) })), 3600);
}

/** Eigene Reaktion senden (und selbst anzeigen). */
export async function sendReaction(emoji: string) {
  const room = useVoice.getState().room;
  if (!room || !REACTION_EMOJIS.includes(emoji)) return;
  pushReaction(emoji, room.localParticipant.identity);
  await room.localParticipant.publishData(enc.encode(JSON.stringify({ e: emoji })), { reliable: false, topic: "nx-react" }).catch(() => {});
}

export function handleCallData(payload: Uint8Array, identity: string | undefined, topic?: string) {
  if (topic !== "nx-react" || !identity) return;
  try {
    const { e } = JSON.parse(dec.decode(payload));
    if (typeof e === "string" && REACTION_EMOJIS.includes(e)) pushReaction(e, identity);
  } catch { /* ungültig */ }
}

// ---------------------------------------------------------------- Hand heben
export const handOf = (p: Participant): number => Number(p.attributes?.hand) || 0;
export const isRecording = (p: Participant) => p.attributes?.rec === "1";

/** Teilnehmer mit gehobener Hand, älteste zuerst. */
export function handQueue(parts: Participant[]): Participant[] {
  return parts.filter((p) => handOf(p) > 0).sort((a, b) => handOf(a) - handOf(b));
}

export async function toggleHand(force?: boolean) {
  const room = useVoice.getState().room;
  if (!room) return;
  const lp = room.localParticipant;
  const up = force ?? !handOf(lp);
  await lp.setAttributes({ hand: up ? String(Date.now()) : "" }).catch(() => {});
  if (up) playUi("notify");
  useVoice.setState((s) => ({ tick: s.tick + 1 }));
}

export function handleAttrChange(changed: Record<string, string>, p: Participant) {
  const room = useVoice.getState().room;
  if (!room || p === room.localParticipant) return;
  if ("hand" in changed && changed.hand) playUi("notify");
  if ("rec" in changed) {
    const name = p.name || "Jemand";
    if (changed.rec === "1") toast(tr("callfeatures.name_nimmt_diesen_call_auf", { name }), { kind: "warn" });
    else if (changed.rec === "") toast(tr("callfeatures.name_hat_die_aufnahme_beendet", { name }), { kind: "info" });
  }
}

export function resetCallFeatures() {
  if (recorder && recorder.state !== "inactive") { try { recorder.stop(); } catch { /* */ } }
  useCallFx.setState({ reactions: [], recording: false, recStartedAt: null });
}

// ---------------------------------------------------------------- Lokale Aufnahme
let recorder: MediaRecorder | null = null;
let recCtx: AudioContext | null = null;
let recChunks: Blob[] = [];

/** Startet eine lokale Aufnahme: Mischung aller Stimmen (+ geteilter Bildschirm, falls vorhanden). Alle sehen einen Hinweis. */
export async function startRecording() {
  const room = useVoice.getState().room;
  if (!room || recorder) return;
  const ctx = new AudioContext();
  const dest = ctx.createMediaStreamDestination();
  const add = (t?: MediaStreamTrack | null) => { if (t) ctx.createMediaStreamSource(new MediaStream([t])).connect(dest); };
  add(room.localParticipant.getTrackPublication("microphone" as any)?.audioTrack?.mediaStreamTrack);
  let video: MediaStreamTrack | undefined;
  for (const p of [room.localParticipant, ...room.remoteParticipants.values()]) {
    for (const pub of p.audioTrackPublications.values()) if (p !== room.localParticipant) add(pub.audioTrack?.mediaStreamTrack);
    const scr = p.getTrackPublication("screen_share" as any);
    if (!video && scr?.track?.mediaStreamTrack) video = scr.track.mediaStreamTrack;
    const scrA = p.getTrackPublication("screen_share_audio" as any);
    add(scrA?.track?.mediaStreamTrack);
  }
  const stream = new MediaStream([...dest.stream.getAudioTracks(), ...(video ? [video.clone()] : [])]);
  const mime = [video ? "video/webm;codecs=vp9,opus" : "audio/webm;codecs=opus", "video/webm", "audio/webm"].find((m) => MediaRecorder.isTypeSupported(m));
  recChunks = [];
  recCtx = ctx;
  const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  mr.ondataavailable = (e) => { if (e.data.size) recChunks.push(e.data); };
  const hasVideo = !!video;
  mr.onstop = () => {
    const blob = new Blob(recChunks, { type: mr.mimeType || "audio/webm" });
    recChunks = [];
    recCtx?.close().catch(() => {}); recCtx = null; recorder = null;
    useCallFx.setState({ recording: false, recStartedAt: null });
    useVoice.getState().room?.localParticipant.setAttributes({ rec: "" }).catch(() => {});
    if (blob.size < 200) { toast(tr("callfeatures.aufnahme_war_leer"), { kind: "warn" }); return; }
    const a = document.createElement("a");
    const name = (useVoice.getState().channelName || "call").replace(/[^\w\-äöüÄÖÜß ]+/g, "").trim() || "call";
    a.href = URL.createObjectURL(blob);
    a.download = `${name} ${new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-")}.${hasVideo ? "webm" : "weba"}`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
    toast(tr("callfeatures.aufnahme_gespeichert_download"), { kind: "success" });
  };
  mr.start(1000);
  recorder = mr;
  await room.localParticipant.setAttributes({ rec: "1" }).catch(() => {});
  useCallFx.setState({ recording: true, recStartedAt: Date.now() });
  playUi("toggleOn");
}

export function stopRecording() { if (recorder && recorder.state !== "inactive") recorder.stop(); }
