/** Workspace Plus: Einstiegspunkt. Wird aus routes/data.ts registriert (Datenbank, Wiki, Dateien) und hängt die Claude-Werkzeuge ein. */
import type { FastifyInstance } from "fastify";
import { tools, toolByName } from "../lib/tools.js";
import workspaceDb, { listRowsEnriched } from "./workspaceDb.js";
import workspaceDocs from "./workspaceDocs.js";
import workspaceFiles from "./workspaceFiles.js";
import { workspaceTools } from "./workspaceTools.js";

export default async function workspace(app: FastifyInstance) {
  app.addContentTypeParser("application/x-www-form-urlencoded", { parseAs: "string", bodyLimit: 128 * 1024 }, (_req, body, done) => {
    const out: Record<string, string[]> = {};
    for (const [k, v] of new URLSearchParams(body as string)) (out[k] ??= []).push(v);
    done(null, out);
  });
  await app.register(workspaceDb);
  await app.register(workspaceDocs);
  await app.register(workspaceFiles);
  for (const t of workspaceTools) if (!toolByName.has(t.name)) { tools.push(t); toolByName.set(t.name, t); }
  // query_table liefert jetzt auch berechnete Werte (Formeln/Rollups) mit
  const qt = toolByName.get("query_table");
  if (qt && !(qt as any).__plus) {
    (qt as any).__plus = true;
    qt.run = async (ctx, i) => {
      const r = await listRowsEnriched(ctx.userId, i.table_id, { where: i.filter, search: i.search, limit: 500 });
      return { fields: r.table.fields, rows: r.rows.map((x: any) => ({ id: x.id, ...x.data, ...Object.fromEntries(Object.entries(x.computed ?? {}).map(([k, v]) => [k, typeof v === "object" && v && !Array.isArray(v) ? `#FEHLER: ${(v as any).error}` : v])) })) };
    };
  }
}
