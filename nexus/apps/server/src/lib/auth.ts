import { hash, verify } from "@node-rs/argon2";
import type { FastifyRequest } from "fastify";
import { sql } from "./db.js";
import { token, sha256 } from "./ids.js";
import { HttpError } from "./access.js";

export const SESSION_COOKIE = "nexus_session";

export const hashPassword = (pw: string) => hash(pw);
export const checkPassword = (h: string, pw: string) => verify(h, pw);

export async function createSession(userId: string): Promise<string> {
  const t = token();
  await sql`INSERT INTO sessions (token, user_id, expires_at) VALUES (${sha256(t)}, ${userId}, now() + interval '90 days')`;
  return t;
}

/** Resolves a user from a session cookie or a "Bearer nx_..." API token. */
export async function userFromToken(raw: string | undefined): Promise<string | null> {
  if (!raw) return null;
  if (raw.startsWith("nx_")) {
    const [t] = await sql`UPDATE api_tokens SET last_used_at = now() WHERE token_hash = ${sha256(raw)} RETURNING user_id`;
    return t?.user_id ?? null;
  }
  const [s] = await sql`SELECT user_id FROM sessions WHERE token = ${sha256(raw)} AND expires_at > now()`;
  return s?.user_id ?? null;
}

export function rawToken(req: FastifyRequest): string | undefined {
  const h = req.headers.authorization;
  if (h?.startsWith("Bearer ")) return h.slice(7);
  return req.cookies?.[SESSION_COOKIE];
}

export async function requireUser(req: FastifyRequest): Promise<string> {
  const uid = await userFromToken(rawToken(req));
  if (!uid) throw new HttpError(401, "Nicht angemeldet");
  return uid;
}

export const PUBLIC_USER_FIELDS = sql`id, username, display_name, avatar_url, banner_url, accent_color, profile_theme, avatar_decoration, bio, custom_status, is_bot, created_at,
  name_style, profile_effect, nameplate, pronouns, status_emoji,
  (SELECT json_build_object('guildId', tg.id, 'tag', tg.tag, 'badge', tg.tag_badge, 'name', tg.name) FROM guilds tg WHERE tg.id = tag_guild_id AND tg.tag IS NOT NULL) AS guild_tag`;
/** Kurzform für Nachrichten-Autoren. */
export const AUTHOR_FIELDS = sql`id, username, display_name, avatar_url, accent_color, avatar_decoration, is_bot, name_style, nameplate,
  (SELECT json_build_object('guildId', tg.id, 'tag', tg.tag, 'badge', tg.tag_badge, 'name', tg.name) FROM guilds tg WHERE tg.id = tag_guild_id AND tg.tag IS NOT NULL) AS guild_tag`;
