/**
 * Workspace tools shared by the in-app Claude agent and the external MCP server.
 * Every tool runs with the permissions of `ctx.userId` (the human who asked), never more.
 */
import { sql } from "./db.js";
import { id, token } from "./ids.js";
import { P, has } from "./perms.js";
import { requireChannelPerm, requireGuildPerm, guildPerms, channelPerms, bad, notFound } from "./access.js";
import { createMessage, serializeMessages } from "./messages.js";
import * as data from "./dataService.js";
import * as storage from "./storage.js";
import { canReadFile } from "../routes/files.js";
import { emitToGuild } from "./realtime.js";

export interface ToolCtx {
  userId: string;          // whose permissions apply
  actorId: string;         // who appears as author (claude or the user)
  guildId?: string;        // default server
  channelId?: string;      // channel the request came from
  viaAgent: boolean;       // true = in-app Claude (approval rules apply)
}

export interface ToolDef {
  name: string;
  description: string;
  input_schema: { type: "object"; properties: Record<string, unknown>; required?: string[] };
  needsApproval?: boolean;
  run: (ctx: ToolCtx, input: any) => Promise<unknown>;
}

const str = (description: string) => ({ type: "string", description });
const gid = (ctx: ToolCtx, input: any) => {
  const g = input.guild_id ?? ctx.guildId;
  if (!g) throw bad("guild_id fehlt");
  return g as string;
};

