/** Claude-Agenten – Datenbank, Rechte, Auslöser (Nachricht → Agent) und Läufe über das Abo der auslösenden Person. */
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { P, has } from "../../lib/perms.js";
import { bad, forbid, notFound, channelPerms, guildPerms, requireGuildPerm } from "../../lib/access.js";
import { createMessage } from "../../lib/messages.js";
import { emitToGuild } from "../../lib/realtime.js";
import { notify } from "../../lib/notify.js";
import { hasAbo, enqueueAbo, RunBlocked, setMessageInterceptor, type AgentSpec } from "../../lib/claudeAbo.js";
import {
  AREA_IDS, agentSystemPrompt, avatarSvg, buildCatalog, cleanAccess, decide, isColor, memoryUsed, nameError, noteError, toolAllowed, NOTE_MAX, MEMORY_DEFAULT_LIMIT,
  type AgentAccess, type AgentLite,
} from "./logic.js";

export const MAX_AGENTS_PER_GUILD = 25;
const CHANNEL_TYPES = ["text", "claude"];

export interface AgentRow {
  id: string; guild_id: string; user_id: string; name: string; description: string; role_prompt: string; color: string; emoji: string;
  access: Record<string, string>; denied_tools: string[]; require_approval: boolean; memory_enabled: boolean; memory_limit: number; enabled: boolean;
  created_by: string | null; created_at: string; updated_at: string;
}

// ------------------------------------------------------------------ Cache (jede Nachricht fragt nach Agenten des Servers)
const cache = new Map<string, { at: number; agents: AgentLite[] }>();
export const invalidate = (gid?: string) => { if (gid) cache.delete(gid); else cache.clear(); };

async function agentsOfGuild(gid: string): Promise<AgentLite[]> {
  const hit = cache.get(gid);
  if (hit && Date.now() - hit.at < 30_000) return hit.agents;
  const rows = await sql`SELECT id, user_id, guild_id, name, enabled FROM agents WHERE guild_id = ${gid}`;
  const ch = rows.length ? await sql`SELECT agent_id, channel_id, mode FROM agent_channels WHERE agent_id IN ${sql(rows.map((r) => r.id))}` : [];
  const agents: AgentLite[] = rows.map((r) => ({
    id: r.id, userId: r.user_id, guildId: r.guild_id, name: r.name, enabled: r.enabled,
    channels: ch.filter((c) => c.agent_id === r.id).map((c) => ({ channelId: c.channel_id, mode: c.mode })),
  }));
  cache.set(gid, { at: Date.now(), agents });
  return agents;
}

// ------------------------------------------------------------------ Lesen
export async function getAgent(agentId: string): Promise<AgentRow> {
  const [a] = await sql<AgentRow[]>`SELECT * FROM agents WHERE id = ${agentId}`;
  if (!a) throw notFound("Agent nicht gefunden");
  return a;
}

export const avatarUrl = (a: { id: string; updated_at: string | Date }) => `/api/agents/${a.id}/avatar.svg?v=${new Date(a.updated_at).getTime().toString(36)}`;

async function channelsOf(agentIds: string[]) {
  return agentIds.length ? await sql`SELECT ac.agent_id, ac.channel_id, ac.mode, c.name FROM agent_channels ac JOIN channels c ON c.id = ac.channel_id WHERE ac.agent_id IN ${sql(agentIds)}` : [];
}

/** Ansicht eines Agenten. Rolle, Rechte und Gedächtnis-Einstellungen sehen nur Admins. */
export function present(a: AgentRow, channels: { agent_id: string; channel_id: string; mode: string; name: string }[], admin: boolean, stats?: { runs7d: number; lastAt: string | null; memoryUsed: number; memoryCount: number }) {
  return {
    id: a.id, userId: a.user_id, name: a.name, description: a.description, color: a.color, emoji: a.emoji, enabled: a.enabled, avatarUrl: avatarUrl(a),
    channels: channels.filter((c) => c.agent_id === a.id).map((c) => ({ channelId: c.channel_id, name: c.name, mode: c.mode })),
    requireApproval: a.require_approval, memoryEnabled: a.memory_enabled,
    ...(admin ? { rolePrompt: a.role_prompt, access: a.access, deniedTools: a.denied_tools, memoryLimit: a.memory_limit, createdAt: a.created_at, updatedAt: a.updated_at } : {}),
    stats: stats ?? undefined,
  };
}

