// Leichtgewichtige i18n-Schicht (kein Paket). Deutsch ist Standard und Fallback.
// Die Sprache steht beim Start fest (localStorage → Browser → Deutsch); ein Wechsel lädt die Seite neu,
// damit auch Texte in Modul-Konstanten sofort in der neuen Sprache erscheinen.
import { useSyncExternalStore } from "react";
import { de } from "./de";
import { en } from "./en";

export type Lang = "de" | "en";
export const LANGS: { id: Lang; label: string; locale: string }[] = [
  { id: "de", label: "Deutsch", locale: "de-DE" },
  { id: "en", label: "English", locale: "en-GB" },
];
const DICTS: Record<Lang, Record<string, string>> = { de, en };
const LS_KEY = "nexus.lang";

/** Browser-/Systemsprache → unterstützte Sprache (Deutsch als Fallback). Automatisierte Browser bleiben bei Deutsch. */
export function detectLang(nav: { languages?: readonly string[]; language?: string; webdriver?: boolean } | undefined = typeof window !== "undefined" && typeof navigator !== "undefined" ? navigator : undefined): Lang {
  if (!nav || nav.webdriver) return "de";
  const list = nav.languages?.length ? nav.languages : [nav.language ?? "de"];
  for (const l of list) { const p = l.toLowerCase().slice(0, 2); if (p === "de") return "de"; if (p === "en") return "en"; }
  return "de";
}
function readLang(): Lang {
  try { const s = localStorage.getItem(LS_KEY); if (s === "de" || s === "en") return s; } catch { /* ignorieren */ }
  return detectLang();
}

let current: Lang = readLang();
const listeners = new Set<() => void>();
if (typeof document !== "undefined") document.documentElement.lang = current;

export const getLang = () => current;
export const getLocale = () => LANGS.find((l) => l.id === current)!.locale;
export function isLang(x: unknown): x is Lang { return x === "de" || x === "en"; }

/** Sprache speichern und anwenden. `reload` lädt neu (Standard), damit alles konsistent ist. */
export function setLang(l: Lang, opts: { reload?: boolean } = {}) {
  if (l === current) return;
  try { localStorage.setItem(LS_KEY, l); } catch { /* ignorieren */ }
  current = l;
  if (typeof document !== "undefined") document.documentElement.lang = l;
  listeners.forEach((f) => f());
  if (opts.reload !== false && typeof location !== "undefined") location.reload();
}
/** Nur lokal merken (z. B. wenn das Profil eine andere Sprache hat) – ohne Reload-Schleife. */
export function hasStoredLang() { try { return !!localStorage.getItem(LS_KEY); } catch { return false; } }

export type Vars = Record<string, string | number | null | undefined>;
export function interpolate(s: string, vars?: Vars) {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars && vars[k] != null ? String(vars[k]) : m));
}
/** Platzhalter eines Textes (für den Konsistenztest). */
export function placeholders(s: string) { return [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort(); }

/** Übersetzen. Pluralformen: Schlüssel `x_one` / `x_other` (+ optional `x_zero`) und `vars.count`. Fehlt etwas → Deutsch → Schlüssel. */
export function translate(lang: Lang, key: string, vars?: Vars): string {
  let k = key;
  if (vars && typeof vars.count === "number") {
    const rule = lang === "de" ? (vars.count === 1 ? "one" : "other") : new Intl.PluralRules(getLocaleOf(lang)).select(vars.count);
    const dict = DICTS[lang];
    if (vars.count === 0 && (key + "_zero") in dict) k = key + "_zero";
    else if ((key + "_" + rule) in dict) k = key + "_" + rule;
    else if ((key + "_" + rule) in de) k = key + "_" + rule;
  }
  const s = DICTS[lang][k] ?? de[k] ?? key;
  return interpolate(s, vars);
}
function getLocaleOf(l: Lang) { return LANGS.find((x) => x.id === l)!.locale; }
export const t = (key: string, vars?: Vars) => translate(current, key, vars);

/** Hook: `const t = useT()` – rendert bei Sprachwechsel neu (falls ohne Reload gewechselt wird). */
export function useT() { useSyncExternalStore(subscribe, getLang); return t; }
export function useLang() { return useSyncExternalStore(subscribe, getLang); }
function subscribe(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

// ------------------------------------------------------------------ Formate
export function fmtDate(d: Date | string | number, opts: Intl.DateTimeFormatOptions = { dateStyle: "medium" }) { return new Intl.DateTimeFormat(getLocale(), opts).format(new Date(d)); }
export function fmtTime(d: Date | string | number, opts: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" }) { return new Intl.DateTimeFormat(getLocale(), opts).format(new Date(d)); }
export function fmtDateTime(d: Date | string | number) { return new Intl.DateTimeFormat(getLocale(), { dateStyle: "medium", timeStyle: "short" }).format(new Date(d)); }
export function fmtNumber(n: number, opts?: Intl.NumberFormatOptions) { return new Intl.NumberFormat(getLocale(), opts).format(n); }
export function fmtCurrency(cents: number, currency = "EUR") { return new Intl.NumberFormat(getLocale(), { style: "currency", currency }).format(cents / 100); }
export function fmtRelative(d: Date | string | number) {
  const diff = (new Date(d).getTime() - Date.now()) / 1000; const rtf = new Intl.RelativeTimeFormat(getLocale(), { numeric: "auto" });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}

/** „Automatisch“: gespeicherte Wahl löschen, Sprache wieder aus dem Browser bestimmen. */
export function clearLang(opts: { reload?: boolean } = {}) {
  try { localStorage.removeItem(LS_KEY); } catch { /* ignorieren */ }
  const next = detectLang(); const changed = next !== current; current = next;
  if (typeof document !== "undefined") document.documentElement.lang = next;
  listeners.forEach((f) => f());
  if (changed && opts.reload !== false && typeof location !== "undefined") location.reload();
}
/** Profil → lokal: übernimmt die Sprache aus `me.prefs.lang`, falls sie abweicht (lädt dann einmal neu). */
export function syncLangFromProfile(prefLang: unknown) {
  if (prefLang === null || prefLang === "auto") { if (hasStoredLang()) clearLang(); return; }
  if (isLang(prefLang) && prefLang !== current) setLang(prefLang);
}
