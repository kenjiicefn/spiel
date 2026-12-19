/** OAuth2-Kern ohne Datenbank: PKCE, Autorisierungs-URL, Token-Tausch, Erneuerung. Getestet gegen einen Mock-Server. */
import crypto from "node:crypto";
import type { OAuth2Auth, ProviderDef } from "./providers.js";

export interface AppCreds {
  clientId: string;
  clientSecret: string;
  params?: Record<string, string>;
  /** nur für „Eigener OAuth2-Dienst“ */
  custom?: { authorizeUrl: string; tokenUrl: string; scopes?: string; userInfoUrl?: string; pkce?: boolean; tokenAuth?: "body" | "basic" };
}
export interface TokenSet { access_token: string; refresh_token?: string; token_type?: string; scope?: string; expires_at: string | null; raw: any }
export type FetchLike = (url: string, init?: any) => Promise<{ ok: boolean; status: number; headers: { get(n: string): string | null }; text(): Promise<string> }>;

const b64url = (b: Buffer) => b.toString("base64url");
export function pkcePair() {
  const verifier = b64url(crypto.randomBytes(48));
  const challenge = b64url(crypto.createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
}
export const pkceChallenge = (verifier: string) => b64url(crypto.createHash("sha256").update(verifier).digest());
export const newState = () => b64url(crypto.randomBytes(32));

/** {shop} usw. ersetzen; Werte werden geprüft, damit keine fremden Hosts eingeschleust werden. */
export function fillUrl(template: string, params: Record<string, string> = {}): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => {
    const v = (params[k] ?? "").trim();
    if (!v) throw new Error(`Parameter „${k}“ fehlt`);
    if (!/^[a-zA-Z0-9.-]+$/.test(v)) throw new Error(`Parameter „${k}“ enthält ungültige Zeichen`);
    return v;
  });
}

/** Effektive OAuth-Spezifikation (inkl. eigener OAuth2-Dienst). */
export function resolveSpec(def: ProviderDef, app: AppCreds): OAuth2Auth {
  if (def.auth.type === "oauth2") return def.auth;
  if (def.auth.type === "custom_oauth2") {
    const c = app.custom;
    if (!c?.authorizeUrl || !c?.tokenUrl) throw new Error("Autorisierungs- und Token-URL fehlen");
    return {
      type: "oauth2", authorizeUrl: c.authorizeUrl, tokenUrl: c.tokenUrl, pkce: c.pkce ?? true, tokenAuth: c.tokenAuth ?? "body",
      scopes: (c.scopes ?? "").split(/[\s,]+/).filter(Boolean),
      userInfo: c.userInfoUrl ? { url: c.userInfoUrl, name: ["name", "display_name", "username", "login", "email", "preferred_username"], id: ["id", "sub"], avatar: ["picture", "avatar_url"] } : undefined,
    };
  }
  throw new Error(`${def.name} nutzt kein OAuth2`);
}

export function buildAuthorizeUrl(spec: OAuth2Auth, app: AppCreds, o: { redirectUri: string; state: string; codeChallenge?: string }): string {
  const u = new URL(fillUrl(spec.authorizeUrl, app.params));
  u.searchParams.set(spec.clientIdParam ?? "client_id", app.clientId);
  u.searchParams.set("redirect_uri", o.redirectUri);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("state", o.state);
  if (spec.scopes.length) u.searchParams.set("scope", spec.scopes.join(spec.scopeSeparator ?? " "));
  if (spec.pkce && o.codeChallenge) { u.searchParams.set("code_challenge", o.codeChallenge); u.searchParams.set("code_challenge_method", "S256"); }
  for (const [k, v] of Object.entries(spec.extraParams ?? {})) u.searchParams.set(k, v);
  return u.toString();
}

