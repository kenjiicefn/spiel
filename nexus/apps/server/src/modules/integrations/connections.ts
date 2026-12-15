/** Gespeicherte App-Zugangsdaten und Verbindungen (verschlüsselt) + getAccessToken für andere Module. */
import type { FastifyRequest } from "fastify";
import { sql } from "../../lib/db.js";
import { encrypt, decrypt } from "../../lib/crypto.js";
import { config } from "../../lib/config.js";
import { id } from "../../lib/ids.js";
import { providerById, type ProviderDef } from "./providers.js";
import { resolveSpec, ensureFreshToken, firstPath, type AppCreds, type TokenSet } from "./oauthCore.js";
import { safeFetch, safeRequest, assertPublicUrl, allowedPrivate, rebase } from "./safeHttp.js";

export const CALLBACK_PATH = "/api/integrations/oauth/callback";

/** Basis-URL für Redirect-/Webhook-URLs: PUBLIC_URL, wenn gesetzt, sonst der Host der Anfrage. */
export function publicBase(req?: FastifyRequest): string {
  if (process.env.PUBLIC_URL) return config.publicUrl.replace(/\/$/, "");
  if (req) {
    const host = (req.headers["x-forwarded-host"] as string | undefined)?.split(",")[0]?.trim() || req.headers.host;
    if (host) return `${req.protocol}://${host}`;
  }
  return config.publicUrl.replace(/\/$/, "");
}
export const redirectUri = (req?: FastifyRequest) => publicBase(req) + CALLBACK_PATH;

// ------------------------------------------------------------------ App-Zugangsdaten
export async function getApp(guildId: string, provider: string): Promise<AppCreds | null> {
  const [r] = await sql`SELECT config FROM integration_apps WHERE guild_id = ${guildId} AND provider = ${provider}`;
  return r ? JSON.parse(decrypt(r.config)) : null;
}
export async function saveApp(guildId: string, provider: string, creds: AppCreds, uid: string) {
  await sql`INSERT INTO integration_apps (guild_id, provider, config, created_by) VALUES (${guildId}, ${provider}, ${encrypt(JSON.stringify(creds))}, ${uid})
    ON CONFLICT (guild_id, provider) DO UPDATE SET config = EXCLUDED.config, updated_at = now()`;
}
export async function listApps(guildId: string) {
  const rows = await sql`SELECT provider, config, updated_at FROM integration_apps WHERE guild_id = ${guildId}`;
  return rows.map((r) => {
    const c: AppCreds = JSON.parse(decrypt(r.config));
    // Client-ID ist nicht geheim, das Secret wird nie zurückgegeben
    return { provider: r.provider as string, clientId: c.clientId, hasSecret: !!c.clientSecret, params: c.params ?? {}, custom: c.custom ? { ...c.custom } : undefined, updated_at: r.updated_at };
  });
}

