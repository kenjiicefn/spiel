#!/usr/bin/env node
// Nexus-Soundboard-Generator: erzeugt alle mitgelieferten Soundboard-Sounds rein synthetisch
// (keine Aufnahmen, keine Samples, keine fremden Melodien) und komprimiert sie mit ffmpeg zu MP3.
//
//   node apps/web/scripts/gen-sounds.mjs            → schreibt apps/web/public/soundboard/*.mp3
//                                                     und apps/web/src/sound/soundboardCatalog.ts
//   node apps/web/scripts/gen-sounds.mjs --check    → nur Pegel/Länge prüfen, nichts schreiben
//
// Alles deterministisch (fester Zufalls-Seed), daher identische Dateien bei jedem Lauf.
// Pegel: Spitze auf −3 dBFS normalisiert, laute Dauertöne zusätzlich auf max. −10 dBFS RMS (300 ms) begrenzt,
// Fade-in/-out gegen Knacksen, DC-Filter, Stille am Ende abgeschnitten.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HERE, "..");
const OUT_DIR = path.join(WEB, "public", "soundboard");
const CATALOG = path.join(WEB, "src", "sound", "soundboardCatalog.ts");
const CHECK_ONLY = process.argv.includes("--check");

const SR = 44100;
const TAU = Math.PI * 2;
const N = (s) => Math.max(0, Math.round(s * SR));

// ------------------------------------------------------------------ Grundbausteine
let seed = 0x5eed;
const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const rr = (a, b) => a + (b - a) * rand();
const white = () => rand() * 2 - 1;
function pinkGen() {
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  return () => {
    const w = white();
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    const p = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926; return p * 0.11;
  };
}
function brownGen() { let l = 0; return () => { l = (l + 0.02 * white()) / 1.02; return l * 3.5; }; }

const buf = (sec) => new Float32Array(N(sec));
/** src in dst mischen (ab Sekunde at, mit Faktor g). dst wächst bei Bedarf. */
function mix(dst, src, at = 0, g = 1) {
  const o = N(at);
  if (o + src.length > dst.length) { const n = new Float32Array(o + src.length); n.set(dst); dst = n; }
  for (let i = 0; i < src.length; i++) dst[o + i] += src[i] * g;
  return dst;
}
const sum = (len, ...parts) => { let d = buf(len); for (const [s, at = 0, g = 1] of parts) d = mix(d, s, at, g); return d; };
/** Hüllkurve anwenden; die letzten 4 ms werden immer ausgeblendet (kein Knacksen am Pufferende). */
function apply(x, fn) {
  const fo = Math.min(N(0.004), x.length >> 2);
  for (let i = 0; i < x.length; i++) x[i] *= fn(i / SR) * (i >= x.length - fo ? (x.length - 1 - i) / fo : 1);
  return x;
}
const gain = (x, g) => apply(x, () => g);

function polyblep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}
/** Bandbegrenzter Oszillator; f = Zahl oder Funktion der Zeit. */
function osc(sec, f, type = "sine", { duty = 0.5, phase = 0 } = {}) {
  const out = buf(sec); let ph = phase;
  for (let i = 0; i < out.length; i++) {
    const fr = typeof f === "function" ? f(i / SR) : f; const dt = Math.min(0.49, Math.max(0, fr / SR)); let v;
    if (type === "sine") v = Math.sin(TAU * ph);
    else if (type === "tri") v = 2 * Math.abs(2 * ph - 1) - 1;
    else if (type === "saw") v = 2 * ph - 1 - polyblep(ph, dt);
    else { v = (ph < duty ? 1 : -1) + polyblep(ph, dt) - polyblep((ph + 1 - duty) % 1, dt); }
    out[i] = v; ph += dt; ph -= Math.floor(ph);
  }
  return out;
}
const noise = (sec, gen = white) => { const o = buf(sec); for (let i = 0; i < o.length; i++) o[i] = gen(); return o; };

// Hüllkurven
const ar = (a, tau) => (t) => (t < a ? t / a : Math.exp(-(t - a) / tau));
const adsr = (a, d, s, r, len) => (t) => {
  if (t < a) return t / a;
  if (t < a + d) return 1 - (1 - s) * ((t - a) / d);
  if (t < len - r) return s;
  return Math.max(0, s * (1 - (t - (len - r)) / r));
};
const bellCurve = (center, width) => (t) => Math.exp(-(((t - center) / width) ** 2));

/** RBJ-Biquad, Frequenz konstant oder Funktion der Zeit. */
function biquad(x, type, f, q = 0.707, gainDb = 0) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  const upd = (fr) => {
    fr = Math.min(Math.max(fr, 12), SR * 0.45);
    const w = TAU * fr / SR, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * q);
    let B0, B1, B2, A0, A1, A2;
    if (type === "lp") { B0 = (1 - cs) / 2; B1 = 1 - cs; B2 = B0; A0 = 1 + al; A1 = -2 * cs; A2 = 1 - al; }
    else if (type === "hp") { B0 = (1 + cs) / 2; B1 = -(1 + cs); B2 = B0; A0 = 1 + al; A1 = -2 * cs; A2 = 1 - al; }
    else if (type === "bp") { B0 = al; B1 = 0; B2 = -al; A0 = 1 + al; A1 = -2 * cs; A2 = 1 - al; }
    else { const A = 10 ** (gainDb / 40); B0 = 1 + al * A; B1 = -2 * cs; B2 = 1 - al * A; A0 = 1 + al / A; A1 = -2 * cs; A2 = 1 - al / A; }
    b0 = B0 / A0; b1 = B1 / A0; b2 = B2 / A0; a1 = A1 / A0; a2 = A2 / A0;
  };
  const dyn = typeof f === "function"; if (!dyn) upd(f);
  for (let i = 0; i < x.length; i++) {
    if (dyn && (i & 15) === 0) upd(f(i / SR));
    const xi = x[i], yi = b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = xi; y2 = y1; y1 = yi; y[i] = yi;
  }
  return y;
}
const lp = (x, f, q) => biquad(x, "lp", f, q);
const hp = (x, f, q) => biquad(x, "hp", f, q);
const bp = (x, f, q) => biquad(x, "bp", f, q);
const peak = (x, f, q, db) => biquad(x, "peak", f, q, db);
const sat = (x, drive) => { const n = Math.tanh(drive); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * drive) / n; return x; };

/** Freeverb (mono): Raum, Dämpfung, Hallanteil, Nachhall-Länge. */
function reverb(x, { room = 0.78, damp = 0.35, wet = 0.25, dry = 1, tail = 1.0, pre = 0.008 } = {}) {
  const len = x.length + N(tail), out = new Float32Array(len), preN = N(pre);
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((d) => ({ b: new Float32Array(d), i: 0, f: 0 }));
  const aps = [556, 441, 341, 225].map((d) => ({ b: new Float32Array(d), i: 0 }));
  for (let n = 0; n < len; n++) {
    const k = n - preN; const inp = (k >= 0 && k < x.length ? x[k] : 0) * 0.015; let s = 0;
    for (const c of combs) { const o = c.b[c.i]; c.f = o * (1 - damp) + c.f * damp; c.b[c.i] = inp + c.f * room; c.i = (c.i + 1) % c.b.length; s += o; }
    for (const a of aps) { const o = a.b[a.i]; const v = o - s; a.b[a.i] = s + o * 0.5; a.i = (a.i + 1) % a.b.length; s = v; }
    out[n] = (n < x.length ? x[n] * dry : 0) + s * wet * 3;
  }
  return out;
}
/** Echo mit Rückkopplung und Tiefpass im Feedback-Pfad. */
function echo(x, time, fb = 0.35, wet = 0.35, tail = 1, lpHz = 3500) {
  const d = N(time), out = new Float32Array(x.length + N(tail)), line = new Float32Array(d);
  let i = 0, z = 0; const k = Math.exp(-TAU * lpHz / SR);
  for (let n = 0; n < out.length; n++) {
    const inp = n < x.length ? x[n] : 0, o = line[i];
    z = o * (1 - k) + z * k; line[i] = inp + z * fb; i = (i + 1) % d;
    out[n] = inp + o * wet;
  }
  return out;
}

