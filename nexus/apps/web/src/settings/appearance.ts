// Darstellung anwenden: Theme (inkl. „auto“ = folgt dem System), Akzentfarbe, Bewegung reduzieren.
// Wird von store.loadMe() und den Einstellungen aufgerufen. Kein Import aus store.ts (Zyklen vermeiden).
import { t } from "../i18n";
import { applyCustomTheme, type CustomTheme } from "../premium";
import "./settings.css";

export const ACCENTS: { id: string; label: string; color: string }[] = [
  { id: "#6865f5", label: "Indigo", color: "#6865f5" },
  { id: "#0a84ff", label: t("settingsappearance.blau"), color: "#0a84ff" },
  { id: "#19c3ac", label: t("settingsappearance.tuerkis"), color: "#19c3ac" },
  { id: "#30b956", label: t("premium.gruen"), color: "#30b956" },
  { id: "#f5a623", label: t("settingsappearance.gelb"), color: "#f5a623" },
  { id: "#f2683f", label: "Orange", color: "#f2683f" },
  { id: "#ff4f6d", label: t("settingsappearance.rot"), color: "#ff4f6d" },
  { id: "#e05ad7", label: "Pink", color: "#e05ad7" },
  { id: "#9b6bff", label: t("settingsappearance.lila"), color: "#9b6bff" },
  { id: "#8e8e98", label: t("settingsappearance.graphit"), color: "#8e8e98" },
];

const mq = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;
let current: { theme: string; custom?: CustomTheme | null; accent?: string | null } = { theme: "dark" };

/** „auto“ → „light“ oder „dark“ je nach System. */
export function resolveTheme(t?: string | null) {
  if (t === "auto") return mq?.matches ? "light" : "dark";
  return t || "dark";
}

/** Lesbare Schriftfarbe auf der Akzentfarbe (Weiß oder fast Schwarz). */
function fgOn(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16);
  const lin = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return L > 0.42 ? "#111114" : "#ffffff";
}

export function applyAccent(accent?: string | null) {
  current.accent = accent ?? null;
  const root = document.documentElement;
  if (root.dataset.theme === "custom") return; // eigenes Theme bringt seinen Akzent mit
  if (accent) { root.style.setProperty("--brand", accent); root.style.setProperty("--brand-fg", fgOn(accent)); }
  else { root.style.removeProperty("--brand"); root.style.removeProperty("--brand-fg"); }
}

export function applyTheme(theme: string, custom?: CustomTheme | null) {
  current.theme = theme; current.custom = custom;
  document.documentElement.dataset.theme = resolveTheme(theme);
  applyCustomTheme(custom ?? null);
  applyAccent(current.accent);
}

export function applyReduceMotion(on: boolean) {
  document.documentElement.dataset.reduceMotion = on ? "1" : "";
}

/** Alles aus dem Nutzerprofil anwenden. */
export function applyAppearance(me: any) {
  current.accent = me?.prefs?.accent ?? null;
  applyTheme(me?.app_theme ?? "dark", me?.prefs?.customTheme);
  applyReduceMotion(!!me?.prefs?.reduceMotion);
}

mq?.addEventListener?.("change", () => { if (current.theme === "auto") applyTheme("auto", current.custom); });
