import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { generateSecret, verify as verifyTotp, generateURI } from "otplib";
import { sql } from "../lib/db.js";
import { id, token, sha256 } from "../lib/ids.js";
import { hashPassword, checkPassword, createSession, requireUser, SESSION_COOKIE, PUBLIC_USER_FIELDS } from "../lib/auth.js";
import { HttpError, bad } from "../lib/access.js";
import { config } from "../lib/config.js";
import { broadcastPresence, presenceOf } from "../lib/realtime.js";

const cookieOpts = { path: "/", httpOnly: true, sameSite: "lax" as const, secure: config.secureCookies, maxAge: 60 * 60 * 24 * 90 };

export default async function authRoutes(app: FastifyInstance) {
  app.post("/api/auth/register", async (req, reply) => {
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
    const [exists] = await sql`SELECT 1 FROM users WHERE username = ${b.username}`;
    if (exists) throw bad("Benutzername ist vergeben");
    const uid = id();
    await sql`INSERT INTO users (id, username, display_name, password_hash) VALUES (${uid}, ${b.username}, ${b.displayName ?? b.username}, ${await hashPassword(b.password)})`;
    reply.setCookie(SESSION_COOKIE, await createSession(uid), cookieOpts);
    return { id: uid };
  });

  app.post("/api/auth/login", async (req, reply) => {
    const b = z.object({ username: z.string(), password: z.string(), totp: z.string().optional() }).parse(req.body);
    const [u] = await sql`SELECT id, password_hash, totp_secret FROM users WHERE username = ${b.username.toLowerCase()} AND NOT is_bot`;
    if (!u || !(await checkPassword(u.password_hash, b.password))) throw new HttpError(401, "Benutzername oder Passwort falsch");
    if (u.totp_secret) {
      if (!b.totp) return { needTotp: true };
      if (!(await verifyTotp({ secret: u.totp_secret, token: b.totp })).valid) throw new HttpError(401, "2FA-Code falsch");
    }
    reply.setCookie(SESSION_COOKIE, await createSession(u.id), cookieOpts);
    return { id: u.id };
  });

  app.post("/api/auth/logout", async (req, reply) => {
    const t = req.cookies[SESSION_COOKIE];
    if (t) await sql`DELETE FROM sessions WHERE token = ${sha256(t)}`;
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return { ok: true };
  });

  app.get("/api/me", async (req) => {
    const uid = await requireUser(req);
    const [u] = await sql`SELECT ${PUBLIC_USER_FIELDS}, status, app_theme, prefs, tag_guild_id, entrance_sound_id, (totp_secret IS NOT NULL) AS totp_enabled FROM users WHERE id = ${uid}`;
    return { ...u, premium: true, limits: { maxUploadBytes: config.maxUploadBytes, maxMessageLength: config.maxMessageLength } };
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
      password: z.object({ old: z.string(), new: z.string().min(8) }).optional(),
    }).parse(req.body);
    if (b.password) {
      const [u] = await sql`SELECT password_hash FROM users WHERE id = ${uid}`;
      if (!(await checkPassword(u.password_hash, b.password.old))) throw bad("Altes Passwort falsch");
      await sql`UPDATE users SET password_hash = ${await hashPassword(b.password.new)} WHERE id = ${uid}`;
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
    const b = z.object({ secret: z.string(), code: z.string() }).parse(req.body);
    if (!(await verifyTotp({ secret: b.secret, token: b.code })).valid) throw bad("Code falsch");
    await sql`UPDATE users SET totp_secret = ${b.secret} WHERE id = ${uid}`;
    return { ok: true };
  });
  app.post("/api/me/2fa/disable", async (req) => {
    const uid = await requireUser(req);
    await sql`UPDATE users SET totp_secret = NULL WHERE id = ${uid}`;
    return { ok: true };
  });

  // --- API tokens (for REST + MCP access by Claude sessions)
  app.get("/api/me/tokens", async (req) => {
    const uid = await requireUser(req);
    return sql`SELECT id, name, created_at, last_used_at FROM api_tokens WHERE user_id = ${uid} ORDER BY created_at DESC`;
  });
  app.post("/api/me/tokens", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ name: z.string().min(1).max(60) }).parse(req.body);
    const raw = "nx_" + token(30);
    const tid = id();
    await sql`INSERT INTO api_tokens (id, user_id, name, token_hash) VALUES (${tid}, ${uid}, ${b.name}, ${sha256(raw)})`;
    return { id: tid, token: raw };
  });
  app.delete("/api/me/tokens/:id", async (req) => {
    const uid = await requireUser(req);
    await sql`DELETE FROM api_tokens WHERE id = ${(req.params as any).id} AND user_id = ${uid}`;
    return { ok: true };
  });
}
