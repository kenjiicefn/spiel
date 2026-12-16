/** Reine Logik der globalen Suche (ohne Datenbank): Typen, Suchbegriffe, Treffer-Ausschnitte, Punkte, Kanal-Sichtbarkeit. */
import { computePermissions, has, P } from "./perms.js";

export const SEARCH_TYPES = ["message", "task", "company", "contact", "deal", "document", "event", "wiki", "file", "row", "member", "channel", "meeting"] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];

/** Alternative Schreibweisen (Deutsch/Englisch, Plural) → Typen. Auch für die Präfixe der Oberfläche und für Claude. */
const ALIASES: Record<string, SearchType[]> = {
  message: ["message"], messages: ["message"], nachricht: ["message"], nachrichten: ["message"], chat: ["message"],
  task: ["task"], tasks: ["task"], aufgabe: ["task"], aufgaben: ["task"],
  company: ["company"], companies: ["company"], firma: ["company"], firmen: ["company"],
  contact: ["contact"], contacts: ["contact"], kontakt: ["contact"], kontakte: ["contact"],
  customer: ["company", "contact"], customers: ["company", "contact"], kunde: ["company", "contact"], kunden: ["company", "contact"],
  deal: ["deal"], deals: ["deal"],
  document: ["document"], documents: ["document"], invoice: ["document"], invoices: ["document"], quote: ["document"], rechnung: ["document"], rechnungen: ["document"], angebot: ["document"], angebote: ["document"], beleg: ["document"], belege: ["document"],
  event: ["event"], events: ["event"], termin: ["event"], termine: ["event"], kalender: ["event"],
  wiki: ["wiki"], doc: ["wiki"], docs: ["wiki"], seite: ["wiki"], seiten: ["wiki"],
  file: ["file"], files: ["file"], datei: ["file"], dateien: ["file"],
  row: ["row"], rows: ["row"], zeile: ["row"], zeilen: ["row"], datenbank: ["row"], datenbankzeilen: ["row"],
  member: ["member"], members: ["member"], mitglied: ["member"], mitglieder: ["member"], person: ["member"], personen: ["member"],
  channel: ["channel"], channels: ["channel"], kanal: ["channel"], kanäle: ["channel"], kanaele: ["channel"],
  meeting: ["meeting"], meetings: ["meeting"], besprechung: ["meeting"], besprechungen: ["meeting"], protokoll: ["meeting"], protokolle: ["meeting"],
};

/** "task,kunden" → ["task","company","contact"]; unbekannte Werte werden ignoriert, leer = alle Typen. */
export function parseTypes(raw: unknown): SearchType[] {
  const parts = (Array.isArray(raw) ? raw.join(",") : typeof raw === "string" ? raw : "").split(/[,\s]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!parts.length) return [...SEARCH_TYPES];
  const out = new Set<SearchType>();
  for (const p of parts) for (const t of ALIASES[p] ?? []) out.add(t);
  return out.size ? SEARCH_TYPES.filter((t) => out.has(t)) : [...SEARCH_TYPES];
}

export const MAX_TOKENS = 6;
export const MAX_QUERY_LENGTH = 120;

/** Suchbegriff → Wörter (UND-verknüpft). Steuerzeichen raus, Länge begrenzt, Duplikate weg. */
export function tokenize(q: unknown): string[] {
  if (typeof q !== "string") return [];
  const clean = q.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, MAX_QUERY_LENGTH).trim();
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of clean.split(/\s+/)) {
    const t = w.slice(0, 64);
    const k = t.toLowerCase();
    if (!t || seen.has(k)) continue;
    seen.add(k); out.push(t);
    if (out.length >= MAX_TOKENS) break;
  }
  return out;
}

/** Sonderzeichen von LIKE entschärfen, damit "%" und "_" wörtlich gesucht werden. */
export const likePattern = (tok: string) => "%" + tok.replace(/[\\%_]/g, (m) => "\\" + m) + "%";

// ------------------------------------------------------------------ Ausschnitte mit Hervorhebung
export type Seg = { t: string; h?: boolean };

const reEscape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Markdown/Zeilenumbrüche grob zu lesbarem Klartext machen. */
export function plain(text: string): string {
  return String(text ?? "")
    .replace(/```[a-z]*\n?/gi, " ").replace(/<@[^>]+>/g, "@…").replace(/<#[^>]+>/g, "#…")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/^[>#]+\s?/gm, "").replace(/(\*\*|__|~~|`)/g, "")
    .replace(/\s+/g, " ").trim();
}

