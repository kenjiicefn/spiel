import { t as tr } from "../i18n";
// Reine Logik der Befehlspalette-Suche (ohne React, unit-getestet): Präfixe, Schnellaktionen, Termin-Zeitangaben.
export type SearchType = "message" | "task" | "company" | "contact" | "deal" | "document" | "event" | "wiki" | "file" | "row" | "member" | "channel" | "meeting";

export const ALL_TYPES: SearchType[] = ["message", "task", "company", "contact", "deal", "document", "event", "wiki", "file", "row", "member", "channel", "meeting"];

/** Kurzpräfixe, die man in der Palette tippt (`t: angebot`, `#allgemein`, `@anna`, `>design`). */
export const PREFIXES: { key: string; types: SearchType[]; label: string; hint: string }[] = [
  { key: "t", types: ["task"], label: tr("crmDetail.aufgaben"), hint: "t:" },
  { key: "k", types: ["company", "contact"], label: tr("searchparse.kunden"), hint: "k:" },
  { key: "d", types: ["deal"], label: "Deals", hint: "d:" },
  { key: "r", types: ["document"], label: tr("searchparse.rechnungen_angebote"), hint: "r:" },
  { key: "e", types: ["event"], label: tr("calendarView.termine"), hint: "e:" },
  { key: "w", types: ["wiki"], label: "Wiki", hint: "w:" },
  { key: "f", types: ["file"], label: tr("chatCodeCards.dateien"), hint: "f:" },
  { key: "m", types: ["message"], label: tr("insights.nachrichten"), hint: "m:" },
  { key: "b", types: ["meeting"], label: tr("meetings.title"), hint: "b:" },
  { key: "db", types: ["row"], label: tr("searchparse.datenbankzeilen"), hint: "db:" },
];

/** Ausgeschriebene Varianten: `aufgaben: x`, `kunden: x` … */
const LONG: Record<string, SearchType[]> = {
  aufgabe: ["task"], aufgaben: ["task"], kunde: ["company", "contact"], kunden: ["company", "contact"], firma: ["company"], firmen: ["company"], kontakt: ["contact"], kontakte: ["contact"],
  deal: ["deal"], deals: ["deal"], rechnung: ["document"], rechnungen: ["document"], angebot: ["document"], angebote: ["document"],
  termin: ["event"], termine: ["event"], wiki: ["wiki"], datei: ["file"], dateien: ["file"], nachricht: ["message"], nachrichten: ["message"],
  besprechung: ["meeting"], besprechungen: ["meeting"], protokoll: ["meeting"], datenbank: ["row"], zeilen: ["row"], kanal: ["channel"], kanäle: ["channel"], person: ["member"], personen: ["member"],
};

export interface ParsedQuery {
  raw: string;
  /** Suchtext ohne Präfix */
  text: string;
  /** all = Normalmodus; commands = nur lokale Befehle (`>`); types = nur diese Bereiche */
  mode: "all" | "commands" | "types";
  types: SearchType[] | null;
  /** Anzeigename des Präfix-Bereichs ("Aufgaben", "Kanäle" …) */
  label: string | null;
  /** Das getippte Präfix inkl. Trenner, z. B. "t:" */
  prefix: string | null;
}

export function parseQuery(raw: string): ParsedQuery {
  const base = { raw, text: raw.trim(), mode: "all" as const, types: null, label: null, prefix: null };
  const s = raw.replace(/^\s+/, "");
  if (s.startsWith(">")) return { ...base, text: s.slice(1).trim(), mode: "commands", label: tr("chatComposer.befehle_2"), prefix: ">" };
  if (s.startsWith("#")) return { ...base, text: s.slice(1).trim(), mode: "types", types: ["channel"], label: tr("chatComposer.kanaele"), prefix: "#" };
  if (s.startsWith("@")) return { ...base, text: s.slice(1).trim(), mode: "types", types: ["member"], label: tr("guildSettings.personen"), prefix: "@" };
  const m = /^([a-zäöüß]{1,10}):\s?(.*)$/i.exec(s);
  if (m) {
    const k = m[1].toLowerCase();
    const short = PREFIXES.find((p) => p.key === k);
    if (short) return { ...base, text: m[2].trim(), mode: "types", types: short.types, label: short.label, prefix: `${k}:` };
    const long = LONG[k];
    if (long) return { ...base, text: m[2].trim(), mode: "types", types: long, label: PREFIXES.find((p) => p.types.join() === long.join())?.label ?? k, prefix: `${k}:` };
  }
  return base;
}