export async function listAgents(uid: string, gid: string) {
  const perms = await guildPerms(uid, gid);
  const admin = has(perms, P.MANAGE_GUILD);
  const rows = await sql<AgentRow[]>`SELECT * FROM agents WHERE guild_id = ${gid} ${admin ? sql`` : sql`AND enabled`} ORDER BY lower(name)`;
  const ids = rows.map((r) => r.id);
  const channels = await channelsOf(ids);
  const runs = ids.length ? await sql`SELECT agent_id, count(*)::int AS n, max(created_at) AS last_at FROM agent_log WHERE agent_id IN ${sql(ids)} AND kind = 'run' AND created_at > now() - interval '7 days' GROUP BY agent_id` : [];
  const mem = ids.length ? await sql`SELECT agent_id, count(*)::int AS n, coalesce(sum(length(text)), 0)::int AS chars FROM agent_memory WHERE agent_id IN ${sql(ids)} GROUP BY agent_id` : [];
  return {
    canManage: admin,
    canUse: has(perms, P.USE_CLAUDE),
    agents: rows.map((a) => {
      const r = runs.find((x) => x.agent_id === a.id), m = mem.find((x) => x.agent_id === a.id);
      return present(a, channels as any, admin, admin ? { runs7d: r?.n ?? 0, lastAt: r?.last_at ?? null, memoryUsed: m?.chars ?? 0, memoryCount: m?.n ?? 0 } : undefined);
    }),
  };
}

export async function agentDetail(uid: string, agentId: string) {
  const a = await getAgent(agentId);
  const admin = has(await guildPerms(uid, a.guild_id), P.MANAGE_GUILD);
  const channels = await channelsOf([a.id]);
  return present(a, channels as any, admin);
}

export async function catalog(uid: string, gid: string) {
  await requireGuildPerm(uid, gid, P.MANAGE_GUILD);
  const { tools } = await import("../../lib/tools.js");
  return { areas: buildCatalog(tools) };
}

// ------------------------------------------------------------------ Anlegen / Ändern / Löschen
export interface AgentInput {
  name: string; description?: string; rolePrompt?: string; color?: string; emoji?: string; access?: Record<string, string>; deniedTools?: string[];
  requireApproval?: boolean; memoryEnabled?: boolean; memoryLimit?: number; enabled?: boolean; channels?: { channelId: string; mode: "mention" | "auto" }[];
}

async function checkChannels(gid: string, chans: { channelId: string; mode: string }[]) {
  const seen = new Set<string>();
  for (const c of chans) {
    if (seen.has(c.channelId)) throw bad("Ein Kanal ist doppelt zugeordnet");
    seen.add(c.channelId);
    const [ch] = await sql`SELECT guild_id, type, name FROM channels WHERE id = ${c.channelId}`;
    if (!ch || ch.guild_id !== gid) throw bad("Ein zugeordneter Kanal gehört nicht zu diesem Server");
    if (!CHANNEL_TYPES.includes(ch.type)) throw bad(`In #${ch.name} (Typ ${ch.type}) können Agenten nicht antworten – wähle Text- oder Claude-Kanäle`);
  }
}

async function setChannels(agentId: string, chans: { channelId: string; mode: string }[]) {
  await sql`DELETE FROM agent_channels WHERE agent_id = ${agentId}`;
  for (const c of chans) await sql`INSERT INTO agent_channels (agent_id, channel_id, mode) VALUES (${agentId}, ${c.channelId}, ${c.mode})`;
}

async function uniqueName(gid: string, name: string, exceptId?: string) {
  const [d] = await sql`SELECT 1 FROM agents WHERE guild_id = ${gid} AND lower(name) = lower(${name}) ${exceptId ? sql`AND id <> ${exceptId}` : sql``}`;
  if (d) throw bad("Es gibt in diesem Server schon einen Agenten mit diesem Namen");
  const [u] = await sql`SELECT 1 FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${gid} AND lower(u.display_name) = lower(${name}) AND NOT EXISTS (SELECT 1 FROM agents a WHERE a.user_id = u.id)`;
  if (u) throw bad("Ein Mitglied heißt schon so – wähle einen anderen Namen, damit Erwähnungen eindeutig bleiben");
}

