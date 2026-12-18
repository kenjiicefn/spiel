import { sql } from "./db.js";
import { computePermissions, ALL, P, has } from "./perms.js";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const forbid = (m = "Keine Berechtigung") => new HttpError(403, m);
export const notFound = (m = "Nicht gefunden") => new HttpError(404, m);
export const bad = (m: string) => new HttpError(400, m);

interface GuildCtx {
  guild: { id: string; owner_id: string; name: string };
  everyone: { id: string; permissions: number };
  roles: { id: string; permissions: number }[];
  timedOut: boolean;
}

export async function guildCtx(userId: string, guildId: string): Promise<GuildCtx> {
  const [g] = await sql`SELECT id, owner_id, name FROM guilds WHERE id = ${guildId}`;
  if (!g) throw notFound("Server nicht gefunden");
  const [m] = await sql`SELECT timeout_until FROM members WHERE guild_id = ${guildId} AND user_id = ${userId}`;
  if (!m) throw forbid("Du bist kein Mitglied dieses Servers");
  const [ev] = await sql`SELECT id, permissions FROM roles WHERE guild_id = ${guildId} AND is_everyone`;
  const roles = await sql`SELECT r.id, r.permissions FROM roles r JOIN member_roles mr ON mr.role_id = r.id
    WHERE mr.guild_id = ${guildId} AND mr.user_id = ${userId}`;
  return {
    guild: g as any,
    everyone: { id: ev.id, permissions: Number(ev.permissions) },
    roles: roles.map((r) => ({ id: r.id, permissions: Number(r.permissions) })),
    timedOut: !!m.timeout_until && new Date(m.timeout_until) > new Date(),
  };
}

export async function guildPerms(userId: string, guildId: string): Promise<number> {
  const c = await guildCtx(userId, guildId);
  return computePermissions({
    userId, ownerId: c.guild.owner_id, everyoneRoleId: c.everyone.id,
    everyonePerms: c.everyone.permissions, memberRoles: c.roles, timedOut: c.timedOut,
  });
}

export async function requireGuildPerm(userId: string, guildId: string, bit: number) {
  const p = await guildPerms(userId, guildId);
  if (!has(p, bit)) throw forbid();
  return p;
}

export interface ChannelRow {
  id: string; guild_id: string | null; type: string; name: string; parent_id: string | null; data: any; owner_id: string | null;
}

/** Effective permissions in a channel. DMs: participants get everything except management. */
export async function channelPerms(userId: string, channelId: string): Promise<{ perms: number; channel: ChannelRow }> {
  const [ch] = await sql<ChannelRow[]>`SELECT id, guild_id, type, name, parent_id, data, owner_id FROM channels WHERE id = ${channelId}`;
  if (!ch) throw notFound("Kanal nicht gefunden");
  if (!ch.guild_id) {
    const [p] = await sql`SELECT 1 FROM dm_participants WHERE channel_id = ${channelId} AND user_id = ${userId}`;
    if (!p) throw forbid();
    return { perms: ALL & ~(P.MANAGE_GUILD | P.MANAGE_ROLES | P.BAN_MEMBERS | P.KICK_MEMBERS), channel: ch };
  }
  const c = await guildCtx(userId, ch.guild_id);
  // threads inherit overrides from their parent channel
  const ovChannel = ch.type === "thread" && ch.parent_id ? ch.parent_id : ch.id;
  const overrides = (await sql`SELECT target_id, allow, deny FROM channel_overrides WHERE channel_id = ${ovChannel}`)
    .map((o) => ({ target_id: o.target_id, allow: Number(o.allow), deny: Number(o.deny) }));
  const perms = computePermissions({
    userId, ownerId: c.guild.owner_id, everyoneRoleId: c.everyone.id, everyonePerms: c.everyone.permissions,
    memberRoles: c.roles, overrides, timedOut: c.timedOut,
  });
  return { perms, channel: ch };
}

export async function requireChannelPerm(userId: string, channelId: string, bit: number) {
  const r = await channelPerms(userId, channelId);
  if (!has(r.perms, P.VIEW_CHANNEL) || !has(r.perms, bit)) throw forbid();
  return r;
}

/** All channel ids a user may view (guild channels + DMs) — used for realtime room membership. */
export async function visibleChannelIds(userId: string): Promise<string[]> {
  const out: string[] = [];
  const dms = await sql`SELECT channel_id FROM dm_participants WHERE user_id = ${userId}`;
  out.push(...dms.map((d) => d.channel_id));
  const chans = await sql`SELECT c.id FROM channels c JOIN members m ON m.guild_id = c.guild_id AND m.user_id = ${userId}`;
  for (const c of chans) {
    try {
      const { perms } = await channelPerms(userId, c.id);
      if (has(perms, P.VIEW_CHANNEL)) out.push(c.id);
    } catch { /* ignore */ }
  }
  return out;
}

export async function audit(guildId: string, actorId: string | null, action: string, target?: string, data?: unknown) {
  await sql`INSERT INTO audit_log (guild_id, actor_id, action, target, data) VALUES (${guildId}, ${actorId}, ${action}, ${target ?? null}, ${data ? sql.json(data as any) : null})`;
}