// ------------------------------------------------------------------ Verbindungen
export interface ConnRow {
  id: string; guild_id: string; provider: string; user_id: string | null; kind: "oauth2" | "apikey"; secrets: string; scope: string | null;
  expires_at: string | null; account: any; settings: any; status: string; last_error: string | null; created_at: string; updated_at: string;
  last_checked_at?: string | null; last_ok_at?: string | null; last_check_ms?: number | null;
}
export async function findConnection(guildId: string, provider: string, userId: string | null): Promise<ConnRow | undefined> {
  const [r] = await sql<ConnRow[]>`SELECT * FROM integration_connections WHERE guild_id = ${guildId} AND provider = ${provider} AND coalesce(user_id, '') = ${userId ?? ""}`;
  return r;
}
export async function upsertConnection(o: { guildId: string; provider: string; userId: string | null; kind: "oauth2" | "apikey"; secrets: unknown; scope?: string | null; expiresAt?: string | null; account?: any; status?: string; lastError?: string | null; by: string }) {
  const existing = await findConnection(o.guildId, o.provider, o.userId);
  const enc = encrypt(JSON.stringify(o.secrets));
  if (existing) {
    await sql`UPDATE integration_connections SET kind = ${o.kind}, secrets = ${enc}, scope = ${o.scope ?? null}, expires_at = ${o.expiresAt ?? null},
      account = ${sql.json(o.account ?? {})}, status = ${o.status ?? "active"}, last_error = ${o.lastError ?? null}, updated_at = now() WHERE id = ${existing.id}`;
    return existing.id;
  }
  const cid = id();
  await sql`INSERT INTO integration_connections (id, guild_id, provider, user_id, kind, secrets, scope, expires_at, account, status, last_error, created_by)
    VALUES (${cid}, ${o.guildId}, ${o.provider}, ${o.userId}, ${o.kind}, ${enc}, ${o.scope ?? null}, ${o.expiresAt ?? null}, ${sql.json(o.account ?? {})}, ${o.status ?? "active"}, ${o.lastError ?? null}, ${o.by})`;
  return cid;
}
export const publicConnection = (r: ConnRow) => ({
  id: r.id, provider: r.provider, personal: !!r.user_id, userId: r.user_id, kind: r.kind, scope: r.scope, expires_at: r.expires_at,
  account: r.account ?? {}, settings: r.settings ?? {}, status: r.status, last_error: r.last_error, created_at: r.created_at, updated_at: r.updated_at,
  last_checked_at: r.last_checked_at ?? null, last_ok_at: r.last_ok_at ?? null, last_check_ms: r.last_check_ms ?? null,
  hasRefresh: r.kind === "oauth2" ? !!(JSON.parse(decrypt(r.secrets)).refresh_token) : undefined,
});

async function saveTokens(conn: ConnRow, t: TokenSet) {
  await sql`UPDATE integration_connections SET secrets = ${encrypt(JSON.stringify({ access_token: t.access_token, refresh_token: t.refresh_token }))},
    expires_at = ${t.expires_at}, scope = coalesce(${t.scope ?? null}, scope), status = 'active', last_error = NULL, updated_at = now() WHERE id = ${conn.id}`;
}

/** Gültiger Access-Token einer Verbindung (Erneuerung bei Bedarf). */
export async function accessTokenFor(conn: ConnRow, opts: { force?: boolean } = {}): Promise<string> {
  const def = providerById.get(conn.provider);
  if (!def) throw new Error("Unbekannter Anbieter");
  const secrets = JSON.parse(decrypt(conn.secrets));
  if (conn.kind === "apikey") return secrets.token ?? secrets.apiKey ?? secrets.secretKey ?? "";
  const app = await getApp(conn.guild_id, conn.provider);
  if (!app) throw new Error(`Für ${def.name} sind keine App-Zugangsdaten hinterlegt`);
  try {
    return await ensureFreshToken({
      key: conn.id, spec: resolveSpec(def, app), app, tokens: secrets,
      expiresAt: opts.force ? new Date(0) : conn.expires_at,
      save: (t) => saveTokens(conn, t), fetchImpl: safeFetch as any,
    });
  } catch (e) {
    await sql`UPDATE integration_connections SET status = 'error', last_error = ${(e as Error).message.slice(0, 500)}, updated_at = now() WHERE id = ${conn.id}`;
    await sql`INSERT INTO integration_log (guild_id, provider, kind, ok, message) VALUES (${conn.guild_id}, ${conn.provider}, 'refresh', false, ${`Token-Erneuerung fehlgeschlagen: ${(e as Error).message}`.slice(0, 500)})`.catch(() => {});
    throw e;
  }
}

/**
 * Für andere Module: gültiger Access-Token für einen Anbieter in einem Server (oder für eine Person bei persönlichen Verbindungen).
 * Wirft, wenn nicht verbunden. Beispiel: `const token = await getAccessToken(gid, "google")`.
 */
