// Chat-Erweiterungen: Suche mit Filtern, Lesezeichen, Bearbeitungsverlauf, Weiterleiten, geplantes Senden, Erinnerungen,
// Benachrichtigungs-Einstellungen, Umfrage-Ende, Link-Vorschau, Ungelesen-Zähler.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sql } from "../lib/db.js";
import { id } from "../lib/ids.js";
import { requireUser } from "../lib/auth.js";
import { P, has } from "../lib/perms.js";
import { channelPerms, requireChannelPerm, forbid, bad, notFound, visibleChannelIds } from "../lib/access.js";
import { createMessage, getMessage, serializeMessages, guardRoleMentions } from "../lib/messages.js";
import { emitToChannel, emitToUser } from "../lib/realtime.js";
import { parseSearchQuery, parseWhen, effectiveNotify, pollIsClosed } from "../lib/chatLogic.js";
import { fetchLinkPreview } from "../lib/linkPreview.js";

const attachment = z.object({ id: z.string(), name: z.string(), size: z.number(), mime: z.string() });
const esc = (s: string) => s.replace(/[\\%_]/g, (c) => "\\" + c);

/** Suche über sichtbare Kanäle mit Operatoren (von:, in:, hat:, vor:, nach:, am:). */
export async function searchMessages(uid: string, opts: { q: string; guildId?: string; channelId?: string; limit?: number; before?: string }) {
  const pq = parseSearchQuery(opts.q);
  let channelIds: string[];
  if (opts.channelId) { await requireChannelPerm(uid, opts.channelId, P.VIEW_CHANNEL); channelIds = [opts.channelId]; }
  else if (opts.guildId) {
    const vis = new Set(await visibleChannelIds(uid));
    const chans = await sql`SELECT id, name FROM channels WHERE guild_id = ${opts.guildId}`;
    channelIds = chans.filter((c) => vis.has(c.id)).map((c) => c.id);
    if (pq.in.length) {
      const wanted = pq.in.map((n) => n.toLowerCase());
      channelIds = chans.filter((c) => channelIds.includes(c.id) && wanted.some((w) => c.name.toLowerCase() === w || c.name.toLowerCase().startsWith(w))).map((c) => c.id);
    }
  } else throw bad("guildId oder channelId nötig");
  const hasFilter = pq.text || pq.from.length || pq.has.size || pq.before || pq.after || (pq.in.length && !opts.channelId);
  if (!channelIds.length || !hasFilter) return [];
  const conds = [sql`channel_id IN ${sql(channelIds)}`];
  if (opts.before) conds.push(sql`id < ${opts.before}`);
  if (pq.text) conds.push(sql`(tsv @@ plainto_tsquery('simple', ${pq.text}) OR content ILIKE ${"%" + esc(pq.text) + "%"})`);
  if (pq.from.length) {
    const ors = pq.from.map((f) => {
      const mid = f.match(/^<@([a-z0-9_]+)>$/)?.[1];
      return mid ? sql`author_id = ${mid}` : sql`author_id IN (SELECT id FROM users WHERE username ILIKE ${esc(f)} || '%' OR display_name ILIKE ${esc(f)} || '%' OR id = ${f})`;
    });
    conds.push(sql`(${ors.reduce((a, b) => sql`${a} OR ${b}`)})`);
  }
  for (const h of pq.has) {
    if (h === "file") conds.push(sql`jsonb_array_length(attachments) > 0`);
    else if (h === "image") conds.push(sql`EXISTS (SELECT 1 FROM jsonb_array_elements(attachments) a WHERE a->>'mime' LIKE 'image/%')`);
    else if (h === "video") conds.push(sql`EXISTS (SELECT 1 FROM jsonb_array_elements(attachments) a WHERE a->>'mime' LIKE 'video/%')`);
    else if (h === "link") conds.push(sql`content ~* 'https?://'`);
    else if (h === "poll") conds.push(sql`data ? 'poll'`);
    else if (h === "voice") conds.push(sql`data ? 'voice'`);
    else if (h === "sticker") conds.push(sql`data ? 'sticker'`);
    else if (h === "pin") conds.push(sql`pinned`);
  }
  if (pq.before) conds.push(sql`created_at < ${pq.before}`);
  if (pq.after) conds.push(sql`created_at > ${pq.after}`);
  const where = conds.reduce((a, b) => sql`${a} AND ${b}`);
  const rows = await sql`SELECT * FROM messages WHERE ${where} AND kind <> 'approval' ORDER BY id DESC LIMIT ${Math.min(opts.limit ?? 50, 100)}`;
  return serializeMessages(rows, uid);
}

