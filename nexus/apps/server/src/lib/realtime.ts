import { attachBridge } from "./bridge.js";
import type { Server, Socket } from "socket.io";
import { sql } from "./db.js";
import { userFromToken, SESSION_COOKIE } from "./auth.js";
import { visibleChannelIds } from "./access.js";
import { isToastEvent } from "./notifyLogic.js";
import { showToastOrArchive } from "./notifyQuiet.js";

let io: Server;
const online = new Map<string, number>(); // userId -> socket count
export interface VoiceState { userId: string; muted: boolean; deafened: boolean; streaming: boolean; video: boolean }
const voice = new Map<string, Map<string, VoiceState>>(); // channelId -> states
const voiceGuild = new Map<string, string | null>(); // channelId -> guildId
const voiceSession = new Map<string, string>(); // userId -> voice_sessions.id (für Statistiken)
const sessionId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
/** Mitgelieferte Soundboard-Sounds (apps/web/public/soundboard). */
export const BUILTIN_SOUND = /^\/soundboard\/[a-z0-9-]{1,40}\.mp3$/;
const SOUNDBOARD_COOLDOWN_MS = 1200;
const soundboardLast = new Map<string, number>(); // userId -> letzter Soundboard-Sound

export const emitToChannel = (channelId: string, ev: string, data: unknown) => io?.to(`ch:${channelId}`).emit(ev, data);
/** Modul-Toasts (siehe notifyLogic.TOAST_EVENTS) respektieren Ruhezeiten und Fokus der Person; alle anderen Events gehen sofort raus. */
export const emitToUser = (userId: string, ev: string, data: unknown) => {
  if (!isToastEvent(ev)) { io?.to(`u:${userId}`).emit(ev, data); return; }
  void showToastOrArchive(userId, ev, data).then((ok) => { if (ok) io?.to(`u:${userId}`).emit(ev, data); });
};
export const emitToGuild = (guildId: string, ev: string, data: unknown) => io?.to(`g:${guildId}`).emit(ev, data);
/** Beliebiger Raum (z. B. `collab:doc:<id>` der Live-Zusammenarbeit, dessen Beitritt das Modul selbst autorisiert). */
export const emitToRoom = (room: string, ev: string, data: unknown) => io?.to(room).emit(ev, data);
/** Module hängen hier ihre Socket-Handler ein (werden für jede normale Verbindung aufgerufen). */
const socketHooks: ((socket: Socket) => void)[] = [];
export const onSocket = (fn: (socket: Socket) => void) => { socketHooks.push(fn); };

export function isOnline(userId: string) { return (online.get(userId) ?? 0) > 0; }

export async function presenceOf(userId: string): Promise<string> {
  if (!isOnline(userId)) return "offline";
  const [u] = await sql`SELECT status FROM users WHERE id = ${userId}`;
  return u?.status === "invisible" ? "offline" : u?.status ?? "online";
}

/** Re-computes room membership for all sockets of a user (after joins, role or channel changes). */
export async function refreshRooms(userId: string) {
  if (!io) return;
  const sockets = await io.in(`u:${userId}`).fetchSockets();
  if (!sockets.length) return;
  const chans = await visibleChannelIds(userId);
  const guilds = (await sql`SELECT guild_id FROM members WHERE user_id = ${userId}`).map((g) => g.guild_id);
  for (const s of sockets) {
    for (const r of s.rooms) if (r.startsWith("ch:") || r.startsWith("g:")) s.leave(r);
    s.join(chans.map((c) => `ch:${c}`));
    s.join(guilds.map((g) => `g:${g}`));
  }
}

export async function refreshGuildRooms(guildId: string) {
  const ms = await sql`SELECT user_id FROM members WHERE guild_id = ${guildId}`;
  await Promise.all(ms.map((m) => refreshRooms(m.user_id)));
}

async function broadcastPresence(userId: string) {
  const status = await presenceOf(userId);
  const gs = await sql`SELECT guild_id FROM members WHERE user_id = ${userId}`;
  for (const g of gs) emitToGuild(g.guild_id, "presence", { userId, status });
  const friends = await sql`SELECT other_id FROM relationships WHERE user_id = ${userId} AND state = 'friend'`;
  for (const f of friends) emitToUser(f.other_id, "presence", { userId, status });
}
export { broadcastPresence };

/** Wer ist gerade im Call dieses Kanals (Socket-Presence)? Für Besprechungen (Protokoll endet, wenn der Call leer ist). */
export const voiceUserIds = (channelId: string): string[] => [...(voice.get(channelId)?.keys() ?? [])];

export function voiceStates() {
  const out: Record<string, VoiceState[]> = {};
  for (const [ch, m] of voice) out[ch] = [...m.values()];
  return out;
}

function leaveVoice(userId: string) {
  const sid = voiceSession.get(userId);
  if (sid) { voiceSession.delete(userId); sql`UPDATE voice_sessions SET ended_at = now() WHERE id = ${sid}`.catch(() => {}); }
  for (const [ch, m] of voice) {
    if (m.delete(userId)) {
      const g = voiceGuild.get(ch);
      const payload = { channelId: ch, states: [...m.values()] };
      if (g) emitToGuild(g, "voice:update", payload); else emitToChannel(ch, "voice:update", payload);
    }
  }
}

