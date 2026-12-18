/**
 * Workspace data: custom tables (CRM, tasks, orders…) and docs/wiki pages.
 * Used by REST routes, the in-app Claude agent and the external MCP server — all with the acting user's permissions.
 */
import { z } from "zod";
import { sql } from "./db.js";
import { id } from "./ids.js";
import { P } from "./perms.js";
import { requireGuildPerm, requireChannelPerm, guildPerms, notFound, bad } from "./access.js";
import { emitToGuild, emitToChannel } from "./realtime.js";
import { validateFields } from "../routes/workspaceFormula.js";

/** Einhängepunkte für Workspace-Plus (Webhooks, Wiki-Versionen). Fehler in Hooks dürfen den Schreibvorgang nie stören. */
export const rowHooks: ((e: { table: any; rowId: string; action: "create" | "update" | "delete"; data: any; actor?: string }) => void)[] = [];
export const docHooks: ((e: { doc: any; prev?: any; actor: string; kind: "create" | "update" }) => void)[] = [];
const fire = <T,>(list: ((e: T) => void)[], e: T) => { for (const h of list) { try { h(e); } catch { /* ignorieren */ } } };

export const fieldSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_]{1,40}$/),
  name: z.string().min(1).max(100),
  type: z.enum(["text", "number", "date", "select", "multiselect", "checkbox", "person", "url", "file", "relation", "formula", "rollup"]),
  options: z.array(z.string()).max(100).optional(),
  relationTable: z.string().max(60).optional(),
  formula: z.string().max(2000).optional(),
  rollupRelation: z.string().max(60).optional(),
  rollupField: z.string().max(60).optional(),
  rollupFn: z.string().max(30).optional(),
  format: z.enum(["plain", "currency", "percent"]).optional(),
});
export type Field = z.infer<typeof fieldSchema>;

export async function tableAccess(uid: string, tid: string, write: boolean) {
  const [t] = await sql`SELECT * FROM db_tables WHERE id = ${tid}`;
  if (!t) throw notFound("Tabelle nicht gefunden");
  if (t.channel_id) await requireChannelPerm(uid, t.channel_id, write ? P.MANAGE_DATA : P.VIEW_CHANNEL);
  else if (write) await requireGuildPerm(uid, t.guild_id, P.MANAGE_DATA); else await guildPerms(uid, t.guild_id);
  return t;
}

export function coerce(fields: Field[], input: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    const f = fields.find((x) => x.id === k || x.name === k);
    if (!f || f.type === "formula" || f.type === "rollup") continue; // berechnete Felder werden nie gespeichert
    if (v === null || v === "") { out[f.id] = null; continue; }
    switch (f.type) {
      case "relation": out[f.id] = (Array.isArray(v) ? v : String(v).split(",")).map((x) => String(x).trim()).filter(Boolean).slice(0, 200); break;
      case "number": { const n = Number(v); if (Number.isNaN(n)) throw bad(`${f.name}: keine Zahl`); out[f.id] = n; break; }
      case "checkbox": out[f.id] = v === true || v === "true" || v === 1; break;
      case "multiselect": out[f.id] = Array.isArray(v) ? v.map(String) : String(v).split(",").map((s) => s.trim()); break;
      default: out[f.id] = typeof v === "string" ? v : JSON.stringify(v);
    }
  }
  return out;
}

const notify = (t: any) => {
  emitToGuild(t.guild_id, "table:update", { tableId: t.id });
};

export async function listTables(uid: string, gid: string) {
  await guildPerms(uid, gid);
  const ts = await sql`SELECT t.*, (SELECT count(*)::int FROM db_rows WHERE table_id = t.id) AS row_count FROM db_tables t WHERE guild_id = ${gid} ORDER BY created_at`;
  const out = [];
  for (const t of ts) {
    try { await tableAccess(uid, t.id, false); out.push(t); } catch { /* hidden */ }
  }
  return out;
}

