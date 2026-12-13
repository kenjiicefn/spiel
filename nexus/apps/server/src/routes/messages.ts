import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sql } from "../lib/db.js";
import { id } from "../lib/ids.js";
import { requireUser } from "../lib/auth.js";
import { P, has } from "../lib/perms.js";
import { channelPerms, requireChannelPerm, forbid, bad, notFound } from "../lib/access.js";
import { createMessage, getMessage, serializeMessages } from "../lib/messages.js";
import { emitToChannel, emitToGuild, refreshGuildRooms } from "../lib/realtime.js";

const attachment = z.object({ id: z.string(), name: z.string(), size: z.number(), mime: z.string() });
const lastSent = new Map<string, number>();
/** Eingebaute Sticker (apps/web/public/stickers/nexus/<id>.svg) */
const NEXUS_STICKER = /^\/stickers\/nexus\/([a-z0-9-]{1,40})\.svg$/;

export default async function messageRoutes(app: FastifyInstance) {
  app.get("/api/channels/:cid/messages", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    const q = z.object({ before: z.string().optional(), limit: z.coerce.number().min(1).max(100).default(50), pinned: z.string().optional() }).parse(req.query);
    await requireChannelPerm(uid, cid, P.VIEW_CHANNEL);
    const rows = q.pinned
      ? await sql`SELECT * FROM messages WHERE channel_id = ${cid} AND pinned ORDER BY created_at DESC`
      : await sql`SELECT * FROM messages WHERE channel_id = ${cid} ${q.before ? sql`AND id < ${q.before}` : sql``} ORDER BY id DESC LIMIT ${q.limit}`;
    return (await serializeMessages(rows, uid)).reverse();
  });

  app.post("/api/channels/:cid/messages", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    const b = z.object({
      content: z.string().default(""), attachments: z.array(attachment).max(10).optional(), replyTo: z.string().nullable().optional(),
      poll: z.object({ question: z.string().min(1).max(300), options: z.array(z.string().min(1).max(55)).min(2).max(10), multi: z.boolean().default(false) }).optional(),
      sticker: z.object({ id: z.string().max(64), url: z.string().max(500), name: z.string().max(64) }).optional(),
    }).parse(req.body);
    const { perms, channel } = await requireChannelPerm(uid, cid, P.SEND_MESSAGES);
    if (channel.type === "announcement" && !has(perms, P.MANAGE_MESSAGES)) throw forbid("Nur Moderatoren können hier posten");
    if (channel.data?.archived) throw forbid("Kanal ist archiviert");
    if (b.attachments?.length && !has(perms, P.ATTACH_FILES)) throw forbid();
    const slow = Number(channel.data?.slowmode ?? 0);
    if (slow && !has(perms, P.MANAGE_MESSAGES)) {
      const k = `${uid}:${cid}`;
      if (Date.now() - (lastSent.get(k) ?? 0) < slow * 1000) throw bad(`Slowmode: warte ${slow}s`);
      lastSent.set(k, Date.now());
    }
    if (/@(everyone|here)/.test(b.content) && !has(perms, P.MENTION_EVERYONE)) b.content = b.content.replace(/@(everyone|here)/g, "@​$1");
    if (b.attachments?.length) {
      const ids = b.attachments.map((a) => a.id);
      const ok = await sql`SELECT id FROM files WHERE id IN ${sql(ids)} AND uploader_id = ${uid} AND complete`;
      if (ok.length !== ids.length) throw bad("Ungültiger Anhang");
      await sql`UPDATE files SET channel_id = ${cid} WHERE id IN ${sql(ids)} AND channel_id IS NULL`;
    }
    const data: Record<string, unknown> = {};
    if (b.poll) data.poll = b.poll;
    if (b.sticker) {
      // Eingebautes Nexus-Paket (öffentliche SVGs) oder ein Server-Sticker aus einem Server, in dem du Mitglied bist
      const nx = b.sticker.url.match(NEXUS_STICKER);
      if (nx && b.sticker.id === `nexus:${nx[1]}`) data.sticker = { id: b.sticker.id, url: b.sticker.url, name: b.sticker.name };
      else {
        const [st] = await sql`SELECT e.id, e.url, e.name FROM emojis e JOIN members m ON m.guild_id = e.guild_id AND m.user_id = ${uid}
          WHERE e.id = ${b.sticker.id} AND e.kind = 'sticker'`;
        if (!st) throw bad("Unbekannter Sticker");
        data.sticker = { id: st.id, url: st.url, name: st.name };
      }
    }
    return createMessage({ channelId: cid, authorId: uid, content: b.content, attachments: b.attachments, replyTo: b.replyTo, data });
  });

  app.patch("/api/messages/:mid", async (req) => {
    const uid = await requireUser(req);
    const { mid } = req.params as any;
    const b = z.object({ content: z.string().max(4000).optional(), pinned: z.boolean().optional() }).parse(req.body);
    const [m] = await sql`SELECT * FROM messages WHERE id = ${mid}`;
    if (!m) throw notFound();
    const { perms } = await channelPerms(uid, m.channel_id);
    if (b.content !== undefined) {
      if (m.author_id !== uid) throw forbid();
      await sql`UPDATE messages SET content = ${b.content}, edited_at = now() WHERE id = ${mid}`;
    }
    if (b.pinned !== undefined) {
      if (!has(perms, P.MANAGE_MESSAGES)) throw forbid();
      await sql`UPDATE messages SET pinned = ${b.pinned} WHERE id = ${mid}`;
    }
    const msg = await getMessage(mid);
    emitToChannel(m.channel_id, "message:update", msg);
    return msg;
  });

  app.delete("/api/messages/:mid", async (req) => {
    const uid = await requireUser(req);
    const { mid } = req.params as any;
    const [m] = await sql`SELECT * FROM messages WHERE id = ${mid}`;
    if (!m) throw notFound();
    const { perms } = await channelPerms(uid, m.channel_id);
    if (m.author_id !== uid && !has(perms, P.MANAGE_MESSAGES)) throw forbid();
    await sql`DELETE FROM messages WHERE id = ${mid}`;
    emitToChannel(m.channel_id, "message:delete", { id: mid, channelId: m.channel_id });
    return { ok: true };
  });

  const reactionHandler = (add: boolean) => async (req: any) => {
    const uid = await requireUser(req);
    const { mid } = req.params as any;
    const { emoji, super: sup } = z.object({ emoji: z.string().min(1).max(100), super: z.boolean().default(false) }).parse({ ...(req.body ?? {}), ...(req.query ?? {}), super: req.body?.super ?? false });
    const [m] = await sql`SELECT channel_id FROM messages WHERE id = ${mid}`;
    if (!m) throw notFound();
    await requireChannelPerm(uid, m.channel_id, P.ADD_REACTIONS);
    if (add) await sql`INSERT INTO reactions (message_id, user_id, emoji, super) VALUES (${mid}, ${uid}, ${emoji}, ${sup}) ON CONFLICT DO NOTHING`;
    else await sql`DELETE FROM reactions WHERE message_id = ${mid} AND user_id = ${uid} AND emoji = ${emoji}`;
    const msg = await getMessage(mid);
    emitToChannel(m.channel_id, "message:reactions", { id: mid, channelId: m.channel_id, reactions: msg.reactions, by: uid, super: sup && add, emoji });
    return { ok: true };
  };
  app.post("/api/messages/:mid/reactions", reactionHandler(true));
  app.delete("/api/messages/:mid/reactions", reactionHandler(false));

  app.post("/api/messages/:mid/vote", async (req) => {
    const uid = await requireUser(req);
    const { mid } = req.params as any;
    const { option } = z.object({ option: z.number().int().min(0) }).parse(req.body);
    const [m] = await sql`SELECT channel_id, data FROM messages WHERE id = ${mid}`;
    if (!m?.data?.poll) throw notFound();
    await requireChannelPerm(uid, m.channel_id, P.VIEW_CHANNEL);
    const [existing] = await sql`SELECT 1 FROM poll_votes WHERE message_id = ${mid} AND user_id = ${uid} AND option = ${option}`;
    if (existing) await sql`DELETE FROM poll_votes WHERE message_id = ${mid} AND user_id = ${uid} AND option = ${option}`;
    else {
      if (!m.data.poll.multi) await sql`DELETE FROM poll_votes WHERE message_id = ${mid} AND user_id = ${uid}`;
      await sql`INSERT INTO poll_votes (message_id, user_id, option) VALUES (${mid}, ${uid}, ${option})`;
    }
    const msg = await getMessage(mid);
    emitToChannel(m.channel_id, "message:update", msg);
    return { ok: true };
  });

  // threads & forum posts
  app.get("/api/channels/:cid/threads", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    await requireChannelPerm(uid, cid, P.VIEW_CHANNEL);
    return sql`SELECT c.*, (SELECT count(*)::int FROM messages WHERE channel_id = c.id) AS message_count,
        (SELECT content FROM messages WHERE channel_id = c.id ORDER BY id LIMIT 1) AS first_message,
        u.display_name AS owner_name
      FROM channels c LEFT JOIN users u ON u.id = c.owner_id WHERE c.parent_id = ${cid} AND c.type = 'thread' ORDER BY c.created_at DESC`;
  });
  app.post("/api/channels/:cid/threads", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    const b = z.object({ name: z.string().min(1).max(100), messageId: z.string().optional(), content: z.string().max(4000).optional(), tags: z.array(z.string()).optional() }).parse(req.body);
    const { channel } = await requireChannelPerm(uid, cid, P.SEND_MESSAGES);
    if (!channel.guild_id) throw bad("Threads nur in Servern");
    const tid = id();
    await sql`INSERT INTO channels (id, guild_id, type, name, parent_id, owner_id, data) VALUES (${tid}, ${channel.guild_id}, 'thread', ${b.name}, ${cid}, ${uid},
      ${sql.json({ fromMessage: b.messageId ?? null, tags: b.tags ?? [] } as any)})`;
    await refreshGuildRooms(channel.guild_id);
    if (b.content) await createMessage({ channelId: tid, authorId: uid, content: b.content });
    if (b.messageId) await sql`UPDATE messages SET data = data || ${sql.json({ threadId: tid, threadName: b.name } as any)} WHERE id = ${b.messageId}`;
    emitToChannel(cid, "threads:update", { channelId: cid });
    return { id: tid };
  });
  app.get("/api/channels/:cid", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    const { channel, perms } = await requireChannelPerm(uid, cid, P.VIEW_CHANNEL);
    return { ...channel, permissions: perms };
  });

  // search (Postgres full-text + ILIKE fallback) within a guild or DM
  app.get("/api/search", async (req) => {
    const uid = await requireUser(req);
    const q = z.object({ q: z.string().min(1).max(200), guildId: z.string().optional(), channelId: z.string().optional() }).parse(req.query);
    let channelIds: string[];
    if (q.channelId) { await requireChannelPerm(uid, q.channelId, P.VIEW_CHANNEL); channelIds = [q.channelId]; }
    else if (q.guildId) {
      const chans = await sql`SELECT id FROM channels WHERE guild_id = ${q.guildId}`;
      channelIds = [];
      for (const c of chans) { try { await requireChannelPerm(uid, c.id, P.VIEW_CHANNEL); channelIds.push(c.id); } catch { /* skip */ } }
    } else throw bad("guildId oder channelId nötig");
    if (!channelIds.length) return [];
    const rows = await sql`SELECT * FROM messages WHERE channel_id IN ${sql(channelIds)}
      AND (tsv @@ plainto_tsquery('simple', ${q.q}) OR content ILIKE ${"%" + q.q + "%"}) ORDER BY id DESC LIMIT 50`;
    return serializeMessages(rows, uid);
  });

  app.post("/api/channels/:cid/ack", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    await sql`INSERT INTO read_states (user_id, channel_id, last_read_at) VALUES (${uid}, ${cid}, now())
      ON CONFLICT (user_id, channel_id) DO UPDATE SET last_read_at = now()`;
    return { ok: true };
  });
  app.get("/api/unread", async (req) => {
    const uid = await requireUser(req);
    const rows = await sql`SELECT m.channel_id, count(*)::int AS count,
        bool_or(m.content LIKE ${"%<@" + uid + ">%"} OR m.content LIKE '%@everyone%') AS mention
      FROM messages m LEFT JOIN read_states r ON r.channel_id = m.channel_id AND r.user_id = ${uid}
      WHERE m.author_id <> ${uid} AND m.created_at > coalesce(r.last_read_at, now() - interval '7 days')
      AND m.channel_id IN (SELECT c.id FROM channels c JOIN members mb ON mb.guild_id = c.guild_id AND mb.user_id = ${uid}
                           UNION SELECT channel_id FROM dm_participants WHERE user_id = ${uid})
      GROUP BY m.channel_id`;
    return Object.fromEntries(rows.map((r) => [r.channel_id, { count: r.count, mention: r.mention }]));
  });
  void emitToGuild;
}
