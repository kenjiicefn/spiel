/**
 * Auto-Mod: Regeln pro Server (Wörter, Links, Spam-Rate, Massen-Erwähnungen).
 * Die Auswertung (`evaluateRules`) ist reine Logik und unit-getestet; `enforceAutomod` ist der einzige Haken
 * im Nachrichtenpfad (routes/messages.ts) und prüft nur normale Nutzer-Nachrichten in Server-Kanälen.
 */
import { z } from "zod";
import { sql } from "./db.js";
import { P, has } from "./perms.js";
import { HttpError, audit } from "./access.js";

export type RuleKind = "words" | "links" | "spam" | "mentions";
export type RuleAction = "block" | "timeout";
export interface Rule { id: string; name: string; kind: RuleKind; config: any; action: RuleAction; timeout_minutes: number; enabled: boolean }
export interface Violation { rule: Rule; reason: string }

/** Eingabe für Anlegen/Ändern – streng validiert, damit Konfigurationen klein und ReDoS-sicher bleiben. */
export const ruleInput = z.object({
  name: z.string().trim().min(1).max(60),
  kind: z.enum(["words", "links", "spam", "mentions"]),
  config: z.object({
    words: z.array(z.string().trim().min(1).max(40)).max(200).optional(),
    wholeWord: z.boolean().optional(),
    allow: z.array(z.string().trim().toLowerCase().min(3).max(80)).max(100).optional(),
    max: z.number().int().min(1).max(100).optional(),
    seconds: z.number().int().min(2).max(300).optional(),
  }).default({}),
  action: z.enum(["block", "timeout"]).default("block"),
  timeoutMinutes: z.number().int().min(1).max(1440).default(10),
  enabled: z.boolean().default(true),
}).superRefine((v, ctx) => {
  if (v.kind === "words" && !v.config.words?.length) ctx.addIssue({ code: "custom", message: "Mindestens ein Wort angeben", path: ["config", "words"] });
});

