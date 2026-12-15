/** Konnektor-Gesundheit: Verbindungsprüfung, vorausschauende Token-Erneuerung, Verlauf. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { decrypt } from "../../lib/crypto.js";
import { requireUser } from "../../lib/auth.js";
import { P } from "../../lib/perms.js";
import { requireGuildPerm, notFound, audit } from "../../lib/access.js";
import { emitToGuild } from "../../lib/realtime.js";
import { providerById } from "./providers.js";
import { needsRefresh, resolveSpec, firstPath } from "./oauthCore.js";
import { accessTokenFor, getApp, testApiKey, findConnection, type ConnRow } from "./connections.js";
import { safeRequest, rebase } from "./safeHttp.js";

export interface HealthResult { ok: boolean; ms: number; message: string; checked: "api" | "token" | "none"; refreshed?: boolean; expiresInSec?: number | null }

const notifyConn = (gid: string) => emitToGuild(gid, "hub:update", { guildId: gid, module: "connectors" });
export async function logConn(gid: string, provider: string, kind: "health" | "refresh" | "connect" | "error" | "publish", ok: boolean, message: string, ms?: number) {
  await sql`INSERT INTO integration_log (guild_id, provider, kind, ok, message, ms) VALUES (${gid}, ${provider}, ${kind}, ${ok}, ${message.slice(0, 500)}, ${ms ?? null})`;
}

/** Eine Verbindung wirklich prüfen: Token ggf. erneuern, dann (wenn möglich) einen leichten API-Aufruf machen. */
export async function checkConnection(conn: ConnRow): Promise<HealthResult> {
  const def = providerById.get(conn.provider);
  const t0 = Date.now();
  const done = async (r: Omit<HealthResult, "ms">): Promise<HealthResult> => {
    const res = { ...r, ms: Date.now() - t0 };
    await sql`UPDATE integration_connections SET last_checked_at = now(), last_check_ms = ${res.ms},
      last_ok_at = ${res.ok ? sql`now()` : sql`last_ok_at`}, status = ${res.ok ? "active" : "error"}, last_error = ${res.ok ? null : res.message.slice(0, 500)}, updated_at = now() WHERE id = ${conn.id}`;
    await logConn(conn.guild_id, conn.provider, "health", res.ok, res.message, res.ms);
    return res;
  };
  if (!def) return done({ ok: false, message: "Unbekannter Anbieter", checked: "none" });
  try {
    if (conn.kind === "apikey") {
      const fields = JSON.parse(decrypt(conn.secrets));
      const t = await testApiKey(def, fields);
      if (!t.tested) return done({ ok: true, message: "Gespeichert – für diesen Dienst gibt es keinen Testaufruf", checked: "none" });
      return done({ ok: !!t.ok, message: t.ok ? `Erreichbar${t.account?.name ? ` als ${t.account.name}` : ""}` : (t.error ?? "Prüfung fehlgeschlagen"), checked: "api" });
    }
    // OAuth: Token erneuern, falls nötig (erzwungen, wenn er in 30 Minuten abläuft)
    const before = conn.expires_at;
    const soon = needsRefresh(conn.expires_at, Date.now(), 30 * 60_000);
    const token = await accessTokenFor(conn, { force: soon && !!JSON.parse(decrypt(conn.secrets)).refresh_token });
    const refreshed = soon;
    if (refreshed) await logConn(conn.guild_id, conn.provider, "refresh", true, `Token erneuert (lief ${before ? "ab: " + new Date(before).toLocaleString("de-DE") : "ohne Ablaufdatum"})`);
    const [fresh] = await sql`SELECT expires_at FROM integration_connections WHERE id = ${conn.id}`;
    const expiresInSec = fresh?.expires_at ? Math.round((new Date(fresh.expires_at).getTime() - Date.now()) / 1000) : null;
    const app = await getApp(conn.guild_id, conn.provider);
    const spec = app ? resolveSpec(def, app) : null;
    if (spec?.userInfo && app) {
      const url = rebase(conn.provider, spec.userInfo.url.replace(/\{(\w+)\}/g, (_, k) => app.params?.[k] ?? ""));
      const r = await safeRequest(url, { headers: { Authorization: `${spec.userInfo.authHeader ?? "Bearer"} ${token}`, Accept: "application/json" }, timeoutMs: 10_000 });
      if (r.status === 401 || r.status === 403) return done({ ok: false, message: `Zugriff verweigert (${r.status}) – bitte neu verbinden`, checked: "api", refreshed, expiresInSec });
      if (!r.ok) return done({ ok: false, message: `Anbieter antwortete ${r.status}`, checked: "api", refreshed, expiresInSec });
      const j = await r.json().catch(() => ({}));
      const name = firstPath(j, spec.userInfo.name);
      return done({ ok: true, message: `Erreichbar${name ? ` als ${name}` : ""}`, checked: "api", refreshed, expiresInSec });
    }
    return done({ ok: true, message: "Token gültig", checked: "token", refreshed, expiresInSec });
  } catch (e) {
    return done({ ok: false, message: (e as Error).message, checked: "none" });
  }
}