// Noten
const NOTE = (name) => {
  const m = name.match(/^([A-G])(#|b)?(-?\d)$/); const idx = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return 440 * 2 ** ((idx + (Number(m[3]) - 4) * 12) / 12);
};

// ------------------------------------------------------------------ Instrumente
/** Additive Glocke: Teiltöne [Verhältnis, Pegel, Abklingfaktor]. */
function bell(f, dur, partials = [[1, 1, 1], [2.76, 0.45, 0.55], [5.4, 0.22, 0.32], [8.93, 0.1, 0.2]], attack = 0.0015) {
  const out = buf(dur);
  for (const [r, a, dm] of partials) {
    const fr = f * r; if (fr > SR * 0.45) continue; const tau = dur * dm / 4.5; let ph = rand();
    for (let i = 0; i < out.length; i++) { const t = i / SR; out[i] += Math.sin(TAU * ph) * a * Math.exp(-t / tau) * Math.min(1, t / attack); ph += fr / SR; }
  }
  return apply(out, () => 1);
}
const GLOCK = [[1, 1, 1], [2.76, 0.35, 0.45], [5.4, 0.14, 0.25], [8.93, 0.06, 0.15]];
const MARIMBA = [[1, 1, 1], [3.99, 0.3, 0.3], [10.65, 0.06, 0.1]];
const SERVICE = [[1, 1, 1], [2.32, 0.55, 0.7], [4.25, 0.3, 0.45], [6.63, 0.15, 0.3], [9.38, 0.07, 0.2]];

function kick(f0 = 140, f1 = 45, dur = 0.45, click = 0.3) {
  const body = apply(osc(dur, (t) => f1 + (f0 - f1) * Math.exp(-t / 0.035)), ar(0.002, dur / 3.5));
  const c = apply(hp(noise(0.012), 1500), ar(0.0005, 0.003));
  return mix(body, c, 0, click);
}
function snare(dur = 0.25, tone = 0.5, bright = 1) {
  const t1 = apply(osc(dur, (t) => 190 * (1 + 0.25 * Math.exp(-t / 0.01))), ar(0.001, 0.045));
  const t2 = apply(osc(dur, 330), ar(0.001, 0.03));
  const n = apply(bp(hp(noise(dur), 1200), 4200 * bright, 0.6), ar(0.001, dur / 4));
  return sum(dur, [t1, 0, tone], [t2, 0, tone * 0.5], [n, 0, 1.2]);
}
function tom(f, dur = 0.45) {
  const body = apply(osc(dur, (t) => f * (1 + 0.6 * Math.exp(-t / 0.025))), ar(0.001, dur / 3.2));
  const n = apply(lp(noise(0.05), 3000), ar(0.0008, 0.012));
  return mix(body, n, 0, 0.35);
}
/** Metallisches Becken aus 6 inharmonischen Rechtecken (wie klassische Drum-Maschinen) + Rauschen. */
function cymbal(dur = 1.4, hpHz = 6500, tau = 0.35) {
  const fs_ = [205.3, 304.4, 369.6, 522.7, 540, 800].map((f) => f * 1.7);
  let m = buf(dur);
  for (const f of fs_) m = mix(m, osc(dur, f, "square"), 0, 1 / 6);
  m = mix(m, noise(dur), 0, 0.5);
  return apply(hp(bp(m, 9000, 0.4), hpHz, 0.8), ar(0.001, tau));
}
const hat = (dur = 0.08) => cymbal(dur, 8000, dur / 3);
function clap(gainV = 1, center = 1300) {
  const n = noise(0.09);
  apply(n, (t) => { const b = [0, 0.009, 0.018].reduce((a, o) => a + (t >= o ? Math.exp(-(t - o) / 0.0035) : 0), 0); return (t < 0.022 ? b : 0) + (t >= 0.022 ? Math.exp(-(t - 0.022) / 0.018) : 0); });
  return gain(bp(n, center, 1.1), gainV);
}
/** Blech: 3 leicht verstimmte Sägezähne durch sich öffnenden Tiefpass, sanftes Vibrato. */
function brass(f, dur, { bright = 2600, attack = 0.03, rel = 0.08, vib = 0.004 } = {}) {
  const fn = (t) => f * (1 + (t > 0.18 ? vib * Math.sin(TAU * 5.5 * t) * Math.min(1, (t - 0.18) * 4) : 0));
  let s = buf(dur);
  for (const d of [-0.0035, 0, 0.0035]) s = mix(s, osc(dur, (t) => fn(t) * (1 + d), "saw"), 0, 0.33);
  s = lp(s, (t) => 500 + bright * Math.min(1, t / 0.06) * (0.75 + 0.25 * Math.exp(-t / 0.15)), 0.9);
  return apply(s, adsr(attack, 0.12, 0.8, rel, dur));
}
/** Stimmartiger Klang: Puls (Säge) + Hauch durch Formantfilter. Formanten als [f, gain, Q] oder Funktion t→[[f,g,Q]…]. */
function vocal(dur, pitch, formants, amp, breath = 0.08) {
  const src = osc(dur, pitch, "saw"); const br = noise(dur);
  for (let i = 0; i < src.length; i++) src[i] = src[i] * 0.8 + br[i] * breath;
  let out = buf(dur);
  const fset = typeof formants === "function" ? formants : () => formants;
  for (let k = 0; k < 3; k++) {
    const y = bp(src, (t) => fset(t)[k][0], fset(0)[k][2]);
    out = mix(out, apply(y, (t) => fset(t)[k][1]));
  }
  return apply(out, amp);
}
const VOW = { a: [[800, 1, 9], [1200, 0.55, 12], [2600, 0.22, 14]], o: [[480, 1, 8], [850, 0.5, 10], [2600, 0.12, 14]], u: [[330, 1, 7], [760, 0.35, 10], [2400, 0.08, 14]], uh: [[560, 1, 8], [1050, 0.45, 10], [2500, 0.12, 14]] };
const morph = (A, B, x) => A.map((p, k) => [p[0] + (B[k][0] - p[0]) * x, p[1] + (B[k][1] - p[1]) * x, p[2]]);
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

// ------------------------------------------------------------------ Rezepte
const R = {};

// ===== Reaktionen
R.airhorn = () => {
  const blast = (len) => {
    const f = (t) => 415 * (0.93 + 0.07 * (1 - Math.exp(-t / 0.035)));
    let s = buf(len);
    for (const [r, d, g] of [[1, 0, 0.5], [1, 0.006, 0.4], [1.26, 0, 0.35], [1.26, -0.005, 0.3], [2, 0.003, 0.15]]) s = mix(s, osc(len, (t) => f(t) * r * (1 + d), "saw"), 0, g);
    s = peak(peak(s, 1150, 1.4, 9), 2450, 2, 6); s = lp(s, 5200, 0.7); sat(s, 2.2);
    return apply(s, adsr(0.012, 0.05, 0.85, 0.05, len));
  };
  let x = sum(1.4, [blast(0.17), 0], [blast(0.17), 0.22], [blast(0.75), 0.44]);
  return reverb(x, { room: 0.6, wet: 0.1, tail: 0.5 });
};
R.applaus = () => {
  const len = 3.2; let x = buf(len);
  const dens = (t) => Math.min(1, t / 0.35) * (t < 2.0 ? 1 : Math.exp(-(t - 2.0) / 0.4));
  for (let t = 0; t < 2.9; t += 0.0035) if (rand() < dens(t) * 0.55) x = mix(x, clap(rr(0.25, 1), rr(800, 2300)), t + rr(0, 0.003));
  x = hp(x, 300, 0.7);
  return reverb(x, { room: 0.72, wet: 0.28, tail: 0.6 });
};
R.tada = () => {
  let x = buf(2);
  x = mix(x, brass(NOTE("G4"), 0.12, { bright: 2200 }), 0, 0.7);
  for (const n of ["C5", "E5", "G5", "C6"]) x = mix(x, brass(NOTE(n), 1.3, { bright: 3200, attack: 0.02, rel: 0.4 }), 0.13, 0.32);
  x = mix(x, brass(NOTE("C4"), 1.3, { bright: 1500, attack: 0.02, rel: 0.4 }), 0.13, 0.3);
  x = mix(x, cymbal(1.6, 5000, 0.5), 0.13, 0.25);
  return reverb(x, { room: 0.8, wet: 0.22, tail: 0.8 });
};
R.fail = () => {
  const notes = [["Bb3", 0.36], ["A3", 0.36], ["Ab3", 0.36], ["G3", 1.25]];
  let x = buf(2.6), at = 0;
  for (const [n, d] of notes) {
    const last = d > 1, f0 = NOTE(n);
    const f = (t) => f0 * (1 + (last ? 0.018 * Math.sin(TAU * 5 * t) * Math.min(1, t / 0.3) : 0)) * (last ? 1 - 0.03 * Math.max(0, t - 0.9) : 1);
    let s = mix(osc(d, f, "saw"), osc(d, (t) => f(t) * 1.003, "saw"), 0, 0.6);
    // „Wah“: Dämpfer öffnet und schließt
    const wah = last ? (t) => 380 + 1100 * (0.5 - 0.5 * Math.cos(TAU * 2.2 * t)) * Math.exp(-t / 1.4) : (t) => 380 + 1200 * Math.sin(Math.PI * Math.min(1, t / d)) ** 1.5;
    s = lp(peak(s, 950, 1.5, 7), wah, 2.2); sat(s, 1.4);
    x = mix(x, apply(s, adsr(0.025, 0.08, 0.85, last ? 0.35 : 0.06, d)), at);
    at += d + 0.03;
  }
  return reverb(x, { room: 0.7, wet: 0.15, tail: 0.4 });
};
R.rimshot = () => {
  let x = buf(1.6);
  x = mix(x, tom(230, 0.25), 0, 0.8); x = mix(x, snare(0.18, 0.4), 0, 0.5);
  x = mix(x, tom(150, 0.35), 0.17, 0.9); x = mix(x, kick(120, 48, 0.35), 0.17, 0.6);
  x = mix(x, cymbal(1.2, 6000, 0.32), 0.42, 0.75); x = mix(x, kick(110, 45, 0.3), 0.42, 0.5); x = mix(x, snare(0.2, 0.3), 0.42, 0.45);
  return reverb(x, { room: 0.6, wet: 0.12, tail: 0.3 });
};
R.grillen = () => {
  const len = 3.4; let x = buf(len);
  const chirp = (f) => { const p = buf(0.14); let c = buf(0.14); for (let k = 0; k < 3; k++) { const s = apply(mix(osc(0.02, f), osc(0.02, f * 2), 0, 0.12), (t) => Math.sin(Math.PI * t / 0.02) ** 2); c = mix(c, s, k * 0.034); } return mix(p, c); };
  for (let t = 0.1; t < len - 0.3; t += 0.42 + rr(-0.02, 0.02)) x = mix(x, chirp(4650 + rr(-40, 40)), t, 0.9);
  for (let t = 0.32; t < len - 0.3; t += 0.57 + rr(-0.03, 0.03)) x = mix(x, chirp(4280 + rr(-40, 40)), t, 0.45);
  x = mix(x, lp(noise(len, pinkGen()), 700), 0, 0.05);
  apply(x, (t) => Math.min(1, t / 0.25, (len - t) / 0.4));
  return reverb(x, { room: 0.85, damp: 0.6, wet: 0.2, tail: 0.6 });
};
R.lachen = () => {
  let x = buf(1.5);
  for (let k = 0; k < 6; k++) {
    const p0 = 270 - k * 13, d = 0.13 - k * 0.004;
    const syl = vocal(d + 0.03, (t) => p0 * (1 - 0.12 * t / d), VOW.a, (t) => (t < 0.015 ? 0 : Math.min(1, (t - 0.015) / 0.02)) * Math.exp(-Math.max(0, t - 0.06) / 0.04), 0.05);
    const h = apply(bp(noise(0.03), 1500, 0.8), (t) => Math.sin(Math.PI * t / 0.03));
    x = mix(x, h, k * 0.165, 0.35); x = mix(x, syl, k * 0.165);
  }
  return reverb(x, { room: 0.6, wet: 0.12, tail: 0.35 });
};
R.bruh = () => {
  const d = 0.8;
  const v = vocal(d, (t) => 98 - 16 * t, (t) => morph(VOW.u, VOW.uh, smooth((t - 0.12) / 0.15)), (t) => {
    const a = Math.min(1, t / 0.02) * (t > d - 0.25 ? Math.max(0, (d - t) / 0.25) : 1);
    const r = t > 0.04 && t < 0.17 ? 0.6 + 0.4 * Math.sin(TAU * 27 * t) : 1; return a * r;
  }, 0.03);
  const b = apply(lp(noise(0.03), 400), ar(0.002, 0.008));
  const sub = apply(osc(d, (t) => (98 - 16 * t) / 2), adsr(0.03, 0.1, 0.6, 0.25, d));
  return reverb(sum(d, [b, 0, 0.6], [v, 0.01], [sub, 0.01, 0.25]), { room: 0.5, wet: 0.08, tail: 0.25 });
};
R.wow = () => {
  const d = 1.05;
  const v = vocal(d, (t) => 175 + 60 * Math.sin(Math.PI * Math.min(1, t / 0.75)) - 25 * Math.max(0, t - 0.75), (t) => {
    if (t < 0.12) return morph(VOW.u, VOW.a, smooth(t / 0.12));
    if (t < 0.7) return VOW.a;
    return morph(VOW.a, VOW.u, smooth((t - 0.7) / 0.25));
  }, adsr(0.05, 0.1, 0.9, 0.2, d), 0.05);
  return reverb(v, { room: 0.65, wet: 0.14, tail: 0.4 });
};
R.boing = () => {
  const d = 0.9;
  const f = (t) => 165 * (1 + 0.55 * (1 - Math.exp(-t / 0.22))) + 55 * Math.exp(-t / 0.28) * Math.sin(TAU * 13 * t);
  let s = mix(osc(d, f), osc(d, (t) => f(t) * 2), 0, 0.3);
  s = mix(s, osc(d, (t) => f(t) * 3, "tri"), 0, 0.08);
  apply(s, ar(0.003, 0.3));
  const pluck = apply(bp(noise(0.02), 1800, 2), ar(0.0005, 0.004));
  return reverb(mix(s, pluck, 0, 0.3), { room: 0.5, wet: 0.08, tail: 0.25 });
};

// ===== Musik
R.trommelwirbel = () => {
  let x = buf(3.7);
  const end = 2.2;
  for (let t = 0, k = 0; t < end; t += 1 / 30, k++) {
    const v = 0.22 + 0.78 * (t / end) ** 1.6;
    x = mix(x, snare(0.09, 0.25, 0.9 + 0.2 * (k % 2)), t + rr(-0.003, 0.003), v * (k % 2 ? 0.85 : 1));
  }
  x = mix(x, cymbal(1.5, 4500, 0.45), end, 0.9); x = mix(x, kick(130, 45, 0.5), end, 0.9); x = mix(x, snare(0.25, 0.5), end, 0.6);
  return reverb(x, { room: 0.7, wet: 0.14, tail: 0.3 });
};
R.trommelfill = () => {
  let x = buf(2.2); const s = 0.105;
  const seq = [["sn", 1], ["sn", 0.8], ["t", 260], ["t", 260], ["t", 190], ["t", 190], ["t", 135], ["t", 135]];
  seq.forEach(([k, v], i) => { x = k === "sn" ? mix(x, snare(0.2), i * s, v) : mix(x, tom(v, 0.4), i * s, 0.9 - (i % 2) * 0.15); });
  x = mix(x, kick(140, 45, 0.5), 8 * s, 1); x = mix(x, cymbal(1.3, 4500, 0.42), 8 * s, 0.8);
  return reverb(x, { room: 0.65, wet: 0.12, tail: 0.3 });
};
R.glockenspiel = () => {
  let x = buf(2.2);
  ["C6", "D6", "E6", "G6", "A6", "C7"].forEach((n, i) => { x = mix(x, bell(NOTE(n), 1.4, GLOCK), i * 0.075, 0.55); });
  for (const n of ["E6", "G6", "C7"]) x = mix(x, bell(NOTE(n), 1.6, GLOCK), 0.5, 0.3);
  return reverb(x, { room: 0.82, wet: 0.25, tail: 0.6 });
};
R.gong = () => {
  const d = 3.7; let x = buf(d);
  const f0 = 92;
  const parts = [[1, 1, 3.2, 0], [1.47, 0.6, 2.6, 0.1], [1.98, 0.55, 2.4, 0.2], [2.43, 0.45, 2.0, 0.3], [2.88, 0.35, 1.8, 0.4], [3.53, 0.3, 1.5, 0.5], [4.12, 0.22, 1.3, 0.55], [5.2, 0.16, 1.0, 0.6], [6.31, 0.12, 0.8, 0.65], [7.44, 0.08, 0.6, 0.7]];
  for (const [r, a, tau, bloom] of parts) for (const [det, dg] of [[0, 1], [0.21, 0.55]]) {
    const fr = f0 * r + det;
    const s = apply(osc(d, (t) => fr * (1 - 0.006 * Math.min(1, t / 1.5))), (t) => (bloom ? (1 - Math.exp(-t / (bloom * 0.6))) : Math.min(1, t / 0.004)) * Math.exp(-t / tau));
    x = mix(x, s, 0, a * 0.5 * dg);
  }
  x = mix(x, apply(lp(noise(0.12, brownGen()), 900), ar(0.002, 0.04)), 0, 0.8);
  apply(x, (t) => Math.min(1, (d - t) / 0.6));
  return reverb(x, { room: 0.86, wet: 0.25, tail: 0.3 });
};
R.fanfare = () => {
  // eigene Melodie: G4 · C5 · E5 · G5 – E5 · G5 (gehalten) über C-Dur
  const mel = [["G4", 0, 0.13], ["C5", 0.14, 0.13], ["E5", 0.28, 0.13], ["G5", 0.42, 0.3], ["E5", 0.74, 0.13], ["G5", 0.88, 1.0]];
  let x = buf(2.4);
  for (const [n, at, d] of mel) x = mix(x, brass(NOTE(n), d, { bright: 3000, attack: 0.015, rel: d > 0.5 ? 0.35 : 0.04 }), at, 0.5);
  for (const n of ["C4", "E4", "G4"]) x = mix(x, brass(NOTE(n), 1.0, { bright: 1600, attack: 0.03, rel: 0.35 }), 0.88, 0.22);
  for (const at of [0.42, 0.88]) x = mix(x, tom(95, 0.7), at, 0.6);
  x = mix(x, cymbal(1.3, 5000, 0.45), 0.88, 0.25);
  return reverb(x, { room: 0.8, wet: 0.2, tail: 0.6 });
};
R.synthstab = () => {
  const d = 0.55; let x = buf(d);
  for (const n of ["C4", "Eb4", "G4", "Bb4", "D5"]) for (const det of [-0.008, -0.003, 0, 0.003, 0.008]) x = mix(x, osc(d, NOTE(n) * (1 + det), "saw", { phase: rand() }), 0, 0.06);
  x = mix(x, osc(d, NOTE("C3"), "saw"), 0, 0.2);
  x = lp(x, (t) => 500 + 6000 * Math.exp(-t / 0.08), 1.2);
  apply(x, adsr(0.004, 0.15, 0.5, 0.2, d));
  return reverb(echo(x, 0.19, 0.35, 0.35, 0.8), { room: 0.75, wet: 0.18, tail: 0.4 });
};
R.bassdrop = () => {
  let x = buf(2.9);
  const rise = 1.0;
  const nz = apply(hp(noise(rise, pinkGen()), (t) => 300 + 5000 * (t / rise) ** 2, 1.2), (t) => (t / rise) ** 1.6);
  const tn = apply(osc(rise, (t) => 180 * 2 ** (2 * t / rise), "saw"), (t) => 0.35 * (t / rise) ** 2);
  x = mix(x, nz, 0, 0.6); x = mix(x, lp(tn, 2500), 0, 0.5);
  const at = rise + 0.07, dd = 1.6;
  let sub = osc(dd, (t) => 42 + 70 * Math.exp(-t / 0.09));
  sub = mix(sub, osc(dd, (t) => 2 * (42 + 70 * Math.exp(-t / 0.09)), "tri"), 0, 0.25);
  sat(sub, 2.5); apply(sub, (t) => Math.min(1, t / 0.004) * Math.exp(-t / 0.7));
  x = mix(x, sub, at, 0.9); x = mix(x, kick(150, 45, 0.5), at, 0.6);
  x = mix(x, apply(lp(noise(0.8, brownGen()), 600), ar(0.002, 0.2)), at, 0.5);
  return reverb(x, { room: 0.7, wet: 0.1, tail: 0.2 });
};
R.spannung = () => {
  const d = 3.5, hit = 3.0; let x = buf(d);
  const swell = (t) => (t < hit ? (t / hit) ** 2.2 : 0);
  let drone = mix(osc(d, 55, "saw"), osc(d, 55.3, "saw"), 0, 1);
  x = mix(x, apply(lp(drone, 260), (t) => 0.25 + 0.6 * swell(t) * (t < hit ? 1 : 0)), 0, 0.5);
  let cl = buf(d);
  for (const f of [220, 233.1, 311.1, 329.6]) for (const det of [-0.004, 0.004]) cl = mix(cl, osc(d, f * (1 + det), "saw", { phase: rand() }), 0, 0.12);
  cl = lp(cl, (t) => 400 + 2400 * swell(t), 0.8);
  apply(cl, (t) => swell(t) * (0.7 + 0.3 * Math.sin(TAU * 7 * t)));
  x = mix(x, cl);
  // Schlag am Ende
  const b = apply(osc(0.5, (t) => 38 + 40 * Math.exp(-t / 0.06)), ar(0.003, 0.18));
  x = mix(x, sat(b, 1.8), hit, 1.2); x = mix(x, apply(lp(noise(0.5, brownGen()), 900), ar(0.002, 0.12)), hit, 0.6);
  apply(x, (t) => Math.min(1, t / 0.2));
  return reverb(x, { room: 0.84, wet: 0.2, tail: 0.3 });
};

// ===== Effekte
R.whoosh = () => {
  const d = 0.85;
  let s = bp(noise(d, pinkGen()), (t) => 350 * 2 ** (3.3 * Math.sin(Math.PI * Math.min(1, t / d) ** 0.8)), 1.3);
  s = mix(s, bp(noise(d), (t) => 1200 + 3000 * Math.sin(Math.PI * t / d), 2), 0, 0.15);
  apply(s, (t) => Math.sin(Math.PI * Math.min(1, t / d) ** 0.7) ** 2);
  return reverb(s, { room: 0.6, wet: 0.12, tail: 0.3 });
};
R.laser = () => {
  const shot = () => {
    const d = 0.22;
    const f = (t) => 180 + 2200 * Math.exp(-t / 0.045);
    let ph = 0, mp = 0; const out = buf(d);
    for (let i = 0; i < out.length; i++) { const t = i / SR, fr = f(t); mp += fr * 0.5 / SR; const idx = 2.2 * Math.exp(-t / 0.1); out[i] = Math.sin(TAU * ph + idx * Math.sin(TAU * mp)); ph += fr / SR; }
    return apply(lp(out, 6000), ar(0.002, 0.07));
  };
  const x = sum(0.6, [shot(), 0], [shot(), 0.2, 0.8]);
  return reverb(echo(x, 0.11, 0.25, 0.25, 0.3), { room: 0.55, wet: 0.1, tail: 0.3 });
};
R.explosion = () => {
  const d = 2.6; let x = buf(d);
  const body = mix(noise(d, brownGen()), noise(d), 0, 0.25);
  x = mix(x, apply(lp(body, (t) => 120 + 3800 * Math.exp(-t / 0.25), 0.9), (t) => Math.min(1, t / 0.006) * Math.exp(-t / 0.55)), 0, 1);
  const thump = apply(osc(0.8, (t) => 30 + 45 * Math.exp(-t / 0.08)), ar(0.003, 0.25));
  x = mix(x, sat(thump, 2), 0, 0.9);
  for (let t = 0.05; t < 1.3; t += rr(0.01, 0.06) * (1 + t * 2)) x = mix(x, apply(bp(noise(0.012), rr(1500, 5000), 2), ar(0.0005, 0.003)), t, 0.4 * Math.exp(-t / 0.5));
  sat(x, 1.3);
  apply(x, (t) => Math.min(1, (d - t) / 0.4));
  return reverb(x, { room: 0.86, damp: 0.5, wet: 0.2, tail: 0.3 });
};
R.herzschlag = () => {
  let x = buf(2.6);
  const thump = (f0, f1, tau) => { const s = apply(osc(0.25, (t) => f1 + (f0 - f1) * Math.exp(-t / 0.03)), ar(0.006, tau)); return mix(lp(s, 300), apply(lp(noise(0.05), 200), ar(0.003, 0.015)), 0, 0.3); };
  for (const at of [0.02, 0.86, 1.7]) { x = mix(x, thump(80, 46, 0.07), at, 1); x = mix(x, thump(95, 52, 0.055), at + 0.24, 0.75); }
  return reverb(x, { room: 0.5, wet: 0.06, tail: 0.2 });
};
R.uhrtick = () => {
  let x = buf(2.1);
  const tk = (f) => mix(apply(bp(noise(0.03), f, 7), ar(0.0004, 0.004)), apply(osc(0.04, f * 0.9), ar(0.0005, 0.008)), 0, 0.25);
  [0, 0.5, 1.0, 1.5].forEach((at, i) => { x = mix(x, tk(i % 2 ? 2300 : 3300), at + 0.02, 1); x = mix(x, tk(i % 2 ? 900 : 1100), at + 0.026, 0.3); });
  return reverb(x, { room: 0.55, wet: 0.14, tail: 0.3 });
};
R.sirene = () => {
  const d = 2.8, hi = 585, lo = 440, per = 0.45;
  const f = (t) => { const k = Math.floor(t / per), ph = t - k * per; const a = k % 2 ? lo : hi, b = k % 2 ? hi : lo; return ph < 0.025 ? b + (a - b) * (ph / 0.025) : a; };
  let s = mix(osc(d, f, "saw"), osc(d, f), 0, 0.6);
  s = mix(s, osc(d, (t) => f(t) * 1.5, "tri"), 0, 0.2);
  s = lp(peak(s, 1400, 1.2, 4), 2800, 0.7);
  apply(s, (t) => Math.min(1, t / 0.03, (d - t) / 0.12));
  return reverb(s, { room: 0.75, wet: 0.18, tail: 0.5 });
};
R.wind = () => {
  const d = 3.6;
  const gust = (t) => 0.55 + 0.25 * Math.sin(TAU * 0.31 * t + 0.4) + 0.15 * Math.sin(TAU * 0.73 * t + 1.1) + 0.08 * Math.sin(TAU * 1.37 * t + 2);
  let s = bp(noise(d, pinkGen()), (t) => 380 + 520 * gust(t), 0.9);
  s = mix(s, bp(noise(d), (t) => 1300 + 1500 * gust(t), 3), 0, 0.12);
  apply(s, (t) => gust(t) * Math.min(1, t / 0.6, (d - t) / 0.8));
  return reverb(s, { room: 0.8, wet: 0.15, tail: 0.4 });
};
R.klopfen = () => {
  let x = buf(1.2);
  const knock = () => {
    const ex = apply(noise(0.006), (t) => 1 - t / 0.006);
    let k = buf(0.25);
    for (const [f, q, g] of [[165, 9, 1.4], [420, 10, 0.8], [880, 6, 0.35]]) k = mix(k, bp(mix(buf(0.25), ex), f, q), 0, g * 6);
    k = mix(k, apply(osc(0.12, 110), ar(0.001, 0.025)), 0, 0.5);
    return lp(k, 3000);
  };
  [0, 0.19, 0.38].forEach((at, i) => { x = mix(x, knock(), at, i === 2 ? 1 : 0.85); });
  return reverb(x, { room: 0.55, damp: 0.6, wet: 0.1, tail: 0.3 });
};
R.popcorn = () => {
  const d = 2.6; let x = buf(d);
  const pop = () => { const f = rr(700, 1500); const s = apply(osc(0.03, (t) => f * (1 + 0.6 * Math.exp(-t / 0.004))), ar(0.0006, 0.006)); return mix(s, apply(bp(noise(0.01), rr(2000, 4500), 1.5), ar(0.0004, 0.002)), 0, 0.8); };
  const dens = (t) => Math.sin(Math.PI * Math.min(1, t / 2.3)) ** 1.3;
  for (let t = 0.05; t < 2.35; t += 0.01) if (rand() < dens(t) * 0.11) x = mix(x, pop(), t, rr(0.4, 1));
  x = mix(x, apply(hp(noise(d), 5000), (t) => Math.min(1, t / 0.3, (d - t) / 0.4)), 0, 0.02);
  return reverb(x, { room: 0.55, wet: 0.1, tail: 0.3 });
};
R.vinylscratch = () => {
  // Quelle: synthetischer „Aah“-Akkord, per Plattenteller-Bewegung vor- und zurückgelesen
  const src = mix(vocal(2, 185, VOW.a, () => 1, 0.1), brass(NOTE("A3"), 2, { bright: 2000 }), 0, 0.3);
  const d = 1.25, out = buf(d);
  const moves = [[0, 0.14, 2.2], [0.14, 0.14, -2.0], [0.3, 0.1, 2.6], [0.4, 0.1, -2.6], [0.55, 0.22, 1.6], [0.77, 0.2, -1.8], [0.98, 0.25, 2.4]];
  let pos = 0.4 * SR;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR; let v = 0, gate = 0;
    for (const [s, l, sp] of moves) if (t >= s && t < s + l) { const u = (t - s) / l; v = sp * Math.sin(Math.PI * u); gate = Math.min(1, u / 0.06, (1 - u) / 0.06); }
    pos += v; pos = Math.min(Math.max(pos, 0), src.length - 2);
    const k = Math.floor(pos), fr = pos - k; out[i] = (src[k] * (1 - fr) + src[k + 1] * fr) * gate * Math.min(1, Math.abs(v) * 1.2);
  }
  let x = lp(hp(out, 150), 5000);
  x = mix(x, apply(hp(noise(d), 3000), () => 0.012), 0, 1);
  return reverb(x, { room: 0.5, wet: 0.06, tail: 0.2 });
};
R.zauber = () => {
  const d = 2.0; let x = buf(d);
  const scale = [0, 2, 4, 7, 9];
  for (let k = 0; k < 18; k++) {
    const st = scale[k % 5] + 12 * Math.floor(k / 5);
    x = mix(x, bell(1046.5 * 2 ** (st / 12), 0.7, [[1, 1, 1], [2, 0.18, 0.5], [3, 0.05, 0.3]]), k * 0.045 + rr(0, 0.012), 0.22 + 0.1 * rand());
  }
  x = mix(x, apply(hp(noise(d), 7000), bellCurve(0.55, 0.35)), 0, 0.06);
  return reverb(x, { room: 0.88, damp: 0.25, wet: 0.35, tail: 0.6 });
};

// ===== Retro (Chiptune, bandbegrenzt + Tiefpass gegen Schärfe)
const chip = (f, d, duty = 0.5, tau = 0.08) => apply(lp(osc(d, f, "square", { duty }), 7000), (t) => Math.min(1, t / 0.002) * (tau ? Math.exp(-t / tau) : 1));
R.jump8bit = () => {
  const d = 0.3;
  const s = apply(lp(osc(d, (t) => 250 * 3 ** Math.min(1, t / 0.17), "square", { duty: 0.25 }), 6500), (t) => Math.min(1, t / 0.003) * (t < 0.17 ? 1 : Math.exp(-(t - 0.17) / 0.04)));
  return echo(s, 0.07, 0.2, 0.18, 0.15);
};
R.muenze = () => {
  const x = sum(0.6, [chip(NOTE("D6"), 0.07, 0.5, 0), 0, 0.7], [chip(NOTE("A6"), 0.5, 0.5, 0.12), 0.07, 0.7]);
  apply(x, (t) => Math.min(1, (0.6 - t) / 0.05));
  return echo(x, 0.09, 0.2, 0.15, 0.2);
};
R.levelup = () => {
  let x = buf(1.3);
  ["C5", "E5", "G5", "C6", "E6", "G6", "C7"].forEach((n, i) => { x = mix(x, chip(NOTE(n), 0.12, 0.25, 0.05), i * 0.055, 0.5); x = mix(x, apply(osc(0.12, NOTE(n), "tri"), ar(0.002, 0.06)), i * 0.055, 0.3); });
  for (const n of ["C6", "E6", "G6"]) x = mix(x, chip(NOTE(n), 0.7, 0.5, 0.25), 0.4, 0.22);
  return echo(x, 0.11, 0.3, 0.25, 0.4);
};
R.powerup = () => {
  const d = 0.95;
  const steps = [0, 4, 7, 12, 2, 5, 9, 14, 4, 7, 11, 16, 5, 9, 12, 17, 7, 11, 14, 19];
  const f = (t) => 330 * 2 ** (steps[Math.min(steps.length - 1, Math.floor(t / 0.04))] / 12);
  let s = mix(lp(osc(d, f, "square", { duty: 0.5 }), 6000), osc(d, (t) => f(t) / 2, "tri"), 0, 0.5);
  apply(s, (t) => Math.min(1, t / 0.003, (d - t) / 0.15) * (0.8 + 0.2 * Math.sin(TAU * 18 * t)));
  return echo(s, 0.08, 0.2, 0.15, 0.2);
};
R.gameover = () => {
  let x = buf(1.8);
  [["G5", 0], ["E5", 0.18], ["C5", 0.36]].forEach(([n, at]) => { x = mix(x, chip(NOTE(n), 0.17, 0.5, 0.12), at, 0.5); });
  const d = 0.9; const f = (t) => NOTE("G4") * 2 ** (-7 / 12 * Math.min(1, t / 0.6)) * (1 + 0.015 * Math.sin(TAU * 7 * t));
  x = mix(x, apply(lp(osc(d, f, "square", { duty: 0.5 }), 5000), adsr(0.003, 0.1, 0.8, 0.3, d)), 0.56, 0.45);
  x = mix(x, apply(osc(d, (t) => f(t) / 2, "tri"), adsr(0.003, 0.1, 0.8, 0.3, d)), 0.56, 0.4);
  return echo(x, 0.12, 0.2, 0.15, 0.2);
};
R.retroboom = () => {
  // LFSR-Rauschen mit sinkender Abtastrate, typisch 8 Bit
  const d = 0.95, out = buf(d); let lfsr = 0x7fff, hold = 0, cnt = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, rate = 8000 * Math.exp(-t / 0.35) + 400;
    cnt += rate / SR; if (cnt >= 1) { cnt -= 1; const bit = (lfsr ^ (lfsr >> 1)) & 1; lfsr = (lfsr >> 1) | (bit << 14); hold = lfsr & 1 ? 1 : -1; }
    out[i] = hold * Math.min(1, t / 0.002) * Math.exp(-t / 0.3);
  }
  return lp(out, 6000);
};

