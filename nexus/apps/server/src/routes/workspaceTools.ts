/** Claude-Werkzeuge für Workspace Plus (Datenbank, Wiki, Dateien). Laufen mit den Rechten des Nutzers; Massen-/Löschaktionen brauchen Freigabe. */
import type { ToolDef } from "../lib/tools.js";
import { sql } from "../lib/db.js";
import { config } from "../lib/config.js";
import { bad, notFound, requireChannelPerm, requireGuildPerm } from "../lib/access.js";
import { P } from "../lib/perms.js";
import * as data from "../lib/dataService.js";
import { summarize, toStr } from "./workspaceFormula.js";
import { listRowsEnriched, bulkRows, importRows } from "./workspaceDb.js";
import { searchWorkspace, backlinksOf, restoreDocVersion, addDocComment } from "./workspaceDocs.js";
import { createShare, restoreFile, storageOverview, listTrash, createFolder } from "./workspaceFiles.js";

const str = (description: string) => ({ type: "string", description });
const gid = (ctx: { guildId?: string }, i: any) => { const g = i.guild_id ?? ctx.guildId; if (!g) throw bad("guild_id fehlt"); return g as string; };

export const workspaceTools: ToolDef[] = [
  {
    name: "table_summary",
    description: "Fasst eine Tabelle zusammen: Summe/Durchschnitt/Minimum/Maximum/Anzahl je Zahlenfeld, optional gruppiert nach einem Feld (z. B. Status). Berücksichtigt Formel- und Rollup-Felder.",
    input_schema: { type: "object", properties: { table_id: str("Tabellen-ID"), group_by: str("Feld-ID zum Gruppieren (optional)"), aggregations: { type: "object", description: "Feld-ID → count | sum | avg | min | max | countValues | percentChecked (optional, Standard: Summe aller Zahlenfelder)" } }, required: ["table_id"] },
    run: async (ctx, i) => {
      const { table, rows } = await listRowsEnriched(ctx.userId, i.table_id);
      return summarize(rows as any, table.fields, { groupBy: i.group_by, aggs: i.aggregations });
    },
  },
  {
    name: "query_table_computed",
    description: "Liest Zeilen einer Tabelle inklusive berechneter Werte (Formeln, Rollups) und der Titel verknüpfter Einträge. Optional `search` (Volltext).",
    input_schema: { type: "object", properties: { table_id: str("Tabellen-ID"), search: str("Freitext (optional)"), limit: { type: "number", description: "max. Zeilen, Standard 200" } }, required: ["table_id"] },
    run: async (ctx, i) => {
      const { table, rows } = await listRowsEnriched(ctx.userId, i.table_id, { search: i.search, limit: Math.min(Number(i.limit) || 200, 1000) });
      return { fields: table.fields, rows: rows.map((r: any) => ({ id: r.id, ...r.data, ...Object.fromEntries(Object.entries(r.computed ?? {}).map(([k, v]) => [k, typeof v === "object" && v && !Array.isArray(v) ? `#FEHLER: ${(v as any).error}` : v])), ...Object.fromEntries(Object.entries(r.links ?? {}).map(([k, v]) => [k, (v as any[]).map((x) => x.title)])) })) };
    },
  },
  {
    name: "add_table_field",
    description: "Fügt einer Tabelle ein Feld hinzu. Typen: text, number, date, select, multiselect, checkbox, person, url, relation (relation_table), formula (formula, z. B. {Preis} * {Menge}), rollup (rollup_relation, rollup_field, rollup_fn: count|sum|avg|min|max|list …). Ändert das Schema – braucht Freigabe.",
    needsApproval: true,
    input_schema: { type: "object", properties: { table_id: str("Tabellen-ID"), name: str("Feldname"), type: str("Feldtyp"), options: { type: "array", items: { type: "string" } }, formula: str("Formel (nur formula)"), relation_table: str("Ziel-Tabellen-ID (nur relation)"), rollup_relation: str("ID des Verknüpfungsfelds (nur rollup)"), rollup_field: str("Feld-ID in der verknüpften Tabelle (nur rollup)"), rollup_fn: str("Rollup-Funktion") }, required: ["table_id", "name", "type"] },
    run: async (ctx, i) => {
      const t = await data.tableAccess(ctx.userId, i.table_id, true);
      const fid = String(i.name).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30) || "feld";
      let nid = fid; for (let n = 2; t.fields.some((f: any) => f.id === nid); n++) nid = `${fid}_${n}`;
      const field = data.fieldSchema.parse({ id: nid, name: i.name, type: i.type, options: i.options, formula: i.formula, relationTable: i.relation_table, rollupRelation: i.rollup_relation, rollupField: i.rollup_field, rollupFn: i.rollup_fn });
      await data.updateTable(ctx.userId, t.id, { fields: [...t.fields, field] });
      return { ok: true, field };
    },
  },
  {
    name: "import_rows",
    description: "Legt viele Zeilen auf einmal an (max. 5000). `rows` = Liste von Objekten (Feld-ID oder Feldname → Wert) oder `csv` (Text mit Kopfzeile, Spalten werden per Name zugeordnet). Braucht Freigabe.",
    needsApproval: true,
    input_schema: { type: "object", properties: { table_id: str("Tabellen-ID"), rows: { type: "array", items: { type: "object" } }, csv: str("CSV-Text (alternativ zu rows)") }, required: ["table_id"] },
    run: async (ctx, i) => importRows(ctx.userId, i.table_id, { rows: i.rows, csv: i.csv, hasHeader: true }),
  },
  {
    name: "bulk_update_rows",
    description: "Ändert in vielen Zeilen dieselben Felder (`set`) oder löscht sie (`delete: true`). Braucht Freigabe.",
    needsApproval: true,
    input_schema: { type: "object", properties: { table_id: str("Tabellen-ID"), row_ids: { type: "array", items: { type: "string" } }, set: { type: "object", description: "Feld-ID → neuer Wert" }, delete: { type: "boolean" } }, required: ["table_id", "row_ids"] },
    run: async (ctx, i) => bulkRows(ctx.userId, i.table_id, { ids: i.row_ids, set: i.set, delete: i.delete }),
  },
  {
    name: "search_workspace",
    description: "Volltextsuche über Wiki-Seiten, Dateien (Namen und Inhalt von Textdateien) und Tabelleneinträge eines Servers.",
    input_schema: { type: "object", properties: { query: str("Suchbegriff (mind. 2 Zeichen)"), guild_id: str("Server-ID (optional)") }, required: ["query"] },
    run: async (ctx, i) => searchWorkspace(ctx.userId, gid(ctx, i), String(i.query).trim()),
  },
  {
    name: "doc_versions",
    description: "Listet die gespeicherten Versionen einer Wiki-Seite (neueste zuerst).",
    input_schema: { type: "object", properties: { doc_id: str("Seiten-ID") }, required: ["doc_id"] },
    run: async (ctx, i) => {
      const d = await data.getDoc(ctx.userId, i.doc_id);
      return sql`SELECT v.id::text AS version_id, v.title, v.label, v.at, u.display_name AS by_name FROM doc_versions v LEFT JOIN users u ON u.id = v.by_user WHERE v.doc_id = ${d.id} ORDER BY v.id DESC LIMIT 50`;
    },
  },
  {
    name: "restore_doc_version",
    description: "Stellt eine frühere Version einer Wiki-Seite wieder her (der aktuelle Stand bleibt als Version erhalten). Braucht Freigabe.",
    needsApproval: true,
    input_schema: { type: "object", properties: { doc_id: str("Seiten-ID"), version_id: str("Versions-ID aus doc_versions") }, required: ["doc_id", "version_id"] },
    run: async (ctx, i) => restoreDocVersion(ctx.userId, i.doc_id, String(i.version_id)),
  },
  {
    name: "doc_backlinks",
    description: "Zeigt, welche Wiki-Seiten per [[Seitentitel]] auf diese Seite verweisen.",
    input_schema: { type: "object", properties: { doc_id: str("Seiten-ID") }, required: ["doc_id"] },
    run: async (ctx, i) => backlinksOf(await data.getDoc(ctx.userId, i.doc_id)),
  },
  {
    name: "add_doc_comment",
    description: "Schreibt einen Kommentar unter eine Wiki-Seite.",
    input_schema: { type: "object", properties: { doc_id: str("Seiten-ID"), body: str("Kommentartext") }, required: ["doc_id", "body"] },
    run: async (ctx, i) => addDocComment(ctx.userId, i.doc_id, { body: i.body }),
  },
  {
    name: "create_file_share",
    description: "Erstellt einen öffentlichen Freigabelink für eine Datei (optional Passwort, Ablauf in Tagen, Download-Limit). Jeder mit dem Link kann die Datei laden – braucht Freigabe.",
    needsApproval: true,
    input_schema: { type: "object", properties: { file_id: str("Datei-ID"), password: str("Passwort (mind. 4 Zeichen, optional)"), expires_in_days: { type: "number" }, max_downloads: { type: "number" } }, required: ["file_id"] },
    run: async (ctx, i) => {
      const r = await createShare(ctx.userId, i.file_id, {
        password: i.password || undefined, maxDownloads: i.max_downloads ? Math.round(Number(i.max_downloads)) : undefined,
        expiresAt: i.expires_in_days ? new Date(Date.now() + Number(i.expires_in_days) * 86400_000).toISOString() : undefined, note: "",
      });
      return { ...r, url: config.publicUrl.replace(/\/$/, "") + r.path };
    },
  },
  {
    name: "list_trash",
    description: "Listet gelöschte Dateien im Papierkorb eines Servers (30 Tage wiederherstellbar).",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => listTrash(ctx.userId, gid(ctx, i)),
  },
  {
    name: "restore_file",
    description: "Stellt eine Datei aus dem Papierkorb wieder her (ID aus list_trash).",
    input_schema: { type: "object", properties: { file_id: str("Datei-ID") }, required: ["file_id"] },
    run: async (ctx, i) => restoreFile(ctx.userId, i.file_id),
  },
  {
    name: "storage_overview",
    description: "Speicher-Übersicht eines Servers: Belegung nach Dateityp, Papierkorb, alte Versionen und die größten Dateien.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => storageOverview(ctx.userId, gid(ctx, i)),
  },
  {
    name: "create_folder",
    description: "Legt einen (leeren) Ordner im Datenträger an, z. B. /Verträge/2026.",
    input_schema: { type: "object", properties: { path: str("Ordnerpfad"), guild_id: str("Server-ID (optional)") }, required: ["path"] },
    run: async (ctx, i) => createFolder(ctx.userId, gid(ctx, i), { path: i.path }),
  },
];

void notFound; void requireChannelPerm; void requireGuildPerm; void P; void toStr;
