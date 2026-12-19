// Benachrichtigungstöne: kurz, weich, „wie am Handy“. Live per WebAudio erzeugt (keine Dateien).
import { BODY, breath, ownBus, strike, type Bus } from "./engine";

type Recipe = (b: Bus, t: number, v: number) => void;

// Noten (Hz)
const C6 = 1046.5, E6 = 1318.5, G6 = 1568, A5 = 880, B5 = 987.8, G5 = 784, E5 = 659.3, Gs6 = 1661.2, B6 = 1975.5, E7 = 2637;

export const NOTIFY_RECIPES: Record<string, Recipe> = {
  // Marimba-Zweiklang (Quinte aufwärts): warm, freundlich, unaufdringlich – Standard
  default: (b, t, v) => {
    strike(b, t, { f: C6, dur: 0.55, gain: 0.5 * v, partials: BODY.marimba, attack: 0.003, verb: 0.25, lp: 6000 });
    strike(b, t + 0.105, { f: G6, dur: 0.75, gain: 0.42 * v, partials: BODY.marimba, attack: 0.003, verb: 0.35, lp: 6000 });
  },
  // Wassertropfen: kurzer Ton, der nach oben „tropft“, plus kleiner Nachtropfen
  drop: (b, t, v) => {
    strike(b, t, { f: 1250, dur: 0.22, gain: 0.5 * v, partials: BODY.pure, glideFrom: 0.42, glideTime: 0.045, attack: 0.003, verb: 0.35, lp: 5000 });
    strike(b, t + 0.12, { f: 1500, dur: 0.16, gain: 0.18 * v, partials: BODY.pure, glideFrom: 0.5, glideTime: 0.035, attack: 0.003, verb: 0.4, lp: 5000 });
  },
  // Glas: ein klares „Ting“ mit leiser Resonanz
  glass: (b, t, v) => {
    strike(b, t, { f: B6, dur: 1.0, gain: 0.32 * v, partials: BODY.glass, attack: 0.002, verb: 0.4, lp: 9000 });
    breath(b, t, { dur: 0.012, gain: 0.05 * v, from: 6000, q: 2 });
  },
  // Ping: fast reiner Sinus, weich ausklingend
  ping: (b, t, v) => {
    strike(b, t, { f: E6, dur: 0.8, gain: 0.42 * v, partials: BODY.pure, attack: 0.005, verb: 0.4, lp: 6000 });
  },
  // Pop: kleine Blase, die platzt
  pop: (b, t, v) => {
    strike(b, t, { f: 820, dur: 0.11, gain: 0.55 * v, partials: BODY.pure, glideFrom: 0.38, glideTime: 0.03, attack: 0.002, verb: 0.15, lp: 4000 });
    breath(b, t + 0.02, { dur: 0.018, gain: 0.06 * v, from: 2400, q: 1.5 });
  },
  // Glocke: zwei weiche Glockentöne (Quarte aufwärts)
  chime: (b, t, v) => {
    strike(b, t, { f: G5, dur: 1.0, gain: 0.34 * v, partials: BODY.bell, attack: 0.003, verb: 0.45, lp: 7000 });
    strike(b, t + 0.13, { f: C6, dur: 1.2, gain: 0.32 * v, partials: BODY.bell, attack: 0.003, verb: 0.5, lp: 7000 });
  },
  // Hauch: Luftzug mit leisem Akkord darunter
  soft: (b, t, v) => {
    breath(b, t, { dur: 0.42, gain: 0.12 * v, from: 900, to: 2600, q: 0.8, attack: 0.12, verb: 0.5 });
    strike(b, t + 0.05, { f: E5, dur: 0.6, gain: 0.16 * v, partials: BODY.pure, attack: 0.07, verb: 0.6, lp: 3000 });
    strike(b, t + 0.05, { f: B5, dur: 0.6, gain: 0.11 * v, partials: BODY.pure, attack: 0.07, verb: 0.6, lp: 3000 });
  },
  // Kristall: schneller, heller Lauf in E-Dur
  crystal: (b, t, v) => {
    [E6, Gs6, B6, E7].forEach((f, i) => strike(b, t + i * 0.05, { f, dur: 0.7 - i * 0.08, gain: (0.24 - i * 0.03) * v, partials: BODY.glass, attack: 0.002, verb: 0.55, lp: 9000 }));
  },
  // Klopfen: zwei sanfte Klopfer auf Holz
  knock: (b, t, v) => {
    for (const at of [0, 0.13]) {
      strike(b, t + at, { f: 330, dur: 0.16, gain: 0.55 * v, partials: [[1, 1, 1], [2.6, 0.35, 0.4], [4.9, 0.12, 0.2]], attack: 0.0015, verb: 0.15, lp: 2600 });
      breath(b, t + at, { dur: 0.012, gain: 0.08 * v, from: 1800, q: 1.4 });
    }
  },
  // Leise: ein einzelner, gedämpfter Marimba-Ton
  quiet: (b, t, v) => {
    strike(b, t, { f: A5, dur: 0.5, gain: 0.3 * v, partials: BODY.marimba, attack: 0.005, verb: 0.3, lp: 3500 });
  },
  none: () => {},
};

/** Alte gespeicherte IDs → ähnlichster neuer Ton */
export const NOTIFY_ALIASES: Record<string, string> = { bubble: "drop", retro: "crystal" };

export function normalizeNotifySound(id?: string | null): string {
  if (!id) return "default";
  if (id.startsWith("url:")) return id;
  const a = NOTIFY_ALIASES[id] ?? id;
  return a in NOTIFY_RECIPES ? a : "default";
}

/** volume: 0..1 (typisch prefs.notifyVolume / 200, also bis 0.5). */
export function playNotifyRecipe(id: string, volume: number) {
  const r = NOTIFY_RECIPES[normalizeNotifySound(id)] ?? NOTIFY_RECIPES.default;
  const b = ownBus(); if (!b) return;
  // wahrgenommene Lautstärke: Regler 50 % (= 0.25) ergibt angenehme Zimmerlautstärke
  const v = Math.max(0, Math.min(1.2, volume * 2.4));
  if (v <= 0) return;
  r(b, b.c.currentTime + 0.01, v);
}
