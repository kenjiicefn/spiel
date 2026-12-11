/** Permission bits (Discord-style bitmask). */
export const P = {
  VIEW_CHANNEL: 1 << 0,
  SEND_MESSAGES: 1 << 1,
  MANAGE_MESSAGES: 1 << 2,
  MANAGE_CHANNELS: 1 << 3,
  MANAGE_ROLES: 1 << 4,
  MANAGE_GUILD: 1 << 5,
  KICK_MEMBERS: 1 << 6,
  BAN_MEMBERS: 1 << 7,
  CONNECT: 1 << 8,
  SPEAK: 1 << 9,
  STREAM: 1 << 10,
  ATTACH_FILES: 1 << 11,
  ADD_REACTIONS: 1 << 12,
  MENTION_EVERYONE: 1 << 13,
  MANAGE_EMOJIS: 1 << 14,
  ADMINISTRATOR: 1 << 15,
  MODERATE_MEMBERS: 1 << 16,
  USE_CLAUDE: 1 << 17,
  MANAGE_DATA: 1 << 18,
  CREATE_INVITE: 1 << 19,
  MANAGE_CONNECTORS: 1 << 20,
} as const;

export const ALL = Object.values(P).reduce((a, b) => a | b, 0);

export const DEFAULT_EVERYONE =
  P.VIEW_CHANNEL | P.SEND_MESSAGES | P.CONNECT | P.SPEAK | P.STREAM | P.ATTACH_FILES |
  P.ADD_REACTIONS | P.USE_CLAUDE | P.MANAGE_DATA | P.CREATE_INVITE;

export interface Override { target_id: string; allow: number; deny: number }

export interface PermInput {
  userId: string;
  ownerId: string;
  everyoneRoleId: string;
  everyonePerms: number;
  memberRoles: { id: string; permissions: number }[];
  overrides?: Override[];
  timedOut?: boolean;
}

/** Computes effective permissions like Discord: base roles, then channel overrides (everyone → roles → member). */
export function computePermissions(i: PermInput): number {
  if (i.userId === i.ownerId) return ALL;
  let base = i.everyonePerms;
  for (const r of i.memberRoles) base |= r.permissions;
  if (base & P.ADMINISTRATOR) return ALL;
  let perms = base;
  if (i.overrides?.length) {
    const ev = i.overrides.find((o) => o.target_id === i.everyoneRoleId);
    if (ev) perms = (perms & ~ev.deny) | ev.allow;
    let allow = 0, deny = 0;
    const roleIds = new Set(i.memberRoles.map((r) => r.id));
    for (const o of i.overrides) if (roleIds.has(o.target_id)) { allow |= o.allow; deny |= o.deny; }
    perms = (perms & ~deny) | allow;
    const mo = i.overrides.find((o) => o.target_id === i.userId);
    if (mo) perms = (perms & ~mo.deny) | mo.allow;
  }
  if (i.timedOut) perms &= P.VIEW_CHANNEL;
  return perms;
}

export const has = (perms: number, bit: number) => (perms & bit) === bit;
