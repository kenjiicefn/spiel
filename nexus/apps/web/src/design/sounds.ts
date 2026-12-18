// Nexus UI-Töne: kurze, dezente Klänge per WebAudio-Synthese (keine Dateien).
// Nutzung:  import { playUi } from "../design/sounds";  playUi("send");
// Einstellungen: me.prefs.uiSounds (boolean, Standard an) und me.prefs.uiVolume (0–100, Standard 60).
// Bis die Prefs geladen sind, gilt ein lokaler Fallback (localStorage "nexus.uiSounds").
import { t as tr } from "../i18n";
import { useSyncExternalStore } from "react";
import { useStore } from "../store";
import { api } from "../api";
import { BODY, breath, strike, impulse as softImpulse, type Bus } from "../sound/engine";

export type UiSound =
  | "send" | "receive" | "mention"
  | "join" | "leave"
  | "mute" | "unmute"
  | "toggleOn" | "toggleOff"
  | "error" | "success"
  | "open" | "close"
  | "tap"
  | "callConnect" | "hangup" | "screenShare" | "notify" | "complete" | "cash" | "ringIn" | "ringOut";

export type UiSoundTheme = "signature" | "soft" | "arcade";
export const UI_SOUND_THEMES: { id: UiSoundTheme; label: string; desc: string }[] = [
  { id: "signature", label: "Nexus Signature", desc: tr("designsounds.glasklare_glocken_das_nexus_motiv") },
  { id: "soft", label: "Soft", desc: tr("designsounds.warm_gedaempft_fuers_grossraumbuero") },
  { id: "arcade", label: "Arcade", desc: tr("designsounds.retro_chiptune_mit_charakter") },
];

export const UI_SOUNDS: { id: UiSound; label: string }[] = [
  { id: "send", label: tr("designsounds.nachricht_gesendet") },
  { id: "receive", label: tr("designsounds.nachricht_empfangen") },
  { id: "mention", label: tr("designsounds.erwaehnung") },
  { id: "join", label: tr("designsounds.call_beitreten") },
  { id: "leave", label: tr("callControls.call_verlassen") },
  { id: "mute", label: tr("designsounds.mikro_stumm") },
  { id: "unmute", label: tr("designsounds.mikro_an") },
  { id: "toggleOn", label: tr("designsounds.schalter_an") },
  { id: "toggleOff", label: tr("designsounds.schalter_aus") },
  { id: "success", label: tr("onboarding.erfolg") },
  { id: "error", label: tr("designsounds.fehler") },
  { id: "open", label: tr("designsounds.dialog_oeffnen") },
  { id: "close", label: tr("designsounds.dialog_schliessen") },
  { id: "tap", label: tr("designsounds.klick") },
  { id: "ringIn", label: tr("callIncomingCall.eingehender_anruf") },
  { id: "ringOut", label: tr("designsounds.ausgehender_anruf") },
  { id: "callConnect", label: tr("designsounds.anruf_verbunden") },
  { id: "hangup", label: tr("designsounds.aufgelegt") },
  { id: "screenShare", label: tr("callControls.bildschirm_teilen") },
  { id: "notify", label: tr("designsounds.benachrichtigung") },
  { id: "complete", label: tr("designsounds.aufgabe_erledigt") },
  { id: "cash", label: tr("designsounds.zahlung_eingegangen") },
];

// ---------------------------------------------------------------- Einstellungen
export type UiSoundPrefs = { enabled: boolean; volume: number; theme: UiSoundTheme };
const LS_KEY = "nexus.uiSounds";
const DEFAULTS: UiSoundPrefs = { enabled: true, volume: 60, theme: "signature" };

function readLocal(): UiSoundPrefs {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(LS_KEY) ?? "{}") }; } catch { return DEFAULTS; }
}
let localPrefs = readLocal();
const listeners = new Set<() => void>();

/** Aktuelle Einstellung: Nutzer-Prefs, sonst lokaler Fallback. */
export function getUiSoundPrefs(): UiSoundPrefs {
  const p = useStore.getState().me?.prefs;
  return {
    enabled: typeof p?.uiSounds === "boolean" ? p.uiSounds : localPrefs.enabled,
    volume: typeof p?.uiVolume === "number" ? p.uiVolume : localPrefs.volume,
    theme: (["signature", "soft", "arcade"].includes(p?.uiSoundTheme) ? p.uiSoundTheme : localPrefs.theme) as UiSoundTheme,
  };
}

