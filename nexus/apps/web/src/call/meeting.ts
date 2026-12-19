/**
 * Besprechungsprotokoll im Call (Client): Live-Zustand je Call, Einwilligung, Spracherkennung (lokal), Live-Feed.
 * Der Zustand lebt außerhalb der Ansicht – die Erkennung läuft weiter, wenn man im Call den Kanal wechselt, und endet beim Verlassen.
 */
import { t as tr, getLocale } from "../i18n";
import { create } from "zustand";
import { api, getSocket } from "../api";
import { useVoice } from "../voice";
import { useStore } from "../store";
import { toast } from "../components/ui";
import { openTarget } from "../deeplink";
import { playUi } from "../design/sounds";
import { speechSupported, startSpeech, type SpeechStatus } from "./speech";
import type { Consent } from "../modules/meetings/shared";

export interface LiveMeeting { id: string; guild_id: string; channel_id: string; title: string; status: "live" | "ended"; created_by: string; started_at: string; participants: { user_id: string; display_name: string; consent: Consent }[] }
export interface LiveSeg { id: string; speaker: string; user_id: string | null; text: string; offset_ms: number | null; source: "speech" | "upload" | "note"; mine?: boolean }
interface MeetingLive {
  channelId: string | null; loaded: boolean; meeting: LiveMeeting | null; myConsent: Consent | null; isCreator: boolean; canEnd: boolean;
  feed: LiveSeg[]; speech: SpeechStatus; speechDetail: string; interim: string; sent: number; busy: boolean; error: string | null;
  /** Wunsch: Spracherkennung nutzen (gilt nach Einwilligung) */
  wantSpeech: boolean;
}
export const useMeeting = create<MeetingLive>(() => ({
  channelId: null, loaded: false, meeting: null, myConsent: null, isCreator: false, canEnd: false, feed: [], speech: "off", speechDetail: "", interim: "", sent: 0, busy: false, error: null,
  wantSpeech: localStorage.getItem("nexus.meeting.speech") !== "0",
}));
const set = useMeeting.setState;
const get = useMeeting.getState;

let queue: { text: string; at: number }[] = [];
let flushTimer: any = null;
let stopSpeech: (() => void) | null = null;
let attached = false;
let announced = new Set<string>();

async function flush() {
  const m = get().meeting;
  if (!m || !queue.length) return;
  const batch = queue.splice(0, 30);
  try { await api(`/meetings/${m.id}/segments`, { body: { segments: batch } }); set((s) => ({ sent: s.sent + batch.length })); }
  catch (e: any) {
    if (/zugestimmt|beendet|läuft nicht/i.test(e.message)) { stopListening(); set({ error: e.message }); }
    else queue.unshift(...batch.slice(0, 60));                       // später erneut versuchen
  }
}

export function stopListening() {
  stopSpeech?.(); stopSpeech = null;
  clearInterval(flushTimer); flushTimer = null;
  flush().catch(() => {}); queue = [];
  set({ speech: "off", interim: "" });
}

function maybeListen() {
  const s = get(), v = useVoice.getState();
  const should = !!s.meeting && s.meeting.status === "live" && s.myConsent === "granted" && s.wantSpeech && !!v.channelId && v.channelId === s.meeting.channel_id && speechSupported();
  if (!should) { if (stopSpeech) stopListening(); return; }
  if (stopSpeech) return;
  const mid = s.meeting!.id;
  flushTimer = setInterval(flush, 2000);
  stopSpeech = startSpeech({
    lang: getLocale(),
    paused: () => useVoice.getState().muted || get().meeting?.id !== mid,
    onFinal: (text, at) => { queue.push({ text, at }); set((x) => ({ feed: [...x.feed.slice(-199), { id: `l${at}${Math.random()}`, speaker: "", user_id: "me", text, offset_ms: null, source: "speech", mine: true }] })); },
    onInterim: (interim) => set({ interim }),
    onStatus: (speech, speechDetail) => set({ speech, speechDetail: speechDetail ?? "" }),
  });
}

function apply(res: any) {
  set({ meeting: res.meeting ?? null, myConsent: res.my_consent ?? null, isCreator: !!res.is_creator, canEnd: !!res.can_end, loaded: true });
  maybeListen();
}

export async function refreshLive() {
  const cid = get().channelId;
  if (!cid) return;
  try { apply(await api(`/channels/${cid}/meetings/live`)); }
  catch { set({ loaded: true, meeting: null }); }
}