const changed = (gid: string) => { invalidate(gid); emitToGuild(gid, "members:update", { guildId: gid }); emitToGuild(gid, "hub:update", { guildId: gid, module: "agents" }); };

export async function createAgent(uid: string, gid: string, b: AgentInput) {
  await requireGuildPerm(uid, gid, P.MANAGE_GUILD);
  const name = b.name.trim();
  const ne = nameError(name); if (ne) throw bad(ne);
  const [cnt] = await sql`SELECT count(*)::int AS n FROM agents WHERE guild_id = ${gid}`;
  if (cnt.n >= MAX_AGENTS_PER_GUILD) throw bad(`Pro Server sind höchstens ${MAX_AGENTS_PER_GUILD} Agenten möglich`);
  await uniqueName(gid, name);
  const chans = b.channels ?? [];
  await checkChannels(gid, chans);
  const color = b.color && isColor(b.color) ? b.color : "#d97757";
  const aid = id(), bot = `agent_${aid}`;
  await sql.begin(async (tx: any) => {
    await tx`INSERT INTO users (id, username, display_name, is_bot, accent_color, bio) VALUES (${bot}, ${bot}, ${name}, true, ${color}, ${(b.description ?? "").slice(0, 190)})`;
    await tx`INSERT INTO members (guild_id, user_id) VALUES (${gid}, ${bot})`;
    await tx`INSERT INTO agents (id, guild_id, user_id, name, description, role_prompt, color, emoji, access, denied_tools, require_approval, memory_enabled, memory_limit, enabled, created_by)
      VALUES (${aid}, ${gid}, ${bot}, ${name}, ${(b.description ?? "").slice(0, 300)}, ${(b.rolePrompt ?? "").slice(0, 8000)}, ${color}, ${(b.emoji ?? "").trim().slice(0, 8)},
        ${tx.json(cleanAccess(b.access) as any)}, ${(b.deniedTools ?? []).slice(0, 300)}, ${b.requireApproval ?? true}, ${b.memoryEnabled ?? true},
        ${Math.min(20000, Math.max(500, b.memoryLimit ?? MEMORY_DEFAULT_LIMIT))}, ${b.enabled ?? true}, ${uid})`;
  });
  const a = await getAgent(aid);
  await sql`UPDATE users SET avatar_url = ${avatarUrl(a)} WHERE id = ${bot}`;
  await setChannels(aid, chans);
  changed(gid);
  return agentDetail(uid, aid);
}

export async function updateAgent(uid: string, agentId: string, b: Partial<AgentInput>) {
  const a = await getAgent(agentId);
  await requireGuildPerm(uid, a.guild_id, P.MANAGE_GUILD);
  const name = b.name !== undefined ? b.name.trim() : a.name;
  if (b.name !== undefined) { const ne = nameError(name); if (ne) throw bad(ne); if (name.toLowerCase() !== a.name.toLowerCase()) await uniqueName(a.guild_id, name, a.id); }
  if (b.channels) await checkChannels(a.guild_id, b.channels);
  const color = b.color !== undefined ? (isColor(b.color) ? b.color : a.color) : a.color;
  const next = {
    description: (b.description ?? a.description).slice(0, 300), role_prompt: (b.rolePrompt ?? a.role_prompt).slice(0, 8000), emoji: (b.emoji ?? a.emoji).trim().slice(0, 8),
    access: b.access !== undefined ? cleanAccess(b.access) : a.access, denied: b.deniedTools !== undefined ? b.deniedTools.slice(0, 300) : a.denied_tools,
    requireApproval: b.requireApproval ?? a.require_approval, memoryEnabled: b.memoryEnabled ?? a.memory_enabled,
    memoryLimit: Math.min(20000, Math.max(500, b.memoryLimit ?? a.memory_limit)), enabled: b.enabled ?? a.enabled,
  };
  await sql`UPDATE agents SET name = ${name}, description = ${next.description}, role_prompt = ${next.role_prompt}, color = ${color}, emoji = ${next.emoji}, access = ${sql.json(next.access as any)},
    denied_tools = ${next.denied}, require_approval = ${next.requireApproval}, memory_enabled = ${next.memoryEnabled}, memory_limit = ${next.memoryLimit}, enabled = ${next.enabled}, updated_at = now() WHERE id = ${a.id}`;
  const fresh = await getAgent(a.id);
  await sql`UPDATE users SET display_name = ${name}, accent_color = ${color}, bio = ${next.description.slice(0, 190)}, avatar_url = ${avatarUrl(fresh)} WHERE id = ${a.user_id}`;
  if (b.channels) await setChannels(a.id, b.channels);
  changed(a.guild_id);
  return agentDetail(uid, a.id);
}