/** Speichert lokal sofort und (wenn eingeloggt) in me.prefs. */
export async function setUiSoundPrefs(next: Partial<UiSoundPrefs>) {
  const merged = { ...getUiSoundPrefs(), ...next };
  localPrefs = merged;
  try { localStorage.setItem(LS_KEY, JSON.stringify(merged)); } catch { /* privat-Modus */ }
  const st = useStore.getState();
  if (st.me) {
    st.setState({ me: { ...st.me, prefs: { ...(st.me.prefs ?? {}), uiSounds: merged.enabled, uiVolume: merged.volume, uiSoundTheme: merged.theme } } });
    listeners.forEach((l) => l());
    await api("/me", { method: "PATCH", body: { prefs: { uiSounds: merged.enabled, uiVolume: merged.volume, uiSoundTheme: merged.theme } } }).catch(() => {});
  } else listeners.forEach((l) => l());
}

// Lazy: beim Modul-Laden darf der Store noch nicht angefasst werden (Import-Zyklus store → voice → sounds → store)
let snap: UiSoundPrefs | null = null;
function subscribe(cb: () => void) {
  listeners.add(cb);
  const unsub = useStore.subscribe(() => cb());
  return () => { listeners.delete(cb); unsub(); };
}
function getSnapshot() {
  const n = getUiSoundPrefs();
  if (!snap || n.enabled !== snap.enabled || n.volume !== snap.volume || n.theme !== snap.theme) snap = n;
  return snap;
}
/** React-Hook für Einstellungsseiten. */
export function useUiSoundPrefs(): UiSoundPrefs {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

// ---------------------------------------------------------------- Audio-Graph
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let verb: ConvolverNode | null = null;
let verbSend: GainNode | null = null;

function audio() {
  if (typeof window === "undefined" || !("AudioContext" in window || "webkitAudioContext" in window)) return null;
  if (!ctx) {
    const AC: typeof AudioContext = (window as any).AudioContext ?? (window as any).webkitAudioContext;
    ctx = new AC({ latencyHint: "interactive" });
    // sanfter Bus: leichter Lowpass + Kompressor gegen Spitzen
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.003; comp.release.value = 0.12;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass"; tone.frequency.value = 9000; tone.Q.value = 0.4;
    master = ctx.createGain();
    master.gain.value = 1;
    master.connect(tone).connect(comp).connect(ctx.destination);
    // kleiner, heller Raum (synthetische Impulsantwort) für Luftigkeit
    verb = ctx.createConvolver();
    verb.buffer = softImpulse(ctx, 0.9, 3.2);
    verbSend = ctx.createGain();
    verbSend.gain.value = 0.16;
    verbSend.connect(verb).connect(master);
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

/** Erst nach einer Nutzergeste darf Audio starten. Einmal global aufrufen (macht App.tsx). */
export function unlockAudioOnFirstGesture() {
  const go = () => { audio(); window.removeEventListener("pointerdown", go, true); window.removeEventListener("keydown", go, true); };
  window.addEventListener("pointerdown", go, true);
  window.addEventListener("keydown", go, true);
}

type Voice = {
  f: number;            // Frequenz in Hz
  at?: number;          // Start (s, relativ)
  dur?: number;         // Ausklingzeit (s)
  gain?: number;        // 0..1 relativ
  type?: OscillatorType;
  glide?: number;       // Zielfrequenz (Glissando)
  glideTime?: number;
  attack?: number;
  bell?: number;        // FM-Index für glockigen Anschlag (0 = rein)
  ratio?: number;       // FM-Verhältnis
  verb?: number;        // Hallanteil 0..1
  lp?: number;          // Lowpass-Grenzfrequenz
  detune?: number;
};

let theme: UiSoundTheme = "signature";
function themed(v: Voice): Voice {
  if (theme === "soft") return { ...v, f: v.f / 2 * 1.5 > 200 ? v.f * 0.75 : v.f, glide: v.glide ? v.glide * 0.75 : undefined, bell: (v.bell ?? 0) * 0.35, type: v.type === "square" ? "triangle" : v.type ?? "sine", lp: Math.min(v.lp ?? 3200, 2600), attack: Math.max(v.attack ?? 0.004, 0.018), verb: Math.min(1, (v.verb ?? 0.2) + 0.2), gain: (v.gain ?? 0.5) * 0.85 };
  if (theme === "arcade") return { ...v, type: "square", bell: 0, verb: 0.08, lp: Math.min(v.lp ?? 4200, 4200), dur: Math.min(v.dur ?? 0.18, 0.22), gain: (v.gain ?? 0.5) * 0.55, attack: 0.002 };
  return v;
}

function tone(c: AudioContext, t0: number, v0: Voice, vol: number) {
  const v = themed(v0);
  const start = t0 + (v.at ?? 0);
  const dur = v.dur ?? 0.18;
  const atk = v.attack ?? 0.004;
  const peak = Math.max(0.0001, (v.gain ?? 0.5) * vol);

  const osc = c.createOscillator();
  osc.type = v.type ?? "sine";
  osc.frequency.setValueAtTime(v.f, start);
  if (v.detune) osc.detune.value = v.detune;
  if (v.glide) osc.frequency.exponentialRampToValueAtTime(v.glide, start + (v.glideTime ?? dur * 0.6));

  // FM für glockigen, „teuren“ Anschlag, der schnell weich wird
  let mod: OscillatorNode | null = null;
  if (v.bell) {
    mod = c.createOscillator();
    const mg = c.createGain();
    mod.frequency.value = v.f * (v.ratio ?? 2.0);
    mg.gain.setValueAtTime(v.f * v.bell, start);
    mg.gain.exponentialRampToValueAtTime(1, start + Math.min(dur, 0.25));
    mod.connect(mg).connect(osc.frequency);
  }

  const amp = c.createGain();
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(peak, start + atk);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + atk + dur);

  let node: AudioNode = osc;
  if (v.lp) {
    const f = c.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = v.lp; f.Q.value = 0.5;
    node.connect(f); node = f;
  }
  node.connect(amp);
  amp.connect(master!);
  if (v.verb && verbSend) {
    const s = c.createGain(); s.gain.value = v.verb;
    amp.connect(s).connect(verbSend);
  }
  const end = start + atk + dur + 0.05;
  osc.start(start); osc.stop(end);
  if (mod) { mod.start(start); mod.stop(end); }
}

/** Gefiltertes Rauschen (Luftzug, „Swoosh“, Klick-Transienten) */
function noise(c: AudioContext, t0: number, o: { at?: number; dur: number; gain: number; from: number; to?: number; q?: number; type?: BiquadFilterType }, vol: number) {
  const start = t0 + (o.at ?? 0);
  const len = Math.ceil(c.sampleRate * (o.dur + 0.05));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = o.type ?? "bandpass"; f.Q.value = o.q ?? 0.9;
  f.frequency.setValueAtTime(o.from, start);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, start + o.dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(o.gain * vol, start + Math.min(0.02, o.dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, start + o.dur);
  src.connect(f).connect(g).connect(master!);
  src.start(start); src.stop(start + o.dur + 0.05);
}

// Noten (Hz)
const N = { C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98, A4: 440, F4: 349.23, E4: 329.63, G4: 392, B4: 493.88, D4: 293.66 };

const bus = (c: AudioContext): Bus => ({ c, out: master!, verb: verbSend });

const MOTIF = [329.63 * 2, 493.88 * 2, 659.25 * 2]; // E5 · H5 · E6 – das Nexus-Motiv

const RECIPES: Record<UiSound, (c: AudioContext, t: number, v: number) => void> = {
  // kurzer Luftzug mit kleinem, weichem Tropfen (natürlich statt Piepton)
  send: (c, t, v) => {
    if (theme === "arcade") { tone(c, t, { f: N.E5, glide: N.B5, glideTime: 0.07, dur: 0.12, gain: 0.22 }, v); return; }
    const b = bus(c), k = theme === "soft" ? 0.75 : 1;
    breath(b, t, { dur: 0.085, gain: 0.04 * v, from: 1300 * k, to: 4200 * k, q: 0.7 });
    strike(b, t + 0.008, { f: 1180 * k, dur: 0.13, gain: 0.2 * v, partials: BODY.pure, glideFrom: 0.55, glideTime: 0.035, attack: 0.003, verb: 0.22, lp: theme === "soft" ? 2600 : 5000 });
  },
  // zwei warme Marimba-Töne (Quarte aufwärts)
  receive: (c, t, v) => {
    if (theme === "arcade") { tone(c, t, { f: N.G5, dur: 0.2, gain: 0.26 }, v); tone(c, t, { f: N.C6, at: 0.085, dur: 0.24, gain: 0.22 }, v); return; }
    const b = bus(c), k = theme === "soft" ? 0.75 : 1, lp = theme === "soft" ? 2800 : 6000;
    strike(b, t, { f: N.G5 * k, dur: 0.45, gain: 0.27 * v, partials: BODY.marimba, attack: 0.003, verb: 0.3, lp });
    strike(b, t + 0.09, { f: N.C6 * k, dur: 0.6, gain: 0.23 * v, partials: BODY.marimba, attack: 0.003, verb: 0.4, lp });
  },
  // klares Glas-„Ting-Ting“ – präsenter als receive, aber nicht schrill
  mention: (c, t, v) => {
    if (theme === "arcade") { [N.C6, N.E6, N.G6].forEach((f, i) => tone(c, t, { f, at: i * 0.075, dur: 0.22, gain: 0.24 }, v)); return; }
    const b = bus(c), k = theme === "soft" ? 0.75 : 1, lp = theme === "soft" ? 3200 : 9000;
    strike(b, t, { f: N.E6 * k, dur: 0.7, gain: 0.2 * v, partials: BODY.glass, attack: 0.002, verb: 0.45, lp });
    strike(b, t + 0.085, { f: N.E6 * 1.5 * k, dur: 0.9, gain: 0.18 * v, partials: BODY.glass, attack: 0.002, verb: 0.55, lp });
    strike(b, t + 0.085, { f: N.E5 * k, dur: 0.6, gain: 0.08 * v, partials: BODY.marimba, attack: 0.003, verb: 0.3, lp: 3000 });
  },
  // aufsteigende, weiche Zweiklang-„Tür auf“
  join: (c, t, v) => {
    tone(c, t, { f: N.E5, dur: 0.22, gain: 0.24, type: "triangle", lp: 2600, verb: 0.5, attack: 0.012 }, v);
    tone(c, t, { f: N.B5, at: 0.1, dur: 0.38, gain: 0.22, type: "triangle", lp: 3200, verb: 0.6, attack: 0.012 }, v);
    tone(c, t, { f: N.E6, at: 0.1, dur: 0.3, gain: 0.05, bell: 0.6, verb: 0.6 }, v);
  },
  // gespiegelt, absteigend
  leave: (c, t, v) => {
    tone(c, t, { f: N.B5, dur: 0.2, gain: 0.22, type: "triangle", lp: 2800, verb: 0.5, attack: 0.012 }, v);
    tone(c, t, { f: N.E5, at: 0.1, dur: 0.36, gain: 0.22, type: "triangle", lp: 2200, verb: 0.55, attack: 0.012 }, v);
  },
  // tiefer, gedämpfter „Tock“
  mute: (c, t, v) => {
    tone(c, t, { f: N.A4, glide: N.E4, glideTime: 0.06, dur: 0.11, gain: 0.3, type: "sine", lp: 1800 }, v);
    noise(c, t, { dur: 0.03, gain: 0.05, from: 1800, q: 1.5 }, v);
  },
  unmute: (c, t, v) => {
    tone(c, t, { f: N.E5, glide: N.A5, glideTime: 0.06, dur: 0.12, gain: 0.26, type: "sine", lp: 3000 }, v);
    noise(c, t, { dur: 0.03, gain: 0.05, from: 2600, q: 1.5 }, v);
  },
  // haptischer Mikroklick
  toggleOn: (c, t, v) => {
    noise(c, t, { dur: 0.018, gain: 0.12, from: 3800, q: 2.5 }, v);
    tone(c, t, { f: 1250, dur: 0.035, gain: 0.08, lp: 5000 }, v);
  },
  toggleOff: (c, t, v) => {
    noise(c, t, { dur: 0.018, gain: 0.1, from: 2600, q: 2.5 }, v);
    tone(c, t, { f: 900, dur: 0.035, gain: 0.07, lp: 4000 }, v);
  },
  tap: (c, t, v) => {
    noise(c, t, { dur: 0.012, gain: 0.08, from: 3200, q: 3 }, v);
  },
  // erfreute Quarte nach oben, glockig
  success: (c, t, v) => {
    tone(c, t, { f: N.G5, dur: 0.2, gain: 0.2, bell: 0.9, verb: 0.5 }, v);
    tone(c, t, { f: N.D6, at: 0.07, dur: 0.38, gain: 0.2, bell: 0.8, verb: 0.65 }, v);
  },
  // zwei tiefe, weiche Töne – auffällig, aber nicht schrill
  error: (c, t, v) => {
    tone(c, t, { f: N.D4 * 2, dur: 0.14, gain: 0.26, type: "triangle", lp: 1600, verb: 0.3 }, v);
    tone(c, t, { f: N.B4 * 0.8, at: 0.11, dur: 0.24, gain: 0.26, type: "triangle", lp: 1400, verb: 0.35 }, v);
  },
  // luftiges Aufpoppen
  open: (c, t, v) => {
    noise(c, t, { dur: 0.09, gain: 0.05, from: 1200, to: 3600, q: 0.7 }, v);
    tone(c, t, { f: N.C5 * 1.5, glide: N.C6 * 1.12, glideTime: 0.06, dur: 0.1, gain: 0.1, lp: 3600, verb: 0.35 }, v);
  },
  close: (c, t, v) => {
    noise(c, t, { dur: 0.08, gain: 0.04, from: 3000, to: 1100, q: 0.7 }, v);
    tone(c, t, { f: N.C6, glide: N.G5 * 0.9, glideTime: 0.05, dur: 0.08, gain: 0.08, lp: 3000 }, v);
  },
  // ——— Calls & Business ———
  // Das Nexus-Motiv (E–H–E' mit Quinte) als „Leitung steht“
  callConnect: (c, t, v) => {
    MOTIF.forEach((f, i) => tone(c, t, { f, at: i * 0.07, dur: 0.34 + i * 0.1, gain: 0.2, bell: 1.1, ratio: 2, verb: 0.65, lp: 6000 }, v));
    tone(c, t, { f: MOTIF[0] / 2, at: 0.02, dur: 0.5, gain: 0.12, type: "triangle", lp: 900, attack: 0.03 }, v);
  },
  // Motiv rückwärts, gedämpft
  hangup: (c, t, v) => {
    [...MOTIF].reverse().forEach((f, i) => tone(c, t, { f: f * 0.5, at: i * 0.085, dur: 0.26 + i * 0.06, gain: 0.22, type: "triangle", lp: 1600, verb: 0.4, attack: 0.01 }, v));
  },
  screenShare: (c, t, v) => {
    noise(c, t, { dur: 0.22, gain: 0.06, from: 600, to: 5200, q: 0.6 }, v);
    tone(c, t, { f: N.E5, glide: N.E6, glideTime: 0.18, dur: 0.24, gain: 0.12, lp: 5000, verb: 0.5 }, v);
    tone(c, t, { f: N.B5, at: 0.18, dur: 0.4, gain: 0.16, bell: 0.9, verb: 0.7 }, v);
  },
  // zwei weiche Glocken (Quarte aufwärts) für System-Hinweise (Erinnerungen, Aufgaben fällig)
  notify: (c, t, v) => {
    if (theme === "arcade") { tone(c, t, { f: N.B5, dur: 0.2, gain: 0.2 }, v); tone(c, t, { f: N.E6, at: 0.11, dur: 0.3, gain: 0.18 }, v); return; }
    const b = bus(c), k = theme === "soft" ? 0.75 : 1, lp = theme === "soft" ? 3000 : 7000;
    strike(b, t, { f: N.B5 * k, dur: 0.8, gain: 0.22 * v, partials: BODY.bell, attack: 0.003, verb: 0.45, lp });
    strike(b, t + 0.12, { f: N.E6 * k, dur: 1.0, gain: 0.2 * v, partials: BODY.bell, attack: 0.003, verb: 0.55, lp });
  },
  // „Häkchen“: kurzer Klick + helle Terz nach oben
  complete: (c, t, v) => {
    noise(c, t, { dur: 0.02, gain: 0.1, from: 4200, q: 2.5 }, v);
    tone(c, t, { f: N.C6, at: 0.01, dur: 0.12, gain: 0.16, bell: 0.6, verb: 0.3 }, v);
    tone(c, t, { f: N.E6, at: 0.07, dur: 0.3, gain: 0.16, bell: 0.6, verb: 0.5 }, v);
  },
  // Zahlung eingegangen: Münz-Glitzern + aufsteigendes Motiv
  cash: (c, t, v) => {
    [0, 0.05, 0.1, 0.16].forEach((at, i) => tone(c, t, { f: [N.E6, N.G6, N.E6 * 1.5, N.G6 * 1.5][i], at, dur: 0.18, gain: 0.1, bell: 2.2, ratio: 3.7, verb: 0.5 }, v));
    MOTIF.forEach((f, i) => tone(c, t, { f, at: 0.22 + i * 0.08, dur: 0.3 + i * 0.12, gain: 0.17, bell: 1, verb: 0.7 }, v));
  },
  // Eine Periode Klingeln (für Schleife: startRing("in"))
  ringIn: (c, t, v) => {
    const pat = [MOTIF[0], MOTIF[1], MOTIF[2], MOTIF[1], MOTIF[2] * 1.335];
    pat.forEach((f, i) => tone(c, t, { f, at: i * 0.13, dur: 0.38, gain: 0.2, bell: 1.4, ratio: 2, verb: 0.55, lp: 6500 }, v));
    pat.forEach((f, i) => tone(c, t, { f: f / 2, at: i * 0.13 + 0.005, dur: 0.24, gain: 0.07, type: "triangle", lp: 1800 }, v));
  },
  // Freizeichen: weicher Doppelpuls
  ringOut: (c, t, v) => {
    tone(c, t, { f: N.A4, dur: 0.55, gain: 0.13, type: "sine", attack: 0.03, lp: 1800, verb: 0.3 }, v);
    tone(c, t, { f: N.E5, dur: 0.55, gain: 0.09, type: "sine", attack: 0.03, lp: 1800, verb: 0.3 }, v);
    tone(c, t, { f: N.A4, at: 0.7, dur: 0.55, gain: 0.13, type: "sine", attack: 0.03, lp: 1800, verb: 0.3 }, v);
    tone(c, t, { f: N.E5, at: 0.7, dur: 0.55, gain: 0.09, type: "sine", attack: 0.03, lp: 1800, verb: 0.3 }, v);
  },
};

const lastPlayed: Partial<Record<UiSound, number>> = {};

/**
 * Spielt einen UI-Ton, wenn der Nutzer Töne aktiviert hat.
 * @param opts.force  ignoriert „aus“ (z. B. für die Vorschau in den Einstellungen)
 * @param opts.volume 0–100, überschreibt die Nutzerlautstärke
 */
export function playUi(name: UiSound, opts: { force?: boolean; volume?: number; theme?: UiSoundTheme } = {}) {
  const prefs = getUiSoundPrefs();
  if (!prefs.enabled && !opts.force) return;
  theme = opts.theme ?? prefs.theme;
  const vol = Math.max(0, Math.min(100, opts.volume ?? prefs.volume)) / 100;
  if (vol <= 0) return;
  const now = performance.now();
  if ((lastPlayed[name] ?? 0) > now - 70) return; // Doppelauslösung entprellen
  lastPlayed[name] = now;
  try {
    const c = audio();
    if (!c || !master) return;
    // wahrgenommene Lautstärke ~ quadratisch, Gesamtpegel bewusst leise
    RECIPES[name](c, c.currentTime + 0.005, vol * vol * 0.9 + 0.02);
  } catch { /* kein Audio verfügbar */ }
}

/**
 * Klingeln in Schleife, bis stop() aufgerufen wird. Klingelt auch, wenn UI-Töne aus sind,
 * es sei denn, `respectMute` ist gesetzt.
 *   const stop = startRing("in");  …  stop();
 */
export function startRing(kind: "in" | "out", opts: { respectMute?: boolean } = {}): () => void {
  const name: UiSound = kind === "in" ? "ringIn" : "ringOut";
  const period = kind === "in" ? 2600 : 3000;
  let alive = true;
  const tick = () => { if (!alive) return; delete lastPlayed[name]; playUi(name, { force: !opts.respectMute }); };
  tick();
  const h = window.setInterval(tick, period);
  return () => { alive = false; window.clearInterval(h); };
}
