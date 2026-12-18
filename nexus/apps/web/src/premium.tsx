// Premium-Funktionen (wie Nitro, für alle freigeschaltet): Namens-Stile, Profileffekte,
// Namensschilder, animierte Avatar-Deko, Server-Tags, Rollen-Stile, Benachrichtigungstöne, App-Icons, eigene Themes.
import { t } from "./i18n";
import type { CSSProperties, ReactNode } from "react";
import { normalizeNotifySound, playNotifyRecipe } from "./sound/notify";

// ---------- Anzeigenamen-Stile ----------
export const NAME_FONTS: Record<string, { label: string; css: string }> = {
  default: { label: t("callDevices.standard"), css: "inherit" },
  serif: { label: t("premium.klassisch"), css: "Georgia, 'Times New Roman', serif" },
  mono: { label: "Code", css: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace" },
  rounded: { label: t("premium.rund"), css: "ui-rounded, 'SF Pro Rounded', 'Nunito', 'Varela Round', system-ui, sans-serif" },
  display: { label: t("premium.plakat"), css: "Impact, 'Haettenschweiler', 'Arial Narrow Bold', sans-serif" },
  hand: { label: t("premium.handschrift"), css: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive" },
  pixel: { label: "Pixel", css: "'Press Start 2P', 'Courier New', monospace" },
  gothic: { label: t("premium.gotisch"), css: "'Old English Text MT', 'UnifrakturMaguntia', fantasy" },
};
export const NAME_EFFECTS: Record<string, string> = {
  solid: t("premium.einfarbig"), gradient: t("premium.farbverlauf"), neon: "Neon", toon: "Comic", pop: "Pop", glitch: "Glitch",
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
    <span title={tag.name ? t("premium.server_tag_von_name", { name: tag.name }) : t("guildSettings.server_tag")} className="inline-flex items-center gap-0.5 px-1 rounded bg-bg-active text-[10px] font-bold text-fg-strong align-middle leading-4 ml-1">
      {tag.badge && <span>{tag.badge}</span>}{tag.tag}
    </span>
  );
}

// ---------- Avatar-Deko (Farbe oder animiert) ----------
export const DECORATIONS: { id: string | null; label: string; preview: string }[] = [
  { id: null, label: t("calendarEventDialog.keine"), preview: "var(--bg-0)" },
  { id: "#f0b232", label: "Gold", preview: "#f0b232" },
  { id: "#5865f2", label: "Blurple", preview: "#5865f2" },
  { id: "#eb459e", label: "Pink", preview: "#eb459e" },
  { id: "#23a55a", label: t("premium.gruen"), preview: "#23a55a" },
  { id: "anim:rainbow", label: t("premium.regenbogen"), preview: "conic-gradient(#ff5f6d,#ffc371,#47e891,#2ec5ff,#8f6bff,#ff5f6d)" },
  { id: "anim:fire", label: t("premium.feuer"), preview: "radial-gradient(#ffd166,#ef476f)" },
  { id: "anim:neon", label: "Neon", preview: "#00f0ff" },
  { id: "anim:aurora", label: t("premium.polarlicht"), preview: "linear-gradient(135deg,#00c2a8,#7c5cff)" },
  { id: "anim:sparkle", label: t("premium.glitzer"), preview: "radial-gradient(#fff,#f0b232)" },
  { id: "anim:orbit", label: "Orbit", preview: "conic-gradient(from 90deg,#5865f2,transparent 40%,#5865f2)" },
];
export function decoProps(deco?: string | null): { className: string; style: CSSProperties } {
  if (!deco) return { className: "", style: {} };
  if (deco.startsWith("anim:")) return { className: `deco-anim deco-${deco.slice(5)}`, style: {} };
  return { className: "deco-ring", style: { ["--deco" as any]: deco } };
}

// ---------- Profileffekte ----------
export const PROFILE_EFFECTS: { id: string | null; label: string; glyphs: string[] }[] = [
  { id: null, label: t("userSettings.keiner"), glyphs: [] },
  { id: "confetti", label: t("premium.konfetti"), glyphs: ["▮", "●", "▲", "◆"] },
  { id: "snow", label: t("premium.schnee"), glyphs: ["❄", "❅", "•"] },
  { id: "hearts", label: t("premium.herzen"), glyphs: ["❤", "💖", "💕"] },
  { id: "stars", label: t("premium.sterne"), glyphs: ["✦", "★", "✧"] },
  { id: "bubbles", label: t("premium.blasen"), glyphs: ["◯", "○", "◦"] },
  { id: "fire", label: t("premium.flammen"), glyphs: ["🔥", "✺", "•"] },
  { id: "petals", label: t("premium.blueten"), glyphs: ["🌸", "❀", "✿"] },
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
  { id: null, label: t("premium.keins"), bg: "transparent" },
  { id: "sunset", label: t("premium.sonnenuntergang"), bg: "linear-gradient(90deg, #ff7e5f55, #feb47b22 70%, transparent)" },
  { id: "ocean", label: t("premium.ozean"), bg: "linear-gradient(90deg, #2193b055, #6dd5ed22 70%, transparent)" },
  { id: "forest", label: t("premium.wald"), bg: "linear-gradient(90deg, #11998e55, #38ef7d22 70%, transparent)" },
  { id: "galaxy", label: t("premium.galaxie"), bg: "linear-gradient(90deg, #8e2de255, #4a00e022 70%, transparent)" },
  { id: "gold", label: "Gold", bg: "linear-gradient(90deg, #f7971e55, #ffd20022 70%, transparent)" },
  { id: "sakura", label: "Sakura", bg: "linear-gradient(90deg, #ff9a9e55, #fecfef22 70%, transparent)" },
  { id: "aurora", label: t("premium.polarlicht"), bg: "linear-gradient(90deg, #00c2a855, #7c5cff33 60%, transparent)" },
  { id: "ember", label: t("premium.glut"), bg: "linear-gradient(90deg, #f12711aa, #f5af1922 70%, transparent)" },
];
export const nameplateBg = (id?: string | null) => NAMEPLATES.find((n) => n.id === id)?.bg;

// ---------- Benachrichtigungstöne (synthetisiert, keine Dateien nötig) ----------
// Natürlich klingende, kurze Töne „wie am Handy“ (Rezepte in sound/notify.ts).
// IDs bleiben stabil gespeichert (prefs.notifySound); alte IDs werden auf ähnliche neue abgebildet.
export const NOTIFY_SOUNDS: Record<string, { label: string; emoji: string; desc: string }> = {
  default: { label: "Marimba", emoji: "🎵", desc: t("premium.standard_warm") },
  drop: { label: t("premium.tropfen"), emoji: "💧", desc: t("premium.kurz_und_rund") },
  glass: { label: t("premium.glas"), emoji: "🥂", desc: t("premium.klares_ting") },
  ping: { label: "Ping", emoji: "🔵", desc: t("premium.schlicht_weich") },
  pop: { label: "Pop", emoji: "🫧", desc: t("premium.kleine_blase") },
  chime: { label: t("premium.glocke"), emoji: "🔔", desc: t("premium.zwei_sanfte_glocken") },
  soft: { label: t("premium.hauch"), emoji: "🌬️", desc: t("premium.luftig_kaum_hoerbar") },
  crystal: { label: t("premium.kristall"), emoji: "💎", desc: t("premium.heller_lauf") },
  knock: { label: t("premium.klopfen"), emoji: "🚪", desc: t("premium.zweimal_auf_holz") },
  quiet: { label: t("premium.leise"), emoji: "🤫", desc: t("premium.ein_gedaempfter_ton") },
  none: { label: t("chatChatDialogs.stumm"), emoji: "🔕", desc: t("premium.kein_ton") },
};
export { normalizeNotifySound };
export function playNotifySound(id: string = "default", volume = 0.25) {
  if (id.startsWith("url:")) { const a = new Audio(id.slice(4)); a.volume = Math.min(1, volume * 3); a.play().catch(() => {}); return; }
  try { playNotifyRecipe(id, volume); } catch { /* kein Audio verfügbar */ }
}

// ---------- App-Icons ----------
export const APP_ICONS: { id: string; label: string; a: string; b: string; fg: string }[] = [
  { id: "default", label: "Nexus", a: "#7c5cff", b: "#00c2ff", fg: "#fff" },
  { id: "midnight", label: t("premium.mitternacht"), a: "#0f1021", b: "#3a3f8f", fg: "#9db4ff" },
  { id: "sunset", label: t("premium.sonnenuntergang"), a: "#ff5f6d", b: "#ffc371", fg: "#fff" },
  { id: "forest", label: t("premium.wald"), a: "#134e5e", b: "#71b280", fg: "#fff" },
  { id: "mono", label: t("premium.monochrom"), a: "#111", b: "#444", fg: "#fff" },
  { id: "light", label: t("premium.hell"), a: "#ffffff", b: "#dfe6ff", fg: "#5865f2" },
  { id: "candy", label: t("premium.zuckerwatte"), a: "#f7a8d8", b: "#a8c8f7", fg: "#fff" },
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
  ["🖥️", t("premium.bildschirm_teilen_in_4k_mit")],
  ["🎙️", "Studio-Audio bis 384 kbps pro Sprachkanal"],
  ["🎭", t("premium.video_hintergruende_weichzeichnen_oder_eigenes")],
  ["🌈", "Anzeigenamen-Stile: Schriftarten, Farbverlauf, Neon, Comic, Pop, Glitch"],
  ["✨", "Profileffekte, Namensschilder, animierte Avatar-Deko"],
  ["🖼️", t("premium.animierte_avatare_und_banner_gif")],
  ["🏷️", "Server-Tags neben deinem Namen"],
  ["👤", t("premium.server_profile_eigener_name_avatar")],
  ["😀", t("premium.eigene_und_animierte_emojis_und")],
  ["💥", "Super-Reaktionen ohne Limit"],
  ["🔊", t("premium.eigene_soundboard_sounds_ueberall_und")],
  ["🔔", t("premium.eigene_benachrichtigungstoene")],
  ["🎨", t("premium.app_themes_mit_farbverlauf_und")],
  ["📱", "Eigene App-Icons"],
  ["🌟", t("premium.rollen_mit_farbverlauf_und_holografischem")],
  ["🚀", "Alle Server-Boost-Vorteile: Vanity-URL, Banner, Einladungs-Hintergrund, animiertes Server-Icon"],
  ["♾️", t("premium.unbegrenzte_server_pins_und_emoji")],
  ["📊", t("premium.statistiken_fuer_server_und_dein")],
];
