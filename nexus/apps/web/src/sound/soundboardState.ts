// Soundboard-Logik: mitgelieferte + eigene Sounds, Favoriten, Lautstärke, Abklingzeit, Vorhören.
// Bewusst ohne Import von voice.ts (voice.ts importiert dieses Modul für die Wiedergabe eingehender Sounds).
import { t } from "../i18n";
import { useSyncExternalStore } from "react";
import { BUILTIN_SOUNDS, type BuiltinSoundCategory } from "./soundboardCatalog";

export type SbCategory = BuiltinSoundCategory | "server";
export type SbSound = { key: string; name: string; emoji: string; category: SbCategory; url: string; keywords: string; builtin: boolean; duration?: number };

export const SB_CATEGORIES: { id: SbCategory; label: string; emoji: string }[] = [
  { id: "reaktionen", label: t("userSettings.reaktionen"), emoji: "😂" },
  { id: "musik", label: t("soundsoundboardState.musik"), emoji: "🎵" },
  { id: "effekte", label: t("soundsoundboardState.effekte"), emoji: "💥" },
  { id: "retro", label: "Retro", emoji: "🕹️" },
  { id: "business", label: "Business", emoji: "💼" },
  { id: "server", label: t("soundsoundboardState.dieser_server"), emoji: "🔊" },
];

export const BUILTIN: SbSound[] = BUILTIN_SOUNDS.map((s) => ({ key: "nx:" + s.id, name: s.name, emoji: s.emoji, category: s.category, url: s.url, keywords: s.keywords, builtin: true, duration: s.duration }));

/** Alle Sounds für einen Call: mitgelieferte + eigene des Servers (bzw. globale). */
export function soundsFor(guildSounds: any[] = []): SbSound[] {
  const own: SbSound[] = guildSounds.map((s) => ({ key: "db:" + s.id, name: s.name, emoji: s.emoji || "🔊", category: "server", url: s.url, keywords: "", builtin: false }));
  return [...BUILTIN, ...own];
}

/** Anzeige-Infos zu einer URL (für „X spielt …“-Hinweise). */
export function describeSoundUrl(url: string, guildSounds: any[] = []): { name: string; emoji: string } | null {
  const b = BUILTIN.find((s) => s.url === url);
  if (b) return { name: b.name, emoji: b.emoji };
  const g = guildSounds.find((s) => s.url === url);
  return g ? { name: g.name, emoji: g.emoji || "🔊" } : null;
}

// ---------------------------------------------------------------- Einstellungen (lokal)
const LS = { favs: "nexus.sb.favs", vol: "nexus.sb.volume" };
type SbPrefs = { favs: string[]; volume: number };
function read(): SbPrefs {
  try {
    const favs = JSON.parse(localStorage.getItem(LS.favs) ?? "[]");
    const vol = Number(localStorage.getItem(LS.vol) ?? "70");
    return { favs: Array.isArray(favs) ? favs.filter((x) => typeof x === "string") : [], volume: Number.isFinite(vol) ? Math.max(0, Math.min(100, vol)) : 70 };
  } catch { return { favs: [], volume: 70 }; }
}
let prefs = read();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export function useSbPrefs(): SbPrefs {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => prefs, () => prefs);
}
export function toggleFavorite(key: string) {
  const favs = prefs.favs.includes(key) ? prefs.favs.filter((k) => k !== key) : [...prefs.favs, key];
  prefs = { ...prefs, favs };
  try { localStorage.setItem(LS.favs, JSON.stringify(favs)); } catch { /* privat */ }
  emit();
}
export function setSbVolume(v: number) {
  prefs = { ...prefs, volume: Math.max(0, Math.min(100, Math.round(v))) };
  try { localStorage.setItem(LS.vol, String(prefs.volume)); } catch { /* privat */ }
  emit();
}

// ---------------------------------------------------------------- Abklingzeit
export const SB_COOLDOWN_MS = 2500;
let cooldownUntil = 0;
const cdSubs = new Set<() => void>();
/** Startet die Abklingzeit; false, wenn noch gesperrt. */
export function takeCooldown(): boolean {
  const now = Date.now();
  if (now < cooldownUntil) return false;
  cooldownUntil = now + SB_COOLDOWN_MS;
  cdSubs.forEach((f) => f());
  return true;
}
export function useCooldownUntil(): number {
  return useSyncExternalStore((cb) => { cdSubs.add(cb); return () => cdSubs.delete(cb); }, () => cooldownUntil, () => cooldownUntil);
}

// ---------------------------------------------------------------- Wiedergabe
const cache = new Map<string, HTMLAudioElement>();
function element(url: string) {
  let a = cache.get(url);
  if (!a) { a = new Audio(url); a.preload = "auto"; if (cache.size > 60) cache.clear(); cache.set(url, a); }
  return a;
}
function play(url: string, volume: number) {
  // pro Wiedergabe ein Klon, damit sich schnelle Wiederholungen überlagern dürfen
  const a = element(url).cloneNode(true) as HTMLAudioElement;
  a.volume = Math.max(0, Math.min(1, volume));
  a.play().catch(() => {});
  return a;
}
/** Nur für dich vorhören (wird nicht an den Call gesendet). */
let previewEl: HTMLAudioElement | null = null;
export function previewSound(url: string) {
  previewEl?.pause();
  previewEl = play(url, prefs.volume / 100);
}
/** Eingehender Soundboard-Sound aus dem Call (über voice.ts). */
export function playIncomingSound(url: string, o: { entrance?: boolean; userId?: string; channelId?: string } = {}) {
  play(url, (prefs.volume / 100) * (o.entrance ? 0.6 : 1));
  window.dispatchEvent(new CustomEvent("nexus:soundboard", { detail: { url, userId: o.userId, channelId: o.channelId, entrance: !!o.entrance } }));
}
/** Mitgelieferte Sounds vorab laden (beim Öffnen des Soundboards). */
export function warmup(list: SbSound[]) { for (const s of list.slice(0, 48)) element(s.url); }