export async function deleteAgent(uid: string, agentId: string) {
  const a = await getAgent(agentId);
  await requireGuildPerm(uid, a.guild_id, P.MANAGE_GUILD);
  await sql.begin(async (tx: any) => {
    await tx`DELETE FROM agents WHERE id = ${a.id}`;
    await tx`DELETE FROM members WHERE guild_id = ${a.guild_id} AND user_id = ${a.user_id}`;
    await tx`UPDATE users SET display_name = ${a.name + " (gelöscht)"} WHERE id = ${a.user_id}`; // Nachrichten bleiben im Verlauf erhalten
  });
  changed(a.guild_id);
  return { ok: true };
}

// ------------------------------------------------------------------ Gedächtnis
export interface NoteRow { id: string; agent_id: string; text: string; source_channel_id: string | null; created_by: string | null; by_agent: boolean; created_at: string; updated_at: string }

async function canViewChannel(uid: string, channelId: string): Promise<boolean> {
  try { return has((await channelPerms(uid, channelId)).perms, P.VIEW_CHANNEL); } catch { return false; }
}

/** Welche Notizen darf diese Person sehen? Admins alle, andere eigene, solche aus Kanälen, die sie sehen darf, und von Admins von Hand angelegte. */
export async function visibleNotes(uid: string, a: AgentRow, admin: boolean, forPrompt = false): Promise<NoteRow[]> {
  const rows = await sql<NoteRow[]>`SELECT * FROM agent_memory WHERE agent_id = ${a.id} ORDER BY created_at, id`;
  if (admin && !forPrompt) return rows;
  const cache = new Map<string, boolean>();
  const out: NoteRow[] = [];
  for (const n of rows) {
    let ok = (!n.by_agent && !n.source_channel_id) || n.created_by === uid;
    if (!ok && n.source_channel_id) {
      if (!cache.has(n.source_channel_id)) cache.set(n.source_channel_id, await canViewChannel(uid, n.source_channel_id));
      ok = cache.get(n.source_channel_id)!;
    }
    if (ok) out.push(n);
  }
  return out;
}

export async function listMemory(uid: string, agentId: string) {
  const a = await getAgent(agentId);
  const admin = has(await guildPerms(uid, a.guild_id), P.MANAGE_GUILD);
  const notes = await visibleNotes(uid, a, admin);
  const [tot] = await sql`SELECT count(*)::int AS n, coalesce(sum(length(text)), 0)::int AS chars FROM agent_memory WHERE agent_id = ${a.id}`;
  const uids: string[] = [...new Set(notes.map((n) => n.created_by).filter(Boolean) as string[]), "_"];
  const cids: string[] = [...new Set(notes.map((n) => n.source_channel_id).filter(Boolean) as string[]), "_"];
  const names = new Map((await sql`SELECT id, display_name FROM users WHERE id IN ${sql(uids)}`).map((u) => [u.id, u.display_name as string]));
  const chans = new Map((await sql`SELECT id, name FROM channels WHERE id IN ${sql(cids)}`).map((c) => [c.id, c.name as string]));
  return {
    enabled: a.memory_enabled, limit: a.memory_limit, used: tot.chars, count: tot.n, noteMax: NOTE_MAX, canAdd: admin, hiddenCount: tot.n - notes.length,
    notes: notes.map((n) => ({
      id: n.id, text: n.text, byAgent: n.by_agent, createdAt: n.created_at, updatedAt: n.updated_at, createdBy: n.created_by ? names.get(n.created_by) ?? null : null,
      channel: n.source_channel_id ? chans.get(n.source_channel_id) ?? null : null, canEdit: admin || n.created_by === uid,
    })),
  };
}

async function allNotes(agentId: string) { return sql<NoteRow[]>`SELECT * FROM agent_memory WHERE agent_id = ${agentId} ORDER BY created_at, id`; }

