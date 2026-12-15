/** Routen des Konnektoren-Hubs: Katalog, App-Zugangsdaten, OAuth2-Ablauf, API-Schlüssel, eingehende Webhooks, Spotify. */
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { encrypt, decrypt } from "../../lib/crypto.js";
import { id, token } from "../../lib/ids.js";
import { requireUser } from "../../lib/auth.js";
import { P, has } from "../../lib/perms.js";
import { requireGuildPerm, guildPerms, requireChannelPerm, notFound, bad, forbid, audit } from "../../lib/access.js";
import { listConnectors } from "../../lib/connectors.js";
import { emitToGuild } from "../../lib/realtime.js";
import { PROVIDERS, CATEGORIES, providerById, publicProvider, type ProviderDef } from "./providers.js";
import { buildAuthorizeUrl, exchangeCode, newState, pkcePair, resolveSpec, type AppCreds } from "./oauthCore.js";
import {
  CALLBACK_PATH, redirectUri, publicBase, getApp, saveApp, listApps, findConnection, upsertConnection, publicConnection,
  accessTokenFor, fetchAccount, testApiKey, type ConnRow,
} from "./connections.js";
import { processHook, defaultActions, type HookActions } from "./hooks.js";
import { signHeaders, safeEqual } from "./signatures.js";
import { sampleEvent, formatEvent } from "./format.js";
import { safeFetch } from "./safeHttp.js";
import { nowPlaying, clearNowPlaying, spotifyConnectionOf } from "./spotify.js";

const notify = (gid: string) => emitToGuild(gid, "hub:update", { guildId: gid, module: "connectors" });
const prov = (pid: string) => { const d = providerById.get(pid); if (!d) throw notFound("Unbekannter Anbieter"); return d; };
const isOAuth = (d: ProviderDef) => d.auth.type === "oauth2" || d.auth.type === "custom_oauth2";
const isPathHook = (provider: string) => providerById.get(provider)?.webhook?.signature === "path";
/** Webhook-URL; bei Diensten ohne Signatur steckt der geheime Schlüssel im Pfad (nur für Verwaltende sichtbar). */
const hookUrl = (base: string, h: { id: string; provider: string; secret?: string }, reveal: boolean) =>
  isPathHook(h.provider) ? (reveal && h.secret ? `${base}/api/hooks/${h.id}/${decrypt(h.secret)}` : `${base}/api/hooks/${h.id}/•••`) : `${base}/api/hooks/${h.id}`;

/** Öffentlicher Katalog inkl. Beispiel-Nachricht je Webhook (einmal berechnet). */
let catalogCache: ReturnType<typeof publicProvider>[] | null = null;
function catalog() {
  if (catalogCache) return catalogCache;
  catalogCache = PROVIDERS.map((p) => {
    const pub = publicProvider(p);
    if (pub.webhook && p.webhook) {
      try { const s = sampleEvent(p.id, p.webhook.signature); (pub.webhook as any).preview = formatEvent(p.webhook.signature, p.id, p.name, s.type, s.body).message; } catch { /* ohne Vorschau */ }
    }
    return pub;
  });
  return catalogCache;
}

