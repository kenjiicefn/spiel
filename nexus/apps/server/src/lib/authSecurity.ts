/** Sicherheits-Bausteine für Anmeldung und API-Tokens (reine Logik, unit-getestet). */
import crypto from "node:crypto";
import { sha256 } from "./ids.js";

// ------------------------------------------------------------------ Brute-Force-Schutz

export interface LimitRule { max: number; windowMs: number }

/**
 * Zählt Fehlversuche pro Schlüssel (Benutzername+IP, Benutzername, IP) im Speicher.
 * `check` liefert die Wartezeit in Sekunden, wenn gesperrt ist – sonst 0.
 */
export class AttemptLimiter {
  private fails = new Map<string, number[]>();
  constructor(private rules: Record<string, LimitRule>) {}
  private prune(key: string, now: number, windowMs: number) {
    const arr = (this.fails.get(key) ?? []).filter((t) => now - t < windowMs);
    if (arr.length) this.fails.set(key, arr); else this.fails.delete(key);
    return arr;
  }
  /** keys: { kind → schlüssel }, z. B. { pair: "ip|name", user: "name", ip: "ip" } */
  check(keys: Record<string, string>, now = Date.now()): number {
    let wait = 0;
    for (const [kind, key] of Object.entries(keys)) {
      const r = this.rules[kind];
      if (!r) continue;
      const arr = this.prune(`${kind}:${key}`, now, r.windowMs);
      if (arr.length >= r.max) wait = Math.max(wait, Math.ceil((arr[arr.length - r.max] + r.windowMs - now) / 1000));
    }
    return wait;
  }
  fail(keys: Record<string, string>, now = Date.now()) {
    for (const [kind, key] of Object.entries(keys)) {
      if (!this.rules[kind]) continue;
      const k = `${kind}:${key}`;
      const arr = this.prune(k, now, this.rules[kind].windowMs);
      arr.push(now);
      this.fails.set(k, arr);
    }
    if (this.fails.size > 20000) this.fails.clear();
  }
  success(keys: Record<string, string>) {
    for (const [kind, key] of Object.entries(keys)) if (kind !== "ip") this.fails.delete(`${kind}:${key}`);
  }
  reset() { this.fails.clear(); }
}

const FIFTEEN = 15 * 60_000;
export const loginLimiter = new AttemptLimiter({
  pair: { max: 5, windowMs: FIFTEEN },      // dieselbe Person von derselben Adresse
  user: { max: 20, windowMs: FIFTEEN },     // verteilte Angriffe auf ein Konto
  ip: { max: 40, windowMs: FIFTEEN },       // eine Adresse probiert viele Konten
});
/** Passwort-/2FA-Prüfungen bei eingeloggten Sitzungen (Passwort ändern, 2FA aus, Benutzername). */
export const sensitiveLimiter = new AttemptLimiter({ user: { max: 6, windowMs: FIFTEEN } });

export const waitMessage = (secs: number) => `Zu viele Fehlversuche – bitte warte ${secs >= 90 ? Math.ceil(secs / 60) + " Minuten" : secs + " Sekunden"}.`;

// ------------------------------------------------------------------ 2FA-Wiederherstellungscodes

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // ohne i, l, o, 0, 1
export function generateRecoveryCodes(n = 10): string[] {
  return Array.from({ length: n }, () => {
    const b = crypto.randomBytes(10);
    const s = Array.from(b, (x) => ALPHABET[x % ALPHABET.length]).join("");
    return `${s.slice(0, 5)}-${s.slice(5)}`;
  });
}
export const normalizeRecoveryCode = (c: string) => c.toLowerCase().replace(/[^a-z0-9]/g, "");
export const hashRecoveryCode = (c: string) => sha256("recovery:" + normalizeRecoveryCode(c));
/** Ein 6-stelliger TOTP-Code ist kein Wiederherstellungscode. */
export const looksLikeTotp = (c: string) => /^\d{6}$/.test(c.trim());

// ------------------------------------------------------------------ API-Token-Rechte

export const TOKEN_SCOPES = ["read", "write", "full"] as const;
export type TokenScope = (typeof TOKEN_SCOPES)[number];

/** Konto-Endpunkte, die nie per API-Token erreichbar sind (nur mit Browser-Sitzung). */
const SESSION_ONLY = [/^\/api\/me\/tokens/, /^\/api\/me\/2fa/, /^\/api\/me\/username/, /^\/api\/me\/claude-abo/, /^\/api\/auth\//];
export const sessionOnlyPath = (url: string) => { const p = url.split("?")[0]; return SESSION_ONLY.some((r) => r.test(p)); };

/** Verwaltung (Server, Rollen, Mitglieder, Einladungen, Kanäle …) – „write“-Tokens dürfen sie nicht ändern. */
const ADMIN_PATHS = [
  /^\/api\/guilds\/[^/]+$/,
  /^\/api\/guilds\/[^/]+\/(roles|members|invites|automod|connectors|automations|claude-notes|claude-schedules|emojis|sounds|audit-log|admin)(\/|$)/,
  /^\/api\/channels\/[^/]+$/,
  /^\/api\/channels\/[^/]+\/(webhooks|claude-notes)(\/|$)/,
  /^\/api\/(automations|webhooks)\/[^/]+$/,
];

/** Darf ein Token mit diesem Recht die Anfrage ausführen? (Browser-Sitzungen: scope = null → immer ja.) */
export function scopeAllows(scope: TokenScope | null, method: string, url: string): boolean {
  if (scope === null) return true;
  if (sessionOnlyPath(url)) return false;
  const m = method.toUpperCase();
  const safe = m === "GET" || m === "HEAD" || m === "OPTIONS";
  if (scope === "read") return safe;
  if (scope === "write") return safe || !ADMIN_PATHS.some((r) => r.test(url.split("?")[0]));
  return true;
}

export const isTokenScope = (s: unknown): s is TokenScope => typeof s === "string" && (TOKEN_SCOPES as readonly string[]).includes(s);

// ------------------------------------------------------------------ Benutzername

export const USERNAME_RE = /^[a-z0-9_.]{2,32}$/;
export const USERNAME_COOLDOWN_DAYS = 7;
const RESERVED = new Set(["admin", "administrator", "root", "system", "claude", "nexus", "everyone", "here", "support", "moderator"]);
export const isReservedUsername = (u: string) => RESERVED.has(u.toLowerCase()) || /^wh_/.test(u);
/** Wann darf der Name wieder geändert werden? null = jetzt. */
export function usernameCooldownEnd(changedAt: Date | string | null, now = Date.now()): Date | null {
  if (!changedAt) return null;
  const end = new Date(changedAt).getTime() + USERNAME_COOLDOWN_DAYS * 86_400_000;
  return end > now ? new Date(end) : null;
}
