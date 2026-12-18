/**
 * Presence und Live-Cursor über Socket.IO. Räume `collab:doc:<id>` / `collab:table:<id>` werden serverseitig autorisiert:
 * Beitritt nur mit Leserecht, Bearbeiten-Status nur mit Schreibrecht. Nachrichten sind in Größe und Rate begrenzt,
 * stille Verbindungen fliegen nach einem Timeout aus der Liste.
 */
import type { Socket } from "socket.io";
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { P } from "../../lib/perms.js";
import { requireChannelPerm } from "../../lib/access.js";
import { tableAccess } from "../../lib/dataService.js";
import { emitToRoom, onSocket } from "../../lib/realtime.js";
import { COLORS, MAX_PEERS_PER_ROOM, MAX_ROOMS_PER_SOCKET, PEER_TIMEOUT_MS, makeBucket, pickColor, roomName, sanitizeState, type Kind, type PeerState } from "./logic.js";

export interface Peer extends PeerState {
  sid: string; userId: string; name: string; avatar: string | null; color: string; kind: Kind; id: string; canWrite: boolean; lastSeen: number;
}
const rooms = new Map<string, Map<string, Peer>>(); // Raum → socket.id → Peer
const socketRooms = new Map<string, Set<string>>(); // socket.id → Räume
let sweeper: ReturnType<typeof setInterval> | null = null;

export const pub = (p: Peer) => ({ sid: p.sid, userId: p.userId, name: p.name, avatar: p.avatar, color: p.color, canWrite: p.canWrite, editing: p.canWrite && p.editing, section: p.section, cursor: p.cursor, cell: p.cell });
/** Wer ist gerade in diesem Dokument/dieser Tabelle? (für Claude-Werkzeug und Tests) */
export const peersOf = (kind: Kind, id: string) => [...(rooms.get(roomName(kind, id))?.values() ?? [])].map(pub);

const joinSchema = z.object({ kind: z.enum(["doc", "table"]), id: z.string().min(1).max(64) });
const stateSchema = joinSchema.extend({ state: z.unknown() });

/** Darf diese Person lesen / schreiben? Wirft bei fehlendem Leserecht. */
export async function authorize(uid: string, kind: Kind, id: string): Promise<{ canWrite: boolean }> {
  if (kind === "doc") {
    const [d] = await sql`SELECT channel_id FROM docs WHERE id = ${id}`;
    if (!d) throw new Error("not found");
    await requireChannelPerm(uid, d.channel_id, P.VIEW_CHANNEL);
    return { canWrite: await requireChannelPerm(uid, d.channel_id, P.MANAGE_DATA).then(() => true, () => false) };
  }
  await tableAccess(uid, id, false);
  return { canWrite: await tableAccess(uid, id, true).then(() => true, () => false) };
}

function broadcastRoster(room: string, kind: Kind, id: string) {
  emitToRoom(room, "collab:roster", { kind, id, peers: [...(rooms.get(room)?.values() ?? [])].map(pub) });
}

function leave(sid: string, room: string) {
  const m = rooms.get(room);
  if (!m?.delete(sid)) return;
  socketRooms.get(sid)?.delete(room);
  const [, kind, ...rest] = room.split(":");
  if (!m.size) rooms.delete(room); else broadcastRoster(room, kind as Kind, rest.join(":"));
}

function startSweeper() {
  if (sweeper) return;
  sweeper = setInterval(() => {
    const cutoff = Date.now() - PEER_TIMEOUT_MS;
    for (const [room, m] of rooms) for (const [sid, p] of m) if (p.lastSeen < cutoff) leave(sid, room);
  }, 15_000);
  sweeper.unref();
}

/** Nur für Tests: alles zurücksetzen. */
export function _reset() { rooms.clear(); socketRooms.clear(); if (sweeper) { clearInterval(sweeper); sweeper = null; } }

