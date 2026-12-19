// Reine Chat-Logik (ohne Datenbank): Such-Operatoren, Zeitangaben, Rollen-Erwähnungen, Benachrichtigungs-Stufen, Umfragen.

// ---------------------------------------------------------------- Suche
export interface SearchQuery {
  text: string;
  from: string[];      // Nutzername oder Anzeigename (Teiltext) bzw. <@id>
  in: string[];        // Kanalname
  has: Set<"file" | "image" | "link" | "poll" | "pin" | "voice" | "video" | "sticker">;
  before?: Date;
  after?: Date;
}

const HAS_ALIAS: Record<string, SearchQuery["has"] extends Set<infer T> ? T : never> = {
  file: "file", datei: "file", anhang: "file", image: "image", bild: "image", link: "link", url: "link", poll: "poll", umfrage: "poll",
  pin: "pin", pinned: "pin", angepinnt: "pin", voice: "voice", sprachnachricht: "voice", audio: "voice", video: "video", sticker: "sticker",
};

function parseDay(s: string, endOfDay: boolean): Date | undefined {
  const t = s.trim().toLowerCase();
  const now = new Date();
  const mk = (y: number, m: number, d: number) => new Date(y, m, d, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0);
  if (t === "heute" || t === "today") return mk(now.getFullYear(), now.getMonth(), now.getDate());
  if (t === "gestern" || t === "yesterday") return mk(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return mk(+m[1], +m[2] - 1, +m[3]);
  m = t.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (m) return mk(+m[3], +m[2] - 1, +m[1]);
  m = t.match(/^(\d{1,2})\.(\d{1,2})\.$/);
  if (m) return mk(now.getFullYear(), +m[2] - 1, +m[1]);
  return undefined;
}

/** Zerlegt „von:anna in:allgemein hat:datei vor:2026-01-01 Rechnung“ in Operatoren und Freitext. Operatoren deutsch oder englisch. */
export function parseSearchQuery(raw: string): SearchQuery {
  const out: SearchQuery = { text: "", from: [], in: [], has: new Set() };
  const rest: string[] = [];
  // Anführungszeichen für Werte mit Leerzeichen: von:"Anna Lena"
  const re = /(\S+?):(?:"([^"]*)"|(\S+))|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    if (m[4] !== undefined) { rest.push(m[4]); continue; }
    const key = m[1].toLowerCase(); const val = (m[2] ?? m[3] ?? "").trim();
    if (!val) continue;
    if (["von", "from", "autor"].includes(key)) out.from.push(val.replace(/^@/, ""));
    else if (["in", "kanal"].includes(key)) out.in.push(val.replace(/^#/, ""));
    else if (["hat", "has"].includes(key)) { const h = HAS_ALIAS[val.toLowerCase()]; if (h) out.has.add(h); else rest.push(m[0]); }
    else if (["vor", "before"].includes(key)) { const d = parseDay(val, false); if (d) out.before = d; else rest.push(m[0]); }
    else if (["nach", "after"].includes(key)) { const d = parseDay(val, true); if (d) out.after = d; else rest.push(m[0]); }
    else if (["am", "on"].includes(key)) { const a = parseDay(val, false), b = parseDay(val, true); if (a && b) { out.after = new Date(a.getTime() - 1); out.before = new Date(b.getTime() + 1); } else rest.push(m[0]); }
    else rest.push(m[0]);
  }
  out.text = rest.join(" ").trim();
  return out;
}

// ---------------------------------------------------------------- Zeitangaben für /remind und /plan
/** „10m“, „2h“, „1d“, „1h30m“, „in 20 minuten“ → Millisekunden. */
export function parseDuration(s: string): number | null {
  const t = s.trim().toLowerCase().replace(/^in\s+/, "");
  const unit = (u: string) => (/^(s|sek|sekunden?)$/.test(u) ? 1000 : /^(m|min|minuten?)$/.test(u) ? 60_000 : /^(h|std|stunden?)$/.test(u) ? 3_600_000 : /^(d|t|tage?n?)$/.test(u) ? 86_400_000 : /^(w|wochen?)$/.test(u) ? 604_800_000 : 0);
  const re = /(\d+(?:[.,]\d+)?)\s*([a-zäöü]+)/g;
  let total = 0, any = false, last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    if (t.slice(last, m.index).trim()) return null;
    const u = unit(m[2]); if (!u) return null;
    total += parseFloat(m[1].replace(",", ".")) * u; any = true; last = re.lastIndex;
  }
  if (!any || t.slice(last).trim()) return null;
  return Math.round(total);
}