export async function addNote(a: AgentRow, text: string, by: { userId: string | null; agent: boolean; channelId: string | null }) {
  if (!a.memory_enabled) throw bad("Das Gedächtnis dieses Agenten ist ausgeschaltet");
  const e = noteError(await allNotes(a.id), text, a.memory_limit);
  if (e) throw bad(e);
  const nid = id();
  await sql`INSERT INTO agent_memory (id, agent_id, text, source_channel_id, created_by, by_agent) VALUES (${nid}, ${a.id}, ${text.trim()}, ${by.channelId}, ${by.userId}, ${by.agent})`;
  emitToGuild(a.guild_id, "hub:update", { guildId: a.guild_id, module: "agents" });
  return nid;
}

export async function humanAddNote(uid: string, agentId: string, text: string) {
  const a = await getAgent(agentId);
  await requireGuildPerm(uid, a.guild_id, P.MANAGE_GUILD);
  const nid = await addNote(a, text, { userId: uid, agent: false, channelId: null });
  await log(a.id, { kind: "memory", userId: uid, summary: `Notiz von Hand angelegt: ${text.trim().slice(0, 120)}` });
  return { id: nid };
}

async function ownNote(uid: string, agentId: string, nid: string) {
  const a = await getAgent(agentId);
  const admin = has(await guildPerms(uid, a.guild_id), P.MANAGE_GUILD);
  const [n] = await sql<NoteRow[]>`SELECT * FROM agent_memory WHERE id = ${nid} AND agent_id = ${a.id}`;
  if (!n) throw notFound("Notiz nicht gefunden");
  if (!admin && n.created_by !== uid) throw forbid("Du darfst diese Notiz nicht ändern");
  return { a, n };
}

export async function editNote(uid: string, agentId: string, nid: string, text: string) {
  const { a, n } = await ownNote(uid, agentId, nid);
  const e = noteError(await allNotes(a.id), text, a.memory_limit, n.id);
  if (e) throw bad(e);
  await sql`UPDATE agent_memory SET text = ${text.trim()}, updated_at = now() WHERE id = ${n.id}`;
  await log(a.id, { kind: "memory", userId: uid, summary: `Notiz geändert: ${text.trim().slice(0, 120)}` });
  emitToGuild(a.guild_id, "hub:update", { guildId: a.guild_id, module: "agents" });
  return { ok: true };
}

export async function deleteNote(uid: string, agentId: string, nid: string) {
  const { a, n } = await ownNote(uid, agentId, nid);
  await sql`DELETE FROM agent_memory WHERE id = ${n.id}`;
  await log(a.id, { kind: "memory", userId: uid, summary: `Notiz gelöscht: ${n.text.slice(0, 120)}` });
  emitToGuild(a.guild_id, "hub:update", { guildId: a.guild_id, module: "agents" });
  return { ok: true };
}

export async function clearMemory(uid: string, agentId: string) {
  const a = await getAgent(agentId);
  await requireGuildPerm(uid, a.guild_id, P.MANAGE_GUILD);
  const r = await sql`DELETE FROM agent_memory WHERE agent_id = ${a.id} RETURNING id`;
  await log(a.id, { kind: "memory", userId: uid, summary: `Gedächtnis geleert (${r.length} Notizen)` });
  emitToGuild(a.guild_id, "hub:update", { guildId: a.guild_id, module: "agents" });
  return { deleted: r.length };
}

// ------------------------------------------------------------------ Aktionslog
export async function log(agentId: string, e: { kind: "run" | "tool" | "memory" | "approval" | "blocked"; runId?: string; userId?: string | null; channelId?: string | null; tool?: string; ok?: boolean; summary: string; approvalId?: string }) {
  try {
    await sql`INSERT INTO agent_log (id, agent_id, run_id, user_id, channel_id, kind, tool, ok, summary, approval_id)
      VALUES (${id()}, ${agentId}, ${e.runId ?? null}, ${e.userId ?? null}, ${e.channelId ?? null}, ${e.kind}, ${e.tool ?? null}, ${e.ok ?? true}, ${e.summary.slice(0, 600)}, ${e.approvalId ?? null})`;
    if (Math.random() < 0.02) await sql`DELETE FROM agent_log WHERE agent_id = ${agentId} AND (created_at < now() - interval '90 days' OR id NOT IN (SELECT id FROM agent_log WHERE agent_id = ${agentId} ORDER BY created_at DESC LIMIT 2000))`;
  } catch { /* Log darf nie einen Lauf stören */ }
}