function htmlPage(reply: FastifyReply, ok: boolean, title: string, text: string, payload: Record<string, unknown> = {}) {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
  const msg = JSON.stringify({ type: "nexus-oauth", ok, ...payload }).replace(/</g, "\\u003c");
  return reply.type("text/html; charset=utf-8").header("Cache-Control", "no-store").header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'").send(`<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Nexus</title>
<style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;font:15px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,system-ui,sans-serif;
background:radial-gradient(1200px 600px at 20% 10%,#6865f533,transparent),radial-gradient(900px 500px at 90% 90%,#64d2ff2e,transparent),Canvas;color:CanvasText}
.c{max-width:420px;padding:32px 36px;border-radius:22px;background:color-mix(in oklab,Canvas 82%,transparent);box-shadow:0 20px 60px -20px #0005,0 0 0 1px #8883;text-align:center;backdrop-filter:blur(20px)}
.i{width:56px;height:56px;border-radius:18px;margin:0 auto 14px;display:grid;place-items:center;font-size:28px;background:${ok ? "#30d15826" : "#ff453a26"}}
h1{font-size:20px;margin:0 0 6px;letter-spacing:-.01em}p{margin:0;opacity:.72}small{display:block;margin-top:18px;opacity:.5}</style></head>
<body><div class="c"><div class="i">${ok ? "✓" : "!"}</div><h1>${esc(title)}</h1><p>${esc(text)}</p><small>Du kannst dieses Fenster schließen.</small></div>
<script>try{window.opener&&window.opener.postMessage(${msg},"*")}catch(e){}${ok ? "setTimeout(function(){window.close()},1600)" : ""}</script></body></html>`);
}

export async function connectorRoutes(app: FastifyInstance) {
  // ------------------------------------------------------------ Katalog + Status
  app.get("/api/guilds/:gid/integrations", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const perms = await requireGuildPerm(uid, gid, P.VIEW_CHANNEL);
    const canManage = has(perms, P.MANAGE_CONNECTORS);
    const conns = await sql<ConnRow[]>`SELECT * FROM integration_connections WHERE guild_id = ${gid} AND (user_id IS NULL OR user_id = ${uid}) ORDER BY created_at`;
    const apps = await listApps(gid);
    const hooks = canManage
      ? await sql`SELECT h.id, h.provider, h.name, h.channel_id, h.actions, h.enabled, h.created_at, h.last_event_at, h.secret,
          (SELECT count(*)::int FROM integration_hook_events e WHERE e.hook_id = h.id) AS event_count,
          (SELECT status FROM integration_hook_events e WHERE e.hook_id = h.id ORDER BY id DESC LIMIT 1) AS last_status
          FROM integration_hooks h WHERE h.guild_id = ${gid} ORDER BY h.created_at`
      : await sql`SELECT id, provider, name, channel_id, enabled, last_event_at FROM integration_hooks WHERE guild_id = ${gid} ORDER BY created_at`;
    let legacy: any[] = [];
    if (canManage) { try { legacy = await listConnectors(gid); } catch { legacy = []; } }
    const base = publicBase(req);
    const q = req.query as { providers?: string };
    return {
      categories: CATEGORIES,
      providers: q.providers === "0" ? undefined : catalog(),
      apps: canManage ? apps : apps.map((a) => ({ provider: a.provider, configured: true })),
      connections: conns.map(publicConnection),
      hooks: hooks.map(({ secret, ...h }: any) => ({ ...h, url: hookUrl(base, { ...h, secret }, canManage) })),
      legacy,
      redirectUri: redirectUri(req),
      canManage,
    };
  });

  // ------------------------------------------------------------ OAuth-App-Zugangsdaten (Admin)
  app.put("/api/guilds/:gid/integrations/:provider/app", async (req) => {
    const uid = await requireUser(req);
    const { gid, provider } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_CONNECTORS);
    const def = prov(provider);
    if (!isOAuth(def)) throw bad(`${def.name} nutzt kein OAuth2`);
    const b = z.object({
      clientId: z.string().trim().min(1).max(500),
      clientSecret: z.string().trim().max(2000).optional(),
      params: z.record(z.string(), z.string().trim().max(200)).optional(),
      custom: z.object({ authorizeUrl: z.string().url(), tokenUrl: z.string().url(), scopes: z.string().max(1000).optional(), userInfoUrl: z.string().url().optional().or(z.literal("")), pkce: z.boolean().optional(), tokenAuth: z.enum(["body", "basic"]).optional() }).optional(),
    }).parse(req.body);
    const prev = await getApp(gid, provider);
    const clientSecret = b.clientSecret || prev?.clientSecret;
    if (!clientSecret) throw bad("Client-Secret fehlt");
    const params: Record<string, string> = {};
    if (def.auth.type === "oauth2") for (const p of def.auth.urlParams ?? []) {
      const v = (b.params?.[p.key] ?? p.default ?? "").trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      if (!v) throw bad(`${p.label} fehlt`);
      if (!/^[a-zA-Z0-9.-]+$/.test(v)) throw bad(`${p.label} ist ungültig`);
      params[p.key] = v;
    }
    if (def.auth.type === "custom_oauth2" && !b.custom) throw bad("Autorisierungs- und Token-URL fehlen");
    const custom = b.custom ? { ...b.custom, userInfoUrl: b.custom.userInfoUrl || undefined } : undefined;
    await saveApp(gid, provider, { clientId: b.clientId, clientSecret, params, custom }, uid);
    await audit(gid, uid, "integration.app.save", provider);
    notify(gid);
    return { ok: true };
  });
  app.delete("/api/guilds/:gid/integrations/:provider/app", async (req) => {
    const uid = await requireUser(req);
    const { gid, provider } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_CONNECTORS);
    await sql`DELETE FROM integration_apps WHERE guild_id = ${gid} AND provider = ${provider}`;
    await audit(gid, uid, "integration.app.delete", provider);
    notify(gid);
    return { ok: true };
  });

  // ------------------------------------------------------------ OAuth2: Start
  app.get("/api/guilds/:gid/integrations/:provider/authorize", async (req, reply) => {
    let uid: string;
    try { uid = await requireUser(req); } catch { return htmlPage(reply.code(401), false, "Nicht angemeldet", "Bitte melde dich in Nexus an und starte die Verbindung erneut."); }
    const { gid, provider } = req.params as any;
    const def = providerById.get(provider);
    if (!def || !isOAuth(def)) return htmlPage(reply.code(404), false, "Unbekannter Anbieter", "Dieser Anbieter unterstützt keine OAuth-Anmeldung.");
    const personal = def.scope === "user";
    try {
      await requireGuildPerm(uid, gid, personal ? P.VIEW_CHANNEL : P.MANAGE_CONNECTORS);
    } catch { return htmlPage(reply.code(403), false, "Keine Berechtigung", "Zum Verbinden brauchst du das Recht „Konnektoren & Automationen verwalten“."); }
    const creds = await getApp(gid, provider);
    if (!creds) return htmlPage(reply.code(400), false, "Noch nicht eingerichtet", `Für ${def.name} sind noch keine Client-ID und kein Secret hinterlegt.`);
    try {
      const spec = resolveSpec(def, creds);
      const state = newState();
      const pk = spec.pkce ? pkcePair() : null;
      const redirect = redirectUri(req);
      await sql`DELETE FROM integration_oauth_states WHERE expires_at < now()`;
      await sql`INSERT INTO integration_oauth_states (state, guild_id, provider, user_id, personal, code_verifier, redirect_uri, expires_at)
        VALUES (${state}, ${gid}, ${provider}, ${uid}, ${personal}, ${pk?.verifier ?? null}, ${redirect}, now() + interval '10 minutes')`;
      return reply.redirect(buildAuthorizeUrl(spec, creds, { redirectUri: redirect, state, codeChallenge: pk?.challenge }));
    } catch (e) {
      return htmlPage(reply.code(400), false, "Einrichtung unvollständig", (e as Error).message);
    }
  });

  // ------------------------------------------------------------ OAuth2: Rückkehr
  app.get(CALLBACK_PATH, async (req, reply) => {
    const q = req.query as Record<string, string | undefined>;
    if (!q.state) return htmlPage(reply.code(400), false, "Ungültige Anfrage", "Es fehlt der state-Parameter.");
    const [st] = await sql`DELETE FROM integration_oauth_states WHERE state = ${q.state} RETURNING *`;
    if (!st) return htmlPage(reply.code(400), false, "Anmeldung abgelaufen", "Dieser Anmelde-Link ist ungültig oder wurde schon benutzt. Starte die Verbindung erneut.");
    if (new Date(st.expires_at) < new Date()) return htmlPage(reply.code(400), false, "Anmeldung abgelaufen", "Bitte starte die Verbindung erneut (gültig 10 Minuten).");
    const def = providerById.get(st.provider)!;
    // Gegen untergeschobene Anmeldungen: die angemeldete Person muss dieselbe sein, die den Vorgang gestartet hat
    let uid: string | null = null;
    try { uid = await requireUser(req); } catch { /* unten */ }
    if (uid !== st.user_id) return htmlPage(reply.code(403), false, "Andere Sitzung", "Bitte schließe die Verbindung im selben Browser ab, in dem du angemeldet bist.");
    if (q.error) return htmlPage(reply, false, "Verbindung abgebrochen", `${def.name}: ${q.error_description ?? q.error}`, { provider: st.provider });
    if (!q.code) return htmlPage(reply.code(400), false, "Kein Code erhalten", `${def.name} hat keinen Autorisierungscode zurückgegeben.`);
    const creds = await getApp(st.guild_id, st.provider);
    if (!creds) return htmlPage(reply.code(400), false, "Nicht eingerichtet", "Die App-Zugangsdaten wurden inzwischen entfernt.");
    try {
      const spec = resolveSpec(def, creds);
      const t = await exchangeCode(spec, creds, { code: q.code, redirectUri: st.redirect_uri, codeVerifier: st.code_verifier }, safeFetch as any);
      const account = await fetchAccount(def, creds, t);
      await upsertConnection({ guildId: st.guild_id, provider: st.provider, userId: st.personal ? st.user_id : null, kind: "oauth2",
        secrets: { access_token: t.access_token, refresh_token: t.refresh_token }, scope: t.scope ?? spec.scopes.join(" "), expiresAt: t.expires_at, account, by: st.user_id });
      await audit(st.guild_id, st.user_id, "integration.connect", st.provider, { personal: st.personal });
      if (st.provider === "spotify") clearNowPlaying(st.user_id);
      notify(st.guild_id);
      return htmlPage(reply, true, `${def.name} verbunden`, account.name ? `Angemeldet als ${account.name}.` : "Die Verbindung ist eingerichtet.", { provider: st.provider });
    } catch (e) {
      return htmlPage(reply.code(502), false, "Verbindung fehlgeschlagen", (e as Error).message, { provider: st.provider });
    }
  });

  // ------------------------------------------------------------ Token erneuern / testen
  app.post("/api/guilds/:gid/integrations/:provider/refresh", async (req) => {
    const uid = await requireUser(req);
    const { gid, provider } = req.params as any;
    const def = prov(provider);
    const personal = def.scope === "user";
    await requireGuildPerm(uid, gid, personal ? P.VIEW_CHANNEL : P.MANAGE_CONNECTORS);
    const conn = await findConnection(gid, provider, personal ? uid : null);
    if (!conn) throw notFound("Nicht verbunden");
    if (conn.kind !== "oauth2") throw bad("Nur OAuth-Verbindungen können erneuert werden");
    try { await accessTokenFor(conn, { force: true }); } catch (e) { notify(gid); throw bad(`Erneuerung fehlgeschlagen: ${(e as Error).message}`); }
    notify(gid);
    return publicConnection((await findConnection(gid, provider, personal ? uid : null))!);
  });

  // ------------------------------------------------------------ API-Schlüssel
  app.post("/api/guilds/:gid/integrations/:provider/apikey", async (req) => {
    const uid = await requireUser(req);
    const { gid, provider } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_CONNECTORS);
    const def = prov(provider);
    if (def.auth.type !== "apikey") throw bad(`${def.name} nutzt keinen API-Schlüssel`);
    const b = z.object({ fields: z.record(z.string(), z.string().max(4000)) }).parse(req.body);
    const prev = await findConnection(gid, provider, null);
    const prevSecrets = prev ? JSON.parse(decrypt(prev.secrets)) : {};
    const fields: Record<string, string> = {};
    for (const f of def.auth.fields) {
      // leere Geheimfelder = bisherigen Wert behalten
      const v = (b.fields[f.key] ?? "").trim() || (f.secret ? prevSecrets[f.key] ?? "" : "") || f.default || "";
      if (!v && !f.optional) throw bad(`${f.label} fehlt`);
      fields[f.key] = v;
    }
    const test = await testApiKey(def, fields);
    const publicFields = Object.fromEntries(def.auth.fields.filter((f) => !f.secret).map((f) => [f.key, fields[f.key]]));
    const secretHint = Object.fromEntries(def.auth.fields.filter((f) => f.secret && fields[f.key]).map((f) => [f.key, `••••${fields[f.key].slice(-4)}`]));
    await upsertConnection({ guildId: gid, provider, userId: null, kind: "apikey", secrets: fields, by: uid,
      status: test.tested && !test.ok ? "error" : "active", lastError: test.tested && !test.ok ? test.error : null,
      account: { ...(test.account ?? {}), fields: publicFields, hints: secretHint, tested: test.tested, testedOk: test.ok ?? null, testedAt: test.tested ? new Date().toISOString() : null } });
    await audit(gid, uid, "integration.apikey.save", provider);
    notify(gid);
    return { ok: true, test };
  });

  // ------------------------------------------------------------ Verbindung trennen / Einstellungen
  app.delete("/api/guilds/:gid/integrations/:provider/connection", async (req) => {
    const uid = await requireUser(req);
    const { gid, provider } = req.params as any;
    const def = prov(provider);
    const personal = def.scope === "user";
    await requireGuildPerm(uid, gid, personal ? P.VIEW_CHANNEL : P.MANAGE_CONNECTORS);
    await sql`DELETE FROM integration_connections WHERE guild_id = ${gid} AND provider = ${provider} AND coalesce(user_id, '') = ${personal ? uid : ""}`;
    if (provider === "spotify") clearNowPlaying(uid);
    await audit(gid, uid, "integration.disconnect", provider);
    notify(gid);
    return { ok: true };
  });
  app.patch("/api/guilds/:gid/integrations/:provider/connection", async (req) => {
    const uid = await requireUser(req);
    const { gid, provider } = req.params as any;
    const def = prov(provider);
    const personal = def.scope === "user";
    await requireGuildPerm(uid, gid, personal ? P.VIEW_CHANNEL : P.MANAGE_CONNECTORS);
    const b = z.object({ showOnProfile: z.boolean().optional(), boardId: z.string().trim().max(100).optional() }).parse(req.body);
    const conn = await findConnection(gid, provider, personal ? uid : null);
    if (!conn) throw notFound("Nicht verbunden");
    await sql`UPDATE integration_connections SET settings = settings || ${sql.json(b as any)}, updated_at = now() WHERE id = ${conn.id}`;
    notify(gid);
    return { ok: true };
  });

  // ------------------------------------------------------------ Eingehende Webhooks verwalten
  app.post("/api/guilds/:gid/integrations/hooks", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_CONNECTORS);
    const b = z.object({ provider: z.string(), name: z.string().trim().min(1).max(60), channelId: z.string().nullable().optional(), secret: z.string().trim().max(500).optional() }).parse(req.body);
    const def = prov(b.provider);
    if (!def.webhook) throw bad(`${def.name} unterstützt keine eingehenden Webhooks`);
    if (b.channelId) { const { channel } = await requireChannelPerm(uid, b.channelId, P.SEND_MESSAGES); if (channel.guild_id !== gid) throw bad("Kanal gehört nicht zu diesem Server"); }
    const secret = def.webhook.secretFrom === "nexus" ? `nxs_${token(24)}` : b.secret ?? "";
    const hid = id();
    await sql`INSERT INTO integration_hooks (id, guild_id, provider, name, secret, channel_id, actions, created_by)
      VALUES (${hid}, ${gid}, ${b.provider}, ${b.name}, ${encrypt(secret)}, ${b.channelId ?? null}, ${sql.json(defaultActions(b.provider) as any)}, ${uid})`;
    await audit(gid, uid, "integration.hook.create", hid, { provider: b.provider });
    notify(gid);
    return { id: hid, url: hookUrl(publicBase(req), { id: hid, provider: b.provider, secret: encrypt(secret) }, true), secret: def.webhook.secretFrom === "nexus" ? secret : undefined };
  });

  const loadHook = async (uid: string, hid: string) => {
    const [h] = await sql`SELECT * FROM integration_hooks WHERE id = ${hid}`;
    if (!h) throw notFound("Webhook nicht gefunden");
    await requireGuildPerm(uid, h.guild_id, P.MANAGE_CONNECTORS);
    return h;
  };

  app.patch("/api/integrations/hooks/:hid", async (req) => {
    const uid = await requireUser(req);
    const h = await loadHook(uid, (req.params as any).hid);
    const b = z.object({
      name: z.string().trim().min(1).max(60).optional(), channelId: z.string().nullable().optional(), enabled: z.boolean().optional(),
      secret: z.string().trim().max(500).optional(),
      actions: z.object({ allowUnsigned: z.boolean().optional(), defaultPost: z.boolean().optional(), events: z.record(z.string(), z.object({ post: z.boolean().optional(), markPaid: z.boolean().optional() })).optional() }).optional(),
    }).parse(req.body);
    if (b.channelId) { const { channel } = await requireChannelPerm(uid, b.channelId, P.SEND_MESSAGES); if (channel.guild_id !== h.guild_id) throw bad("Kanal gehört nicht zu diesem Server"); }
    const def = providerById.get(h.provider);
    if (b.secret !== undefined && def?.webhook?.secretFrom === "nexus") throw bad("Dieses Secret wird von Nexus erzeugt – nutze „Neu erzeugen“");
    const actions: HookActions = b.actions ? { ...h.actions, ...b.actions } : h.actions;
    if (actions.allowUnsigned && def?.webhook?.signature !== "generic") actions.allowUnsigned = false;
    await sql`UPDATE integration_hooks SET name = ${b.name ?? h.name}, channel_id = ${b.channelId !== undefined ? b.channelId : h.channel_id}, enabled = ${b.enabled ?? h.enabled},
      secret = ${b.secret !== undefined ? encrypt(b.secret) : h.secret}, actions = ${sql.json(actions as any)} WHERE id = ${h.id}`;
    if (b.name) await sql`UPDATE users SET display_name = ${b.name} WHERE id = ${`hook_${h.id}`}`;
    notify(h.guild_id);
    return { ok: true };
  });
  app.delete("/api/integrations/hooks/:hid", async (req) => {
    const uid = await requireUser(req);
    const h = await loadHook(uid, (req.params as any).hid);
    await sql`DELETE FROM integration_hooks WHERE id = ${h.id}`;
    await audit(h.guild_id, uid, "integration.hook.delete", h.id);
    notify(h.guild_id);
    return { ok: true };
  });
  app.get("/api/integrations/hooks/:hid/events", async (req) => {
    const uid = await requireUser(req);
    const h = await loadHook(uid, (req.params as any).hid);
    return sql`SELECT id::text, event_type, status, summary, detail, payload, test, received_at FROM integration_hook_events WHERE hook_id = ${h.id} ORDER BY id DESC LIMIT 100`;
  });
  /** Secret anzeigen (nur Nexus-erzeugte Secrets; Anbieter-Secrets werden nie zurückgegeben). */
  app.get("/api/integrations/hooks/:hid/secret", async (req) => {
    const uid = await requireUser(req);
    const h = await loadHook(uid, (req.params as any).hid);
    const def = providerById.get(h.provider);
    if (def?.webhook?.secretFrom !== "nexus") return { secret: null, configured: !!decrypt(h.secret) };
    await audit(h.guild_id, uid, "integration.hook.secret.view", h.id);
    return { secret: decrypt(h.secret), configured: true };
  });
  app.post("/api/integrations/hooks/:hid/rotate", async (req) => {
    const uid = await requireUser(req);
    const h = await loadHook(uid, (req.params as any).hid);
    const def = providerById.get(h.provider);
    if (def?.webhook?.secretFrom !== "nexus") throw bad("Dieses Secret kommt vom Anbieter – trage das neue dort erzeugte Secret ein");
    const secret = `nxs_${token(24)}`;
    await sql`UPDATE integration_hooks SET secret = ${encrypt(secret)} WHERE id = ${h.id}`;
    await audit(h.guild_id, uid, "integration.hook.rotate", h.id);
    return { secret };
  });
  /** Test: signiertes Beispiel-Ereignis durch die echte Route schicken. */
  app.post("/api/integrations/hooks/:hid/test", async (req) => {
    const uid = await requireUser(req);
    const h = await loadHook(uid, (req.params as any).hid);
    const def = providerById.get(h.provider);
    const kind = def?.webhook?.signature ?? "generic";
    const secret = decrypt(h.secret);
    if (!secret) throw bad("Noch kein Secret hinterlegt – ohne Secret lehnt Nexus alle Ereignisse ab");
    const sample = sampleEvent(h.provider, kind);
    const raw = JSON.stringify(sample.body);
    const evHeader = def?.webhook?.event?.header;
    const res = await app.inject({ method: "POST", url: kind === "path" ? `/api/hooks/${h.id}/${encodeURIComponent(secret)}` : `/api/hooks/${h.id}`, payload: raw,
      headers: { "content-type": "application/json", "x-nexus-test": "1", ...signHeaders(kind, raw, secret, sample.type, def?.webhook?.spec), ...(evHeader ? { [evHeader.toLowerCase()]: sample.type } : {}) } });
    const body = res.json();
    return { status: res.statusCode, ...body };
  });

  // ------------------------------------------------------------ Öffentlicher Empfang (Rohdaten für Signaturprüfung)
  await app.register(async (sub) => {
    sub.removeAllContentTypeParsers();
    sub.addContentTypeParser("*", { parseAs: "buffer", bodyLimit: 1024 * 1024 }, (_req, body, done) => done(null, body));
    const receive = async (req: any, reply: FastifyReply) => {
      const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === "string" ? req.body : "");
      const r = await processHook(req.params.hookId, raw, req.headers as any, req.params.token);
      return reply.code(r.code).send(r.body);
    };
    const limit = { config: { rateLimit: { max: 120, timeWindow: "1 minute" } } };
    sub.post("/api/hooks/:hookId", limit, receive);
    sub.post("/api/hooks/:hookId/:token", limit, receive);
    // Manche Dienste (Mailchimp, Trello) prüfen die URL vorab per GET/HEAD
    const probe = async (req: any, reply: FastifyReply) => {
      const [h] = await sql`SELECT id, provider, secret, enabled FROM integration_hooks WHERE id = ${req.params.hookId}`;
      const ok = !!h?.enabled && (!isPathHook(h.provider) || (!!req.params.token && safeEqual(String(req.params.token), decrypt(h.secret))));
      return reply.code(ok ? 200 : 404).send(ok ? { ok: true, hint: "Nexus-Webhook – Ereignisse bitte per POST senden" } : { error: "Unbekannter oder deaktivierter Webhook" });
    };
    sub.get("/api/hooks/:hookId", limit, probe);
    sub.get("/api/hooks/:hookId/:token", limit, probe);
  });

  // ------------------------------------------------------------ Spotify „Hört gerade“
  app.get("/api/me/now-playing", async (req) => {
    const uid = await requireUser(req);
    return nowPlaying(uid);
  });
  app.get("/api/users/:uid/now-playing", async (req) => {
    const viewer = await requireUser(req);
    const { uid } = req.params as any;
    if (uid !== viewer) {
      const [shared] = await sql`SELECT 1 FROM members a JOIN members b ON a.guild_id = b.guild_id WHERE a.user_id = ${viewer} AND b.user_id = ${uid} LIMIT 1`;
      if (!shared) throw forbid();
      const conn = await spotifyConnectionOf(uid);
      if (!conn || conn.settings?.showOnProfile === false) return { connected: false, playing: false };
    }
    const np = await nowPlaying(uid);
    return uid === viewer ? np : { ...np, error: undefined };
  });
}

export type { AppCreds };