export function attachCollab(socket: Socket) {
  const uid: string = socket.data.userId;
  const bucket = makeBucket(30, 60); // Cursor-Ereignisse: 30/s im Schnitt, Stöße bis 60
  const joins = makeBucket(0.5, 8); // Beitritte: höchstens 8 am Stück, dann alle 2 s einer
  let user: { name: string; avatar: string | null } | null = null;
  const small = (x: unknown) => { try { return JSON.stringify(x ?? null).length <= 2048; } catch { return false; } };

  socket.on("collab:join", async (raw: unknown, ack?: (r: any) => void) => {
    const reply = typeof ack === "function" ? ack : () => {};
    const p = small(raw) ? joinSchema.safeParse(raw) : null;
    if (!p?.success || !joins()) return reply({ ok: false, error: "invalid" });
    const { kind, id } = p.data, room = roomName(kind, id);
    try {
      const { canWrite } = await authorize(uid, kind, id);
      if (!socket.connected) return;
      const mine = socketRooms.get(socket.id) ?? new Set<string>();
      if (!mine.has(room) && mine.size >= MAX_ROOMS_PER_SOCKET) return reply({ ok: false, error: "limit" });
      const m = rooms.get(room) ?? new Map<string, Peer>();
      if (!m.has(socket.id) && m.size >= MAX_PEERS_PER_ROOM) return reply({ ok: false, error: "full" });
      const u = (user ??= await sql`SELECT display_name, avatar_url FROM users WHERE id = ${uid}`.then((r) => ({ name: (r[0]?.display_name ?? "?") as string, avatar: (r[0]?.avatar_url ?? null) as string | null }))) as { name: string; avatar: string | null };
      const taken = new Set([...m.values()].filter((x) => x.userId !== uid).map((x) => x.color));
      const own = [...m.values()].find((x) => x.userId === uid); // zweiter Tab derselben Person: gleiche Farbe
      const peer: Peer = { sid: socket.id, userId: uid, name: u.name, avatar: u.avatar, color: own?.color ?? pickColor(uid, taken), kind, id, canWrite,
        editing: false, section: null, cursor: null, cell: null, lastSeen: Date.now() };
      m.set(socket.id, peer); rooms.set(room, m); mine.add(room); socketRooms.set(socket.id, mine);
      socket.join(room);
      reply({ ok: true, sid: socket.id, color: peer.color, canWrite, peers: [...m.values()].map(pub) });
      broadcastRoster(room, kind, id);
    } catch { reply({ ok: false, error: "forbidden" }); }
  });

  socket.on("collab:state", (raw: unknown) => {
    if (!small(raw) || !bucket()) return;
    const p = stateSchema.safeParse(raw);
    if (!p.success) return;
    const peer = rooms.get(roomName(p.data.kind, p.data.id))?.get(socket.id);
    const st = sanitizeState(p.data.state);
    if (!peer || !st) return;
    peer.lastSeen = Date.now();
    Object.assign(peer, { ...st, editing: peer.canWrite && st.editing });
    // Cursor/Auswahl gehen nur an die anderen; Beitritt/Austritt laufen über das Roster
    socket.to(roomName(peer.kind, peer.id)).emit("collab:peer", { kind: peer.kind, id: peer.id, peer: pub(peer) });
  });

  // Herzschlag; alle ~minütlich prüfen wir, ob das Leserecht noch besteht (Rechte können sich ändern)
  let pings = 0;
  socket.on("collab:ping", async () => {
    if (!bucket()) return;
    const mine = socketRooms.get(socket.id);
    if (!mine) return;
    const check = ++pings % 3 === 0;
    for (const room of [...mine]) {
      const peer = rooms.get(room)?.get(socket.id);
      if (!peer) continue;
      peer.lastSeen = Date.now();
      if (check) {
        const ok = await authorize(uid, peer.kind, peer.id).then((r) => { peer.canWrite = r.canWrite; return true; }, () => false);
        if (!ok) { leave(socket.id, room); socket.leave(room); socket.emit("collab:kicked", { kind: peer.kind, id: peer.id }); }
      }
    }
  });

  socket.on("collab:leave", (raw: unknown) => {
    const p = joinSchema.safeParse(raw);
    if (!p.success) return;
    const room = roomName(p.data.kind, p.data.id);
    leave(socket.id, room); socket.leave(room);
  });

  socket.on("disconnect", () => {
    for (const room of [...(socketRooms.get(socket.id) ?? [])]) leave(socket.id, room);
    socketRooms.delete(socket.id);
  });
}

let wired = false;
export function initCollabSockets() { if (wired) return; wired = true; startSweeper(); onSocket(attachCollab); }
export { COLORS };