function attach() {
  if (attached) return;
  attached = true;
  const sock = getSocket();
  sock.on("meeting:update", (m: LiveMeeting) => {
    const cid = get().channelId;
    if (!cid || m.channel_id !== cid) return;
    const me = useStore.getState().me?.id as string | undefined;
    const first = !get().meeting || get().meeting!.id !== m.id;
    if (first && !announced.has(m.id)) {
      announced.add(m.id);
      toast(tr("meetings.live_started_toast", { name: m.participants.find((p) => p.user_id === m.created_by)?.display_name ?? "?" }), { kind: "warn", duration: 7000 });
      playUi("notify");
    }
    // eigene Einwilligung aus der Teilnehmerliste ableiten
    const mine = me ? m.participants.find((p) => p.user_id === me)?.consent ?? null : get().myConsent;
    set({ meeting: m, myConsent: mine ?? get().myConsent, ...(first ? { feed: [] } : {}) });
    refreshLive();
  });
  sock.on("meeting:ended", (e: { id: string; channel_id: string; reason: string }) => {
    if (e.channel_id !== get().channelId) return;
    if (get().meeting?.id === e.id) {
      const gid = get().meeting?.guild_id;
      toast(e.reason === "deleted" ? tr("meetings.live_deleted_toast") : tr("meetings.live_ended_toast"), { kind: "info", duration: 9000, ...(e.reason !== "deleted" && gid ? { action: { label: tr("meetings.open"), onClick: () => openTarget({ guildId: gid, channelId: "hub:meetings", kind: "meeting", id: e.id }) } } : {}) });
      stopListening();
      set({ meeting: null, myConsent: null, isCreator: false, canEnd: false, feed: [] });
    }
  });
  sock.on("meeting:segments", (p: { meetingId: string; segments: any[] }) => {
    if (get().meeting?.id !== p.meetingId) return;
    const me = useStore.getState().me?.id as string | undefined;
    set((s) => ({ feed: [...s.feed, ...p.segments.filter((x) => !(x.source === "speech" && x.user_id === me))].slice(-200) }));
  });
}

/** Wird einmal gestartet (aus VoiceView): folgt dem aktuellen Call. */
let started = false;
export function initMeetingLive() {
  if (started) return;
  started = true;
  let last: string | null = null;
  const onVoice = () => {
    const cid = useVoice.getState().channelId;
    if (cid === last) { maybeListen(); return; }
    last = cid;
    stopListening();
    set({ channelId: cid, loaded: false, meeting: null, myConsent: null, isCreator: false, canEnd: false, feed: [], error: null });
    if (cid) { attach(); refreshLive(); }
  };
  useVoice.subscribe(onVoice);
  onVoice();
}

// ---------------------------------------------------------------- Aktionen
const busy = async (fn: () => Promise<void>) => { set({ busy: true, error: null }); try { await fn(); } catch (e: any) { set({ error: e.message }); toast(e.message, { kind: "error" }); } finally { set({ busy: false }); } };

export const startMeeting = (title: string, eventId?: string | null) => busy(async () => {
  const cid = get().channelId; if (!cid) return;
  await api(`/channels/${cid}/meetings`, { body: { title: title.trim() || undefined, event_id: eventId || undefined } });
  playUi("success");
  await refreshLive();
});
export const giveConsent = (granted: boolean, opts: { deleteMine?: boolean } = {}) => busy(async () => {
  const m = get().meeting; if (!m) return;
  await api(`/meetings/${m.id}/consent`, { body: { granted, delete_mine: !!opts.deleteMine } });
  if (!granted) { stopListening(); playUi("toggleOff"); } else playUi("toggleOn");
  await refreshLive();
});
export const endMeeting = () => busy(async () => {
  const m = get().meeting; if (!m) return;
  await api(`/meetings/${m.id}/end`, { body: {} });
  await refreshLive();
});
export const addNote = (text: string) => busy(async () => {
  const m = get().meeting; if (!m || !text.trim()) return;
  await api(`/meetings/${m.id}/notes`, { body: { text } });
});
export function setWantSpeech(v: boolean) { localStorage.setItem("nexus.meeting.speech", v ? "1" : "0"); set({ wantSpeech: v }); maybeListen(); }
export { speechSupported };
