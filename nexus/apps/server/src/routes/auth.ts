import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { seal, unseal } from "../lib/crypto.js";
import { generateSecret, verify as verifyTotp, generateURI } from "otplib";
import { sql } from "../lib/db.js";
import { id, token, sha256 } from "../lib/ids.js";
import { hashPassword, checkPassword, createSession, requireUser, rawToken, SESSION_COOKIE, PUBLIC_USER_FIELDS } from "../lib/auth.js";
import { HttpError, bad, forbid } from "../lib/access.js";
import { config } from "../lib/config.js";
import { broadcastPresence, presenceOf } from "../lib/realtime.js";
import {
  loginLimiter, sensitiveLimiter, waitMessage, generateRecoveryCodes, hashRecoveryCode, looksLikeTotp, TOKEN_SCOPES,
  USERNAME_RE, isReservedUsername, usernameCooldownEnd, USERNAME_COOLDOWN_DAYS,
} from "../lib/authSecurity.js";

let dummyHash: Promise<string> | null = null;
/** Gleiche Rechenzeit wie bei echten Konten, damit man unbekannte Benutzernamen nicht an der Antwortzeit erkennt. */
const burnPasswordCheck = async (pw: string) => { dummyHash ??= hashPassword("nexus-dummy-password"); await checkPassword(await dummyHash, pw).catch(() => false); };

/** Prüft ein Passwort für sensible Aktionen mit Fehlversuch-Sperre pro Konto. */
async function confirmPassword(uid: string, pw: string | undefined) {
  const keys = { user: uid };
  const wait = sensitiveLimiter.check(keys);
  if (wait) throw new HttpError(429, waitMessage(wait));
  const [u] = await sql`SELECT password_hash FROM users WHERE id = ${uid}`;
  if (!pw || !u?.password_hash || !(await checkPassword(u.password_hash, pw))) { sensitiveLimiter.fail(keys); throw bad("Passwort falsch"); }
  sensitiveLimiter.success(keys);
}

/** TOTP-Code oder (einmaliger) Wiederherstellungscode prüfen. */
async function checkSecondFactor(uid: string, secret: string, code: string): Promise<"totp" | "recovery" | null> {
  const c = code.trim();
  if (looksLikeTotp(c)) return (await verifyTotp({ secret, token: c })).valid ? "totp" : null;
  const r = await sql`UPDATE totp_recovery_codes SET used_at = now() WHERE user_id = ${uid} AND code_hash = ${hashRecoveryCode(c)} AND used_at IS NULL RETURNING 1`;
  return r.length ? "recovery" : null;
}
async function issueRecoveryCodes(uid: string) {
  const codes = generateRecoveryCodes(10);
  await sql.begin(async (tx) => {
    await tx`DELETE FROM totp_recovery_codes WHERE user_id = ${uid}`;
    for (const c of codes) await tx`INSERT INTO totp_recovery_codes (user_id, code_hash) VALUES (${uid}, ${hashRecoveryCode(c)})`;
  });
  return codes;
}

const cookieOpts = { path: "/", httpOnly: true, sameSite: "lax" as const, secure: config.secureCookies, maxAge: 60 * 60 * 24 * 90 };

