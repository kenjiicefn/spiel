import { hash, verify } from "@node-rs/argon2";
import type { FastifyRequest } from "fastify";
import { sql } from "./db.js";
import { token, sha256 } from "./ids.js";
import { HttpError } from "./access.js";
import { scopeAllows, isTokenScope, type TokenScope } from "./authSecurity.js";

export const SESSION_COOKIE = "nexus_session";

export const hashPassword = (pw: string) => hash(pw);
export const checkPassword = (h: string, pw: string) => verify(h, pw);

export async function createSession(userId: string): Promise<string> {
  const t = token();
  await sql`INSERT INTO sessions (token, user_id, expires_at) VALUES (${sha256(t)}, ${userId}, now() + interval '90 days')`;
  return t;
}

/** Löst Cookie-Sitzung oder "Bearer nx_…"-Token auf. scope = null bei Browser-Sitzungen. */
export async function resolveToken(raw: string | undefined): Promise<{ userId: string; scope: TokenScope | null } | null> {
  if (!raw) return null;
  if (raw.startsWith("nx_")) {
    const [t] = await sql`UPDATE api_tokens SET last_used_at = now() WHERE token_hash = ${sha256(raw)} AND (expires_at IS NULL OR expires_at > now()) RETURNING user_id, scope`;
    return t ? { userId: t.user_id, scope: isTokenScope(t.scope) ? t.scope : "full" } : null;
  }
  const [s] = await sql`SELECT user_id FROM sessions WHERE token = ${sha256(raw)} AND expires_at > now()`;
  return s ? { userId: s.user_id, scope: null } : null;
}

/** Wie bisher: Nutzer-ID oder null. Nur-Lese-Tokens gelten hier nicht (MCP/Socket können schreiben); requireUser lässt sie für GET zu. */
export async function userFromToken(raw: string | undefined): Promise<string | null> {
  const r = await resolveToken(raw);
  return r && r.scope !== "read" ? r.userId : null;
}

export function rawToken(req: FastifyRequest): string | undefined {
  const h = req.headers.authorization;
  if (h?.startsWith("Bearer ")) return h.slice(7);
  return req.cookies?.[SESSION_COOKIE];
}

export async function requireUser(req: FastifyRequest): Promise<string> {
  const r = await resolveToken(rawToken(req));
  if (!r) throw new HttpError(401, "Nicht angemeldet");
  if (!scopeAllows(r.scope, req.method, req.url)) throw new HttpError(403, "Dieser API-Token hat dafür keine Berechtigung");
  return r.userId;
}

export const PUBLIC_USER_FIELDS = sql`id, username, display_name, avatar_url, banner_url, accent_color, profile_theme, avatar_decoration, bio, custom_status, is_bot, created_at,
  name_style, profile_effect, nameplate, pronouns, status_emoji,
  (SELECT json_build_object('guildId', tg.id, 'tag', tg.tag, 'badge', tg.tag_badge, 'name', tg.name) FROM guilds tg WHERE tg.id = tag_guild_id AND tg.tag IS NOT NULL) AS guild_tag`;
/** Kurzform für Nachrichten-Autoren. */
export const AUTHOR_FIELDS = sql`id, username, display_name, avatar_url, accent_color, avatar_decoration, is_bot, name_style, nameplate,
  (SELECT json_build_object('guildId', tg.id, 'tag', tg.tag, 'badge', tg.tag_badge, 'name', tg.name) FROM guilds tg WHERE tg.id = tag_guild_id AND tg.tag IS NOT NULL) AS guild_tag`;