export function initRealtime(server: Server) {
  io = server;
  io.use(async (socket, next) => {
    const cookie = socket.handshake.headers.cookie ?? "";
    const m = cookie.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`));
    const raw = (socket.handshake.auth?.token as string | undefined) ?? (m ? decodeURIComponent(m[1]) : undefined);
    const uid = await userFromToken(raw);
    if (!uid) return next(new Error("unauthorized"));
    socket.data.userId = uid;
    next();
  });
  io.on("connection", async (socket: Socket) => {
    const uid: string = socket.data.userId;
    // Claude-Brücke (eigenes Abo): kein Online-Status, eigener Kanal für Aufträge
    if (socket.handshake.auth?.bridge) { attachBridge(socket, uid); return; }
    socket.join(`u:${uid}`);
    for (const h of socketHooks) { try { h(socket); } catch { /* ein Modul darf die Verbindung nie stören */ } }
    online.set(uid, (online.get(uid) ?? 0) + 1);
    await refreshRooms(uid);
    socket.emit("voice:all", voiceStates());
    if (online.get(uid) === 1) broadcastPresence(uid);

    socket.on("typing", (channelId: string) => {
      if (socket.rooms.has(`ch:${channelId}`)) socket.to(`ch:${channelId}`).emit("typing", { channelId, userId: uid });
    });

    socket.on("voice:join", async ({ channelId }: { channelId: string }) => {
      if (!socket.rooms.has(`ch:${channelId}`)) return;
      leaveVoice(uid);
      const [ch] = await sql`SELECT guild_id FROM channels WHERE id = ${channelId}`;
      voiceGuild.set(channelId, ch?.guild_id ?? null);
      if (!voice.has(channelId)) voice.set(channelId, new Map());
      voice.get(channelId)!.set(uid, { userId: uid, muted: false, deafened: false, streaming: false, video: false });
      const payload = { channelId, states: [...voice.get(channelId)!.values()] };
      if (ch?.guild_id) emitToGuild(ch.guild_id, "voice:update", payload); else emitToChannel(channelId, "voice:update", payload);
      const sid = sessionId();
      voiceSession.set(uid, sid);
      sql`INSERT INTO voice_sessions (id, user_id, channel_id, guild_id) VALUES (${sid}, ${uid}, ${channelId}, ${ch?.guild_id ?? null})`.catch(() => {});
      // Eintrittssound (Nitro): alle im Kanal hören ihn
      const [snd] = await sql`SELECT s.url FROM users u JOIN sounds s ON s.id = u.entrance_sound_id WHERE u.id = ${uid}`;
      if (snd) for (const s2 of voice.get(channelId)!.keys()) emitToUser(s2, "soundboard", { channelId, url: snd.url, userId: uid, entrance: true });
    });
    socket.on("voice:state", (patch: Partial<VoiceState>) => {
      for (const [ch, m] of voice) {
        const s = m.get(uid);
        if (!s) continue;
        Object.assign(s, { muted: !!patch.muted, deafened: !!patch.deafened, streaming: !!patch.streaming, video: !!patch.video });
        const sid = voiceSession.get(uid);
        if (sid && (patch.streaming || patch.video)) sql`UPDATE voice_sessions SET streamed = streamed OR ${!!patch.streaming}, video = video OR ${!!patch.video} WHERE id = ${sid}`.catch(() => {});
        const g = voiceGuild.get(ch);
        const payload = { channelId: ch, states: [...m.values()] };
        if (g) emitToGuild(g, "voice:update", payload); else emitToChannel(ch, "voice:update", payload);
      }
    });
    socket.on("voice:leave", () => leaveVoice(uid));
    // Soundboard: nur mitgelieferte Sounds (/soundboard/<id>.mp3) oder Sounds aus der DB (eigene Server / global),
    // nur im eigenen Call, mit Abklingzeit gegen Spam.
    socket.on("soundboard", async (p: { channelId?: unknown; url?: unknown }) => {
      const channelId = typeof p?.channelId === "string" ? p.channelId : "";
      const url = typeof p?.url === "string" ? p.url : "";
      if (!channelId || !url || url.length > 500 || !voice.get(channelId)?.has(uid)) return;
      const now = Date.now();
      if (now - (soundboardLast.get(uid) ?? 0) < SOUNDBOARD_COOLDOWN_MS) return;
      soundboardLast.set(uid, now);
      let ok = BUILTIN_SOUND.test(url);
      if (!ok) {
        const [row] = await sql`SELECT 1 FROM sounds s WHERE s.url = ${url}
          AND (s.guild_id IS NULL OR s.guild_id IN (SELECT guild_id FROM members WHERE user_id = ${uid})) LIMIT 1`.catch(() => []);
        ok = !!row;
      }
      if (!ok || !voice.get(channelId)?.has(uid)) return;
      for (const s of voice.get(channelId)!.keys()) emitToUser(s, "soundboard", { channelId, url, userId: uid });
    });

    // Direktanruf ablehnen: die anderen Teilnehmer der DM erfahren es (Klingeln stoppt beim Anrufer)
    socket.on("call:decline", (p: { channelId?: unknown }) => {
      const channelId = typeof p?.channelId === "string" ? p.channelId : "";
      if (channelId && socket.rooms.has(`ch:${channelId}`)) io.to(`ch:${channelId}`).emit("call:declined", { channelId, userId: uid });
    });

    socket.on("disconnect", () => {
      const n = (online.get(uid) ?? 1) - 1;
      online.set(uid, n);
      if (n <= 0) { leaveVoice(uid); broadcastPresence(uid); }
    });
  });
}