export async function tableForChannel(uid: string, cid: string) {
  await requireChannelPerm(uid, cid, P.VIEW_CHANNEL);
  const [t] = await sql`SELECT * FROM db_tables WHERE channel_id = ${cid}`;
  if (!t) throw notFound();
  return t;
}

export async function createTable(uid: string, gid: string, name: string, fields: Field[], channelId?: string) {
  await requireGuildPerm(uid, gid, P.MANAGE_DATA);
  if (channelId) {
    // Der Kanal muss zu diesem Server gehören (sonst ließen sich Tabellen in Kanäle fremder Server hängen)
    const [ch] = await sql`SELECT type FROM channels WHERE id = ${channelId} AND guild_id = ${gid}`;
    if (!ch) throw bad("Kanal gehört nicht zu diesem Server");
  }
  const tid = id();
  const fs = fields.length ? fields : [{ id: "title", name: "Titel", type: "text" }];
  const fe = validateFields(fs as any); if (fe) throw bad(fe);
  await sql`INSERT INTO db_tables (id, guild_id, channel_id, name, fields) VALUES (${tid}, ${gid}, ${channelId ?? null}, ${name}, ${sql.json(fs as any)})`;
  emitToGuild(gid, "table:update", { tableId: tid });
  return { id: tid, name, fields: fs };
}

export async function updateTable(uid: string, tid: string, b: { name?: string; fields?: Field[] }) {
  const t = await tableAccess(uid, tid, true);
  if (b.fields) { const fe = validateFields(b.fields as any); if (fe) throw bad(fe); }
  await sql`UPDATE db_tables SET name = ${b.name ?? t.name}, fields = ${sql.json((b.fields ?? t.fields) as any)} WHERE id = ${tid}`;
  notify(t);
  return { ok: true };
}

export async function deleteTable(uid: string, tid: string) {
  const t = await tableAccess(uid, tid, true);
  await sql`DELETE FROM db_tables WHERE id = ${tid}`;
  notify(t);
  return { ok: true };
}

export async function queryRows(uid: string, tid: string, opts: { where?: Record<string, unknown>; search?: string; limit?: number } = {}) {
  const t = await tableAccess(uid, tid, false);
  const where = opts.where ? coerce(t.fields, opts.where) : null;
  const rows = await sql`SELECT * FROM db_rows WHERE table_id = ${tid}
    ${where && Object.keys(where).length ? sql`AND data @> ${sql.json(where as any)}` : sql``}
    ${opts.search ? sql`AND data::text ILIKE ${"%" + opts.search + "%"}` : sql``}
    ORDER BY created_at LIMIT ${opts.limit ?? 1000}`;
  return { table: t, rows };
}

export async function createRow(uid: string, tid: string, input: Record<string, unknown>, actor = uid) {
  const t = await tableAccess(uid, tid, true);
  const d = coerce(t.fields, input);
  const rid = id();
  await sql`INSERT INTO db_rows (id, table_id, data, created_by) VALUES (${rid}, ${tid}, ${sql.json(d as any)}, ${uid})`;
  await sql`INSERT INTO db_history (table_id, row_id, actor_id, action, data) VALUES (${tid}, ${rid}, ${uid}, 'create', ${sql.json(d as any)})`;
  notify(t);
  fire(rowHooks, { table: t, rowId: rid, action: "create", data: d, actor });
  return { id: rid, data: d };
}

export async function updateRow(uid: string, rid: string, input: Record<string, unknown>, actor = uid) {
  const [r] = await sql`SELECT * FROM db_rows WHERE id = ${rid}`;
  if (!r) throw notFound("Zeile nicht gefunden");
  const t = await tableAccess(uid, r.table_id, true);
  const d = coerce(t.fields, input);
  await sql`UPDATE db_rows SET data = data || ${sql.json(d as any)}, updated_at = now(), rev = rev + 1 WHERE id = ${rid}`;
  await sql`INSERT INTO db_history (table_id, row_id, actor_id, action, data) VALUES (${t.id}, ${rid}, ${actor}, 'update', ${sql.json(d as any)})`;
  notify(t);
  fire(rowHooks, { table: t, rowId: rid, action: "update", data: { ...r.data, ...d }, actor });
  return { id: rid, data: { ...r.data, ...d } };
}