export async function listLog(uid: string, agentId: string, q: { limit: number; before?: string; kind?: string }) {
  const a = await getAgent(agentId);
  await requireGuildPerm(uid, a.guild_id, P.MANAGE_GUILD);
  const rows = await sql`SELECT l.id, l.run_id, l.user_id, l.channel_id, l.kind, l.tool, l.ok, l.summary, l.created_at, l.approval_id, ap.state AS approval_state,
      u.display_name AS user_name, c.name AS channel_name
    FROM agent_log l LEFT JOIN approvals ap ON ap.id = l.approval_id LEFT JOIN users u ON u.id = l.user_id LEFT JOIN channels c ON c.id = l.channel_id
    WHERE l.agent_id = ${a.id} ${q.before ? sql`AND l.id < ${q.before}` : sql``} ${q.kind ? sql`AND l.kind = ${q.kind}` : sql``}
    ORDER BY l.id DESC LIMIT ${q.limit}`;
  return { entries: rows, hasMore: rows.length === q.limit };
}

/** Eingabe für das Log: kurz, lange Texte gekürzt. */
export function summarizeInput(input: unknown): string {
  const cut = (v: any, d = 0): any => {
    if (typeof v === "string") return v.length > 70 ? v.slice(0, 70) + "…" : v;
    if (Array.isArray(v)) return d > 1 ? "[…]" : v.slice(0, 5).map((x) => cut(x, d + 1));
    if (v && typeof v === "object") return d > 1 ? "{…}" : Object.fromEntries(Object.entries(v).slice(0, 8).map(([k, x]) => [k, cut(x, d + 1)]));
    return v;
  };
  try { return JSON.stringify(cut(input)).slice(0, 300); } catch { return ""; }
}

// ------------------------------------------------------------------ Auswahl im Claude-Kanal
async function pickChannelId(channelId: string): Promise<string> {
  const [c] = await sql`SELECT type, parent_id FROM channels WHERE id = ${channelId}`;
  return c?.type === "thread" && c.parent_id ? c.parent_id : channelId;
}

export async function getPick(uid: string, channelId: string) {
  const { channel } = await channelPerms(uid, channelId);
  if (!channel.guild_id) return { agentId: null };
  const key = await pickChannelId(channelId);
  const [p] = await sql`SELECT agent_id FROM agent_picks WHERE channel_id = ${key} AND user_id = ${uid}`;
  return { agentId: (p?.agent_id as string) ?? null };
}

export async function setPick(uid: string, channelId: string, agentId: string | null) {
  const { channel, perms } = await channelPerms(uid, channelId);
  if (!channel.guild_id) throw bad("Agenten gibt es nur in Servern");
  if (!has(perms, P.VIEW_CHANNEL)) throw forbid();
  const key = await pickChannelId(channelId);
  const [kc] = await sql`SELECT type FROM channels WHERE id = ${key}`;
  if (kc?.type !== "claude") throw bad("Die Auswahl gilt nur in Claude-Kanälen");
  if (!agentId) { await sql`DELETE FROM agent_picks WHERE channel_id = ${key} AND user_id = ${uid}`; return { agentId: null }; }
  const a = await getAgent(agentId);
  if (a.guild_id !== channel.guild_id || !a.enabled) throw bad("Dieser Agent ist nicht verfügbar");
  const chans = await sql`SELECT channel_id FROM agent_channels WHERE agent_id = ${a.id}`;
  if (chans.length && !chans.some((c) => c.channel_id === key)) throw bad(`${a.name} ist diesem Kanal nicht zugeordnet`);
  await sql`INSERT INTO agent_picks (channel_id, user_id, agent_id) VALUES (${key}, ${uid}, ${a.id}) ON CONFLICT (channel_id, user_id) DO UPDATE SET agent_id = EXCLUDED.agent_id`;
  return { agentId: a.id };
}