/** Liest eine Zeitangabe am Anfang: „10m text“, „18:30 text“, „morgen 9:00 text“, „2026-01-05 14:00 text“. Gibt Zeit + Resttext. */
export function parseWhen(input: string, now = new Date()): { at: Date; rest: string } | null {
  const s = input.trim();
  let m = s.match(/^((?:in\s+)?\d+(?:[.,]\d+)?\s*[a-zäöü]+(?:\s*\d+\s*[a-zäöü]+)*)(?:\s+|$)([\s\S]*)$/i);
  // Dauer: nur wenn der gesamte Zeitteil eine Dauer ist (verhindert, dass „10 Äpfel“ als Zeit gilt)
  if (m) {
    for (let take = m[1]; take; ) {
      const d = parseDuration(take);
      if (d) return { at: new Date(now.getTime() + d), rest: (s.slice(take.length)).trim() };
      const cut = take.replace(/\s*\d+\s*[a-zäöü]+$/i, ""); if (cut === take) break; take = cut;
    }
  }
  m = s.match(/^(heute|morgen|übermorgen|uebermorgen)?\s*(?:um\s+)?(\d{1,2})(?::(\d{2}))?\s*(?:uhr)?(?:\s+|$)([\s\S]*)$/i);
  if (m && (m[1] || m[3] !== undefined || /uhr/i.test(s.slice(0, 12)))) {
    const h = +m[2], min = m[3] ? +m[3] : 0;
    if (h > 23 || min > 59) return null;
    const at = new Date(now); at.setHours(h, min, 0, 0);
    const day = (m[1] ?? "").toLowerCase();
    if (day === "morgen") at.setDate(at.getDate() + 1);
    else if (day.startsWith("über") || day.startsWith("ueber")) at.setDate(at.getDate() + 2);
    else if (!day && at.getTime() <= now.getTime()) at.setDate(at.getDate() + 1);
    return { at, rest: m[4].trim() };
  }
  m = s.match(/^(\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.(?:\d{4})?)\s+(\d{1,2}):(\d{2})(?:\s+|$)([\s\S]*)$/);
  if (m) {
    const day = parseDay(m[1], false); if (!day) return null;
    day.setHours(+m[2], +m[3], 0, 0);
    return { at: day, rest: m[4].trim() };
  }
  return null;
}

// ---------------------------------------------------------------- Erwähnungen
const ROLE_MENTION = /<@&([a-z0-9_]+)>/g;
export const roleMentionIds = (content: string) => [...new Set([...content.matchAll(ROLE_MENTION)].map((m) => m[1]))];
export const userMentionIds = (content: string) => [...new Set([...content.matchAll(/<@([a-z0-9_]+)>/g)].map((m) => m[1]))];

/** Rollen, die der Absender nicht erwähnen darf, werden zu Klartext „@Name“ entschärft. */
export function sanitizeRoleMentions(content: string, roles: { id: string; name: string; mentionable: boolean }[], canMentionAll: boolean): string {
  const map = new Map(roles.map((r) => [r.id, r]));
  return content.replace(ROLE_MENTION, (full, rid: string) => {
    const r = map.get(rid);
    if (!r) return "@unbekannte-rolle";
    return r.mentionable || canMentionAll ? full : `@​${r.name}`;
  });
}

/** Wird `userId` von dieser Nachricht erwähnt (direkt, @everyone/@here oder über eine eigene Rolle)? */
export function mentionsUser(content: string, userId: string, roleIds: string[] = []): boolean {
  if (content.includes(`<@${userId}>`) || /(^|\s)@(everyone|here)\b/.test(content)) return true;
  return roleMentionIds(content).some((r) => roleIds.includes(r));
}

// ---------------------------------------------------------------- Benachrichtigungs-Einstellungen
export type NotifyLevel = "all" | "mentions" | "none";
export interface NotifyPref { level: NotifyLevel; until: Date | string | null }

/** Wirksame Stufe: Kanal vor Server vor Standard „all“. Abgelaufene Stummschaltung zählt nicht. */
export function effectiveNotify(channel: NotifyPref | undefined, guild: NotifyPref | undefined, now = new Date()): NotifyLevel {
  for (const p of [channel, guild]) {
    if (!p) continue;
    if (p.until && new Date(p.until).getTime() <= now.getTime()) continue;
    return p.level;
  }
  return "all";
}

/** Soll bei dieser Nachricht ein Hinweis (Ton/Badge) erscheinen? */
export function shouldAlert(level: NotifyLevel, mentioned: boolean): boolean {
  return level === "all" || (level === "mentions" && mentioned);
}

// ---------------------------------------------------------------- Umfragen & Sprachnachrichten
export interface PollData { question: string; options: string[]; multi: boolean; endsAt?: string | null; closedAt?: string | null }
export function pollIsClosed(p: { endsAt?: string | null; closedAt?: string | null } | undefined, now = new Date()): boolean {
  if (!p) return false;
  if (p.closedAt) return true;
  return !!p.endsAt && new Date(p.endsAt).getTime() <= now.getTime();
}

export function cleanWaveform(w: unknown): number[] {
  if (!Array.isArray(w)) return [];
  return w.slice(0, 96).map((x) => Math.max(0, Math.min(255, Math.round(Number(x) || 0))));
}