/** Ausschnitt um den ersten Treffer, alle Suchwörter als { h: true } markiert. Kein HTML – die Oberfläche rendert Text. */
export function makeSnippet(text: string, tokens: string[], width = 150): Seg[] {
  const src = plain(text);
  if (!src) return [];
  const words = tokens.filter(Boolean).sort((a, b) => b.length - a.length);
  const re = words.length ? new RegExp(words.map(reEscape).join("|"), "giu") : null;
  let first = -1;
  if (re) { const m = re.exec(src); if (m) first = m.index; }
  let start = 0;
  if (first > width * 0.35) {
    start = Math.max(0, first - Math.floor(width * 0.3));
    const sp = src.indexOf(" ", start); // an Wortgrenze beginnen
    if (sp >= 0 && sp < first) start = sp + 1;
  }
  let end = Math.min(src.length, start + width);
  if (end < src.length) { const sp = src.lastIndexOf(" ", end); if (sp > start + width * 0.6) end = sp; }
  const slice = src.slice(start, end);
  const segs: Seg[] = [];
  if (start > 0) segs.push({ t: "…" });
  if (!re) segs.push({ t: slice });
  else {
    let last = 0;
    const r2 = new RegExp(re.source, "giu");
    for (let m = r2.exec(slice); m; m = r2.exec(slice)) {
      if (m[0] === "") { r2.lastIndex++; continue; }
      if (m.index > last) segs.push({ t: slice.slice(last, m.index) });
      segs.push({ t: m[0], h: true });
      last = m.index + m[0].length;
    }
    if (last < slice.length) segs.push({ t: slice.slice(last) });
  }
  if (end < src.length) segs.push({ t: "…" });
  return segs;
}

/** Markiert Suchwörter in einem kurzen Titel (ohne Kürzen). */
export const highlight = (text: string, tokens: string[]): Seg[] => {
  const words = tokens.filter(Boolean).sort((a, b) => b.length - a.length);
  const src = String(text ?? "");
  if (!words.length || !src) return src ? [{ t: src }] : [];
  const re = new RegExp(words.map(reEscape).join("|"), "giu");
  const out: Seg[] = [];
  let last = 0;
  for (let m = re.exec(src); m; m = re.exec(src)) {
    if (m[0] === "") { re.lastIndex++; continue; }
    if (m.index > last) out.push({ t: src.slice(last, m.index) });
    out.push({ t: m[0], h: true });
    last = m.index + m[0].length;
  }
  if (last < src.length) out.push({ t: src.slice(last) });
  return out;
};

// ------------------------------------------------------------------ Punkte
/** Titel-Treffer zählt am meisten: genau > Anfang > Wortanfang > enthalten; Text-Treffer weniger. Höher = besser. */
export function scoreText(title: string, body: string, tokens: string[]): number {
  const t = title.toLowerCase(), b = body.toLowerCase();
  let score = 0;
  for (const raw of tokens) {
    const w = raw.toLowerCase();
    if (!w) continue;
    const i = t.indexOf(w);
    if (t === w) score += 100;
    else if (i === 0) score += 70;
    else if (i > 0 && /[\s\-_./#@:(]/.test(t[i - 1])) score += 50;
    else if (i > 0) score += 35;
    else if (b.includes(w)) score += 12;
  }
  return score;
}

/** Frische als kleiner Bonus (0–9): neuere Treffer rutschen bei gleichem Text-Treffer nach oben. */
export function recencyBonus(at: Date | string | null | undefined, now = Date.now()): number {
  if (!at) return 0;
  const days = (now - new Date(at).getTime()) / 86_400_000;
  if (!Number.isFinite(days)) return 0;
  return Math.max(0, 9 - Math.log2(1 + Math.max(0, days)));
}

// ------------------------------------------------------------------ Ratenbegrenzung pro Nutzer
export const SEARCH_RATE = { max: 90, windowMs: 60_000 } as const;

// ------------------------------------------------------------------ Kanal-Sichtbarkeit (wie access.channelPerms, aber gebündelt)
export interface ChanLite { id: string; type: string; parent_id: string | null }
export interface GuildAccess {
  userId: string; ownerId: string; everyoneRoleId: string; everyonePerms: number;
  memberRoles: { id: string; permissions: number }[]; timedOut: boolean;
}
export interface OverrideRow { channel_id: string; target_id: string; allow: number; deny: number }

/** Rechnet für alle Kanäle eines Servers die Sichtbarkeit aus (Threads erben die Überschreibungen des Eltern-Kanals). Kategorien zählen nicht als Inhalt. */
export function visibleChannels(chans: ChanLite[], overrides: OverrideRow[], a: GuildAccess): Set<string> {
  const byChan = new Map<string, OverrideRow[]>();
  for (const o of overrides) { const l = byChan.get(o.channel_id); if (l) l.push(o); else byChan.set(o.channel_id, [o]); }
  const out = new Set<string>();
  for (const c of chans) {
    if (c.type === "category") continue;
    const src = c.type === "thread" && c.parent_id ? c.parent_id : c.id;
    const perms = computePermissions({
      userId: a.userId, ownerId: a.ownerId, everyoneRoleId: a.everyoneRoleId, everyonePerms: a.everyonePerms,
      memberRoles: a.memberRoles, overrides: (byChan.get(src) ?? []).map((o) => ({ target_id: o.target_id, allow: Number(o.allow), deny: Number(o.deny) })),
      timedOut: a.timedOut,
    });
    if (has(perms, P.VIEW_CHANNEL)) out.add(c.id);
  }
  return out;
}
