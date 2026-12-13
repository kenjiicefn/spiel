// Kleine WebAudio-Bausteine für natürliche, weiche Töne (Benachrichtigungen, UI-Töne).
// Keine Store-Importe hier (vermeidet Import-Zyklen store → premium/sounds → store).

/** Teilton: [Frequenzverhältnis, Pegel, Abklingfaktor relativ zu dur] */
export type PartialSpec = [number, number, number];

// Typische Klangkörper (Verhältnisse der Eigenschwingungen realer Instrumente, gerundet)
export const BODY = {
  /** Holzstab (Marimba): warm, rund */
  marimba: [[1, 1, 1], [3.99, 0.2, 0.22], [10.65, 0.035, 0.08]] as PartialSpec[],
  /** angeschlagenes Glas: hell, klar, schnell weich */
  glass: [[1, 1, 1], [2.32, 0.3, 0.42], [4.25, 0.11, 0.24], [6.63, 0.04, 0.14]] as PartialSpec[],
  /** kleine, weiche Glocke */
  bell: [[1, 1, 1], [2.0, 0.2, 0.55], [3.0, 0.07, 0.32], [4.07, 0.03, 0.2]] as PartialSpec[],
  /** fast reiner Sinus mit Hauch Oktave */
  pure: [[1, 1, 1], [2, 0.07, 0.4]] as PartialSpec[],
  /** Glockenspiel-Plättchen */
  glock: [[1, 1, 1], [2.76, 0.28, 0.4], [5.4, 0.09, 0.22]] as PartialSpec[],
};

export type Bus = { c: AudioContext; out: AudioNode; verb: AudioNode | null };

/** Synthetische, helle Raum-Impulsantwort (Stereo, mit sanftem Einschwingen). */
export function impulse(c: BaseAudioContext, seconds: number, decay: number) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      lp = lp * 0.55 + w * 0.45; // leicht gedämpft: weniger Zischen im Nachhall
      d[i] = lp * Math.pow(1 - i / len, decay) * (i < 220 ? i / 220 : 1);
    }
  }
  return buf;
}

/**
 * Angeschlagener Klangkörper: jeder Teilton klingt einzeln ab (hohe schneller) – wirkt natürlich statt „Piepton“.
 * glideFrom: Startfrequenz-Faktor (z. B. 0.6 → Ton „tropft“ nach oben auf f).
 */
export function strike(b: Bus, t: number, o: {
  f: number; dur: number; gain: number; partials?: PartialSpec[]; attack?: number; verb?: number; lp?: number;
  glideFrom?: number; glideTime?: number;
}) {
  const { c } = b;
  const attack = o.attack ?? 0.004;
  const sum = c.createGain(); sum.gain.value = 1;
  let node: AudioNode = sum;
  if (o.lp) { const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.lp; f.Q.value = 0.5; sum.connect(f); node = f; }
  node.connect(b.out);
  if (o.verb && b.verb) { const s = c.createGain(); s.gain.value = o.verb; node.connect(s).connect(b.verb); }
  const end = t + o.dur + 0.1;
  for (const [r, a, dm] of o.partials ?? BODY.pure) {
    const fr = o.f * r; if (fr > c.sampleRate * 0.45) continue;
    const osc = c.createOscillator(); osc.type = "sine";
    if (o.glideFrom) { osc.frequency.setValueAtTime(fr * o.glideFrom, t); osc.frequency.exponentialRampToValueAtTime(fr, t + (o.glideTime ?? 0.04)); }
    else osc.frequency.setValueAtTime(fr, t);
    const g = c.createGain();
    const pk = Math.max(0.0001, o.gain * a);
    const d = Math.max(0.03, o.dur * dm);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(pk, t + attack);
    g.gain.setTargetAtTime(0, t + attack, d / 4.2);
    osc.connect(g).connect(sum);
    osc.start(t); osc.stop(end);
  }
}

/** Gefiltertes Rauschen mit weicher Hüllkurve (Hauch, Luft, Klick). */
export function breath(b: Bus, t: number, o: { dur: number; gain: number; from: number; to?: number; q?: number; type?: BiquadFilterType; attack?: number; verb?: number }) {
  const { c } = b;
  const len = Math.ceil(c.sampleRate * (o.dur + 0.05));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = o.type ?? "bandpass"; f.Q.value = o.q ?? 0.9;
  f.frequency.setValueAtTime(o.from, t);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  const g = c.createGain();
  const atk = o.attack ?? Math.min(0.02, o.dur / 3);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(o.gain, t + atk);
  g.gain.setTargetAtTime(0, t + atk, Math.max(0.005, (o.dur - atk) / 4));
  src.connect(f).connect(g).connect(b.out);
  if (o.verb && b.verb) { const s = c.createGain(); s.gain.value = o.verb; g.connect(s).connect(b.verb); }
  src.start(t); src.stop(t + o.dur + 0.05);
}

/** Eigenständiger, sanfter Ausgabebus (Kompressor + leichter Raum) für Töne außerhalb von design/sounds.ts. */
let own: Bus | null = null;
export function ownBus(): Bus | null {
  if (typeof window === "undefined") return null;
  const AC: typeof AudioContext | undefined = (window as any).AudioContext ?? (window as any).webkitAudioContext;
  if (!AC) return null;
  if (!own) {
    const c = new AC({ latencyHint: "interactive" });
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.002; comp.release.value = 0.15;
    const out = c.createGain();
    const tone = c.createBiquadFilter(); tone.type = "lowpass"; tone.frequency.value = 9500; tone.Q.value = 0.4;
    out.connect(tone).connect(comp).connect(c.destination);
    const conv = c.createConvolver(); conv.buffer = impulse(c, 1.1, 3.4);
    const verb = c.createGain(); verb.gain.value = 0.22;
    verb.connect(conv).connect(out);
    own = { c, out, verb };
  }
  if (own.c.state === "suspended") own.c.resume().catch(() => {});
  return own;
}
