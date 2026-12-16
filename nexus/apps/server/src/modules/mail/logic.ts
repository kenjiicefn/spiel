/** Reine Hilfsfunktionen des Posteingangs (ohne Datenbank) – gut testbar. */
import crypto from "node:crypto";
import type { Addr } from "./mime.js";

export const SUBJECT_PREFIX = /^\s*((re|aw|antwort|fwd?|wg|tr|sv|vs)(\[\d+\])?\s*:\s*)+/i;
export const normalizeSubject = (s: string) => s.replace(SUBJECT_PREFIX, "").replace(/\s+/g, " ").trim().toLowerCase();
export const isReplySubject = (s: string) => SUBJECT_PREFIX.test(s);
export const replySubject = (s: string) => (/^\s*(re|aw)\s*:/i.test(s) ? s.trim() : `Re: ${s.trim()}`.trim());
export const forwardSubject = (s: string) => (/^\s*(fwd?|wg)\s*:/i.test(s) ? s.trim() : `Fwd: ${s.trim()}`.trim());

export const snippetOf = (text: string, n = 200) => text.replace(/\s+/g, " ").trim().slice(0, n);
const h = (s: string) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 16);

/** Fallback-Thread-ID: Wurzel der References-Kette, sonst eigene Message-ID, sonst Betreff (nur bei Antworten). */
export function rootThreadKey(m: { messageId: string | null; inReplyTo: string | null; references: string[]; subject: string; accountId: string }): string {
  const root = m.references[0] ?? m.inReplyTo ?? m.messageId;
  if (root) return "m" + h(m.accountId + root);
  return "s" + h(m.accountId + normalizeSubject(m.subject) + (isReplySubject(m.subject) ? "" : Math.random()));
}

export const addrLine = (a: Addr) => (a.name ? `${a.name} <${a.address}>` : a.address);
export const addrList = (l: Addr[]) => l.map(addrLine).join(", ");

/** Zitat für Antworten: „Am … schrieb …:“ + eingerückter Text. */
export function quoteReply(m: { from_name: string; from_addr: string; sent_at: Date | string; body_text: string }, locale = "de-DE"): string {
  const when = new Date(m.sent_at).toLocaleString(locale, { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Berlin" });
  const who = m.from_name ? `${m.from_name} <${m.from_addr}>` : m.from_addr;
  return `\n\nAm ${when} schrieb ${who}:\n` + m.body_text.trim().split(/\r?\n/).slice(0, 200).map((l) => "> " + l).join("\n");
}
export function forwardBody(m: { from_name: string; from_addr: string; sent_at: Date | string; subject: string; to_addrs: Addr[]; body_text: string }): string {
  const when = new Date(m.sent_at).toLocaleString("de-DE", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Berlin" });
  return `\n\n---------- Weitergeleitete Nachricht ----------\nVon: ${m.from_name ? `${m.from_name} <${m.from_addr}>` : m.from_addr}\nDatum: ${when}\nBetreff: ${m.subject}\nAn: ${addrList(m.to_addrs)}\n\n${m.body_text.trim()}`;
}

/** Antwort an alle: Absender + alle Empfänger außer dem eigenen Konto. */
export function replyRecipients(m: { from_addr: string; to_addrs: Addr[]; cc_addrs: Addr[]; direction: string }, me: string, all: boolean): { to: string[]; cc: string[] } {
  const self = me.toLowerCase();
  const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.toLowerCase()))].filter((x) => x !== self);
  if (m.direction === "out") return { to: uniq(m.to_addrs.map((a) => a.address)), cc: all ? uniq(m.cc_addrs.map((a) => a.address)) : [] };
  const to = uniq([m.from_addr]);
  const cc = all ? uniq([...m.to_addrs, ...m.cc_addrs].map((a) => a.address)).filter((x) => !to.includes(x)) : [];
  return { to: to.length ? to : [m.from_addr], cc };
}

/** Anzeigename aus Adresse für „Kunde anlegen“. */
export function nameFromAddr(name: string, address: string): { first_name: string; last_name: string } {
  let n = name.trim();
  if (!n) n = address.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  if (n.includes(",")) { const [l, f] = n.split(",").map((x) => x.trim()); return { first_name: f ?? "", last_name: l }; }
  const parts = n.split(/\s+/);
  return parts.length === 1 ? { first_name: "", last_name: parts[0] } : { first_name: parts.slice(0, -1).join(" "), last_name: parts[parts.length - 1] };
}

/** Passwörter/Zugangsdaten aus Fehlermeldungen entfernen. */
export const redact = (msg: string, ...secrets: string[]) => secrets.filter((s) => s && s.length >= 3).reduce((m, s) => m.split(s).join("***"), String(msg)).slice(0, 300);

export function isShared(a: { share_mode: string }) { return a.share_mode !== "none"; }