// ===== Business
R.kasse = () => {
  let x = buf(1.6);
  x = mix(x, apply(bp(noise(0.05), 2800, 1.5), ar(0.001, 0.01)), 0, 0.7);
  x = mix(x, tom(120, 0.18), 0, 0.5);
  x = mix(x, apply(bp(noise(0.16), (t) => 1400 - 3000 * t, 2), (t) => Math.sin(Math.PI * t / 0.16)), 0.05, 0.25);
  x = mix(x, bell(2093, 1.2, SERVICE), 0.2, 0.45); x = mix(x, bell(2637, 1.2, SERVICE), 0.27, 0.4);
  for (let k = 0; k < 12; k++) x = mix(x, bell(rr(4200, 8200), rr(0.15, 0.35), [[1, 1, 1], [1.5, 0.3, 0.5]]), 0.24 + rr(0, 0.4), 0.06);
  return reverb(x, { room: 0.7, wet: 0.16, tail: 0.3 });
};
R.countdown = () => {
  let x = buf(2.5);
  const beep = (f, d) => apply(mix(osc(d, f), osc(d, f * 2, "tri"), 0, 0.08), adsr(0.006, 0.03, 0.8, 0.05, d));
  [0, 0.6, 1.2].forEach((at) => { x = mix(x, beep(880, 0.13), at, 0.6); });
  x = mix(x, beep(1760, 0.55), 1.8, 0.6);
  return reverb(x, { room: 0.55, wet: 0.1, tail: 0.2 });
};
R.ding = () => {
  const x = mix(bell(2350, 1.6, SERVICE), apply(hp(noise(0.01), 3000), ar(0.0005, 0.002)), 0, 0.3);
  return reverb(x, { room: 0.7, wet: 0.14, tail: 0.3 });
};
R.pling = () => {
  const d = 0.6;
  let s = apply(osc(d, (t) => 1568 * (1 - 0.06 * Math.exp(-t / 0.008))), ar(0.002, 0.14));
  s = mix(s, bell(3136, 0.5, [[1, 1, 1]]), 0, 0.12);
  return reverb(s, { room: 0.65, wet: 0.16, tail: 0.3 });
};
R.richtig = () => {
  let x = buf(1.2);
  x = mix(x, bell(NOTE("C6"), 0.9, MARIMBA), 0, 0.5); x = mix(x, bell(NOTE("C6") * 2, 0.6, GLOCK), 0, 0.18);
  x = mix(x, bell(NOTE("E6"), 1.0, MARIMBA), 0.11, 0.5); x = mix(x, bell(NOTE("G6"), 1.0, GLOCK), 0.11, 0.2);
  return reverb(x, { room: 0.7, wet: 0.16, tail: 0.3 });
};
R.fehler = () => {
  let x = buf(0.9);
  const buzz = (d) => { let s = mix(osc(d, 138, "saw"), osc(d, 146, "saw"), 0, 0.9); s = lp(peak(s, 700, 1, 5), 1900, 0.7); sat(s, 1.6); return apply(s, adsr(0.01, 0.05, 0.85, 0.04, d)); };
  x = mix(x, buzz(0.24), 0); x = mix(x, buzz(0.42), 0.32);
  return reverb(x, { room: 0.5, wet: 0.06, tail: 0.15 });
};
R.stempel = () => {
  let x = buf(0.7);
  x = mix(x, kick(110, 55, 0.25, 0.6), 0, 0.9);
  x = mix(x, apply(lp(noise(0.08, brownGen()), 1200), ar(0.001, 0.02)), 0, 0.7);
  x = mix(x, apply(bp(noise(0.12), 3500, 0.8), ar(0.002, 0.03)), 0.005, 0.25);
  x = mix(x, apply(bp(noise(0.25), (t) => 2500 + 2000 * t, 1), (t) => Math.sin(Math.PI * t / 0.25) * 0.5), 0.12, 0.1);
  return reverb(x, { room: 0.55, wet: 0.1, tail: 0.2 });
};
R.schreibmaschine = () => {
  let x = buf(2.5);
  const key = () => mix(apply(bp(noise(0.02), rr(2400, 4000), 3), ar(0.0004, 0.004)), apply(osc(0.04, rr(180, 240)), ar(0.001, 0.012)), 0, 0.6);
  let t = 0.02;
  for (let k = 0; k < 12; k++) { x = mix(x, key(), t, rr(0.6, 1)); t += rr(0.07, 0.15); }
  x = mix(x, bell(2600, 1.0, SERVICE), t + 0.05, 0.4);
  x = mix(x, apply(bp(noise(0.35), (u) => 900 + 1200 * u, 1.5), (u) => Math.sin(Math.PI * u / 0.35)), t + 0.12, 0.25);
  return reverb(x, { room: 0.55, wet: 0.1, tail: 0.2 });
};
R.kamera = () => {
  let x = buf(0.45);
  const clk = (f) => mix(apply(bp(noise(0.03), f, 2), ar(0.0004, 0.006)), apply(osc(0.03, f / 4), ar(0.0005, 0.005)), 0, 0.3);
  x = mix(x, clk(3200), 0, 1); x = mix(x, apply(bp(noise(0.06), 1500, 1.5), (t) => Math.sin(Math.PI * t / 0.06)), 0.015, 0.18); x = mix(x, clk(2500), 0.085, 0.85);
  return reverb(x, { room: 0.45, wet: 0.08, tail: 0.15 });
};