export async function deleteRow(uid: string, rid: string, actor = uid) {
  const [r] = await sql`SELECT * FROM db_rows WHERE id = ${rid}`;
  if (!r) throw notFound("Zeile nicht gefunden");
  const t = await tableAccess(uid, r.table_id, true);
  await sql`DELETE FROM db_rows WHERE id = ${rid}`;
  await sql`INSERT INTO db_history (table_id, row_id, actor_id, action, data) VALUES (${t.id}, ${rid}, ${actor}, 'delete', ${sql.json(r.data)})`;
  notify(t);
  fire(rowHooks, { table: t, rowId: rid, action: "delete", data: r.data, actor });
  return { ok: true };
}

export async function history(uid: string, tid: string) {
  await tableAccess(uid, tid, false);
  return sql`SELECT h.*, u.display_name AS actor_name, u.is_bot FROM db_history h LEFT JOIN users u ON u.id = h.actor_id WHERE table_id = ${tid} ORDER BY h.id DESC LIMIT 200`;
}

// --- docs
async function docChannel(uid: string, cid: string, write: boolean) {
  const { channel } = await requireChannelPerm(uid, cid, write ? P.MANAGE_DATA : P.VIEW_CHANNEL);
  return channel;
}
export async function listDocs(uid: string, cid: string) {
  await docChannel(uid, cid, false);
  return sql`SELECT d.id, d.title, d.updated_at, u.display_name AS updated_by_name FROM docs d LEFT JOIN users u ON u.id = d.updated_by WHERE channel_id = ${cid} ORDER BY title`;
}
export async function createDoc(uid: string, cid: string, title: string, content: string, actor = uid) {
  await docChannel(uid, cid, true);
  const did = id();
  await sql`INSERT INTO docs (id, channel_id, title, content, updated_by) VALUES (${did}, ${cid}, ${title}, ${content}, ${actor})`;
  emitToChannel(cid, "docs:update", { channelId: cid, docId: did });
  fire(docHooks, { doc: { id: did, title, content, channel_id: cid }, actor, kind: "create" });
  return { id: did };
}
export async function getDoc(uid: string, did: string) {
  const [d] = await sql`SELECT d.*, u.display_name AS updated_by_name FROM docs d LEFT JOIN users u ON u.id = d.updated_by WHERE d.id = ${did}`;
  if (!d) throw notFound();
  await docChannel(uid, d.channel_id, false);
  return d;
}
export async function updateDoc(uid: string, did: string, b: { title?: string; content?: string }, actor = uid) {
  const [d] = await sql`SELECT * FROM docs WHERE id = ${did}`;
  if (!d) throw notFound();
  await docChannel(uid, d.channel_id, true);
  await sql`UPDATE docs SET title = ${b.title ?? d.title}, content = ${b.content ?? d.content}, updated_by = ${actor}, updated_at = now(), rev = rev + 1 WHERE id = ${did}`;
  emitToChannel(d.channel_id, "docs:update", { channelId: d.channel_id, docId: did });
  fire(docHooks, { doc: { ...d, title: b.title ?? d.title, content: b.content ?? d.content }, prev: d, actor, kind: "update" });
  return { ok: true };
}
export async function deleteDoc(uid: string, did: string) {
  const [d] = await sql`SELECT * FROM docs WHERE id = ${did}`;
  if (!d) throw notFound();
  await docChannel(uid, d.channel_id, true);
  await sql`DELETE FROM docs WHERE id = ${did}`;
  emitToChannel(d.channel_id, "docs:update", { channelId: d.channel_id });
  return { ok: true };
}