export const tools: ToolDef[] = [
  {
    name: "list_servers",
    description: "Listet alle Server (Workspaces), in denen der Nutzer Mitglied ist.",
    input_schema: { type: "object", properties: {} },
    run: async (ctx) => sql`SELECT g.id, g.name, g.description FROM guilds g JOIN members m ON m.guild_id = g.id WHERE m.user_id = ${ctx.userId}`,
  },
  {
    name: "list_channels",
    description: "Listet die Kanäle eines Servers mit Typ (text, voice, database, docs, files, forum, claude …).",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional, Standard: aktueller Server)") } },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await guildPerms(ctx.userId, g);
      const chans = await sql`SELECT id, name, type, topic, parent_id FROM channels WHERE guild_id = ${g} AND type <> 'category' ORDER BY position`;
      const out = [];
      for (const c of chans) { const { perms } = await channelPerms(ctx.userId, c.id); if (has(perms, P.VIEW_CHANNEL)) out.push(c); }
      return out;
    },
  },
  {
    name: "read_messages",
    description: "Liest die letzten Nachrichten eines Kanals (älteste zuerst).",
    input_schema: { type: "object", properties: { channel_id: str("Kanal-ID"), limit: { type: "number", description: "max. 100, Standard 30" } }, required: ["channel_id"] },
    run: async (ctx, i) => {
      await requireChannelPerm(ctx.userId, i.channel_id, P.VIEW_CHANNEL);
      const rows = await sql`SELECT * FROM messages WHERE channel_id = ${i.channel_id} ORDER BY id DESC LIMIT ${Math.min(Number(i.limit ?? 30), 100)}`;
      return (await serializeMessages(rows)).reverse().map((m) => ({
        id: m.id, author: m.author?.display_name, at: m.createdAt, content: m.content,
        attachments: m.attachments?.map((a: any) => `${a.name} (${a.id})`),
      }));
    },
  },
  {
    name: "send_message",
    description: "Schreibt eine Nachricht in einen Kanal (Markdown erlaubt, max. 4000 Zeichen).",
    input_schema: { type: "object", properties: { channel_id: str("Kanal-ID"), content: str("Text") }, required: ["channel_id", "content"] },
    run: async (ctx, i) => {
      await requireChannelPerm(ctx.userId, i.channel_id, P.SEND_MESSAGES);
      const m = await createMessage({ channelId: i.channel_id, authorId: ctx.actorId, content: String(i.content).slice(0, 4000) });
      return { id: m.id };
    },
  },
  {
    name: "search_messages",
    description: "Durchsucht alle sichtbaren Nachrichten eines Servers nach Text.",
    input_schema: { type: "object", properties: { query: str("Suchbegriff"), guild_id: str("Server-ID (optional)") }, required: ["query"] },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      const chans = await sql`SELECT id, name FROM channels WHERE guild_id = ${g}`;
      const ok: string[] = [];
      for (const c of chans) { try { await requireChannelPerm(ctx.userId, c.id, P.VIEW_CHANNEL); ok.push(c.id); } catch { /* */ } }
      if (!ok.length) return [];
      const rows = await sql`SELECT m.id, m.channel_id, m.content, m.created_at, u.display_name FROM messages m JOIN users u ON u.id = m.author_id
        WHERE channel_id IN ${sql(ok)} AND (tsv @@ plainto_tsquery('simple', ${i.query}) OR content ILIKE ${"%" + i.query + "%"}) ORDER BY m.id DESC LIMIT 30`;
      return rows;
    },
  },
  {
    name: "list_tables",
    description: "Listet die Datenbank-Tabellen (CRM, Aufgaben, Bestellungen …) eines Servers mit ihren Feldern.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => (await data.listTables(ctx.userId, gid(ctx, i))).map((t: any) => ({ id: t.id, name: t.name, fields: t.fields, rows: t.row_count })),
  },
  {
    name: "query_table",
    description: "Liest Zeilen einer Tabelle. Optional `filter` (exakte Feldwerte, z. B. {\"status\":\"Offen\"}) und `search` (Volltext).",
    input_schema: { type: "object", properties: { table_id: str("Tabellen-ID"), filter: { type: "object", description: "Feld-ID → Wert" }, search: str("Freitext") }, required: ["table_id"] },
    run: async (ctx, i) => {
      const r = await data.queryRows(ctx.userId, i.table_id, { where: i.filter, search: i.search, limit: 500 });
      return { fields: r.table.fields, rows: r.rows.map((x: any) => ({ id: x.id, ...x.data })) };
    },
  },
  {
    name: "create_table",
    description: "Legt eine neue Tabelle an. Feldtypen: text, number, date, select, multiselect, checkbox, person, url.",
    input_schema: {
      type: "object",
      properties: {
        name: str("Name"), guild_id: str("Server-ID (optional)"), create_channel: { type: "boolean", description: "auch als Datenbank-Kanal anzeigen" },
        fields: { type: "array", items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, type: { type: "string" }, options: { type: "array", items: { type: "string" } } }, required: ["id", "name", "type"] } },
      },
      required: ["name", "fields"],
    },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      let channelId: string | undefined;
      if (i.create_channel) {
        await requireGuildPerm(ctx.userId, g, P.MANAGE_CHANNELS);
        channelId = id();
        await sql`INSERT INTO channels (id, guild_id, type, name, position) VALUES (${channelId}, ${g}, 'database', ${String(i.name).toLowerCase().replace(/\s+/g, "-")}, 99)`;
        emitToGuild(g, "guild:update", { guildId: g });
      }
      return data.createTable(ctx.userId, g, i.name, i.fields.map((f: any) => data.fieldSchema.parse(f)), channelId);
    },
  },
  {
    name: "add_row",
    description: "Fügt eine Zeile in eine Tabelle ein. `data` = Feld-ID (oder Feldname) → Wert.",
    input_schema: { type: "object", properties: { table_id: str("Tabellen-ID"), data: { type: "object" } }, required: ["table_id", "data"] },
    run: async (ctx, i) => data.createRow(ctx.userId, i.table_id, i.data),
  },
  {
    name: "update_row",
    description: "Ändert Felder einer bestehenden Zeile.",
    input_schema: { type: "object", properties: { row_id: str("Zeilen-ID"), data: { type: "object" } }, required: ["row_id", "data"] },
    run: async (ctx, i) => data.updateRow(ctx.userId, i.row_id, i.data, ctx.actorId),
  },
  {
    name: "delete_row",
    description: "Löscht eine Zeile. Im Workspace-Chat braucht das eine Freigabe durch einen Menschen.",
    input_schema: { type: "object", properties: { row_id: str("Zeilen-ID") }, required: ["row_id"] },
    needsApproval: true,
    run: async (ctx, i) => data.deleteRow(ctx.userId, i.row_id, ctx.actorId),
  },
  {
    name: "list_files",
    description: "Listet Dateien und Unterordner im Datenträger eines Servers.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)"), folder: str("Ordnerpfad, Standard /") } },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await guildPerms(ctx.userId, g);
      const folder = i.folder ?? "/";
      const files = await sql`SELECT DISTINCT ON (name) id, name, size::text, mime, version, created_at FROM files WHERE guild_id = ${g} AND folder = ${folder} AND complete ORDER BY name, version DESC`;
      const prefix = folder === "/" ? "/" : folder + "/";
      const sub = await sql`SELECT DISTINCT folder FROM files WHERE guild_id = ${g} AND folder LIKE ${prefix + "%"} AND folder <> ${folder}`;
      return { folder, subfolders: sub.map((s) => s.folder), files };
    },
  },
  {
    name: "read_file",
    description: "Liest den Textinhalt einer Datei (max. 200 KB; für Text, Code, CSV, JSON, Markdown).",
    input_schema: { type: "object", properties: { file_id: str("Datei-ID") }, required: ["file_id"] },
    run: async (ctx, i) => {
      const [f] = await sql`SELECT * FROM files WHERE id = ${i.file_id} AND complete`;
      if (!f || !(await canReadFile(ctx.userId, f))) throw notFound("Datei nicht gefunden");
      return { name: f.name, size: Number(f.size), content: await storage.readText(f.storage_key, 200 * 1024) };
    },
  },
  {
    name: "write_file",
    description: "Speichert eine Textdatei im Datenträger (gleicher Name = neue Version).",
    input_schema: { type: "object", properties: { name: str("Dateiname"), content: str("Inhalt"), folder: str("Ordner, Standard /"), guild_id: str("Server-ID (optional)") }, required: ["name", "content"] },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      await requireGuildPerm(ctx.userId, g, P.ATTACH_FILES);
      const folder = i.folder ?? "/";
      const [prev] = await sql`SELECT max(version) AS v FROM files WHERE guild_id = ${g} AND folder = ${folder} AND name = ${i.name}`;
      const fid = id(), key = fid + "-" + token(8);
      const buf = Buffer.from(String(i.content), "utf8");
      await storage.writeWhole(key, buf);
      const mime = i.name.endsWith(".md") ? "text/markdown" : i.name.endsWith(".json") ? "application/json" : i.name.endsWith(".csv") ? "text/csv" : "text/plain";
      await sql`INSERT INTO files (id, guild_id, folder, name, size, received, mime, storage_key, uploader_id, version, complete)
        VALUES (${fid}, ${g}, ${folder}, ${i.name}, ${buf.length}, ${buf.length}, ${mime}, ${key}, ${ctx.actorId}, ${Number(prev?.v ?? 0) + 1}, true)`;
      emitToGuild(g, "files:update", { guildId: g });
      return { id: fid, version: Number(prev?.v ?? 0) + 1 };
    },
  },
  {
    name: "delete_file",
    description: "Löscht eine Datei (alle Versionen). Braucht im Workspace-Chat eine Freigabe.",
    input_schema: { type: "object", properties: { file_id: str("Datei-ID") }, required: ["file_id"] },
    needsApproval: true,
    run: async (ctx, i) => {
      const [f] = await sql`SELECT * FROM files WHERE id = ${i.file_id}`;
      if (!f?.guild_id) throw notFound();
      await requireGuildPerm(ctx.userId, f.guild_id, P.MANAGE_DATA);
      const del = await sql`DELETE FROM files WHERE guild_id = ${f.guild_id} AND folder = ${f.folder} AND name = ${f.name} RETURNING storage_key`;
      for (const r of del) await storage.remove(r.storage_key);
      emitToGuild(f.guild_id, "files:update", { guildId: f.guild_id });
      return { deleted: del.length };
    },
  },
  {
    name: "list_docs",
    description: "Listet die Seiten eines Wiki-/Docs-Kanals.",
    input_schema: { type: "object", properties: { channel_id: str("Docs-Kanal-ID") }, required: ["channel_id"] },
    run: async (ctx, i) => data.listDocs(ctx.userId, i.channel_id),
  },
  {
    name: "read_doc",
    description: "Liest eine Wiki-Seite (Markdown).",
    input_schema: { type: "object", properties: { doc_id: str("Seiten-ID") }, required: ["doc_id"] },
    run: async (ctx, i) => { const d = await data.getDoc(ctx.userId, i.doc_id); return { id: d.id, title: d.title, content: d.content, updated_at: d.updated_at }; },
  },
  {
    name: "write_doc",
    description: "Erstellt eine Wiki-Seite oder überschreibt eine bestehende (mit doc_id).",
    input_schema: { type: "object", properties: { channel_id: str("Docs-Kanal-ID"), doc_id: str("bestehende Seite (optional)"), title: str("Titel"), content: str("Markdown") }, required: ["channel_id", "title", "content"] },
    run: async (ctx, i) => i.doc_id
      ? data.updateDoc(ctx.userId, i.doc_id, { title: i.title, content: i.content }, ctx.actorId)
      : data.createDoc(ctx.userId, i.channel_id, i.title, i.content, ctx.actorId),
  },
];