// ---------------------------------------------------------------- geplantes Senden / Erinnerungen
let ticking = false;
export async function runDueScheduled(now = new Date()) {
  if (ticking) return; ticking = true;
  try {
    // Umfragen mit Ablauf schließen und live melden
    const nowIso = now.toISOString();
    const polls = await sql`UPDATE messages SET data = jsonb_set(data, '{poll,closedAt}', to_jsonb(${nowIso}::text))
      WHERE data->'poll'->>'endsAt' IS NOT NULL AND data->'poll'->>'closedAt' IS NULL AND data->'poll'->>'endsAt' <= ${nowIso} RETURNING id, channel_id`;
    for (const p of polls) { const msg = await getMessage(p.id); if (msg) emitToChannel(p.channel_id, "message:update", msg); }
    const due = await sql`SELECT * FROM scheduled_messages WHERE fired_at IS NULL AND send_at <= ${now} ORDER BY send_at LIMIT 50`;
    for (const r of due) {
      if (r.kind === "reminder") {
        await sql`UPDATE scheduled_messages SET fired_at = now() WHERE id = ${r.id}`;
        emitToUser(r.user_id, "chat:reminder", { id: r.id, text: r.content, channelId: r.channel_id, messageId: r.reply_to });
        continue;
      }
      try {
        const { perms, channel } = await channelPerms(r.user_id, r.channel_id);
        if (!has(perms, P.SEND_MESSAGES) || channel.data?.archived) throw new Error("Keine Berechtigung zum Senden");
        const content = await guardRoleMentions(r.content, r.channel_id, has(perms, P.MENTION_EVERYONE));
        await createMessage({ channelId: r.channel_id, authorId: r.user_id, content, attachments: r.attachments, replyTo: r.reply_to, data: r.data });
        await sql`DELETE FROM scheduled_messages WHERE id = ${r.id}`;
      } catch (e: any) {
        await sql`UPDATE scheduled_messages SET fired_at = now(), error = ${String(e?.message ?? e).slice(0, 200)} WHERE id = ${r.id}`;
      }
      emitToUser(r.user_id, "scheduled:update", {});
    }
  } catch (e) { console.error("scheduled:", e); } finally { ticking = false; }
}