/** Punkt-Pfad lesen („items.0.snippet.title“). */
export function getPath(obj: any, path: string): any {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
export const firstPath = (obj: any, paths: string[] = []) => { for (const p of paths) { const v = getPath(obj, p); if (v != null && v !== "") return v; } return undefined; };

export function parseTokenResponse(text: string, contentType: string | null, now = Date.now()): TokenSet {
  let raw: any;
  if ((contentType ?? "").includes("json") || text.trim().startsWith("{")) raw = JSON.parse(text);
  else raw = Object.fromEntries(new URLSearchParams(text));
  if (raw.error) throw new Error(`${raw.error}${raw.error_description ? `: ${raw.error_description}` : ""}`);
  // manche Anbieter (Slack) verpacken den Nutzer-Token, Slack meldet ok:false
  if (raw.ok === false) throw new Error(raw.error ?? "Token-Abruf abgelehnt");
  const access = raw.access_token ?? raw.data?.access_token;
  if (!access) throw new Error("Antwort enthält kein access_token");
  const exp = Number(raw.expires_in ?? raw.data?.expires_in);
  return {
    access_token: access,
    refresh_token: raw.refresh_token ?? raw.data?.refresh_token ?? undefined,
    token_type: raw.token_type,
    scope: typeof raw.scope === "string" ? raw.scope : Array.isArray(raw.scope) ? raw.scope.join(" ") : undefined,
    expires_at: Number.isFinite(exp) && exp > 0 ? new Date(now + exp * 1000).toISOString() : null,
    raw,
  };
}

async function tokenRequest(spec: OAuth2Auth, app: AppCreds, params: Record<string, string>, fetchImpl: FetchLike): Promise<TokenSet> {
  const body: Record<string, string> = { ...params };
  const headers: Record<string, string> = { Accept: "application/json" };
  if (spec.tokenAuth === "basic") {
    headers.Authorization = "Basic " + Buffer.from(`${encodeURIComponent(app.clientId)}:${encodeURIComponent(app.clientSecret)}`).toString("base64");
    if (spec.clientIdParam) body[spec.clientIdParam] = app.clientId;
  } else {
    body[spec.clientIdParam ?? "client_id"] = app.clientId;
    body[spec.clientSecretParam ?? "client_secret"] = app.clientSecret;
  }
  let payload: string;
  if (spec.tokenFormat === "json") { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
  else { headers["Content-Type"] = "application/x-www-form-urlencoded"; payload = new URLSearchParams(body).toString(); }
  const res = await fetchImpl(fillUrl(spec.tokenUrl, app.params), { method: "POST", headers, body: payload, signal: AbortSignal.timeout(15_000) });
  const text = await res.text();
  if (!res.ok) {
    let msg = text.slice(0, 300);
    try { const j = JSON.parse(text); msg = j.error_description ?? j.error?.message ?? j.error ?? msg; } catch { /* Text */ }
    throw new Error(`Token-Endpunkt antwortete ${res.status}: ${msg}`);
  }
  return parseTokenResponse(text, res.headers.get("content-type"));
}

export function exchangeCode(spec: OAuth2Auth, app: AppCreds, o: { code: string; redirectUri: string; codeVerifier?: string | null }, fetchImpl: FetchLike = fetch as any) {
  const p: Record<string, string> = { grant_type: "authorization_code", code: o.code, redirect_uri: o.redirectUri };
  if (o.codeVerifier) p.code_verifier = o.codeVerifier;
  return tokenRequest(spec, app, p, fetchImpl);
}

export async function refreshTokens(spec: OAuth2Auth, app: AppCreds, refreshToken: string, fetchImpl: FetchLike = fetch as any): Promise<TokenSet> {
  const t = await tokenRequest(spec, app, { grant_type: "refresh_token", refresh_token: refreshToken }, fetchImpl);
  // Viele Anbieter geben keinen neuen Refresh-Token zurück → alten behalten
  return { ...t, refresh_token: t.refresh_token ?? refreshToken };
}

/** Token läuft innerhalb von `skewMs` ab? */
export const needsRefresh = (expiresAt: string | Date | null | undefined, now = Date.now(), skewMs = 120_000) =>
  !!expiresAt && new Date(expiresAt).getTime() - skewMs <= now;

/**
 * Liefert einen gültigen Access-Token und erneuert ihn bei Bedarf (gleichzeitige Aufrufe teilen sich eine Erneuerung).
 * `save` persistiert die neuen Token.
 */
const inflight = new Map<string, Promise<string>>();
export async function ensureFreshToken(o: {
  key: string; spec: OAuth2Auth; app: AppCreds; tokens: { access_token: string; refresh_token?: string }; expiresAt: string | Date | null;
  save: (t: TokenSet) => Promise<void>; fetchImpl?: FetchLike; now?: number;
}): Promise<string> {
  if (!needsRefresh(o.expiresAt, o.now)) return o.tokens.access_token;
  if (!o.tokens.refresh_token) throw new Error("Token abgelaufen und kein Refresh-Token vorhanden – bitte neu verbinden");
  const running = inflight.get(o.key);
  if (running) return running;
  const p = (async () => {
    const t = await refreshTokens(o.spec, o.app, o.tokens.refresh_token!, o.fetchImpl);
    await o.save(t);
    return t.access_token;
  })().finally(() => inflight.delete(o.key));
  inflight.set(o.key, p);
  return p;
}
