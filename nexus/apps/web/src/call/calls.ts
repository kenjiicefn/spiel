/**
 * Direktanrufe in DMs: Klingeln (ein- und ausgehend), Annehmen, Ablehnen, Zeitüberschreitung.
 *
 * Funktioniert rein über vorhandene Echtzeit-Daten: Ein DM-Kanal mit Teilnehmern im Sprachstatus
 * (voice:update), in dem man selbst nicht ist, gilt als eingehender Anruf. Ablehnen meldet der
 * Server per "call:decline" → "call:declined" an den Anrufer (ohne Server-Unterstützung klingelt
 * der Anrufer einfach bis zur Zeitüberschreitung).
 */
import { t as tr } from "../i18n";
import { create } from "zustand";
import { useStore, type Channel } from "../store";
import { useVoice, joinVoice, leaveVoice, callEvents } from "../voice";
import { getSocket } from "../api";
import { startRing } from "../design/sounds";
import { toast } from "../components/ui";

export type IncomingCall = { channelId: string; callerId: string; since: number };
export type OutgoingCall = { channelId: string; since: number };

interface CallStore { incoming: IncomingCall[]; outgoing: OutgoingCall | null }
export const useCalls = create<CallStore>(() => ({ incoming: [], outgoing: null }));

const RING_IN_MS = 35_000;
const RING_OUT_MS = 45_000;
const isDmType = (t?: string) => t === "dm" || t === "group_dm";

/** Anzeigename eines DM-Kanals (Namen der anderen Teilnehmer). */
export function dmTitle(c: Channel | undefined): string {
  if (!c) return "Anruf";
  if (c.name) return c.name;
  const meId = useStore.getState().me?.id;
  const others = (c.recipients ?? []).filter((r: any) => r.id !== meId);
  return others.map((r: any) => r.display_name ?? r.username).join(", ") || "Anruf";
}

export function findUser(userId: string): any {
  const st = useStore.getState();
  if (st.me?.id === userId) return st.me;
  for (const d of st.dms) { const r = d.recipients?.find((x: any) => x.id === userId); if (r) return r; }
  for (const list of Object.values(st.members)) { const m = list.find((x: any) => x.id === userId); if (m) return m; }
  return { id: userId, display_name: tr("callcalls.unbekannt") };
}

/** Startet einen Anruf in einem DM-/Gruppen-DM-Kanal. Der Angerufene klingelt, der Anrufer hört das Freizeichen. */
export async function startDmCall(channelId: string) {
  const c = useStore.getState().dms.find((d) => d.id === channelId);
  await joinVoice(channelId, dmTitle(c), null);
}

export async function acceptCall(channelId: string) {
  dismiss(channelId);
  const c = useStore.getState().dms.find((d) => d.id === channelId);
  useStore.getState().select(null, channelId);
  await joinVoice(channelId, dmTitle(c), null);
}

export function declineCall(channelId: string) {
  dismiss(channelId);
  getSocket().emit("call:decline", { channelId });
}

/** Ausgehenden Anruf abbrechen (vor Annahme). */
export async function cancelOutgoing() {
  clearOutgoing();
  await leaveVoice();
}

// ---------------------------------------------------------------- Zustand / Klingeln
const active = new Set<string>(); // DM-Kanäle, in denen andere gerade im Call sind
const timers = new Map<string, number>();
let stopIn: (() => void) | null = null;
let stopOut: (() => void) | null = null;
let outTimer = 0;

function dismiss(channelId: string) {
  const t = timers.get(channelId); if (t) { clearTimeout(t); timers.delete(channelId); }
  useCalls.setState((s) => ({ incoming: s.incoming.filter((i) => i.channelId !== channelId) }));
}
function clearOutgoing() {
  stopOut?.(); stopOut = null;
  clearTimeout(outTimer);
  if (useCalls.getState().outgoing) useCalls.setState({ outgoing: null });
}