/** Agenten, die in diesem Kanal gewählt/erwähnt werden können (für den Picker). */
export async function agentsForChannel(uid: string, channelId: string) {
  const { channel, perms } = await channelPerms(uid, channelId);
  if (!channel.guild_id || !has(perms, P.VIEW_CHANNEL)) return { agents: [] as any[], pick: null, canUse: false };
  const key = await pickChannelId(channelId);
  const all = await sql<AgentRow[]>`SELECT * FROM agents WHERE guild_id = ${channel.guild_id} AND enabled ORDER BY lower(name)`;
  const chans = await channelsOf(all.map((a) => a.id));
  const usable = all.filter((a) => { const cs = chans.filter((c) => c.agent_id === a.id); return !cs.length || cs.some((c) => c.channel_id === key); });
  const [p] = await sql`SELECT agent_id FROM agent_picks WHERE channel_id = ${key} AND user_id = ${uid}`;
  return { agents: usable.map((a) => present(a, chans as any, false)), pick: (p?.agent_id as string) ?? null, canUse: has(perms, P.USE_CLAUDE) };
}

// ------------------------------------------------------------------ Auslöser: Nachricht → Agent
const runWindow = new Map<string, number[]>();
const throttled = (key: string, max: number, ms: number) => {
  const now = Date.now();
  const arr = (runWindow.get(key) ?? []).filter((t) => now - t < ms);
  if (arr.length >= max) { runWindow.set(key, arr); return true; }
  arr.push(now); runWindow.set(key, arr); return false;
};
const hintAt = new Map<string, number>();
const hintedRecently = (key: string, ms = 10 * 60_000) => { const t = hintAt.get(key); if (t && Date.now() - t < ms) return true; hintAt.set(key, Date.now()); return false; };

async function say(agent: { user_id: string }, channelId: string, content: string, data: Record<string, unknown> = {}) {
  await createMessage({ channelId, authorId: agent.user_id, content, data }).catch(() => {});
}

export function specFor(a: AgentRow, userId: string, userName: string, guildId: string, channelId: string): AgentSpec {
  return {
    id: a.id, authorId: a.user_id, name: a.name,
    system: async (o) => {
      const cur = await getAgent(a.id).catch(() => null);
      if (!cur || !cur.enabled) throw new RunBlocked(`${a.name} ist nicht mehr verfügbar (deaktiviert oder gelöscht).`);
      const admin = false;
      const notes = cur.memory_enabled ? await visibleNotes(userId, cur, admin, true) : [];
      const { tools } = await import("../../lib/tools.js");
      const cfg: AgentAccess = { access: cur.access, denied: cur.denied_tools };
      const allowed = tools.filter((t) => toolAllowed(cfg, t.name)).map((t) => t.name);
      return agentSystemPrompt({
        agentName: cur.name, guildName: o.guildName, channelName: o.channelName, channelId, guildId, userName, today: new Date().toISOString().slice(0, 10),
        rolePrompt: cur.role_prompt, notes, memoryEnabled: cur.memory_enabled, memoryLimit: cur.memory_limit, requireApproval: cur.require_approval,
        allowedTools: [...allowed, ...(cur.memory_enabled ? ["agent_remember", "agent_forget"] : [])],
      });
    },
    onFinish: async (i) => {
      await log(a.id, {
        kind: "run", runId: i.runId, userId, channelId, ok: i.state === "done",
        summary: `${i.state === "done" ? "Antwort" : i.state === "cancelled" ? "Abgebrochen" : "Fehler"} · ${i.tools} Werkzeug${i.tools === 1 ? "" : "e"} · ${(i.ms / 1000).toFixed(1)} s${i.error ? ` · ${i.error.slice(0, 200)}` : ""}`,
      });
      emitToGuild(guildId, "hub:update", { guildId, module: "agents" });
    },
  };
}

/** Startet einen Lauf des Agenten für diese Nachricht (über das Abo der Person) – oder meldet klar, warum es nicht geht. */
export async function startFor(a: AgentRow, msg: any, channelId: string, guildId: string, via: string): Promise<void> {
  const uid: string = msg.author.id;
  const { perms } = await channelPerms(uid, channelId);
  if (!has(perms, P.USE_CLAUDE)) {
    await say(a, channelId, "Du darfst Claude in diesem Kanal nicht nutzen.");
    return;
  }
  if (throttled(`${a.id}:${uid}`, 15, 60_000)) {
    if (!hintedRecently(`rate:${a.id}:${uid}`, 60_000)) await say(a, channelId, "Das waren gerade ziemlich viele Anfragen – gib mir einen Moment.");
    return;
  }
  if (!(await hasAbo(uid).catch(() => false))) {
    await log(a.id, { kind: "blocked", userId: uid, channelId, ok: false, summary: "Abgelehnt: kein Claude-Abo bei der auslösenden Person" });
    if (via !== "auto" || !hintedRecently(`abo:${a.id}:${channelId}:${uid}`)) {
      await say(a, channelId, `⚠️ Ich antworte nur über das Claude-Abo der Person, die mich anspricht – bei dir ist noch keins verbunden. Verbinde es unter **Einstellungen → Claude über mein Abo**, dann kann ich loslegen.`, { aboHint: uid });
    }
    return;
  }
  await enqueueAbo({ channelId, userId: uid, guildId, triggerId: msg.id, agent: specFor(a, uid, msg.author.display_name ?? "?", guildId, channelId) });
}