/** Kleinschreibung, ohne Akzente und unsichtbare Zeichen – gegen einfache Umgehungen. */
export function normalizeText(s: string): string {
  return s.normalize("NFKD").replace(/[̀-ͯ​-‏⁠﻿­]/g, "").toLowerCase();
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Erstes verbotenes Wort (oder null). Ganzes-Wort-Modus nutzt Unicode-Grenzen. */
export function matchWord(content: string, words: string[], wholeWord = true): string | null {
  const text = normalizeText(content);
  for (const w of words) {
    const n = normalizeText(w).trim();
    if (!n) continue;
    if (!wholeWord) { if (text.includes(n)) return w; continue; }
    if (new RegExp(`(?<![\\p{L}\\p{N}])${esc(n)}(?![\\p{L}\\p{N}])`, "u").test(text)) return w;
  }
  return null;
}

const TLDS = "com|net|org|de|io|gg|me|ly|co|app|dev|xyz|info|ru|tk|cc|to|link|click|shop|top|biz|eu|at|ch";
const LINK_RE = new RegExp(`(?:https?:\\/\\/|www\\.)[^\\s<>"')\\]]+|\\b[a-z0-9-]{2,}(?:\\.[a-z0-9-]+)*\\.(?:${TLDS})\\b(?:\\/[^\\s<>"')\\]]*)?`, "gi");

/** Hostnamen aller Links im Text (kleingeschrieben, ohne www). */
export function linkHosts(content: string): string[] {
  const out: string[] = [];
  for (const m of content.match(LINK_RE) ?? []) {
    const raw = /^https?:\/\//i.test(m) ? m : `http://${m}`;
    try { out.push(new URL(raw).hostname.toLowerCase().replace(/^www\./, "")); } catch { /* ignorieren */ }
  }
  return out;
}

/** Erster Link, dessen Host nicht erlaubt ist (Unterdomains erlaubter Domains sind erlaubt). */
export function disallowedLink(content: string, allow: string[] = []): string | null {
  const ok = allow.map((d) => d.replace(/^www\./, "").toLowerCase());
  for (const h of linkHosts(content)) if (!ok.some((d) => h === d || h.endsWith("." + d))) return h;
  return null;
}

export function countMentions(content: string): number {
  return (content.match(/<@[a-z0-9]+>|@everyone|@here|@[a-z0-9_.]{2,32}/gi) ?? []).length;
}

/** Merkt sich Sendezeiten pro Person und Server (im Speicher). */
export class SpamTracker {
  private hits = new Map<string, number[]>();
  /** Zeichnet eine Nachricht auf; ältere Einträge als `keepMs` werden verworfen. */
  record(key: string, now: number, keepMs: number): void {
    const arr = (this.hits.get(key) ?? []).filter((t) => now - t < keepMs);
    arr.push(now);
    this.hits.set(key, arr);
    if (this.hits.size > 5000) for (const [k, v] of this.hits) if (!v.length || now - v[v.length - 1] > 10 * 60_000) this.hits.delete(k);
  }
  /** Anzahl der Nachrichten im Zeitfenster (inkl. der zuletzt aufgezeichneten). */
  count(key: string, now: number, windowMs: number): number {
    return (this.hits.get(key) ?? []).filter((t) => now - t < windowMs).length;
  }
  reset() { this.hits.clear(); }
}
export const spam = new SpamTracker();

export interface EvalCtx { content: string; key: string; now: number }

/** Wertet alle aktiven Regeln aus; die erste Verletzung gewinnt. */
export function evaluateRules(rules: Rule[], ctx: EvalCtx, tracker: SpamTracker = spam): Violation | null {
  // Spam-Zähler immer einmal pro Nachricht, auch wenn eine andere Regel zuerst greift
  const maxWindow = Math.max(0, ...rules.filter((r) => r.enabled && r.kind === "spam").map((r) => (r.config.seconds ?? 10) * 1000));
  if (maxWindow) tracker.record(ctx.key, ctx.now, maxWindow);
  for (const r of rules) {
    if (!r.enabled) continue;
    const c = r.config ?? {};
    if (r.kind === "words") {
      if (matchWord(ctx.content, c.words ?? [], c.wholeWord !== false)) return { rule: r, reason: "ein nicht erlaubtes Wort" };
    } else if (r.kind === "links") {
      const h = disallowedLink(ctx.content, c.allow ?? []);
      if (h) return { rule: r, reason: "ein nicht erlaubter Link" };
    } else if (r.kind === "mentions") {
      if (countMentions(ctx.content) > (c.max ?? 5)) return { rule: r, reason: "zu viele Erwähnungen" };
    } else if (r.kind === "spam") {
      if (tracker.count(ctx.key, ctx.now, (c.seconds ?? 10) * 1000) > (c.max ?? 5)) return { rule: r, reason: "zu viele Nachrichten in kurzer Zeit" };
    }
  }
  return null;
}

export async function loadRules(guildId: string): Promise<Rule[]> {
  return (await sql`SELECT id, name, kind, config, action, timeout_minutes, enabled FROM automod_rules WHERE guild_id = ${guildId} AND enabled ORDER BY created_at`) as any;
}

/**
 * Haken für routes/messages.ts. Wirft 403 mit verständlicher Meldung, wenn eine Regel greift.
 * Ausgenommen: Personen mit „Nachrichten verwalten“ oder Administrator (perms enthält diese Bits).
 */
export async function enforceAutomod(o: { guildId: string | null; channelId: string; userId: string; perms: number; content: string; now?: number }) {
  if (!o.guildId || !o.content) return;
  if (has(o.perms, P.MANAGE_MESSAGES) || has(o.perms, P.ADMINISTRATOR)) return;
  const rules = await loadRules(o.guildId);
  if (!rules.length) return;
  const v = evaluateRules(rules, { content: o.content, key: `${o.guildId}:${o.userId}`, now: o.now ?? Date.now() });
  if (!v) return;
  await sql`UPDATE automod_rules SET hits = hits + 1 WHERE id = ${v.rule.id}`;
  await audit(o.guildId, null, "automod.block", o.userId, { rule: v.rule.name, kind: v.rule.kind, channelId: o.channelId, action: v.rule.action }).catch(() => {});
  let extra = "";
  if (v.rule.action === "timeout") {
    await sql`UPDATE members SET timeout_until = ${new Date(Date.now() + v.rule.timeout_minutes * 60_000)} WHERE guild_id = ${o.guildId} AND user_id = ${o.userId}`;
    await audit(o.guildId, null, "automod.timeout", o.userId, { rule: v.rule.name, minutes: v.rule.timeout_minutes }).catch(() => {});
    extra = ` Du wurdest für ${v.rule.timeout_minutes} Min. stummgeschaltet.`;
  }
  throw new HttpError(403, `Auto-Mod („${v.rule.name}“): Deine Nachricht enthält ${v.reason} und wurde nicht gesendet.${extra}`);
}