// ------------------------------------------------------------------ Hintergrund: Token vorab erneuern, alte Prüfungen auffrischen
let timer: NodeJS.Timeout | null = null;
export async function runMaintenance(): Promise<{ refreshed: number; checked: number }> {
  let refreshed = 0, checked = 0;
  // 1) OAuth-Token, die in 30 Min. ablaufen (und einen Refresh-Token haben), im Voraus erneuern
  const soon = await sql<ConnRow[]>`SELECT * FROM integration_connections WHERE kind = 'oauth2' AND expires_at IS NOT NULL AND expires_at < now() + interval '30 minutes' AND status <> 'error' LIMIT 25`;
  for (const c of soon) {
    try {
      if (!JSON.parse(decrypt(c.secrets)).refresh_token) continue;
      await accessTokenFor(c, { force: true }); refreshed++;
      await logConn(c.guild_id, c.provider, "refresh", true, "Token automatisch erneuert");
      notifyConn(c.guild_id);
    } catch (e) {
      await logConn(c.guild_id, c.provider, "refresh", false, `Automatische Erneuerung fehlgeschlagen: ${(e as Error).message}`);
      notifyConn(c.guild_id);
    }
  }
  // 2) Verbindungen, die seit 6 Stunden nicht geprüft wurden, per Testaufruf prüfen (max. 15 je Durchlauf)
  const stale = await sql<ConnRow[]>`SELECT * FROM integration_connections WHERE (last_checked_at IS NULL OR last_checked_at < now() - interval '6 hours') ORDER BY last_checked_at NULLS FIRST LIMIT 15`;
  for (const c of stale) {
    const def = providerById.get(c.provider);
    if (!def || (def.auth.type === "apikey" && !def.auth.test)) { await sql`UPDATE integration_connections SET last_checked_at = now() WHERE id = ${c.id}`; continue; }
    const before = c.status;
    const r = await checkConnection(c); checked++;
    if (before !== (r.ok ? "active" : "error")) notifyConn(c.guild_id);
  }
  return { refreshed, checked };
}
export function startMaintenance() {
  if (timer || process.env.VITEST || process.env.NODE_ENV === "test") return;
  const tick = () => runMaintenance().catch((e) => console.error("[connectors] Wartung", e));
  timer = setInterval(tick, 5 * 60_000); timer.unref();
  setTimeout(tick, 20_000).unref();
}

// ------------------------------------------------------------------ Routen
export async function healthRoutes(app: FastifyInstance) {
  app.post("/api/guilds/:gid/integrations/:provider/check", async (req) => {
    const uid = await requireUser(req);
    const { gid, provider } = req.params as any;
    const def = providerById.get(provider);
    if (!def) throw notFound("Unbekannter Anbieter");
    const personal = def.scope === "user";
    await requireGuildPerm(uid, gid, personal ? P.VIEW_CHANNEL : P.MANAGE_CONNECTORS);
    const conn = await findConnection(gid, provider, personal ? uid : null);
    if (!conn) throw notFound("Nicht verbunden");
    const r = await checkConnection(conn);
    await audit(gid, uid, "integration.check", provider, { ok: r.ok });
    notifyConn(gid);
    return r;
  });
  app.get("/api/guilds/:gid/integrations/log", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_CONNECTORS);
    const q = z.object({ provider: z.string().max(60).optional(), failed: z.enum(["1"]).optional(), limit: z.coerce.number().int().min(1).max(300).default(80) }).parse(req.query);
    return sql`SELECT id::text, provider, kind, ok, message, ms, at FROM integration_log WHERE guild_id = ${gid}
      ${q.provider ? sql`AND provider = ${q.provider}` : sql``} ${q.failed ? sql`AND ok = false` : sql``} ORDER BY id DESC LIMIT ${q.limit}`;
  });
}