export async function getAccessToken(guildId: string, provider: string, userId?: string): Promise<string> {
  const def = providerById.get(provider);
  const conn = await findConnection(guildId, provider, def?.scope === "user" ? userId ?? null : null);
  if (!conn) throw new Error(`${def?.name ?? provider} ist nicht verbunden`);
  return accessTokenFor(conn);
}

/** Kontoinfo nach dem Verbinden – Fehler sind nicht fatal. */
export async function fetchAccount(def: ProviderDef, app: AppCreds, t: TokenSet): Promise<any> {
  const spec = resolveSpec(def, app);
  const acc: any = {};
  if (spec.accountFromToken) {
    acc.name = firstPath(t.raw, spec.accountFromToken.name);
    acc.id = firstPath(t.raw, spec.accountFromToken.id);
  }
  if (spec.userInfo) {
    try {
      const url = spec.userInfo.url.replace(/\{(\w+)\}/g, (_, k) => app.params?.[k] ?? "");
      const r = await safeRequest(url, { headers: { Authorization: `${spec.userInfo.authHeader ?? "Bearer"} ${t.access_token}`, Accept: "application/json" }, timeoutMs: 10_000 });
      if (r.ok) {
        const j = await r.json();
        acc.name = acc.name ?? firstPath(j, spec.userInfo.name);
        acc.id = acc.id ?? firstPath(j, spec.userInfo.id);
        acc.avatar = firstPath(j, spec.userInfo.avatar);
      }
    } catch { /* optional */ }
  }
  if (acc.id != null) acc.id = String(acc.id);
  return acc;
}

/** API-Schlüssel-Test (sofern definiert). */
export async function testApiKey(def: ProviderDef, fields: Record<string, string>): Promise<{ tested: boolean; ok?: boolean; error?: string; account?: any }> {
  if (def.auth.type !== "apikey" || !def.auth.test) return { tested: false };
  const t = def.auth.test;
  const sub = (s?: string) => (s ?? "").replace(/\{(\w+)\}/g, (_, k) => fields[k] ?? "");
  // In URLs: „https://“ und abschließende „/“ entfernen, Abfragewerte kodieren
  const subUrl = (s: string) => s.replace(/\{(\w+)\}/g, (_, k, off: number) => {
    const v = (fields[k] ?? "").trim();
    return s.lastIndexOf("?", off) >= 0 ? encodeURIComponent(v) : v.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  });
  const headers: Record<string, string> = { Accept: "application/json", "User-Agent": "Nexus-Konnektoren/1.0", ...(t.headers ?? {}) };
  if (t.auth === "bearer") headers.Authorization = `Bearer ${sub(t.token)}`;
  else if (t.auth === "basic") headers.Authorization = "Basic " + Buffer.from(`${sub(t.user)}:${sub(t.pass)}`).toString("base64");
  else if (t.auth === "header") headers[t.header ?? "Authorization"] = sub(t.token);
  let url: URL;
  try { url = new URL(rebase(def.id, subUrl(t.url))); } catch { return { tested: true, ok: false, error: "Adresse ungültig – bitte Eingaben prüfen" }; }
  try { assertPublicUrl(url.toString()); } catch (e) { return { tested: true, ok: false, error: (e as Error).message }; }
  if (url.protocol !== "https:" && !allowedPrivate().size) return { tested: true, ok: false, error: "Nur öffentliche HTTPS-Adressen werden geprüft" };
  try {
    const r = await safeRequest(url.toString(), { headers, timeoutMs: 10_000 });
    if (!r.ok) return { tested: true, ok: false, error: `Anbieter antwortete ${r.status}` };
    const j = await r.json().catch(() => ({}));
    return { tested: true, ok: true, account: { name: firstPath(j, t.name) } };
  } catch (e) {
    return { tested: true, ok: false, error: `Nicht erreichbar: ${(e as Error).message}` };
  }
}
