/** Sicherheits-Bausteine für den HTTP-Server: Antwort-Header (CSP, nosniff …) und Herkunftsprüfung für Socket.IO. */
import type { FastifyInstance } from "fastify";
import { config } from "./config.js";

/** Content-Security-Policy für die ausgelieferte Web-App (HTML-Dokumente). Skripte nur von der eigenen Herkunft. */
export const APP_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' ws: wss:",
  "frame-src 'self' https://www.youtube-nocookie.com https://open.spotify.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

/** Setzt Standard-Sicherheitsheader auf jede Antwort (bereits gesetzte Werte, z. B. strengere der öffentlichen Seiten, bleiben). */
export function registerSecurityHeaders(app: FastifyInstance) {
  app.addHook("onSend", async (_req, reply, payload) => {
    const set = (k: string, v: string) => { if (!reply.hasHeader(k)) reply.header(k, v); };
    set("X-Content-Type-Options", "nosniff");
    set("Referrer-Policy", "strict-origin-when-cross-origin");
    set("X-Frame-Options", "SAMEORIGIN");
    set("Permissions-Policy", "camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=()");
    set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    if (config.secureCookies) set("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
    const type = String(reply.getHeader("content-type") ?? "");
    if (type.startsWith("text/html")) set("Content-Security-Policy", APP_CSP);
    return payload;
  });
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

/**
 * Darf diese Browser-Herkunft eine Socket.IO-Verbindung aufbauen? Verhindert, dass fremde Webseiten
 * mit dem Cookie einer angemeldeten Person eine Echtzeit-Verbindung öffnen (Cross-Site WebSocket Hijacking).
 * Ohne Origin-Header oder ohne Sitzungs-Cookie (Desktop-App, Brücke, Skripte) ist die Verbindung erlaubt – sie braucht ohnehin ein gültiges Token.
 */
export function originAllowed(origin: string | undefined, host: string | undefined, cookie?: string, publicUrl = config.publicUrl, strict = config.secureCookies): boolean {
  if (!origin) return true;
  // Nur wenn die Verbindung sich auf das Sitzungs-Cookie stützt, ist eine Herkunftsprüfung nötig (Token im Handshake kann eine fremde Seite nicht kennen)
  if (!cookie || !cookie.includes("nexus_session=")) return true;
  let o: URL;
  try { o = new URL(origin); } catch { return false; }
  if (host && o.host === host) return true;
  try { if (o.origin === new URL(publicUrl).origin) return true; } catch { /* ignorieren */ }
  const extra = (process.env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (extra.includes(o.origin)) return true;
  // Entwicklung: Vite-Proxy (Origin localhost:5173, Host localhost:3000)
  if (!strict && LOOPBACK.has(o.hostname)) return true;
  return false;
}

/**
 * Schwärzt Geheimnisse in URLs für Logs: Token in Query-Parametern und geheime Pfadsegmente
 * (Webhooks, Freigabelinks, öffentliche Formulare, Kalender-Abos, Stornolinks).
 */
export function redactUrl(url: string): string {
  const [path, query] = url.split("?", 2);
  let p = path
    .replace(/^(\/api\/(?:webhooks|hooks\/automation)\/[^/]+\/)[^/]+/, "$1[token]")
    .replace(/^(\/api\/hooks\/(?!automation\/)[^/]+\/)[^/]+/, "$1[token]")
    .replace(/^(\/api\/public\/(?:share|forms)\/)[^/]+/, "$1[token]")
    .replace(/^(\/api\/calendar\/feed\/)[^/]+/, "$1[token].ics")
    .replace(/^(\/portal\/)(?!api\/)[A-Za-z0-9_-]{20,}/, "$1[token]")
    .replace(/^(\/api\/public\/book\/[^/]+\/cancel\/)[^/]+/, "$1[token]");
  if (!query) return p;
  const q = query.replace(/(^|&)(token|access_token|api_key|apikey|key|secret|password|code|state)=[^&]*/gi, "$1$2=[redacted]");
  return `${p}?${q}`;
}

/**
 * Welchen Proxys wird X-Forwarded-For geglaubt? Standard: nur lokale/private Adressen (Reverse-Proxy auf demselben Rechner bzw. im selben Netz).
 * Sonst könnte jeder per Header eine beliebige Absender-Adresse vortäuschen und so Ratenbegrenzung und Login-Sperren umgehen.
 * TRUST_PROXY=0 → nie, =1 → immer (nicht empfohlen), sonst Liste/CIDR wie bei proxy-addr.
 */
export function trustProxySetting(env = process.env.TRUST_PROXY): boolean | string {
  if (env === undefined || env === "") return "loopback,linklocal,uniquelocal";
  if (env === "0" || env === "false") return false;
  if (env === "1" || env === "true") return true;
  return env;
}
