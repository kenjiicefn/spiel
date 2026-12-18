import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sql } from "../lib/db.js";
import { id, token } from "../lib/ids.js";
import { requireUser, PUBLIC_USER_FIELDS } from "../lib/auth.js";
import { P, ALL, DEFAULT_EVERYONE, has } from "../lib/perms.js";
import { csvRow, redactSecrets, inviteState, overrideProblem } from "../lib/adminLogic.js";
import { guildPerms, requireGuildPerm, channelPerms, bad, forbid, notFound, audit } from "../lib/access.js";
import { emitToGuild, emitToUser, refreshGuildRooms, refreshRooms, presenceOf } from "../lib/realtime.js";
import { ensureClaudeMember } from "../lib/claudeUser.js";
import adminPlusRoutes from "./adminPlus.js";
import notificationRoutes from "./notifications.js";
import { topPosition, canManageRole, grantsOnlyOwn, planReorder } from "../lib/hierarchy.js";

/** Medien-URL: relativer App-Pfad oder http(s)-Adresse ohne Leerzeichen/Anführungszeichen (landet in HTML-Attributen). */
const mediaUrl = z.string().max(500).regex(/^(\/(?!\/)|https?:\/\/)[^\s"<>\\`]+$/, "Ungültige Adresse");
const CHANNEL_TYPES = ["category", "text", "voice", "announcement", "forum", "stage", "database", "docs", "files", "claude"] as const;

/** Rollen-Hierarchie auch bei Moderation: Wer nicht Besitzer ist, darf nur Mitglieder moderieren, deren höchste Rolle unter der eigenen liegt. */
async function assertCanModerate(me: string, gid: string, target: string) {
  if (me === target) return;
  const [g] = await sql`SELECT owner_id FROM guilds WHERE id = ${gid}`;
  if (g?.owner_id === me) return;
  if (g?.owner_id === target) throw forbid("Der Besitzer kann nicht moderiert werden");
  const tops = async (u: string) => topPosition(false, (await sql`SELECT r.position FROM roles r JOIN member_roles mr ON mr.role_id = r.id WHERE mr.guild_id = ${gid} AND mr.user_id = ${u}`) as any);
  if ((await tops(target)) >= (await tops(me))) throw forbid("Dieses Mitglied steht auf oder über deiner höchsten Rolle");
}

export async function loadGuild(guildId: string, userId: string) {
  const [g] = await sql`SELECT * FROM guilds WHERE id = ${guildId}`;
  const perms = await guildPerms(userId, guildId);
  const allChannels = await sql`SELECT * FROM channels WHERE guild_id = ${guildId} AND type <> 'thread' ORDER BY position, created_at`;
  const channels = [];
  for (const c of allChannels) {
    const { perms: cp } = await channelPerms(userId, c.id);
    if (has(cp, P.VIEW_CHANNEL)) channels.push({ ...c, permissions: cp });
  }
  const roles = await sql`SELECT * FROM roles WHERE guild_id = ${guildId} ORDER BY position DESC`;
  const emojis = await sql`SELECT * FROM emojis WHERE guild_id = ${guildId}`;
  const sounds = await sql`SELECT * FROM sounds WHERE guild_id = ${guildId} OR guild_id IS NULL`;
  return { ...g, permissions: perms, channels, roles: roles.map((r) => ({ ...r, permissions: Number(r.permissions) })), emojis, sounds };
}

export default async function guildRoutes(app: FastifyInstance) {
  await app.register(adminPlusRoutes);
  await app.register(notificationRoutes); // Benachrichtigungszentrale (Posteingang, Push)
  app.get("/api/guilds", async (req) => {
    const uid = await requireUser(req);
    const gs = await sql`SELECT g.id FROM guilds g JOIN members m ON m.guild_id = g.id WHERE m.user_id = ${uid} ORDER BY m.joined_at`;
    // Ein defekter Server darf nicht alle anderen blockieren
    const res = await Promise.allSettled(gs.map((g) => loadGuild(g.id, uid)));
    return res.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  });

  app.post("/api/guilds", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ name: z.string().min(1).max(100), iconUrl: z.string().nullable().optional(), template: z.enum(["community", "business"]).optional() }).parse(req.body);
    const gid = id();
    await sql.begin(async (tx) => {
      await tx`INSERT INTO guilds (id, name, icon_url, owner_id) VALUES (${gid}, ${b.name}, ${b.iconUrl ?? null}, ${uid})`;
      await tx`INSERT INTO roles (id, guild_id, name, permissions, position, is_everyone) VALUES (${gid}, ${gid}, '@everyone', ${DEFAULT_EVERYONE}, 0, true)`;
      await tx`INSERT INTO roles (id, guild_id, name, color, permissions, position, hoist) VALUES (${id()}, ${gid}, 'Admin', '#f04747', ${P.ADMINISTRATOR}, 10, true)`;
      await tx`INSERT INTO members (guild_id, user_id) VALUES (${gid}, ${uid})`;
      const mk = async (type: string, name: string, parent: string | null, pos: number, data: object = {}) => {
        const cid = id();
        await tx`INSERT INTO channels (id, guild_id, type, name, parent_id, position, data) VALUES (${cid}, ${gid}, ${type}, ${name}, ${parent}, ${pos}, ${tx.json(data as any)})`;
        return cid;
      };
      const text = await mk("category", "Textkanäle", null, 0);
      await mk("text", "allgemein", text, 0);
      await mk("announcement", "ankündigungen", text, 1);
      await mk("claude", "claude", text, 2);
      const work = await mk("category", "Arbeitsbereich", null, 1);
      await mk("files", "datenträger", work, 0);
      await mk("docs", "wiki", work, 1);
      const dbCh = await mk("database", "aufgaben", work, 2);
      await tx`INSERT INTO db_tables (id, guild_id, channel_id, name, fields) VALUES (${id()}, ${gid}, ${dbCh}, 'Aufgaben', ${tx.json([
        { id: "title", name: "Titel", type: "text" },
        { id: "status", name: "Status", type: "select", options: ["Offen", "In Arbeit", "Erledigt"] },
        { id: "owner", name: "Zuständig", type: "person" },
        { id: "due", name: "Fällig", type: "date" },
      ] as any)})`;
      if (b.template === "business") {
        const crm = await mk("database", "kunden", work, 3);
        await tx`INSERT INTO db_tables (id, guild_id, channel_id, name, fields) VALUES (${id()}, ${gid}, ${crm}, 'Kunden', ${tx.json([
          { id: "name", name: "Name", type: "text" }, { id: "email", name: "E-Mail", type: "text" },
          { id: "stage", name: "Phase", type: "select", options: ["Lead", "Angebot", "Kunde", "Verloren"] },
          { id: "value", name: "Wert (€)", type: "number" }, { id: "notes", name: "Notizen", type: "text" },
        ] as any)})`;
      }
      const voice = await mk("category", "Sprachkanäle", null, 2);
      await mk("voice", "Allgemein", voice, 0);
      await mk("stage", "Bühne", voice, 1);
    });
    await ensureClaudeMember(gid);
    await refreshRooms(uid);
    return loadGuild(gid, uid);
  });

  app.get("/api/guilds/:gid", async (req) => {
    const uid = await requireUser(req);
    return loadGuild((req.params as any).gid, uid);
  });

  app.patch("/api/guilds/:gid", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_GUILD);
    const b = z.object({
      name: z.string().min(1).max(100).optional(), iconUrl: z.string().nullable().optional(),
      bannerUrl: z.string().nullable().optional(), description: z.string().max(500).optional(),
      vanity: z.string().regex(/^[a-z0-9-]{2,32}$/).nullable().optional(), claudeEnabled: z.boolean().optional(),
      splashUrl: z.string().max(500).nullable().optional(),
      tag: z.string().regex(/^[A-Za-z0-9]{2,4}$/, "Tag: 2–4 Buchstaben/Ziffern").nullable().optional(),
      tagBadge: z.string().max(16).nullable().optional(),
      audioBitrate: z.number().int().min(8000).max(512000).optional(),
    }).parse(req.body);
    const upd = Object.fromEntries(Object.entries({
      name: b.name, icon_url: b.iconUrl, banner_url: b.bannerUrl, description: b.description, vanity: b.vanity, claude_enabled: b.claudeEnabled,
      splash_url: b.splashUrl, tag: b.tag?.toUpperCase() ?? b.tag, tag_badge: b.tagBadge, audio_bitrate: b.audioBitrate,
    }).filter(([, v]) => v !== undefined));
    if (Object.keys(upd).length) await sql`UPDATE guilds SET ${sql(upd)} WHERE id = ${gid}`;
    await audit(gid, uid, "guild.update", gid, upd);
    emitToGuild(gid, "guild:update", { guildId: gid });
    return { ok: true };
  });

  app.delete("/api/guilds/:gid", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const [g] = await sql`SELECT owner_id FROM guilds WHERE id = ${gid}`;
    if (!g || g.owner_id !== uid) throw forbid("Nur der Besitzer kann den Server löschen");
    emitToGuild(gid, "guild:delete", { guildId: gid });
    await sql`DELETE FROM guilds WHERE id = ${gid}`;
    return { ok: true };
  });

  // --- members
  app.get("/api/guilds/:gid/members", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await guildPerms(uid, gid);
    const ms = await sql`SELECT m.nick, m.timeout_until, m.joined_at, m.guild_avatar_url, m.guild_banner_url, m.guild_bio, ${PUBLIC_USER_FIELDS},
        coalesce((SELECT array_agg(role_id) FROM member_roles mr WHERE mr.guild_id = m.guild_id AND mr.user_id = m.user_id), '{}') AS role_ids
      FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${gid}`;
    return Promise.all(ms.map(async (m) => ({ ...m, status: m.is_bot ? "online" : await presenceOf(m.id) })));
  });

  app.patch("/api/guilds/:gid/members/:uid", async (req) => {
    const me = await requireUser(req);
    const { gid, uid } = req.params as any;
    const b = z.object({
      nick: z.string().max(32).nullable().optional(), roleIds: z.array(z.string()).optional(),
      timeoutMinutes: z.number().min(0).max(40320).optional(), guildAvatarUrl: z.string().max(500).nullable().optional(),
      guildBannerUrl: z.string().max(500).nullable().optional(), guildBio: z.string().max(190).nullable().optional(),
    }).parse(req.body);
    const perms = await guildPerms(me, gid);
    const [tm] = await sql`SELECT 1 FROM members WHERE guild_id = ${gid} AND user_id = ${uid}`;
    if (!tm) throw notFound("Mitglied nicht gefunden");
    const prof = Object.fromEntries(Object.entries({ nick: b.nick, guild_avatar_url: b.guildAvatarUrl, guild_banner_url: b.guildBannerUrl, guild_bio: b.guildBio }).filter(([, v]) => v !== undefined));
    if (Object.keys(prof).length) {
      if (me !== uid && !has(perms, P.MANAGE_GUILD)) throw forbid();
      await sql`UPDATE members SET ${sql(prof)} WHERE guild_id = ${gid} AND user_id = ${uid}`;
    }
    if (b.roleIds) {
      if (!has(perms, P.MANAGE_ROLES)) throw forbid();
      const [g] = await sql`SELECT owner_id FROM guilds WHERE id = ${gid}`;
      // Nur Rollen dieses Servers (sonst ließen sich Rollen fremder Server zuweisen)
      const own = new Set((await sql`SELECT id FROM roles WHERE guild_id = ${gid}`).map((r) => r.id as string));
      if (b.roleIds.some((r) => r !== gid && !own.has(r))) throw bad("Unbekannte Rolle");
      if (g?.owner_id !== me) {
        // Hierarchie: nur Rollen unter der eigenen höchsten Rolle vergeben oder entziehen
        const all = await sql`SELECT id, position FROM roles WHERE guild_id = ${gid}`;
        const pos = new Map(all.map((r) => [r.id, r.position as number]));
        const myRoles = await sql`SELECT r.position FROM roles r JOIN member_roles mr ON mr.role_id = r.id WHERE mr.guild_id = ${gid} AND mr.user_id = ${me}`;
        const top = topPosition(false, myRoles as any);
        const cur = (await sql`SELECT role_id FROM member_roles WHERE guild_id = ${gid} AND user_id = ${uid}`).map((r) => r.role_id as string);
        const next = new Set(b.roleIds.filter((r) => r !== gid));
        const changed = [...cur.filter((r) => !next.has(r)), ...[...next].filter((r) => !cur.includes(r))];
        if (changed.some((r) => !pos.has(r) || !canManageRole(top, pos.get(r)!))) throw forbid("Rollen auf oder über deiner höchsten Rolle kannst du nicht vergeben");
      }
      await sql.begin(async (tx) => {
        await tx`DELETE FROM member_roles WHERE guild_id = ${gid} AND user_id = ${uid}`;
        for (const r of b.roleIds!) if (r !== gid) await tx`INSERT INTO member_roles (guild_id, user_id, role_id) VALUES (${gid}, ${uid}, ${r})`;
      });
      await refreshRooms(uid);
      await audit(gid, me, "member.roles", uid, b.roleIds);
    }
    if (b.timeoutMinutes !== undefined) {
      if (!has(perms, P.MODERATE_MEMBERS)) throw forbid();
      await assertCanModerate(me, gid, uid);
      await sql`UPDATE members SET timeout_until = ${b.timeoutMinutes ? new Date(Date.now() + b.timeoutMinutes * 60000) : null} WHERE guild_id = ${gid} AND user_id = ${uid}`;
      await audit(gid, me, "member.timeout", uid, { minutes: b.timeoutMinutes });
    }
    emitToGuild(gid, "members:update", { guildId: gid });
    return { ok: true };
  });

  app.delete("/api/guilds/:gid/members/:uid", async (req) => {
    const me = await requireUser(req);
    const { gid, uid } = req.params as any;
    const [g] = await sql`SELECT owner_id FROM guilds WHERE id = ${gid}`;
    if (uid === g?.owner_id) throw bad("Der Besitzer kann nicht entfernt werden");
    if (me !== uid) await requireGuildPerm(me, gid, P.KICK_MEMBERS);
    await assertCanModerate(me, gid, uid);
    const ban = (req.query as any).ban === "1";
    if (ban) {
      await requireGuildPerm(me, gid, P.BAN_MEMBERS);
      await sql`INSERT INTO bans (guild_id, user_id) VALUES (${gid}, ${uid}) ON CONFLICT DO NOTHING`;
    }
    await sql`DELETE FROM members WHERE guild_id = ${gid} AND user_id = ${uid}`;
    await audit(gid, me, ban ? "member.ban" : me === uid ? "member.leave" : "member.kick", uid);
    await refreshRooms(uid);
    emitToUser(uid, "guild:delete", { guildId: gid }); // andere Geräte des Betroffenen aktualisieren
    emitToGuild(gid, "members:update", { guildId: gid });
    return { ok: true };
  });

  // --- invites
  app.post("/api/guilds/:gid/invites", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.CREATE_INVITE);
    const b = z.object({
      maxUses: z.number().int().min(1).max(10000).nullable().optional(),
      expiresHours: z.number().min(0.1).max(24 * 365).nullable().optional(),
      note: z.string().trim().max(80).optional(),
    }).parse(req.body ?? {});
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM invites WHERE guild_id = ${gid} AND (expires_at IS NULL OR expires_at > now()) AND (max_uses IS NULL OR uses < max_uses)`;
    if (n >= 100) throw bad("Es gibt schon 100 aktive Einladungen – lösche nicht benötigte zuerst");
    const code = token(6);
    await sql`INSERT INTO invites (code, guild_id, creator_id, max_uses, expires_at, note) VALUES (${code}, ${gid}, ${uid}, ${b.maxUses ?? null},
      ${b.expiresHours ? new Date(Date.now() + b.expiresHours * 3600e3) : null}, ${b.note || null})`;
    await audit(gid, uid, "invite.create", code, { maxUses: b.maxUses ?? null, expiresHours: b.expiresHours ?? null });
    return { code };
  });
  app.get("/api/invites/:code", async (req) => {
    const { code } = req.params as any;
    const [inv] = await sql`SELECT ${code} AS code, g.id AS guild_id, g.name, g.icon_url, g.banner_url, g.splash_url, g.description, g.tag, g.tag_badge,
        (SELECT count(*)::int FROM members WHERE guild_id = g.id) AS members
      FROM guilds g WHERE g.vanity = ${code}
         OR g.id = (SELECT guild_id FROM invites WHERE code = ${code} AND (expires_at IS NULL OR expires_at > now()) AND (max_uses IS NULL OR uses < max_uses))
      LIMIT 1`;
    if (!inv) throw notFound("Einladung ungültig");
    return inv;
  });
  app.post("/api/invites/:code", async (req) => {
    const uid = await requireUser(req);
    const { code } = req.params as any;
    const [inv] = await sql`SELECT guild_id FROM invites WHERE code = ${code}`;
    let guildId: string | null = inv?.guild_id ?? null;
    let viaCode = !!inv;
    if (!guildId) {
      const [g] = await sql`SELECT id FROM guilds WHERE vanity = ${code}`;
      guildId = g?.id ?? null; viaCode = false;
    }
    if (!guildId) throw notFound("Einladung ungültig oder abgelaufen");
    const [ban] = await sql`SELECT 1 FROM bans WHERE guild_id = ${guildId} AND user_id = ${uid}`;
    if (ban) throw forbid("Du wurdest von diesem Server gebannt");
    const [already] = await sql`SELECT 1 FROM members WHERE guild_id = ${guildId} AND user_id = ${uid}`;
    if (!already) {
      // Nutzung atomar zählen: Limit und Ablauf werden in derselben Anweisung geprüft (keine Überschreitung bei gleichzeitigen Beitritten)
      await sql.begin(async (tx) => {
        if (viaCode) {
          const u = await tx`UPDATE invites SET uses = uses + 1 WHERE code = ${code} AND (expires_at IS NULL OR expires_at > now()) AND (max_uses IS NULL OR uses < max_uses) RETURNING 1`;
          if (!u.length) throw notFound("Einladung ungültig oder abgelaufen");
        }
        await tx`INSERT INTO members (guild_id, user_id) VALUES (${guildId}, ${uid}) ON CONFLICT DO NOTHING`;
      });
    }
    await refreshRooms(uid);
    emitToGuild(guildId, "members:update", { guildId });
    return loadGuild(guildId, uid);
  });
  app.get("/api/guilds/:gid/invites", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_GUILD);
    const rows = await sql`SELECT i.*, u.display_name AS creator_name FROM invites i LEFT JOIN users u ON u.id = i.creator_id WHERE i.guild_id = ${gid} ORDER BY i.created_at DESC LIMIT 200`;
    return rows.map((i) => ({ ...i, state: inviteState(i as any) }));
  });
  app.delete("/api/guilds/:gid/invites/:code", async (req) => {
    const uid = await requireUser(req);
    const { gid, code } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_GUILD);
    const r = await sql`DELETE FROM invites WHERE code = ${code} AND guild_id = ${gid} RETURNING code`;
    if (!r.length) throw notFound("Einladung nicht gefunden");
    await audit(gid, uid, "invite.delete", code);
    return { ok: true };
  });

  // --- roles
  const roleBody = z.object({
    name: z.string().min(1).max(100).optional(), color: z.string().max(20).optional(),
    permissions: z.number().int().min(0).optional(), position: z.number().int().optional(), hoist: z.boolean().optional(),
    color2: z.string().max(20).nullable().optional(), style: z.enum(["solid", "gradient", "holographic"]).optional(),
    icon: z.string().max(500).nullable().optional(), mentionable: z.boolean().optional(),
  });
  /** Hierarchie-Kontext: eigene Rechte und höchste Rollenposition (Besitzer: unendlich). */
  const roleCtx = async (uid: string, gid: string) => {
    const perms = await requireGuildPerm(uid, gid, P.MANAGE_ROLES);
    const [g] = await sql`SELECT owner_id FROM guilds WHERE id = ${gid}`;
    const mine = await sql`SELECT r.position FROM roles r JOIN member_roles mr ON mr.role_id = r.id WHERE mr.guild_id = ${gid} AND mr.user_id = ${uid}`;
    return { perms, owner: g?.owner_id === uid, top: topPosition(g?.owner_id === uid, mine as any) };
  };
  const HIGHER = "Diese Rolle steht auf oder über deiner höchsten Rolle";
  app.post("/api/guilds/:gid/roles", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const ctx = await roleCtx(uid, gid);
    const b = roleBody.parse(req.body);
    if (!grantsOnlyOwn(ctx.perms, 0, b.permissions ?? 0)) throw forbid("Du kannst keine Rechte vergeben, die du selbst nicht hast");
    if (!ctx.owner && ctx.top < 1) throw forbid(HIGHER);
    const rid = id();
    await sql.begin(async (tx) => {
      // Neue Rolle kommt ganz nach unten (direkt über @everyone), alle anderen rücken eins hoch.
      await tx`UPDATE roles SET position = position + 1 WHERE guild_id = ${gid} AND NOT is_everyone`;
      await tx`INSERT INTO roles (id, guild_id, name, color, permissions, position, hoist, color2, style, icon, mentionable) VALUES (${rid}, ${gid}, ${b.name ?? "neue Rolle"},
        ${b.color ?? "#99aab5"}, ${b.permissions ?? 0}, 1, ${b.hoist ?? false}, ${b.color2 ?? null}, ${b.style ?? "solid"}, ${b.icon ?? null}, ${b.mentionable ?? false})`;
    });
    await audit(gid, uid, "role.create", rid, { name: b.name });
    emitToGuild(gid, "guild:update", { guildId: gid });
    return { id: rid };
  });
  // Reihenfolge speichern: order = Rollen-ids von oben nach unten (ohne @everyone)
  app.put("/api/guilds/:gid/roles/order", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const ctx = await roleCtx(uid, gid);
    const b = z.object({ order: z.array(z.string()).max(250) }).parse(req.body);
    const current = await sql`SELECT id, position, is_everyone FROM roles WHERE guild_id = ${gid}`;
    const plan = planReorder(current as any, b.order, ctx.top);
    if (plan.error) throw forbid(plan.error);
    await sql.begin(async (tx) => {
      for (const [rid, pos] of Object.entries(plan.positions!)) await tx`UPDATE roles SET position = ${pos} WHERE id = ${rid} AND guild_id = ${gid}`;
    });
    await audit(gid, uid, "role.reorder", gid, b.order);
    emitToGuild(gid, "guild:update", { guildId: gid });
    emitToGuild(gid, "members:update", { guildId: gid });
    return { ok: true };
  });
  app.patch("/api/guilds/:gid/roles/:rid", async (req) => {
    const uid = await requireUser(req);
    const { gid, rid } = req.params as any;
    const ctx = await roleCtx(uid, gid);
    const b = roleBody.parse(req.body);
    const [role] = await sql`SELECT position, permissions, is_everyone FROM roles WHERE id = ${rid} AND guild_id = ${gid}`;
    if (!role) throw notFound("Rolle nicht gefunden");
    if (!ctx.owner) {
      if (!role.is_everyone && !canManageRole(ctx.top, role.position)) throw forbid(HIGHER);
      if (role.is_everyone && ctx.top < 1) throw forbid(HIGHER);
      if (b.position !== undefined && !canManageRole(ctx.top, b.position)) throw forbid("Du kannst eine Rolle nicht über deine höchste Rolle schieben");
      if (b.permissions !== undefined && !grantsOnlyOwn(ctx.perms, Number(role.permissions), b.permissions)) throw forbid("Du kannst keine Rechte vergeben, die du selbst nicht hast");
    }
    if (role.is_everyone) { delete (b as any).position; delete (b as any).name; }
    const upd = Object.fromEntries(Object.entries(b).filter(([, v]) => v !== undefined));
    if (Object.keys(upd).length) await sql`UPDATE roles SET ${sql(upd)} WHERE id = ${rid} AND guild_id = ${gid}`;
    await audit(gid, uid, "role.update", rid, upd);
    await refreshGuildRooms(gid);
    emitToGuild(gid, "guild:update", { guildId: gid });
    return { ok: true };
  });
  app.delete("/api/guilds/:gid/roles/:rid", async (req) => {
    const uid = await requireUser(req);
    const { gid, rid } = req.params as any;
    const ctx = await roleCtx(uid, gid);
    const [role] = await sql`SELECT position, name FROM roles WHERE id = ${rid} AND guild_id = ${gid} AND NOT is_everyone`;
    if (!role) throw notFound("Rolle nicht gefunden");
    if (!ctx.owner && !canManageRole(ctx.top, role.position)) throw forbid(HIGHER);
    await sql`DELETE FROM roles WHERE id = ${rid} AND guild_id = ${gid} AND NOT is_everyone`;
    await audit(gid, uid, "role.delete", rid, { name: role.name });
    await refreshGuildRooms(gid);
    emitToGuild(gid, "guild:update", { guildId: gid });
    emitToGuild(gid, "members:update", { guildId: gid });
    return { ok: true };
  });
  // Einzelne Rolle einem Mitglied geben / entziehen (Rollen-Editor → Tab „Mitglieder“)
  for (const method of ["put", "delete"] as const) {
    app[method]("/api/guilds/:gid/roles/:rid/members/:uid", async (req) => {
      const me = await requireUser(req);
      const { gid, rid, uid } = req.params as any;
      const ctx = await roleCtx(me, gid);
      const [role] = await sql`SELECT position FROM roles WHERE id = ${rid} AND guild_id = ${gid} AND NOT is_everyone`;
      if (!role) throw notFound("Rolle nicht gefunden");
      if (!ctx.owner && !canManageRole(ctx.top, role.position)) throw forbid(HIGHER);
      const [m] = await sql`SELECT 1 FROM members WHERE guild_id = ${gid} AND user_id = ${uid}`;
      if (!m) throw notFound("Mitglied nicht gefunden");
      if (method === "put") await sql`INSERT INTO member_roles (guild_id, user_id, role_id) VALUES (${gid}, ${uid}, ${rid}) ON CONFLICT DO NOTHING`;
      else await sql`DELETE FROM member_roles WHERE guild_id = ${gid} AND user_id = ${uid} AND role_id = ${rid}`;
      await audit(gid, me, method === "put" ? "member.role_add" : "member.role_remove", uid, { role: rid });
      await refreshRooms(uid);
      emitToGuild(gid, "members:update", { guildId: gid });
      return { ok: true };
    });
  }

  // --- channels
  app.post("/api/guilds/:gid/channels", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_CHANNELS);
    const b = z.object({
      name: z.string().min(1).max(100), type: z.enum(CHANNEL_TYPES), parentId: z.string().nullable().optional(),
      topic: z.string().max(1024).optional(), private: z.boolean().optional(),
    }).parse(req.body);
    const cid = id();
    const name = ["voice", "stage", "category"].includes(b.type) ? b.name : b.name.toLowerCase().replace(/\s+/g, "-");
    const [{ pos }] = await sql`SELECT coalesce(max(position), -1) + 1 AS pos FROM channels WHERE guild_id = ${gid} AND parent_id IS NOT DISTINCT FROM ${b.parentId ?? null}`;
    await sql`INSERT INTO channels (id, guild_id, type, name, parent_id, topic, position) VALUES (${cid}, ${gid}, ${b.type}, ${name}, ${b.parentId ?? null}, ${b.topic ?? ""}, ${pos})`;
    if (b.private) {
      await sql`INSERT INTO channel_overrides (channel_id, target_id, allow, deny) VALUES (${cid}, ${gid}, 0, ${P.VIEW_CHANNEL})`;
      await sql`INSERT INTO channel_overrides (channel_id, target_id, allow, deny) VALUES (${cid}, ${uid}, ${P.VIEW_CHANNEL}, 0)`;
    }
    if (b.type === "database") {
      await sql`INSERT INTO db_tables (id, guild_id, channel_id, name, fields) VALUES (${id()}, ${gid}, ${cid}, ${b.name},
        ${sql.json([{ id: "title", name: "Titel", type: "text" }, { id: "status", name: "Status", type: "select", options: ["Offen", "In Arbeit", "Erledigt"] }] as any)})`;
    }
    await audit(gid, uid, "channel.create", cid, { name, type: b.type });
    await refreshGuildRooms(gid);
    emitToGuild(gid, "guild:update", { guildId: gid });
    return { id: cid };
  });

  app.patch("/api/channels/:cid", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    const { channel } = await channelPerms(uid, cid);
    if (channel.guild_id) await requireGuildPerm(uid, channel.guild_id, P.MANAGE_CHANNELS);
    else if (channel.type !== "group_dm") throw forbid();
    const b = z.object({
      name: z.string().min(1).max(100).optional(), topic: z.string().max(1024).optional(),
      parentId: z.string().nullable().optional(), position: z.number().int().optional(),
      slowmode: z.number().int().min(0).max(21600).optional(), nsfw: z.boolean().optional(),
      overrides: z.array(z.object({ targetId: z.string(), allow: z.number().int(), deny: z.number().int() })).optional(),
      archived: z.boolean().optional(),
    }).parse(req.body);
    const upd: Record<string, unknown> = Object.fromEntries(Object.entries({ name: b.name, topic: b.topic, parent_id: b.parentId, position: b.position })
      .filter(([, v]) => v !== undefined));
    if (Object.keys(upd).length) await sql`UPDATE channels SET ${sql(upd)} WHERE id = ${cid}`;
    const dataPatch = Object.fromEntries(Object.entries({ slowmode: b.slowmode, nsfw: b.nsfw, archived: b.archived }).filter(([, v]) => v !== undefined));
    if (Object.keys(dataPatch).length) await sql`UPDATE channels SET data = data || ${sql.json(dataPatch as any)} WHERE id = ${cid}`;
    if (b.overrides) {
      if (b.overrides.length > 100) throw bad("Zu viele Überschreibungen");
      if (channel.guild_id) {
        // Wer Kanalrechte setzt, kann nur Rechte vergeben/verweigern, die er selbst hat; Ziele müssen Rollen oder Mitglieder dieses Servers sein
        const gperms = await guildPerms(uid, channel.guild_id);
        const [gr] = await sql`SELECT owner_id FROM guilds WHERE id = ${channel.guild_id}`;
        const targets = new Set<string>([
          ...(await sql`SELECT id FROM roles WHERE guild_id = ${channel.guild_id}`).map((r) => r.id as string),
          ...(await sql`SELECT user_id FROM members WHERE guild_id = ${channel.guild_id}`).map((r) => r.user_id as string),
        ]);
        for (const o of b.overrides) {
          if (!targets.has(o.targetId)) throw bad("Unbekannte Rolle oder Person in den Kanalrechten");
          const prev = (await sql`SELECT allow, deny FROM channel_overrides WHERE channel_id = ${cid} AND target_id = ${o.targetId}`)[0];
          // Unveränderte Einträge sind erlaubt (z. B. Rechte, die man selbst nicht hat, aber nicht angefasst hat)
          const same = prev && Number(prev.allow) === o.allow && Number(prev.deny) === o.deny;
          const problem = same ? null : overrideProblem(gperms, gr?.owner_id === uid || has(gperms, P.ADMINISTRATOR), ALL, o);
          if (problem) throw forbid(problem);
        }
      }
      await sql`DELETE FROM channel_overrides WHERE channel_id = ${cid}`;
      for (const o of b.overrides) await sql`INSERT INTO channel_overrides (channel_id, target_id, allow, deny) VALUES (${cid}, ${o.targetId}, ${o.allow}, ${o.deny})`;
    }
    if (channel.guild_id) {
      await audit(channel.guild_id, uid, "channel.update", cid, b);
      if (b.overrides) await refreshGuildRooms(channel.guild_id);
      emitToGuild(channel.guild_id, "guild:update", { guildId: channel.guild_id });
    }
    return { ok: true };
  });

  app.get("/api/channels/:cid/overrides", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    await channelPerms(uid, cid);
    return (await sql`SELECT * FROM channel_overrides WHERE channel_id = ${cid}`).map((o) => ({ targetId: o.target_id, allow: Number(o.allow), deny: Number(o.deny) }));
  });

  app.delete("/api/channels/:cid", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    const { channel } = await channelPerms(uid, cid);
    if (!channel.guild_id) throw forbid();
    if (channel.type === "thread" && channel.owner_id === uid) { /* thread owner may delete */ }
    else await requireGuildPerm(uid, channel.guild_id, P.MANAGE_CHANNELS);
    await sql`DELETE FROM channels WHERE id = ${cid}`;
    await audit(channel.guild_id, uid, "channel.delete", cid, { name: channel.name });
    emitToGuild(channel.guild_id, "guild:update", { guildId: channel.guild_id });
    return { ok: true };
  });

  // --- emojis, stickers & soundboard (premium for everyone)
  app.post("/api/guilds/:gid/emojis", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_EMOJIS);
    const b = z.object({ name: z.string().regex(/^[a-zA-Z0-9_]{2,32}$/), url: mediaUrl, kind: z.enum(["emoji", "sticker"]).default("emoji"), animated: z.boolean().default(false) }).parse(req.body);
    const eid = id();
    await sql`INSERT INTO emojis (id, guild_id, name, url, kind, animated) VALUES (${eid}, ${gid}, ${b.name}, ${b.url}, ${b.kind}, ${b.animated})`;
    emitToGuild(gid, "guild:update", { guildId: gid });
    return { id: eid };
  });
  app.delete("/api/guilds/:gid/emojis/:eid", async (req) => {
    const uid = await requireUser(req);
    const { gid, eid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_EMOJIS);
    await sql`DELETE FROM emojis WHERE id = ${eid} AND guild_id = ${gid}`;
    emitToGuild(gid, "guild:update", { guildId: gid });
    return { ok: true };
  });
  /** All custom emojis from every server you are in — usable everywhere (premium perk). */
  app.get("/api/emojis", async (req) => {
    const uid = await requireUser(req);
    return sql`SELECT e.*, g.name AS guild_name FROM emojis e JOIN members m ON m.guild_id = e.guild_id AND m.user_id = ${uid} JOIN guilds g ON g.id = e.guild_id`;
  });
  app.post("/api/guilds/:gid/sounds", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_EMOJIS);
    const b = z.object({ name: z.string().min(1).max(32), url: mediaUrl, emoji: z.string().max(16).optional() }).parse(req.body);
    const sid = id();
    await sql`INSERT INTO sounds (id, guild_id, name, url, emoji) VALUES (${sid}, ${gid}, ${b.name}, ${b.url}, ${b.emoji ?? "🔊"})`;
    emitToGuild(gid, "guild:update", { guildId: gid });
    return { id: sid };
  });
  app.get("/api/sounds", async (req) => {
    const uid = await requireUser(req);
    return sql`SELECT s.* FROM sounds s LEFT JOIN members m ON m.guild_id = s.guild_id AND m.user_id = ${uid} WHERE s.guild_id IS NULL OR m.user_id IS NOT NULL`;
  });

  // Audit-Log: Filter (Aktion, Person, Zeitraum, Suche) und seitenweises Laden; Export als CSV
  const auditQuery = z.object({
    action: z.string().max(60).optional(), actor: z.string().max(40).optional(), q: z.string().max(100).optional(),
    from: z.string().max(40).optional(), to: z.string().max(40).optional(),
    before: z.coerce.number().int().optional(), limit: z.coerce.number().int().min(1).max(500).default(200),
  });
  const auditWhere = (gid: string, q: z.infer<typeof auditQuery>) => {
    const from = q.from ? new Date(q.from) : null, to = q.to ? new Date(q.to) : null;
    if ((from && isNaN(+from)) || (to && isNaN(+to))) throw bad("Ungültiges Datum");
    const like = q.q ? `%${q.q.replace(/[\\%_]/g, "\\$&")}%` : null;
    return sql`a.guild_id = ${gid}
      ${q.action ? (q.action.endsWith(".*") ? sql`AND a.action LIKE ${q.action.slice(0, -1) + "%"}` : sql`AND a.action = ${q.action}`) : sql``}
      ${q.actor ? (q.actor === "system" ? sql`AND a.actor_id IS NULL` : sql`AND a.actor_id = ${q.actor}`) : sql``}
      ${from ? sql`AND a.at >= ${from}` : sql``} ${to ? sql`AND a.at < ${to}` : sql``}
      ${like ? sql`AND (a.action ILIKE ${like} OR a.target ILIKE ${like} OR a.data::text ILIKE ${like} OR u.display_name ILIKE ${like})` : sql``}`;
  };
  app.get("/api/guilds/:gid/audit-log", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_GUILD);
    const q = auditQuery.parse(req.query);
    const rows = await sql`SELECT a.id, a.actor_id, a.action, a.target, a.data, a.at, u.display_name AS actor_name FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
      WHERE ${auditWhere(gid, q)} ${q.before ? sql`AND a.id < ${q.before}` : sql``} ORDER BY a.id DESC LIMIT ${q.limit}`;
    return rows.map((r) => ({ ...r, data: redactSecrets(r.data) }));
  });
  app.get("/api/guilds/:gid/audit-log/actions", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_GUILD);
    return (await sql`SELECT DISTINCT action FROM audit_log WHERE guild_id = ${gid} ORDER BY action`).map((r) => r.action);
  });
  app.get("/api/guilds/:gid/audit-log/export", async (req, reply) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_GUILD);
    const q = auditQuery.parse(req.query);
    const rows = await sql`SELECT a.id, a.action, a.target, a.data, a.at, a.actor_id, u.display_name AS actor_name FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
      WHERE ${auditWhere(gid, q)} ORDER BY a.id DESC LIMIT 10000`;
    await audit(gid, uid, "auditlog.export", undefined, { rows: rows.length });
    const lines = [csvRow(["Zeit", "Person", "Person-ID", "Aktion", "Ziel", "Details"]),
      ...rows.map((r) => csvRow([new Date(r.at).toISOString(), r.actor_name ?? "System", r.actor_id ?? "", r.action, r.target ?? "", redactSecrets(r.data) ?? ""]))];
    reply.header("Content-Type", "text/csv; charset=utf-8").header("Content-Disposition", `attachment; filename="audit-log-${new Date().toISOString().slice(0, 10)}.csv"`);
    return "\ufeff" + lines.join("\r\n") + "\r\n";
  });
}