// ------------------------------------------------------------------ Katalog
// [id, Name, Emoji, Kategorie, Suchwörter]
const CATALOG_DEF = [
  ["airhorn", "Airhorn", "📯", "reaktionen", "horn tröte hupe party"],
  ["applaus", "Applaus", "👏", "reaktionen", "klatschen beifall bravo"],
  ["tada", "Tada", "🎉", "reaktionen", "fertig überraschung party"],
  ["fail", "Wah-wah", "🎺", "reaktionen", "fail posaune traurig verloren"],
  ["rimshot", "Ba-dum-tss", "🥁", "reaktionen", "rimshot witz pointe"],
  ["grillen", "Grillen", "🦗", "reaktionen", "stille peinlich zirpen"],
  ["lachen", "Lachen", "😂", "reaktionen", "lol haha witzig"],
  ["bruh", "Bruh", "😐", "reaktionen", "bruh tief ernsthaft"],
  ["wow", "Wow", "😮", "reaktionen", "staunen krass"],
  ["boing", "Boing", "🦘", "reaktionen", "feder sprung cartoon"],
  ["trommelwirbel", "Trommelwirbel", "🥁", "musik", "spannung ankündigung drum"],
  ["trommelfill", "Trommel-Fill", "🪘", "musik", "drum fill toms"],
  ["glockenspiel", "Glockenspiel", "🎐", "musik", "glocken lauf hell"],
  ["gong", "Gong", "🛕", "musik", "gong start ende"],
  ["fanfare", "Siegesfanfare", "🏆", "musik", "sieg gewonnen trompete"],
  ["synthstab", "Synth-Stab", "🎹", "musik", "akkord synthesizer"],
  ["bassdrop", "Bass-Drop", "🔊", "musik", "drop bass edm"],
  ["spannung", "Spannung", "😬", "musik", "suspense drama"],
  ["whoosh", "Whoosh", "💨", "effekte", "wusch übergang luft"],
  ["laser", "Laser", "🛸", "effekte", "pew scifi"],
  ["explosion", "Explosion", "💣", "effekte", "boom knall"],
  ["herzschlag", "Herzschlag", "❤️", "effekte", "herz puls nervös"],
  ["uhrtick", "Uhr-Tick", "⏱️", "effekte", "uhr zeit warten tick tack"],
  ["sirene", "Sirene", "🚨", "effekte", "alarm martinshorn"],
  ["wind", "Wind", "🌬️", "effekte", "wind sturm leere"],
  ["klopfen", "Klopfen", "🚪", "effekte", "tür klopf"],
  ["popcorn", "Popcorn", "🍿", "effekte", "popcorn drama zuschauen"],
  ["vinylscratch", "Vinyl-Scratch", "💿", "effekte", "scratch dj platte stopp"],
  ["zauber", "Zauber", "✨", "effekte", "magie glitzer sparkle"],
  ["jump8bit", "8-Bit-Sprung", "🕹️", "retro", "jump hüpfen spiel"],
  ["muenze", "Münze", "🪙", "retro", "coin geld punkt"],
  ["levelup", "Level-up", "⬆️", "retro", "level aufstieg"],
  ["powerup", "Power-up", "⚡", "retro", "power energie"],
  ["gameover", "Game Over", "👾", "retro", "verloren ende"],
  ["retroboom", "Retro-Boom", "🎮", "retro", "explosion 8bit"],
  ["kasse", "Cha-Ching", "💰", "business", "kasse geld verkauf umsatz"],
  ["countdown", "Countdown", "⏳", "business", "start zählen los"],
  ["ding", "Ding", "🛎️", "business", "glocke service fertig"],
  ["pling", "Pling", "💡", "business", "idee einfall"],
  ["richtig", "Richtig", "✅", "business", "korrekt ja quiz"],
  ["fehler", "Fehler-Buzzer", "❌", "business", "falsch nein quiz"],
  ["stempel", "Deal-Stempel", "🤝", "business", "deal genehmigt stempel"],
  ["schreibmaschine", "Schreibmaschine", "⌨️", "business", "tippen schreiben"],
  ["kamera", "Kamera", "📸", "business", "foto screenshot"],
];

