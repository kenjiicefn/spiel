import { sql } from "./db.js";
import { AUTHOR_FIELDS } from "./auth.js";
import { id } from "./ids.js";
import { emitToChannel } from "./realtime.js";
import { config } from "./config.js";
import { bad } from "./access.js";
import { pollIsClosed, sanitizeRoleMentions, roleMentionIds, cleanWaveform } from "./chatLogic.js";

export interface Attachment { id: string; name: string; size: number; mime: string }

export async function serializeMessages(rows: any[], viewerId?: string) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const authorIds = [...new Set(rows.map((r) => r.author_id))];
  const authors = await sql`SELECT ${AUTHOR_FIELDS} FROM users WHERE id IN ${sql(authorIds)}`;
  const amap = new Map(authors.map((a) => [a.id, a]));
  const reacts = await sql`SELECT message_id, emoji, bool_or(super) AS super, count(*)::int AS count,
      array_agg(user_id) AS users FROM reactions WHERE message_id IN ${sql(ids)} GROUP BY message_id, emoji`;
  const votes = await sql`SELECT message_id, option, count(*)::int AS count, array_agg(user_id) AS users
      FROM poll_votes WHERE message_id IN ${sql(ids)} GROUP BY message_id, option`;
  const replyIds = rows.map((r) => r.reply_to).filter(Boolean);
  const replies = replyIds.length
    ? await sql`SELECT m.id, m.channel_id, m.content, u.display_name FROM messages m JOIN users u ON u.id = m.author_id WHERE m.id IN ${sql(replyIds)}`
    : [];
  const rmap = new Map(replies.map((r) => [r.id, r]));
  // Sicherheit: Antwort-Vorschau nur aus demselben Kanal (sonst ließe sich fremder Nachrichteninhalt per ID auslesen)
  const replyOf = (r: any) => {
    const x = rmap.get(r.reply_to);
    return x && x.channel_id === r.channel_id ? { id: x.id, content: x.content, display_name: x.display_name } : { id: r.reply_to, content: "(gelöscht)" };
  };
  return rows.map((r) => ({
    id: r.id,
    channelId: r.channel_id,
    author: amap.get(r.author_id),
    content: r.content,
    kind: r.kind,
    replyTo: r.reply_to ? replyOf(r) : null,
    attachments: r.attachments,
    data: r.data,
    pinned: r.pinned,
    editedAt: r.edited_at,
    createdAt: r.created_at,
    reactions: reacts.filter((x) => x.message_id === r.id).map((x) => ({
      emoji: x.emoji, count: x.count, super: x.super, me: viewerId ? x.users.includes(viewerId) : false,
    })),
    poll: r.data?.poll ? {
      ...r.data.poll,
      closed: pollIsClosed(r.data.poll),
      votes: votes.filter((v) => v.message_id === r.id).map((v) => ({ option: v.option, count: v.count, me: viewerId ? v.users.includes(viewerId) : false })),
    } : undefined,
  }));
}

/** Rollen-Erwähnungen prüfen: nur erwähnbare Rollen (oder mit @everyone-Recht) bleiben wirksam. */
export async function guardRoleMentions(content: string, channelId: string, canMentionAll: boolean): Promise<string> {
  const ids = roleMentionIds(content);
  if (!ids.length) return content;
  const [ch] = await sql`SELECT guild_id FROM channels WHERE id = ${channelId}`;
  const roles = ch?.guild_id ? await sql`SELECT id, name, mentionable FROM roles WHERE guild_id = ${ch.guild_id} AND id IN ${sql(ids)} AND NOT is_everyone` : [];
  return sanitizeRoleMentions(content, roles as any, canMentionAll);
}

/** Sprachnachrichten-Daten bereinigen. */
export const voiceData = (v: { duration: number; waveform: number[] }) => ({ duration: Math.max(0, Math.min(3600, Number(v.duration) || 0)), waveform: cleanWaveform(v.waveform) });

export async function getMessage(messageId: string, viewerId?: string) {
  const rows = await sql`SELECT * FROM messages WHERE id = ${messageId}`;
  return (await serializeMessages(rows, viewerId))[0];
}

type Hook = (msg: any, channel: { id: string; guild_id: string | null; type: string; data: any }) => void;
const hooks: Hook[] = [];
export const onMessage = (h: Hook) => hooks.push(h);

export async function createMessage(opts: {
  channelId: string; authorId: string; content: string; attachments?: Attachment[];
  replyTo?: string | null; kind?: string; data?: Record<string, unknown>;
}) {
  const content = (opts.content ?? "").trim();
  if (content.length > config.maxMessageLength) throw bad(`Nachricht zu lang (max. ${config.maxMessageLength} Zeichen)`);
  if (!content && !opts.attachments?.length && !opts.data?.poll && !opts.data?.sticker && !opts.data?.voice) throw bad("Leere Nachricht");
  const mid = id();
  // Antworten nur auf Nachrichten desselben Kanals
  let replyTo = opts.replyTo ?? null;
  if (replyTo) { const [ok] = await sql`SELECT 1 FROM messages WHERE id = ${replyTo} AND channel_id = ${opts.channelId}`; if (!ok) replyTo = null; }
  await sql`INSERT INTO messages (id, channel_id, author_id, content, kind, reply_to, attachments, data)
    VALUES (${mid}, ${opts.channelId}, ${opts.authorId}, ${content}, ${opts.kind ?? "default"}, ${replyTo},
      ${sql.json((opts.attachments ?? []) as any)}, ${sql.json((opts.data ?? {}) as any)})`;
  const msg = await getMessage(mid);
  emitToChannel(opts.channelId, "message:create", msg);
  const [ch] = await sql`SELECT id, guild_id, type, data FROM channels WHERE id = ${opts.channelId}`;
  for (const h of hooks) { try { h(msg, ch as any); } catch (e) { console.error(e); } }
  return msg;
}