// ---------------------------------------------------------------- Schnellaktionen („Neue Aufgabe: …“)
export type QuickKind = "task" | "company" | "contact" | "deal" | "event";
export interface QuickMatch { kind: QuickKind; payload: string }

const QUICK: { kind: QuickKind; re: RegExp }[] = [
  { kind: "task", re: /^neue\s+aufgabe\b\s*:?\s*(.*)$/i },
  { kind: "company", re: /^neue[rn]?\s+(?:kunde|kunden|firma)\b\s*:?\s*(.*)$/i },
  { kind: "contact", re: /^neue[rn]?\s+kontakt\b\s*:?\s*(.*)$/i },
  { kind: "deal", re: /^neue[rn]?\s+deal\b\s*:?\s*(.*)$/i },
  { kind: "event", re: /^neue[rn]?\s+termin\b\s*:?\s*(.*)$/i },
];

/** Erkennt „Neue Aufgabe: Text“, „Neuer Kunde Müller GmbH“ … (Doppelpunkt optional; leere Nutzlast erlaubt). */
export function matchQuick(raw: string): QuickMatch | null {
  const s = raw.trim();
  for (const q of QUICK) { const m = q.re.exec(s); if (m) return { kind: q.kind, payload: m[1].trim() }; }
  return null;
}

/** "Max Muster" → Vor-/Nachname (letztes Wort = Nachname). */
export function splitName(full: string): { first_name: string; last_name: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { first_name: "", last_name: parts[0] ?? "" };
  return { first_name: parts.slice(0, -1).join(" "), last_name: parts[parts.length - 1] };
}

/**
 * Termin-Schnellanlage: "morgen 14 Uhr Kundencall", "heute 9:30 Planung", "Workshop" (→ nächste volle Stunde).
 * Dauer immer 1 Stunde. `now` als Parameter für Tests.
 */
export function parseEventQuick(input: string, now = new Date()): { title: string; start: Date; end: Date } {
  let rest = input.trim();
  let dayOffset: number | null = null;
  const day = /^(heute|morgen|übermorgen|uebermorgen)\b\s*/i.exec(rest);
  if (day) { dayOffset = { heute: 0, morgen: 1, übermorgen: 2, uebermorgen: 2 }[day[1].toLowerCase() as "heute"]; rest = rest.slice(day[0].length); }
  let h: number | null = null, min = 0;
  const t = /^(?:um\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(?:uhr)?\b\s*/i.exec(rest);
  if (t && (t[2] !== undefined || /uhr/i.test(t[0])) && Number(t[1]) < 24 && Number(t[2] ?? 0) < 60) { h = Number(t[1]); min = Number(t[2] ?? 0); rest = rest.slice(t[0].length); }
  const start = new Date(now);
  if (h === null && dayOffset === null) { start.setMinutes(0, 0, 0); start.setHours(now.getHours() + 1); }
  else { start.setDate(now.getDate() + (dayOffset ?? 0)); start.setHours(h ?? 9, min, 0, 0); if (dayOffset === null && start.getTime() < now.getTime()) start.setDate(start.getDate() + 1); }
  const end = new Date(start.getTime() + 3_600_000);
  return { title: rest.trim() || tr("calendarEventDialog.neuer_termin"), start, end };
}