export default async function chatPlus(app: FastifyInstance) {
  const timer = setInterval(() => { void runDueScheduled(); }, 15_000);
  timer.unref?.();
  app.addHook("onClose", async () => clearInterval(timer));

  // ---------------------------------------------------------------- Suche
  app.get("/api/search", async (req) => {
    const uid = await requireUser(req);
    const q = z.object({ q: z.string().max(300).default(""), guildId: z.string().optional(), channelId: z.string().optional(), before: z.string().optional(), limit: z.coerce.number().min(1).max(100).optional() }).parse(req.query);
    return searchMessages(uid, q);
  });

  // ---------------------------------------------------------------- Lesezeichen
  app.get("/api/bookmarks", async (req) => {
    const uid = await requireUser(req);
    const rows = await sql`SELECT m.* FROM message_bookmarks b JOIN messages m ON m.id = b.message_id WHERE b.user_id = ${uid} ORDER BY b.created_at DESC LIMIT 200`;
    const vis = new Set(await visibleChannelIds(uid));
    return serializeMessages(rows.filter((r) => vis.has(r.channel_id)), uid);
  });
  app.get("/api/bookmarks/ids", async (req) => {
    const uid = await requireUser(req);
    return (await sql`SELECT message_id FROM message_bookmarks WHERE user_id = ${uid}`).map((r) => r.message_id);
  });
  app.put("/api/messages/:mid/bookmark", async (req) => {
    const uid = await requireUser(req);
    const { mid } = req.params as any;
    const [m] = await sql`SELECT channel_id FROM messages WHERE id = ${mid}`;
    if (!m) throw notFound();
    await requireChannelPerm(uid, m.channel_id, P.VIEW_CHANNEL);
    await sql`INSERT INTO message_bookmarks (user_id, message_id) VALUES (${uid}, ${mid}) ON CONFLICT DO NOTHING`;
    emitToUser(uid, "bookmarks:update", { id: mid, on: true });
    return { ok: true };
  });
  app.delete("/api/messages/:mid/bookmark", async (req) => {
    const uid = await requireUser(req);
    const { mid } = req.params as any;
    await sql`DELETE FROM message_bookmarks WHERE user_id = ${uid} AND message_id = ${mid}`;
    emitToUser(uid, "bookmarks:update", { id: mid, on: false });
    return { ok: true };
  });

  // ---------------------------------------------------------------- Bearbeitungsverlauf
  app.get("/api/messages/:mid/edits", async (req) => {
    const uid = await requireUser(req);
    const { mid } = req.params as any;
    const [m] = await sql`SELECT channel_id, content, edited_at, created_at FROM messages WHERE id = ${mid}`;
    if (!m) throw notFound();
    await requireChannelPerm(uid, m.channel_id, P.VIEW_CHANNEL);
    const rows = await sql`SELECT content, edited_at FROM message_edits WHERE message_id = ${mid} ORDER BY edited_at, id`;
    // Jede Version mit dem Zeitpunkt, ab dem sie galt
    const versions: { content: string; at: string }[] = [];
    let at = m.created_at;
    for (const r of rows) { versions.push({ content: r.content, at: new Date(at).toISOString() }); at = r.edited_at; }
    versions.push({ content: m.content, at: new Date(m.edited_at ?? m.created_at).toISOString() });
    return versions.reverse();
  });

  // ---------------------------------------------------------------- Weiterleiten
  app.post("/api/messages/:mid/forward", async (req) => {
    const uid = await requireUser(req);
    const { mid } = req.params as any;
    const b = z.object({ channelId: z.string(), comment: z.string().max(2000).optional() }).parse(req.body);
    const [m] = await sql`SELECT * FROM messages WHERE id = ${mid}`;
    if (!m || m.kind !== "default") throw notFound();
    await requireChannelPerm(uid, m.channel_id, P.VIEW_CHANNEL);
    const { perms, channel } = await requireChannelPerm(uid, b.channelId, P.SEND_MESSAGES);
    if (channel.data?.archived) throw forbid("Kanal ist archiviert");
    if (m.attachments?.length && !has(perms, P.ATTACH_FILES)) throw forbid();
    const [src] = await sql`SELECT c.name, c.guild_id, c.type FROM channels c WHERE c.id = ${m.channel_id}`;
    const [au] = await sql`SELECT display_name FROM users WHERE id = ${m.author_id}`;
    const data: Record<string, unknown> = {
      forwarded: { messageId: m.id, authorId: m.author_id, authorName: au?.display_name ?? "Unbekannt", channelId: m.channel_id, channelName: src?.guild_id ? src.name : null, createdAt: m.created_at },
    };
    if (m.data?.sticker) data.sticker = m.data.sticker;
    if (m.data?.voice) data.voice = m.data.voice;
    const content = await guardRoleMentions(m.content, b.channelId, false);
    const out = await createMessage({ channelId: b.channelId, authorId: uid, content, attachments: m.attachments, data });
    if (b.comment?.trim()) await createMessage({ channelId: b.channelId, authorId: uid, content: b.comment.trim() });
    return out;
  });

  // ---------------------------------------------------------------- Umfragen
  app.post("/api/messages/:mid/poll/close", async (req) => {
    const uid = await requireUser(req);
    const { mid } = req.params as any;
    const [m] = await sql`SELECT * FROM messages WHERE id = ${mid}`;
    if (!m?.data?.poll) throw notFound();
    const { perms } = await channelPerms(uid, m.channel_id);
    if (m.author_id !== uid && !has(perms, P.MANAGE_MESSAGES)) throw forbid();
    if (!pollIsClosed(m.data.poll)) await sql`UPDATE messages SET data = jsonb_set(data, '{poll,closedAt}', to_jsonb(${new Date().toISOString()}::text)) WHERE id = ${mid}`;
    const msg = await getMessage(mid);
    emitToChannel(m.channel_id, "message:update", msg);
    return msg;
  });
  app.get("/api/messages/:mid/poll/voters", async (req) => {
    const uid = await requireUser(req);
    const { mid } = req.params as any;
    const [m] = await sql`SELECT channel_id, data FROM messages WHERE id = ${mid}`;
    if (!m?.data?.poll) throw notFound();
    await requireChannelPerm(uid, m.channel_id, P.VIEW_CHANNEL);
    const rows = await sql`SELECT v.option, u.id, u.display_name, u.avatar_url FROM poll_votes v JOIN users u ON u.id = v.user_id WHERE v.message_id = ${mid} ORDER BY v.option`;
    const out: Record<number, any[]> = {};
    for (const r of rows) (out[r.option] ??= []).push({ id: r.id, display_name: r.display_name, avatar_url: r.avatar_url });
    return out;
  });

  // ---------------------------------------------------------------- Geplantes Senden
  app.post("/api/channels/:cid/scheduled", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    const b = z.object({ content: z.string().max(4000).default(""), sendAt: z.string().datetime().optional(), when: z.string().max(4100).optional(), attachments: z.array(attachment).max(10).optional(), replyTo: z.string().nullable().optional() }).parse(req.body);
    const { perms, channel } = await requireChannelPerm(uid, cid, P.SEND_MESSAGES);
    if (channel.type === "announcement" && !has(perms, P.MANAGE_MESSAGES)) throw forbid("Nur Moderatoren können hier posten");
    let content = b.content; let sendAt = b.sendAt;
    if (!sendAt && b.when) { const w = parseWhen(b.when); if (!w) throw bad("Zeit nicht verstanden – z. B. 30m, 18:30, morgen 9:00"); sendAt = w.at.toISOString(); content = w.rest; }
    if (!sendAt) throw bad("Zeitpunkt fehlt");
    b.content = content;
    if (!b.content.trim() && !b.attachments?.length) throw bad("Leere Nachricht");
    const at = new Date(sendAt).getTime();
    if (at < Date.now() + 20_000) throw bad("Der Zeitpunkt muss in der Zukunft liegen");
    if (at > Date.now() + 366 * 86_400_000) throw bad("Höchstens ein Jahr im Voraus");
    if (b.attachments?.length) {
      const ids = b.attachments.map((a) => a.id);
      const ok = await sql`SELECT id FROM files WHERE id IN ${sql(ids)} AND uploader_id = ${uid} AND complete`;
      if (ok.length !== ids.length) throw bad("Ungültiger Anhang");
    }
    const sid = id();
    await sql`INSERT INTO scheduled_messages (id, user_id, channel_id, kind, content, attachments, reply_to, send_at)
      VALUES (${sid}, ${uid}, ${cid}, 'message', ${b.content}, ${sql.json((b.attachments ?? []) as any)}, ${b.replyTo ?? null}, ${new Date(sendAt)})`;
    emitToUser(uid, "scheduled:update", {});
    return { id: sid, sendAt };
  });
  app.get("/api/scheduled", async (req) => {
    const uid = await requireUser(req);
    return sql`SELECT s.id, s.kind, s.channel_id AS "channelId", s.content, s.attachments, s.send_at AS "sendAt", s.error, s.fired_at AS "firedAt", c.name AS "channelName", c.guild_id AS "guildId", c.type AS "channelType"
      FROM scheduled_messages s JOIN channels c ON c.id = s.channel_id
      WHERE s.user_id = ${uid} AND s.kind = 'message' ORDER BY s.send_at LIMIT 100`;
  });
  app.patch("/api/scheduled/:sid", async (req) => {
    const uid = await requireUser(req);
    const { sid } = req.params as any;
    const b = z.object({ content: z.string().max(4000).optional(), sendAt: z.string().datetime().optional() }).parse(req.body);
    const [r] = await sql`SELECT * FROM scheduled_messages WHERE id = ${sid} AND user_id = ${uid}`;
    if (!r) throw notFound();
    if (b.sendAt && new Date(b.sendAt).getTime() < Date.now() + 20_000) throw bad("Der Zeitpunkt muss in der Zukunft liegen");
    await sql`UPDATE scheduled_messages SET content = ${b.content ?? r.content}, send_at = ${b.sendAt ? new Date(b.sendAt) : r.send_at}, fired_at = NULL, error = NULL WHERE id = ${sid}`;
    emitToUser(uid, "scheduled:update", {});
    return { ok: true };
  });
  app.post("/api/scheduled/:sid/send", async (req) => {
    const uid = await requireUser(req);
    const { sid } = req.params as any;
    const res = await sql`UPDATE scheduled_messages SET send_at = now(), fired_at = NULL, error = NULL WHERE id = ${sid} AND user_id = ${uid} AND kind = 'message' RETURNING id`;
    if (!res.length) throw notFound();
    await runDueScheduled();
    return { ok: true };
  });
  app.delete("/api/scheduled/:sid", async (req) => {
    const uid = await requireUser(req);
    const { sid } = req.params as any;
    await sql`DELETE FROM scheduled_messages WHERE id = ${sid} AND user_id = ${uid}`;
    emitToUser(uid, "scheduled:update", {});
    return { ok: true };
  });

  // ---------------------------------------------------------------- Erinnerungen (/remind)
  app.post("/api/reminders", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ text: z.string().max(500).default(""), at: z.string().datetime().optional(), when: z.string().max(100).optional(), channelId: z.string(), messageId: z.string().nullable().optional() }).parse(req.body);
    await requireChannelPerm(uid, b.channelId, P.VIEW_CHANNEL);
    let at = b.at ? new Date(b.at) : null; let text = b.text;
    if (!at && b.when) { const w = parseWhen(b.when); if (!w) throw bad("Zeit nicht verstanden – z. B. 10m, 2h, morgen 9:00"); at = w.at; text = w.rest || text; }
    if (!at) throw bad("Zeitpunkt fehlt");
    if (!text.trim()) throw bad("Woran soll ich dich erinnern?");
    if (at.getTime() < Date.now() + 5_000) throw bad("Der Zeitpunkt muss in der Zukunft liegen");
    if (at.getTime() > Date.now() + 366 * 86_400_000) throw bad("Höchstens ein Jahr im Voraus");
    const rid = id();
    await sql`INSERT INTO scheduled_messages (id, user_id, channel_id, kind, content, reply_to, send_at) VALUES (${rid}, ${uid}, ${b.channelId}, 'reminder', ${text}, ${b.messageId ?? null}, ${at})`;
    return { id: rid, at: at.toISOString(), text };
  });
  app.get("/api/reminders/pending", async (req) => {
    const uid = await requireUser(req);
    return sql`SELECT id, content AS text, channel_id AS "channelId", reply_to AS "messageId" FROM scheduled_messages WHERE user_id = ${uid} AND kind = 'reminder' AND fired_at IS NOT NULL ORDER BY send_at LIMIT 20`;
  });
  app.get("/api/reminders", async (req) => {
    const uid = await requireUser(req);
    return sql`SELECT id, content AS text, channel_id AS "channelId", send_at AS "sendAt" FROM scheduled_messages WHERE user_id = ${uid} AND kind = 'reminder' AND fired_at IS NULL ORDER BY send_at LIMIT 50`;
  });
  app.delete("/api/reminders/:rid", async (req) => {
    const uid = await requireUser(req);
    const { rid } = req.params as any;
    await sql`DELETE FROM scheduled_messages WHERE id = ${rid} AND user_id = ${uid} AND kind = 'reminder'`;
    return { ok: true };
  });

  // ---------------------------------------------------------------- Benachrichtigungs-Einstellungen
  app.get("/api/notify-prefs", async (req) => {
    const uid = await requireUser(req);
    const rows = await sql`SELECT target_id, scope, level, until FROM notify_prefs WHERE user_id = ${uid}`;
    return Object.fromEntries(rows.map((r) => [r.target_id, { scope: r.scope, level: r.level, until: r.until }]));
  });
  app.put("/api/notify-prefs/:target", async (req) => {
    const uid = await requireUser(req);
    const { target } = req.params as any;
    const b = z.object({ level: z.enum(["all", "mentions", "none"]), until: z.string().datetime().nullable().optional() }).parse(req.body);
    let scope: "guild" | "channel";
    const [g] = await sql`SELECT guild_id FROM members WHERE guild_id = ${target} AND user_id = ${uid}`;
    if (g) scope = "guild";
    else { await requireChannelPerm(uid, target, P.VIEW_CHANNEL); scope = "channel"; }
    if (b.level === "all" && !b.until) await sql`DELETE FROM notify_prefs WHERE user_id = ${uid} AND target_id = ${target}`;
    else await sql`INSERT INTO notify_prefs (user_id, target_id, scope, level, until) VALUES (${uid}, ${target}, ${scope}, ${b.level}, ${b.until ? new Date(b.until) : null})
      ON CONFLICT (user_id, target_id) DO UPDATE SET level = EXCLUDED.level, until = EXCLUDED.until`;
    emitToUser(uid, "notify:update", {});
    return { ok: true };
  });

  // ---------------------------------------------------------------- Link-Vorschau
  const hits = new Map<string, number[]>();
  app.get("/api/link-preview", async (req) => {
    const uid = await requireUser(req);
    const { url } = z.object({ url: z.string().url().max(2000) }).parse(req.query);
    const now = Date.now(); const list = (hits.get(uid) ?? []).filter((t) => now - t < 60_000);
    if (list.length >= 40) throw bad("Zu viele Anfragen – gleich nochmal versuchen");
    list.push(now); hits.set(uid, list);
    try { return { preview: await fetchLinkPreview(url) }; } catch (e: any) { return { preview: null, error: String(e?.message ?? e) }; }
  });

  // ---------------------------------------------------------------- Ungelesen
  app.post("/api/channels/:cid/ack", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    // nur für Kanäle, in denen die Person Mitglied/Teilnehmer ist (sonst ließen sich Zeilen für beliebige Kanal-IDs anlegen)
    const [mine] = await sql`SELECT 1 FROM channels c WHERE c.id = ${cid} AND (EXISTS (SELECT 1 FROM members m WHERE m.guild_id = c.guild_id AND m.user_id = ${uid})
      OR EXISTS (SELECT 1 FROM dm_participants d WHERE d.channel_id = c.id AND d.user_id = ${uid}))`;
    if (!mine) throw notFound();
    const [prev] = await sql`SELECT last_read_at FROM read_states WHERE user_id = ${uid} AND channel_id = ${cid}`;
    await sql`INSERT INTO read_states (user_id, channel_id, last_read_at) VALUES (${uid}, ${cid}, now())
      ON CONFLICT (user_id, channel_id) DO UPDATE SET last_read_at = now()`;
    return { ok: true, prev: prev?.last_read_at ?? null };
  });
  app.post("/api/messages/:mid/mark-unread", async (req) => {
    const uid = await requireUser(req);
    const { mid } = req.params as any;
    const [m] = await sql`SELECT channel_id, created_at FROM messages WHERE id = ${mid}`;
    if (!m) throw notFound();
    await requireChannelPerm(uid, m.channel_id, P.VIEW_CHANNEL);
    await sql`INSERT INTO read_states (user_id, channel_id, last_read_at) VALUES (${uid}, ${m.channel_id}, ${new Date(new Date(m.created_at).getTime() - 1)})
      ON CONFLICT (user_id, channel_id) DO UPDATE SET last_read_at = EXCLUDED.last_read_at`;
    emitToUser(uid, "unread:refresh", {});
    return { ok: true };
  });
  app.get("/api/unread", async (req) => {
    const uid = await requireUser(req);
    const roleIds = (await sql`SELECT role_id FROM member_roles WHERE user_id = ${uid}`).map((r) => r.role_id as string);
    const allRows = await sql`SELECT m.channel_id, count(*)::int AS count, min(m.id) AS first_id,
        bool_or(m.content LIKE ${"%<@" + uid + ">%"} OR m.content LIKE '%@everyone%' OR m.content LIKE '%@here%'
          OR EXISTS (SELECT 1 FROM unnest(string_to_array(${roleIds.join(",")}, ',')) rid WHERE m.content LIKE '%<@&' || rid || '>%')) AS mention
      FROM messages m LEFT JOIN read_states r ON r.channel_id = m.channel_id AND r.user_id = ${uid}
      WHERE m.author_id <> ${uid} AND m.kind <> 'approval' AND m.created_at > coalesce(r.last_read_at, now() - interval '7 days')
      AND m.channel_id IN (SELECT c.id FROM channels c JOIN members mb ON mb.guild_id = c.guild_id AND mb.user_id = ${uid}
                           UNION SELECT channel_id FROM dm_participants WHERE user_id = ${uid})
      GROUP BY m.channel_id`;
    const viewable = await filterViewable(uid, allRows.map((r) => r.channel_id as string));
    const rows = allRows.filter((r) => viewable.has(r.channel_id));
    const prefs = await sql`SELECT target_id, level, until FROM notify_prefs WHERE user_id = ${uid}`;
    const pm = new Map(prefs.map((p) => [p.target_id, p]));
    const guilds = rows.length ? await sql`SELECT id, guild_id FROM channels WHERE id IN ${sql(rows.map((r) => r.channel_id))}` : [];
    const gmap = new Map(guilds.map((c) => [c.id, c.guild_id]));
    const out: Record<string, { count: number; mention: boolean; firstId: string; level: string }> = {};
    for (const r of rows) {
      const level = effectiveNotify(pm.get(r.channel_id) as any, pm.get(gmap.get(r.channel_id)) as any);
      out[r.channel_id] = { count: r.count, mention: level === "none" ? false : r.mention, firstId: r.first_id, level };
    }
    return out;
  });
}

/** Nur Kanäle behalten, die der Nutzer sehen darf (VIEW_CHANNEL inkl. Überschreibungen privater Kanäle; DMs: Teilnehmer). */
export async function filterViewable(uid: string, channelIds: string[]): Promise<Set<string>> {
  const ok = new Set<string>();
  await Promise.all(channelIds.map(async (cid) => {
    try {
      const { perms } = await channelPerms(uid, cid);
      if (has(perms, P.VIEW_CHANNEL)) ok.add(cid);
    } catch { /* kein Zugriff */ }
  }));
  return ok;
}
