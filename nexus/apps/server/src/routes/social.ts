import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sql } from "../lib/db.js";
import { id } from "../lib/ids.js";
import { requireUser, PUBLIC_USER_FIELDS } from "../lib/auth.js";
import { bad, notFound, forbid } from "../lib/access.js";
import { emitToUser, refreshRooms, presenceOf } from "../lib/realtime.js";

export default async function socialRoutes(app: FastifyInstance) {
  app.get("/api/relationships", async (req) => {
    const uid = await requireUser(req);
    const rows = await sql`SELECT r.state, ${PUBLIC_USER_FIELDS} FROM relationships r JOIN users u ON u.id = r.other_id WHERE r.user_id = ${uid}`;
    return Promise.all(rows.map(async (r) => ({ ...r, status: await presenceOf(r.id) })));
  });

  /** Send a friend request by username, or accept an incoming one. */
  app.post("/api/relationships", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ username: z.string().optional(), userId: z.string().optional(), block: z.boolean().optional() }).parse(req.body);
    const [other] = b.userId ? await sql`SELECT id FROM users WHERE id = ${b.userId}` : await sql`SELECT id FROM users WHERE username = ${(b.username ?? "").toLowerCase()}`;
    if (!other) throw notFound("Benutzer nicht gefunden");
    if (other.id === uid) throw bad("Das bist du selbst");
    if (b.block) {
      await sql`INSERT INTO relationships VALUES (${uid}, ${other.id}, 'blocked') ON CONFLICT (user_id, other_id) DO UPDATE SET state = 'blocked'`;
      await sql`DELETE FROM relationships WHERE user_id = ${other.id} AND other_id = ${uid} AND state <> 'blocked'`;
    } else {
      const [theirs] = await sql`SELECT state FROM relationships WHERE user_id = ${other.id} AND other_id = ${uid}`;
      if (theirs?.state === "blocked") throw forbid("Anfrage nicht möglich");
      if (theirs?.state === "outgoing") {
        await sql`INSERT INTO relationships VALUES (${uid}, ${other.id}, 'friend') ON CONFLICT (user_id, other_id) DO UPDATE SET state = 'friend'`;
        await sql`UPDATE relationships SET state = 'friend' WHERE user_id = ${other.id} AND other_id = ${uid}`;
      } else {
        await sql`INSERT INTO relationships VALUES (${uid}, ${other.id}, 'outgoing') ON CONFLICT (user_id, other_id) DO UPDATE SET state = 'outgoing'`;
        await sql`INSERT INTO relationships VALUES (${other.id}, ${uid}, 'incoming') ON CONFLICT (user_id, other_id) DO UPDATE SET state = 'incoming'`;
      }
    }
    emitToUser(uid, "relationships:update", {});
    emitToUser(other.id, "relationships:update", {});
    return { ok: true };
  });

  app.delete("/api/relationships/:other", async (req) => {
    const uid = await requireUser(req);
    const { other } = req.params as any;
    await sql`DELETE FROM relationships WHERE (user_id = ${uid} AND other_id = ${other}) OR (user_id = ${other} AND other_id = ${uid} AND state <> 'blocked')`;
    emitToUser(uid, "relationships:update", {});
    emitToUser(other, "relationships:update", {});
    return { ok: true };
  });

  app.get("/api/dms", async (req) => {
    const uid = await requireUser(req);
    const chans = await sql`SELECT c.* FROM channels c JOIN dm_participants p ON p.channel_id = c.id WHERE p.user_id = ${uid}
      ORDER BY (SELECT max(id) FROM messages WHERE channel_id = c.id) DESC NULLS LAST`;
    return Promise.all(chans.map(async (c) => ({
      ...c,
      recipients: await sql`SELECT ${PUBLIC_USER_FIELDS} FROM users u JOIN dm_participants p ON p.user_id = u.id WHERE p.channel_id = ${c.id} AND u.id <> ${uid}`,
    })));
  });

  /** Open (or reuse) a DM, or create a group DM with several users. */
  app.post("/api/dms", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ userIds: z.array(z.string()).min(1).max(9), name: z.string().max(100).optional() }).parse(req.body);
    const others = [...new Set(b.userIds.filter((x) => x !== uid))];
    if (!others.length) throw bad("Empfänger fehlt");
    const blocked = await sql`SELECT 1 FROM relationships WHERE user_id IN ${sql(others)} AND other_id = ${uid} AND state = 'blocked'`;
    if (blocked.length) throw forbid("Nachricht nicht möglich");
    if (others.length === 1) {
      const [ex] = await sql`SELECT c.id FROM channels c WHERE c.type = 'dm'
        AND EXISTS (SELECT 1 FROM dm_participants WHERE channel_id = c.id AND user_id = ${uid})
        AND EXISTS (SELECT 1 FROM dm_participants WHERE channel_id = c.id AND user_id = ${others[0]})`;
      if (ex) return { id: ex.id };
    }
    const cid = id();
    await sql`INSERT INTO channels (id, type, name, owner_id) VALUES (${cid}, ${others.length === 1 ? "dm" : "group_dm"}, ${b.name ?? ""}, ${uid})`;
    for (const p of [uid, ...others]) await sql`INSERT INTO dm_participants VALUES (${cid}, ${p})`;
    for (const p of [uid, ...others]) { await refreshRooms(p); emitToUser(p, "dms:update", {}); }
    return { id: cid };
  });

  app.get("/api/users", async (req) => {
    await requireUser(req);
    const { q } = z.object({ q: z.string().min(1).max(32) }).parse(req.query);
    return sql`SELECT ${PUBLIC_USER_FIELDS} FROM users u WHERE username ILIKE ${q + "%"} OR display_name ILIKE ${q + "%"} LIMIT 20`;
  });
}