// ------------------------------------------------------------------ Mastering
function master(x) {
  x = hp(x, 22, 0.7);                              // DC/Subsonic weg
  // Stille am Ende abschneiden (unter −60 dBFS relativ zur Spitze)
  let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v));
  let end = x.length; const thr = pk * 0.001;
  while (end > 1 && Math.abs(x[end - 1]) < thr) end--;
  x = x.slice(0, Math.min(x.length, end + N(0.03)));
  if (x.length > N(4)) x = x.slice(0, N(4));
  // Fades gegen Knacksen
  const fi = N(0.002), fo = Math.min(N(0.04), Math.floor(x.length / 4));
  for (let i = 0; i < fi; i++) x[i] *= i / fi;
  for (let i = 0; i < fo; i++) x[x.length - 1 - i] *= i / fo;
  // Normalisieren: Spitze −3 dBFS, laute Dauertöne auf max. −10 dBFS RMS (300 ms) begrenzen
  pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v));
  let g = 10 ** (-3 / 20) / pk;
  const w = N(0.3); let acc = 0, maxRms = 0;
  for (let i = 0; i < x.length; i++) { acc += x[i] * x[i]; if (i >= w) acc -= x[i - w] * x[i - w]; if (i >= w - 1 || i === x.length - 1) maxRms = Math.max(maxRms, Math.sqrt(Math.max(0, acc) / Math.min(w, i + 1))); }
  const rmsLimit = 10 ** (-10 / 20);
  if (maxRms * g > rmsLimit) g = rmsLimit / maxRms;
  for (let i = 0; i < x.length; i++) x[i] *= g;
  return x;
}
function wav(x) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write("WAVE", 8); b.write("fmt ", 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) {
    // TPDF-Dither
    const v = Math.max(-1, Math.min(1, x[i] + (rand() - rand()) / 32768));
    b.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return b;
}
function stats(x) {
  let pk = 0, ss = 0, clip = 0;
  for (const v of x) { const a = Math.abs(v); pk = Math.max(pk, a); ss += v * v; if (a >= 0.999) clip++; }
  const db = (v) => (v > 0 ? 20 * Math.log10(v) : -Infinity);
  return { len: x.length / SR, peakDb: db(pk), rmsDb: db(Math.sqrt(ss / x.length)), clip, startAbs: Math.abs(x[0]), endAbs: Math.abs(x[x.length - 1]) };
}
function decodeMp3(file) {
  const raw = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-f", "f32le", "-ac", "1", "-ar", String(SR), "-"], { maxBuffer: 64 << 20 });
  return new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
}