function evaluateIncoming() {
  const st = useStore.getState();
  const meId = st.me?.id;
  if (!meId) return;
  const myCall = useVoice.getState().channelId;
  for (const c of st.dms) {
    if (!isDmType(c.type)) continue;
    const states = st.voice[c.id] ?? [];
    const others = states.filter((s) => s.userId !== meId);
    const iAmIn = states.some((s) => s.userId === meId) || myCall === c.id;
    if (!others.length) { active.delete(c.id); dismiss(c.id); continue; }
    if (iAmIn) { active.add(c.id); dismiss(c.id); continue; }
    if (active.has(c.id)) continue; // läuft schon (abgelehnt/verpasst oder bereits gemeldet)
    active.add(c.id);
    const call: IncomingCall = { channelId: c.id, callerId: others[0].userId, since: Date.now() };
    useCalls.setState((s) => ({ incoming: [...s.incoming.filter((i) => i.channelId !== c.id), call] }));
    timers.set(c.id, window.setTimeout(() => {
      if (!useCalls.getState().incoming.some((i) => i.channelId === c.id)) return;
      dismiss(c.id);
      toast(tr("callcalls.verpasster_anruf_von_v", { v: findUser(call.callerId).display_name }), { kind: "info" });
    }, RING_IN_MS));
  }
  // Kanäle, die es nicht mehr gibt
  for (const i of useCalls.getState().incoming) if (!st.dms.some((d) => d.id === i.channelId)) dismiss(i.channelId);
}

function evaluateOutgoing() {
  const v = useVoice.getState();
  const c = v.channelId ? useStore.getState().dms.find((d) => d.id === v.channelId) : undefined;
  const alone = !!v.room && !!c && v.room.remoteParticipants.size === 0;
  const out = useCalls.getState().outgoing;
  if (alone && !out) {
    useCalls.setState({ outgoing: { channelId: c!.id, since: Date.now() } });
    stopOut = startRing("out");
    const cid = c!.id;
    outTimer = window.setTimeout(() => {
      if (useCalls.getState().outgoing?.channelId !== cid) return;
      clearOutgoing();
      leaveVoice();
      toast(tr("callcalls.keine_antwort"), { kind: "info" });
    }, RING_OUT_MS);
  } else if (out && (!alone || out.channelId !== v.channelId)) {
    clearOutgoing();
  }
}

function syncRing() {
  const n = useCalls.getState().incoming.length;
  if (n && !stopIn) stopIn = startRing("in");
  if (!n && stopIn) { stopIn(); stopIn = null; }
}

let started = false;
/** Einmal aufrufen (passiert automatisch beim Import von IncomingCall.tsx). */
export function initCalls() {
  if (started) return;
  started = true;
  useStore.subscribe((s, p) => { if (s.voice !== p.voice || s.dms !== p.dms || s.me !== p.me) evaluateIncoming(); });
  useVoice.subscribe((s, p) => {
    if (s.channelId !== p.channelId || s.room !== p.room) evaluateIncoming();
    if (s.room !== p.room || s.tick !== p.tick || s.channelId !== p.channelId) evaluateOutgoing();
  });
  useCalls.subscribe(syncRing);
  callEvents.addEventListener("declined", (e) => {
    const { channelId, userId } = (e as CustomEvent).detail as { channelId: string; userId: string };
    const meId = useStore.getState().me?.id;
    if (userId === meId) { dismiss(channelId); return; } // auf einem anderen Gerät abgelehnt
    const out = useCalls.getState().outgoing;
    const c = useStore.getState().dms.find((d) => d.id === channelId);
    if (out?.channelId === channelId && c?.type === "dm") {
      clearOutgoing();
      leaveVoice();
      toast(`${findUser(userId).display_name} hat den Anruf abgelehnt`, { kind: "info" });
    }
  });
  evaluateIncoming();
  evaluateOutgoing();
}