// Werkzeuge der Business-Module anhängen (lazy, um Import-Zyklen zu vermeiden: Module importieren tools.ts nur als Typ)
import { MODULES } from "../modules/index.js";
for (const m of MODULES) tools.push(...m.tools);
// Chat-Werkzeuge (erweiterte Suche, Umfragen, geplantes Senden, Erinnerungen)
import { chatTools } from "./chatTools.js";
tools.push(...chatTools);

export const toolByName = new Map(tools.map((t) => [t.name, t]));

/** Prüft Pflichtfelder und Typen grob gegen das input_schema, bevor ein Werkzeug läuft. */
export function checkToolInput(tool: ToolDef, input: any): string | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "Argumente müssen ein Objekt sein";
  const schema: any = tool.input_schema;
  const missing = (schema.required ?? []).filter((k: string) => input[k] === undefined || input[k] === null || input[k] === "");
  if (missing.length) return `Pflichtfeld(er) fehlen: ${missing.join(", ")}. Erlaubt: ${Object.keys(schema.properties ?? {}).join(", ")}`;
  for (const [k, v] of Object.entries(input)) {
    const t = schema.properties?.[k]?.type;
    if (!t || v === null) continue;
    const ok = t === "string" ? typeof v === "string" : t === "number" || t === "integer" ? typeof v === "number" : t === "boolean" ? typeof v === "boolean" : t === "array" ? Array.isArray(v) : t === "object" ? typeof v === "object" : true;
    if (!ok) return `Feld "${k}" muss vom Typ ${t} sein`;
  }
  return null;
}
