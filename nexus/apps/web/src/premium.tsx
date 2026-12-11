// Premium-Funktionen (wie Nitro, für alle freigeschaltet): Namens-Stile, Profileffekte,
// Namensschilder, animierte Avatar-Deko, Server-Tags, Rollen-Stile, Benachrichtigungstöne, App-Icons, eigene Themes.
import type { CSSProperties, ReactNode } from "react";

// ---------- Anzeigenamen-Stile ----------
export const NAME_FONTS: Record<string, { label: string; css: string }> = {
  default: { label: "Standard", css: "inherit" },
  serif: { label: "Klassisch", css: "Georgia, 'Times New Roman', serif" },
  mono: { label: "Code", css: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace" },
  rounded: { label: "Rund", css: "ui-rounded, 'SF Pro Rounded', 'Nunito', 'Varela Round', system-ui, sans-serif" },
  display: { label: "Plakat", css: "Impact, 'Haettenschweiler', 'Arial Narrow Bold', sans-serif" },
  hand: { label: "Handschrift", css: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive" },
  pixel: { label: "Pixel", css: "'Press Start 2P', 'Courier New', monospace" },
  gothic: { label: "Gotisch", css: "'Old English Text MT', 'UnifrakturMaguntia', fantasy" },
};
export const NAME_EFFECTS: Record<string, string> = {
  solid: "Einfarbig", gradient: "Farbverlauf", neon: "Neon", toon: "Comic", pop: "Pop", glitch: "Glitch",
};
export type NameStyle = { font?: string; effect?: string; colors?: string[] };

export function nameStyleProps(ns: NameStyle | null | undefined, fallbackColor?: string): { style: CSSProperties; className: string } {
  const style: CSSProperties = {};
  let className = "";
  const font = ns?.font && NAME_FONTS[ns.font];
  if (font && ns!.font !== "default") { style.fontFamily = font.css; if (ns!.font === "pixel") style.fontSize = "0.8em"; }
  const fx = ns?.effect && ns.effect !== "solid";
  const [a, b] = ns?.colors?.length ? [ns.colors[0], ns.colors[1] ?? ns.colors[0]]
    : fx ? [fallbackColor ?? "#00c2ff", "#eb459e"] : [fallbackColor, fallbackColor];
  switch (ns?.effect) {
    case "gradient": if (a) { className = "ns-gradient"; (style as any)["--ns-a"] = a; (style as any)["--ns-b"] = b; } break;
    case "neon": if (a) { className = "ns-neon"; style.color = a; (style as any)["--ns-a"] = a; } break;
    case "toon": if (a) { className = "ns-toon"; style.color = a; } break;
    case "pop": if (a) { className = "ns-pop"; style.color = a; (style as any)["--ns-b"] = b; } break;
    case "glitch": if (a) { className = "ns-glitch"; style.color = a; (style as any)["--ns-a"] = a; (style as any)["--ns-b"] = b; } break;
    default: if (a) style.color = a;
  }
  return { style, className };
}

// ---------- Rollen-Stile (Farbverlauf / holografisch) ----------
export function roleColorProps(role: { color?: string; color2?: string | null; style?: string } | null | undefined): { style: CSSProperties; className: string } {
  if (!role?.color || role.color === "#99aab5") return { style: {}, className: "" };
  if (role.style === "holographic") return { style: {}, className: "role-holo" };
  if (role.style === "gradient" && role.color2) return { style: { ["--ns-a" as any]: role.color, ["--ns-b" as any]: role.color2 }, className: "ns-gradient" };
  return { style: { color: role.color }, className: "" };
}

export function RoleIcon({ icon, size = 16 }: { icon?: string | null; size?: number }) {
  if (!icon) return null;
  return /^(\/|https?:)/.test(icon)
    ? <img src={icon} alt="" className="inline-block object-contain align-[-3px]" style={{ width: size, height: size }} />
    : <span style={{ fontSize: size * 0.9 }} className="leading-none">{icon}</span>;
}

/** Name mit Stil: eigener Namens-Stil schlägt Rollenfarbe, wenn gesetzt. */
export function DisplayName({ user, role, nick, className = "", children }: { user: any; role?: any; nick?: string | null; className?: string; children?: ReactNode }) {
  const own = user?.name_style && Object.keys(user.name_style).length && (user.name_style.effect || user.name_style.font || user.name_style.colors?.length);
  const p = own ? nameStyleProps(user.name_style, role?.color) : roleColorProps(role);
  return <span className={`${p.className} ${className}`} style={p.style}>{nick || user?.display_name || user?.username}{children}</span>;
}

export function GuildTag({ tag }: { tag?: { tag: string; badge?: string | null; name?: string } | null }) {
  if (!tag?.tag) return null;
  return (
    <span title={tag.name ? `Server-Tag von ${tag.name}` : "Server-Tag"} className="inline-flex items-center gap-0.5 px-1 rounded bg-bg-active text-[10px] font-bold text-fg-strong align-middle leading-4 ml-1">
      {tag.badge && <span>{tag.badge}</span>}{tag.tag}
    </span>
  );
}

// ---------- Avatar-Deko (Farbe oder animiert) ----------
export const DECORATIONS: { id: string | null; label: string; preview: string }[] = [
  { id: null, label: "Keine", preview: "var(--bg-0)" },
  { id: "#f0b232", label: "Gold", preview: "#f0b232" },
  { id: "#5865f2", label: "Blurple", preview: "#5865f2" },
  { id: "#eb459e", label: "Pink", preview: "#eb459e" },
  { id: "#23a55a", label: "Grün", preview: "#23a55a" },
  { id: "anim:rainbow", label: "Regenbogen", preview: "conic-gradient(#ff5f6d,#ffc371,#47e891,#2ec5ff,#8f6bff,#ff5f6d)" },
  { id: "anim:fire", label: "Feuer", preview: "radial-gradient(#ffd166,#ef476f)" },
  { id: "anim:neon", label: "Neon", preview: "#00f0ff" },
  { id: "anim:aurora", label: "Polarlicht", preview: "linear-gradient(135deg,#00c2a8,#7c5cff)" },
  { id: "anim:sparkle", label: "Glitzer", preview: "radial-gradient(#fff,#f0b232)" },
  { id: "anim:orbit", label: "Orbit", preview: "conic-gradient(from 90deg,#5865f2,transparent 40%,#5865f2)" },
];
export function decoProps(deco?: string | null): { className: string; style: CSSProperties } {
  if (!deco) return { className: "", style: {} };
  if (deco.startsWith("anim:")) return { className: `deco-anim deco-${deco.slice(5)}`, style: {} };
  return { className: "deco-ring", style: { ["--deco" as any]: deco } };
}

// ---------- Profileffekte ----------
export const PROFILE_EFFECTS: { id: string | null; label: string; glyphs: string[] }[] = [
  { id: null, label: "Keiner", glyphs: [] },
  { id: "confetti", label: "Konfetti", glyphs: ["▮", "●", "▲", "◆"] },
  { id: "snow", label: "Schnee", glyphs: ["❄", "❅", "•"] },
  { id: "hearts", label: "Herzen", glyphs: ["❤", "💖", "💕"] },
  { id: "stars", label: "Sterne", glyphs: ["✦", "★", "✧"] },
  { id: "bubbles", label: "Blasen", glyphs: ["◯", "○", "◦"] },
  { id: "fire", label: "Flammen", glyphs: ["🔥", "✺", "•"] },
  { id: "petals", label: "Blüten", glyphs: ["🌸", "❀", "✿"] },
  { id: "matrix", label: "Matrix", glyphs: ["0", "1", "ア", "ノ"] },
];
const EFFECT_COLORS = ["#ff5f6d", "#ffc371", "#47e891", "#2ec5ff", "#8f6bff", "#ffffff"];

/** Animierte Ebene über der Profilkarte. Rein dekorativ (aria-hidden), respektiert „Bewegung reduzieren“. */
export function ProfileEffect({ effect }: { effect?: string | null }) {
  const e = PROFILE_EFFECTS.find((x) => x.id === effect);
  if (!e || !e.glyphs.length) return null;
  const rise = e.id === "bubbles" || e.id === "fire";
  return (
    <div aria-hidden className="pe-layer">
      {Array.from({ length: 18 }, (_, i) => {
        const left = (i * 53) % 100, delay = (i * 0.37) % 4, dur = 3.5 + ((i * 7) % 5) * 0.5, size = 10 + ((i * 5) % 4) * 3;
        return (
          <span key={i} className={rise ? "pe-rise" : "pe-fall"}
            style={{ left: `${left}%`, animationDelay: `${delay}s`, animationDuration: `${dur}s`, fontSize: size,
              color: e.id === "matrix" ? "#47e891" : e.id === "snow" ? "#e8f4ff" : EFFECT_COLORS[i % EFFECT_COLORS.length] }}>
            {e.glyphs[i % e.glyphs.length]}
          </span>
        );
      })}
    </div>
  );
}

// ---------- Namensschilder (Hintergrund in der Mitgliederliste) ----------
export const NAMEPLATES: { id: string | null; label: string; bg: string }[] = [
  { id: null, label: "Keins", bg: "transparent" },
  { id: "sunset", label: "Sonnenuntergang", bg: "linear-gradient(90deg, #ff7e5f55, #feb47b22 70%, transparent)" },
  { id: "ocean", label: "Ozean", bg: "linear-gradient(90deg, #2193b055, #6dd5ed22 70%, transparent)" },
  { id: "forest", label: "Wald", bg: "linear-gradient(90deg, #11998e55, #38ef7d22 70%, transparent)" },
  { id: "galaxy", label: "Galaxie", bg: "linear-gradient(90deg, #8e2de255, #4a00e022 70%, transparent)" },
  { id: "gold", label: "Gold", bg: "linear-gradient(90deg, #f7971e55, #ffd20022 70%, transparent)" },
  { id: "sakura", label: "Sakura", bg: "linear-gradient(90deg, #ff9a9e55, #fecfef22 70%, transparent)" },
  { id: "aurora", label: "Polarlicht", bg: "linear-gradient(90deg, #00c2a855, #7c5cff33 60%, transparent)" },
  { id: "ember", label: "Glut", bg: "linear-gradient(90deg, #f12711aa, #f5af1922 70%, transparent)" },
];
export const nameplateBg = (id?: string | null) => NAMEPLATES.find((n) => n.id === id)?.bg;

// ---------- Benachrichtigungstöne (synthetisiert, keine Dateien nötig) ----------
export const NOTIFY_SOUNDS: Record<string, { label: string; notes: [number, number, number][] }> = {
  default: { label: "Nexus", notes: [[880, 0, 0.09], [1320, 0.09, 0.14]] },
  ping: { label: "Ping", notes: [[1568, 0, 0.12]] },
  chime: { label: "Glocke", notes: [[1047, 0, 0.25], [1319, 0.08, 0.25], [1568, 0.16, 0.3]] },
  pop: { label: "Pop", notes: [[420, 0, 0.05], [760, 0.04, 0.06]] },
  bubble: { label: "Blubb", notes: [[600, 0, 0.06], [900, 0.06, 0.06], [1200, 0.12, 0.08]] },
  retro: { label: "Retro", notes: [[523, 0, 0.07], [659, 0.07, 0.07], [784, 0.14, 0.07], [1047, 0.21, 0.12]] },
  soft: { label: "Sanft", notes: [[660, 0, 0.35]] },
  none: { label: "Stumm", notes: [] },
};
let actx: AudioContext | null = null;
export function playNotifySound(id: string = "default", volume = 0.25) {
  if (id.startsWith("url:")) { const a = new Audio(id.slice(4)); a.volume = Math.min(1, volume * 3); a.play().catch(() => {}); return; }
  const s = NOTIFY_SOUNDS[id] ?? NOTIFY_SOUNDS.default;
  if (!s.notes.length) return;
  try {
    actx ??= new AudioContext();
    const t0 = actx.currentTime + 0.01;
    for (const [freq, at, dur] of s.notes) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = id === "retro" ? "square" : "sine"; o.frequency.value = freq;
      g.gain.setValueAtTime(0, t0 + at);
      g.gain.linearRampToValueAtTime(id === "retro" ? volume * 0.4 : volume, t0 + at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(actx.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    }
  } catch { /* kein Audio verfügbar */ }
}

// ---------- App-Icons ----------
export const APP_ICONS: { id: string; label: string; a: string; b: string; fg: string }[] = [
  { id: "default", label: "Nexus", a: "#7c5cff", b: "#00c2ff", fg: "#fff" },
  { id: "midnight", label: "Mitternacht", a: "#0f1021", b: "#3a3f8f", fg: "#9db4ff" },
  { id: "sunset", label: "Sonnenuntergang", a: "#ff5f6d", b: "#ffc371", fg: "#fff" },
  { id: "forest", label: "Wald", a: "#134e5e", b: "#71b280", fg: "#fff" },
  { id: "mono", label: "Monochrom", a: "#111", b: "#444", fg: "#fff" },
  { id: "light", label: "Hell", a: "#ffffff", b: "#dfe6ff", fg: "#5865f2" },
  { id: "candy", label: "Zuckerwatte", a: "#f7a8d8", b: "#a8c8f7", fg: "#fff" },
  { id: "gold", label: "Gold", a: "#b8860b", b: "#ffd700", fg: "#1a1200" },
];
export function appIconSvg(id = "default") {
  const i = APP_ICONS.find((x) => x.id === id) ?? APP_ICONS[0];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${i.a}"/><stop offset="1" stop-color="${i.b}"/></linearGradient></defs><rect width="64" height="64" rx="18" fill="url(#g)"/><path d="M18 46V18h5l18 19V18h5v28h-5L23 27v19z" fill="${i.fg}"/></svg>`;
}
export function applyAppIcon(id = "default") {
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(appIconSvg(id));
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) { link = document.createElement("link"); link.rel = "icon"; document.head.appendChild(link); }
  link.type = "image/svg+xml"; link.href = url;
  const desk = (window as any).nexusDesktop;
  if (desk?.setAppIcon) {
    // Electron kann kein SVG als Fenster-Icon laden: im Browser auf 256 px rastern und als PNG schicken.
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = 256;
      c.getContext("2d")!.drawImage(img, 0, 0, 256, 256);
      desk.setAppIcon(c.toDataURL("image/png"));
    };
    img.src = url;
  }
}

// ---------- Eigenes App-Theme ----------
export type CustomTheme = { a: string; b: string; accent: string; angle?: number };
export function applyCustomTheme(t: CustomTheme | null | undefined) {
  const root = document.documentElement;
  if (!t || root.dataset.theme !== "custom") { for (const k of ["--bg-0", "--bg-1", "--bg-2", "--bg-3", "--chat-bg", "--brand"]) root.style.removeProperty(k); return; }
  const mix = (c: string, p: number) => `color-mix(in oklab, ${c} ${p}%, #0b0b10)`;
  root.style.setProperty("--bg-0", mix(t.a, 18));
  root.style.setProperty("--bg-1", mix(t.a, 26));
  root.style.setProperty("--bg-2", "transparent");
  root.style.setProperty("--bg-3", mix(t.b, 34));
  root.style.setProperty("--chat-bg", `linear-gradient(${t.angle ?? 135}deg, ${mix(t.a, 40)}, ${mix(t.b, 40)})`);
  root.style.setProperty("--brand", t.accent);
}

export const PREMIUM_PERKS: [string, string][] = [
  ["📦", "Uploads bis 50 GB pro Datei, fortsetzbar"],
  ["✍️", "Nachrichten bis 4.000 Zeichen"],
  ["🖥️", "Bildschirm teilen in 4K mit 60 FPS, Ton (Windows-App)"],
  ["🎙️", "Studio-Audio bis 384 kbps pro Sprachkanal"],
  ["🎭", "Video-Hintergründe: Weichzeichnen oder eigenes Bild"],
  ["🌈", "Anzeigenamen-Stile: Schriftarten, Farbverlauf, Neon, Comic, Pop, Glitch"],
  ["✨", "Profileffekte, Namensschilder, animierte Avatar-Deko"],
  ["🖼️", "Animierte Avatare und Banner (GIF), Profil-Themes, Pronomen"],
  ["🏷️", "Server-Tags neben deinem Namen"],
  ["👤", "Server-Profile: eigener Name, Avatar, Banner und Bio pro Server"],
  ["😀", "Eigene und animierte Emojis und Sticker auf allen Servern"],
  ["💥", "Super-Reaktionen ohne Limit"],
  ["🔊", "Eigene Soundboard-Sounds überall und ein Eintrittssound"],
  ["🔔", "Eigene Benachrichtigungstöne"],
  ["🎨", "App-Themes mit Farbverlauf und eigenes Theme"],
  ["📱", "Eigene App-Icons"],
  ["🌟", "Rollen mit Farbverlauf und holografischem Stil, Rollen-Icons"],
  ["🚀", "Alle Server-Boost-Vorteile: Vanity-URL, Banner, Einladungs-Hintergrund, animiertes Server-Icon"],
  ["♾️", "Unbegrenzte Server, Pins und Emoji-Plätze"],
  ["📊", "Statistiken für Server und dein eigenes Profil"],
];