// ------------------------------------------------------------------ Lauf
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nexus-sb-"));
if (!CHECK_ONLY) fs.mkdirSync(OUT_DIR, { recursive: true });
const rows = []; let total = 0, problems = 0;
for (const [id, name, emoji, cat, keys] of CATALOG_DEF) {
  if (!R[id]) throw new Error("Rezept fehlt: " + id);
  seed = [...id].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 0x5eed);
  const x = master(R[id]());
  const s = stats(x);
  const wavFile = path.join(tmp, id + ".wav");
  fs.writeFileSync(wavFile, wav(x));
  const mp3 = path.join(CHECK_ONLY ? tmp : OUT_DIR, id + ".mp3");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", wavFile, "-ac", "1", "-ar", "44100", "-c:a", "libmp3lame", "-q:a", "5", mp3]);
  const dec = stats(decodeMp3(mp3));
  const size = fs.statSync(mp3).size; total += size;
  const bad = s.clip > 0 || s.peakDb > -2.9 || dec.peakDb > -0.5 || s.len < 0.2 || s.len > 4.0 || s.startAbs > 0.01 || s.endAbs > 0.001;
  if (bad) problems++;
  rows.push({ id, name, emoji, cat, keys, dur: Math.round(s.len * 100) / 100 });
  console.log(`${bad ? "✗" : "✓"} ${id.padEnd(16)} ${s.len.toFixed(2)} s  Spitze ${s.peakDb.toFixed(1)} dBFS (MP3 ${dec.peakDb.toFixed(1)})  RMS ${s.rmsDb.toFixed(1)} dBFS  Clips ${s.clip}  ${(size / 1024).toFixed(1)} KB`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${rows.length} Sounds, gesamt ${(total / 1024).toFixed(0)} KB, Probleme: ${problems}`);

if (!CHECK_ONLY) {
  const ts = `// Automatisch erzeugt von apps/web/scripts/gen-sounds.mjs – nicht von Hand bearbeiten.
// Alle Sounds sind selbst synthetisiert (keine Aufnahmen/Samples) und liegen in /public/soundboard/.
export type BuiltinSoundCategory = "reaktionen" | "musik" | "effekte" | "retro" | "business";
export type BuiltinSound = { id: string; name: string; emoji: string; category: BuiltinSoundCategory; keywords: string; duration: number; url: string };

export const BUILTIN_SOUNDS: BuiltinSound[] = [
${rows.map((r) => `  { id: ${JSON.stringify(r.id)}, name: ${JSON.stringify(r.name)}, emoji: ${JSON.stringify(r.emoji)}, category: ${JSON.stringify(r.cat)}, keywords: ${JSON.stringify(r.keys)}, duration: ${r.dur}, url: "/soundboard/${r.id}.mp3" },`).join("\n")}
];
`;
  fs.mkdirSync(path.dirname(CATALOG), { recursive: true });
  fs.writeFileSync(CATALOG, ts);
  console.log("Katalog:", path.relative(process.cwd(), CATALOG));
}
if (problems) process.exitCode = 1;