async function intercept(msg: any, channel: { id: string; guild_id: string | null; type: string }): Promise<boolean> {
  if (!channel.guild_id) return false;
  const agents = await agentsOfGuild(channel.guild_id);
  if (!agents.length) return false;
  let parentId: string | null = null, pickId: string | null = null;
  if (channel.type === "thread") { const [c] = await sql`SELECT parent_id FROM channels WHERE id = ${channel.id}`; parentId = c?.parent_id ?? null; }
  const claudeKey = channel.type === "claude" ? channel.id : parentId;
  if (claudeKey) {
    const [kc] = channel.type === "claude" ? [{ type: "claude" }] : await sql`SELECT type FROM channels WHERE id = ${claudeKey}`;
    if (kc?.type === "claude") { const [p] = await sql`SELECT agent_id FROM agent_picks WHERE channel_id = ${claudeKey} AND user_id = ${msg.author.id}`; pickId = p?.agent_id ?? null; }
  }
  const d = decide({ content: msg.content ?? "", channelId: channel.id, parentChannelId: parentId, agents, pickId });
  if (d.kind === "none") return false;
  const [g] = await sql`SELECT claude_enabled FROM guilds WHERE id = ${channel.guild_id}`;
  if (!g?.claude_enabled) return false;
  const a = await getAgent(d.agent.id).catch(() => null);
  if (!a || !a.enabled) return false;
  if (d.kind === "not_here") {
    const names = d.agent.channels.map((c) => `<#${c.channelId}>`).join(", ");
    await say(a, channel.id, `Hier bin ich nicht im Einsatz. Du erreichst mich in ${names}.`);
    return true;
  }
  await startFor(a, msg, channel.id, channel.guild_id, d.via);
  return true;
}

let registered = false;
export function register() {
  if (registered) return;
  registered = true;
  setMessageInterceptor(async (msg, channel) => { try { return await intercept(msg, channel); } catch (e) { console.error("agents:", (e as Error).message); return false; } });
}

// ------------------------------------------------------------------ Freigabe (Agent als Absender der Karte)
export async function requestAgentApproval(a: AgentRow, ctx: { userId: string; guildId?: string; channelId?: string }, tool: { name: string }, input: unknown, runId?: string) {
  const aid = id();
  await sql`INSERT INTO approvals (id, guild_id, channel_id, tool, input, requested_by) VALUES (${aid}, ${ctx.guildId ?? ""}, ${ctx.channelId!}, ${tool.name}, ${sql.json(input as any)}, ${ctx.userId})`;
  await createMessage({
    channelId: ctx.channelId!, authorId: a.user_id, kind: "approval",
    content: `Freigabe nötig: **${tool.name}**`, data: { approvalId: aid, tool: tool.name, input, state: "pending", agentId: a.id },
  });
  void notify(ctx.userId, "approval", { title: `${a.name} wartet auf deine Freigabe`, body: tool.name, link: { ...(ctx.guildId ? { guildId: ctx.guildId } : {}), channelId: ctx.channelId!, approvalId: aid }, guildId: ctx.guildId || null, dedupeKey: `approval:${aid}` });
  await log(a.id, { kind: "approval", runId, userId: ctx.userId, channelId: ctx.channelId, tool: tool.name, summary: `Freigabe angefragt: ${tool.name} ${summarizeInput(input)}`, approvalId: aid });
  return { status: "approval_requested", approval_id: aid, note: "Ein Mensch muss im Chat auf „Freigeben“ klicken. Die Aktion wird dann automatisch ausgeführt." };
}

export { AREA_IDS, avatarSvg, memoryUsed };