export default async function authRoutes(app: FastifyInstance) {
  app.post("/api/auth/register", { config: { rateLimit: { max: Number(process.env.NEXUS_REGISTER_LIMIT ?? 20), timeWindow: "1 hour" } } }, async (req, reply) => {
    const b = z.object({
      username: z.string().min(2).max(32).regex(/^[a-z0-9_.]+$/, "Nur a-z, 0-9, _ und ."),
      displayName: z.string().min(1).max(32).optional(),
      password: z.string().min(8).max(200),
      invite: z.string().max(64).optional(),
    }).parse(req.body);
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM users WHERE NOT is_bot`;
    if (!config.registrationOpen && n > 0) {
      // Geschlossene Registrierung: nur mit gültigem Einladungslink (oder Vanity-URL)
      const [ok] = b.invite ? await sql`
        SELECT 1 FROM invites WHERE code = ${b.invite} AND (expires_at IS NULL OR expires_at > now()) AND (max_uses IS NULL OR uses < max_uses)
        UNION ALL SELECT 1 FROM guilds WHERE vanity = ${b.invite}` : [];
      if (!ok) throw new HttpError(403, "Registrierung ist geschlossen – du brauchst einen gültigen Einladungslink");
    }
    if (isReservedUsername(b.username)) throw bad("Dieser Benutzername ist reserviert");
    const [exists] = await sql`SELECT 1 FROM users WHERE username = ${b.username}`;
    if (exists) throw bad("Benutzername ist vergeben");
    const uid = id();
    await sql`INSERT INTO users (id, username, display_name, password_hash) VALUES (${uid}, ${b.username}, ${b.displayName ?? b.username}, ${await hashPassword(b.password)})`;
    reply.setCookie(SESSION_COOKIE, await createSession(uid), cookieOpts);
    return { id: uid };
  });

  app.post("/api/auth/login", { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (req, reply) => {
    const b = z.object({ username: z.string().max(100), password: z.string().max(200), totp: z.string().max(40).optional() }).parse(req.body);
    const name = b.username.toLowerCase();
    const keys = { pair: `${req.ip}|${name}`, user: name, ip: req.ip };
    const wait = loginLimiter.check(keys);
    if (wait) { reply.header("Retry-After", String(wait)); throw new HttpError(429, waitMessage(wait)); }
    const [u] = await sql`SELECT id, password_hash, totp_secret FROM users WHERE username = ${name} AND NOT is_bot`;
    if (u?.totp_secret) u.totp_secret = unseal(u.totp_secret);
    if (!u || !u.password_hash) await burnPasswordCheck(b.password);
    if (!u || !u.password_hash || !(await checkPassword(u.password_hash, b.password))) {
      loginLimiter.fail(keys);
      throw new HttpError(401, "Benutzername oder Passwort falsch");
    }
    let recoveryLeft: number | undefined;
    if (u.totp_secret) {
      if (!b.totp) return { needTotp: true };
      const how = await checkSecondFactor(u.id, u.totp_secret, b.totp);
      if (!how) { loginLimiter.fail(keys); throw new HttpError(401, "2FA-Code falsch"); }
      if (how === "recovery") {
        const [{ n }] = await sql`SELECT count(*)::int AS n FROM totp_recovery_codes WHERE user_id = ${u.id} AND used_at IS NULL`;
        recoveryLeft = n;
      }
    }
    loginLimiter.success(keys);
    reply.setCookie(SESSION_COOKIE, await createSession(u.id), cookieOpts);
    return { id: u.id, ...(recoveryLeft !== undefined ? { recoveryCodesLeft: recoveryLeft } : {}) };
  });

  app.post("/api/auth/logout", async (req, reply) => {
    const t = req.cookies[SESSION_COOKIE];
    if (t) await sql`DELETE FROM sessions WHERE token = ${sha256(t)}`;
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return { ok: true };
  });

  app.get("/api/me", async (req) => {
    const uid = await requireUser(req);
    const [u] = await sql`SELECT ${PUBLIC_USER_FIELDS}, status, app_theme, prefs, tag_guild_id, entrance_sound_id, (totp_secret IS NOT NULL) AS totp_enabled, username_changed_at FROM users WHERE id = ${uid}`;
    const next = usernameCooldownEnd(u.username_changed_at);
    return { ...u, username_next_change_at: next ? next.toISOString() : null, premium: true, limits: { maxUploadBytes: config.maxUploadBytes, maxMessageLength: config.maxMessageLength } };
  });

  app.patch("/api/me", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({
      displayName: z.string().min(1).max(32).optional(),
      avatarUrl: z.string().max(500).nullable().optional(),
      bannerUrl: z.string().max(500).nullable().optional(),
      accentColor: z.string().max(20).optional(),
      profileTheme: z.object({ primary: z.string().max(20), secondary: z.string().max(20) }).partial().optional(),
      avatarDecoration: z.string().max(40).nullable().optional(),
      bio: z.string().max(190).optional(),
      status: z.enum(["online", "idle", "dnd", "invisible"]).optional(),
      customStatus: z.string().max(128).optional(),
      appTheme: z.string().max(40).optional(),
      nameStyle: z.object({ font: z.enum(["default", "serif", "mono", "rounded", "display", "hand", "pixel", "gothic"]).optional(), effect: z.enum(["solid", "gradient", "neon", "toon", "pop", "glitch"]).optional(), colors: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).max(2).optional() }).nullable().optional(),
      profileEffect: z.string().max(40).nullable().optional(),
      nameplate: z.string().max(40).nullable().optional(),
      pronouns: z.string().max(40).optional(),
      statusEmoji: z.string().max(200).nullable().optional(),
      tagGuildId: z.string().max(40).nullable().optional(),
      entranceSoundId: z.string().max(40).nullable().optional(),
      prefs: z.record(z.string(), z.any()).optional(),
      password: z.object({ old: z.string().max(200), new: z.string().min(8).max(200) }).optional(),
    }).parse(req.body);
    if (b.password) {
      if (rawToken(req)?.startsWith("nx_")) throw forbid("Das Passwort kann nicht mit einem API-Token geändert werden");
      const [u] = await sql`SELECT password_hash FROM users WHERE id = ${uid}`;
      const pk = { user: uid };
      const pw = sensitiveLimiter.check(pk);
      if (pw) throw new HttpError(429, waitMessage(pw));
      if (!(await checkPassword(u.password_hash, b.password.old))) { sensitiveLimiter.fail(pk); throw bad("Altes Passwort falsch"); }
      sensitiveLimiter.success(pk);
      await sql`UPDATE users SET password_hash = ${await hashPassword(b.password.new)} WHERE id = ${uid}`;
      // Nach einer Passwortänderung alle anderen Sitzungen beenden (gestohlene Cookies werden damit wertlos)
      const cur = rawToken(req);
      await sql`DELETE FROM sessions WHERE user_id = ${uid} ${cur ? sql`AND token <> ${sha256(cur)}` : sql``}`;
    }
    const map: Record<string, unknown> = {
      display_name: b.displayName, avatar_url: b.avatarUrl, banner_url: b.bannerUrl, accent_color: b.accentColor,
      profile_theme: b.profileTheme ? sql.json(b.profileTheme) : undefined, avatar_decoration: b.avatarDecoration,
      bio: b.bio, status: b.status, custom_status: b.customStatus, app_theme: b.appTheme,
      name_style: b.nameStyle === null ? null : b.nameStyle ? sql.json(b.nameStyle) : undefined, profile_effect: b.profileEffect, nameplate: b.nameplate,
      pronouns: b.pronouns, status_emoji: b.statusEmoji, tag_guild_id: b.tagGuildId, entrance_sound_id: b.entranceSoundId,
    };
    if (b.tagGuildId) {
      const [ok] = await sql`SELECT 1 FROM members m JOIN guilds g ON g.id = m.guild_id WHERE m.guild_id = ${b.tagGuildId} AND m.user_id = ${uid} AND g.tag IS NOT NULL`;
      if (!ok) throw bad("Diesen Server-Tag kannst du nicht tragen");
    }
    if (b.entranceSoundId) {
      const [ok] = await sql`SELECT 1 FROM sounds s JOIN members m ON m.guild_id = s.guild_id AND m.user_id = ${uid} WHERE s.id = ${b.entranceSoundId}`;
      if (!ok) throw bad("Sound nicht gefunden");
    }
    if (b.prefs) {
      if (JSON.stringify(b.prefs).length > 4000) throw bad("Einstellungen zu groß");
      await sql`UPDATE users SET prefs = prefs || ${sql.json(b.prefs)} WHERE id = ${uid}`;
    }
    const upd = Object.fromEntries(Object.entries(map).filter(([, v]) => v !== undefined));
    if (Object.keys(upd).length) await sql`UPDATE users SET ${sql(upd)} WHERE id = ${uid}`;
    if (b.status) broadcastPresence(uid);
    return { ok: true };
  });

  app.get("/api/users/:id", async (req) => {
    await requireUser(req);
    const { id: uid } = req.params as { id: string };
    const [u] = await sql`SELECT ${PUBLIC_USER_FIELDS} FROM users WHERE id = ${uid}`;
    if (!u) throw new HttpError(404, "Nicht gefunden");
    return { ...u, status: await presenceOf(uid), premium: true };
  });

  // --- 2FA (TOTP)
  app.post("/api/me/2fa/setup", async (req) => {
    const uid = await requireUser(req);
    const [u] = await sql`SELECT username FROM users WHERE id = ${uid}`;
    const secret = generateSecret();
    return { secret, uri: generateURI({ issuer: "Nexus", label: u.username, secret }) };
  });
  app.post("/api/me/2fa/enable", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ secret: z.string().min(16).max(128), code: z.string().max(10) }).parse(req.body);
    const [cur] = await sql`SELECT totp_secret FROM users WHERE id = ${uid}`;
    if (cur?.totp_secret) throw bad("2FA ist bereits aktiv – deaktiviere sie zuerst, um sie neu einzurichten");
    const keys = { user: uid };
    const wait = sensitiveLimiter.check(keys);
    if (wait) throw new HttpError(429, waitMessage(wait));
    if (!(await verifyTotp({ secret: b.secret, token: b.code })).valid) { sensitiveLimiter.fail(keys); throw bad("Code falsch"); }
    sensitiveLimiter.success(keys);
    await sql`UPDATE users SET totp_secret = ${seal(b.secret)} WHERE id = ${uid}`;
    return { ok: true, recoveryCodes: await issueRecoveryCodes(uid) };
  });
  app.post("/api/me/2fa/disable", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ password: z.string().max(200), code: z.string().max(40) }).parse(req.body);
    await confirmPassword(uid, b.password);
    const [u] = await sql`SELECT totp_secret FROM users WHERE id = ${uid}`;
    if (u?.totp_secret) {
      if (!(await checkSecondFactor(uid, unseal(u.totp_secret), b.code))) { sensitiveLimiter.fail({ user: uid }); throw bad("2FA-Code falsch"); }
    }
    await sql`UPDATE users SET totp_secret = NULL WHERE id = ${uid}`;
    await sql`DELETE FROM totp_recovery_codes WHERE user_id = ${uid}`;
    return { ok: true };
  });
  app.get("/api/me/2fa/recovery-codes", async (req) => {
    const uid = await requireUser(req);
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM totp_recovery_codes WHERE user_id = ${uid} AND used_at IS NULL`;
    return { remaining: n };
  });
  /** Neue Wiederherstellungscodes (die alten werden ungültig) – nur mit Passwort und aktuellem 2FA-Code. */
  app.post("/api/me/2fa/recovery-codes", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ password: z.string().max(200), code: z.string().max(40) }).parse(req.body);
    await confirmPassword(uid, b.password);
    const [u] = await sql`SELECT totp_secret FROM users WHERE id = ${uid}`;
    if (!u?.totp_secret) throw bad("2FA ist nicht aktiv");
    if (!looksLikeTotp(b.code) || !(await verifyTotp({ secret: unseal(u.totp_secret), token: b.code.trim() })).valid) { sensitiveLimiter.fail({ user: uid }); throw bad("2FA-Code falsch"); }
    return { recoveryCodes: await issueRecoveryCodes(uid) };
  });

  // --- Benutzername ändern (Passwort nötig, höchstens alle 7 Tage)
  app.patch("/api/me/username", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ username: z.string().trim().toLowerCase().regex(USERNAME_RE, "2–32 Zeichen: a–z, 0–9, _ und ."), password: z.string().max(200) }).parse(req.body);
    const [u] = await sql`SELECT username, username_changed_at FROM users WHERE id = ${uid}`;
    if (b.username === u.username) throw bad("Das ist schon dein Benutzername");
    const next = usernameCooldownEnd(u.username_changed_at);
    if (next) throw bad(`Du kannst deinen Benutzernamen nur alle ${USERNAME_COOLDOWN_DAYS} Tage ändern – wieder möglich ab ${next.toLocaleDateString("de-DE")}`);
    if (isReservedUsername(b.username)) throw bad("Dieser Benutzername ist reserviert");
    await confirmPassword(uid, b.password);
    try { await sql`UPDATE users SET username = ${b.username}, username_changed_at = now() WHERE id = ${uid}`; }
    catch (e: any) { if (e?.code === "23505") throw bad("Benutzername ist vergeben"); throw e; }
    return { ok: true, username: b.username };
  });

  // --- API tokens (REST + MCP). Nur der Hash wird gespeichert, der Klartext erscheint genau einmal.
  app.get("/api/me/tokens", async (req) => {
    const uid = await requireUser(req);
    return sql`SELECT id, name, scope, created_at, last_used_at, expires_at, (expires_at IS NOT NULL AND expires_at <= now()) AS expired FROM api_tokens WHERE user_id = ${uid} ORDER BY created_at DESC`;
  });
  app.post("/api/me/tokens", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ name: z.string().trim().min(1).max(60), scope: z.enum(TOKEN_SCOPES).default("full"), expiresDays: z.number().int().min(1).max(365).nullable().optional() }).parse(req.body);
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM api_tokens WHERE user_id = ${uid}`;
    if (n >= 25) throw bad("Du hast schon 25 Tokens – widerrufe nicht benötigte zuerst");
    const raw = "nx_" + token(30);
    const tid = id();
    const expires = b.expiresDays ? new Date(Date.now() + b.expiresDays * 86_400_000) : null;
    await sql`INSERT INTO api_tokens (id, user_id, name, token_hash, scope, expires_at) VALUES (${tid}, ${uid}, ${b.name}, ${sha256(raw)}, ${b.scope}, ${expires})`;
    return { id: tid, token: raw, scope: b.scope, expires_at: expires };
  });
  app.delete("/api/me/tokens/:id", async (req) => {
    const uid = await requireUser(req);
    await sql`DELETE FROM api_tokens WHERE id = ${(req.params as any).id} AND user_id = ${uid}`;
    return { ok: true };
  });
}
