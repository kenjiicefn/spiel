/** Workspace Plus – Datenbank: berechnete Zeilen, Ansichten, Formulare (intern + öffentlich), Massenbearbeitung, Import/Export, Webhooks, API-Schlüssel. */
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { sql } from "../lib/db.js";
import { id, token, sha256 } from "../lib/ids.js";
import { encrypt } from "../lib/crypto.js";
import { requireUser } from "../lib/auth.js";
import { bad, forbid, notFound, HttpError } from "../lib/access.js";
import { emitToGuild } from "../lib/realtime.js";
import * as data from "../lib/dataService.js";
import { computeRow, summarize, validateFields, fieldValue, toStr, ROLLUP_FNS, type FField, type LinkedRows, type Computed } from "./workspaceFormula.js";
import { parseCsv, toCsv, guessMapping, normalizeImportValue } from "./workspaceCsv.js";
import { checkWebhookUrl, deliver, fireRowEvent } from "./workspaceHooks.js";
import { esc, pageShell, sendHtml } from "./workspacePublic.js";

const asArr = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : v ? [String(v)] : []);
const MAX_ROWS = 5000;

// ------------------------------------------------------------------ Zeilen mit berechneten Werten
export async function enrichRows(uid: string, table: any, rows: any[]) {
  const fields: FField[] = table.fields;
  const hasCalc = fields.some((f) => f.type === "formula" || f.type === "rollup");
  const rels = fields.filter((f) => f.type === "relation" && f.relationTable);
  if (!hasCalc && !rels.length) return rows;
  const maps: Record<string, Map<string, { id: string; title: string; data: Record<string, unknown>; fields: FField[] }>> = {};
  const tcache = new Map<string, any | null>();
  for (const rf of rels) {
    const ids = new Set<string>();
    for (const r of rows) for (const x of asArr(r.data[rf.id])) ids.add(x);
    const m = (maps[rf.id] = new Map());
    if (!ids.size || !rf.relationTable) continue;
    if (!tcache.has(rf.relationTable)) {
      try { tcache.set(rf.relationTable, await data.tableAccess(uid, rf.relationTable, false)); } catch { tcache.set(rf.relationTable, null); }
    }
    const tt = tcache.get(rf.relationTable);
    if (!tt) continue;
    const rr = await sql`SELECT id, data FROM db_rows WHERE table_id = ${tt.id} AND id IN ${sql([...ids].slice(0, MAX_ROWS))}`;
    const tf: FField[] = tt.fields;
    const first = tf[0];
    for (const r of rr) {
      let title = "";
      if (first) {
        if (first.type === "formula") { const c = computeRow(tf, r.data, {})[first.id]; title = typeof c === "object" && c && !Array.isArray(c) ? "" : toStr(c as any); }
        else title = toStr(fieldValue(first, r.data[first.id]));
      }
      m.set(r.id, { id: r.id, title: title || "Ohne Titel", data: r.data, fields: tf });
    }
  }
  return rows.map((r) => {
    const links: Record<string, { id: string; title: string }[]> = {};
    const linked: LinkedRows = {};
    for (const rf of rels) {
      const items = asArr(r.data[rf.id]).map((x) => maps[rf.id]?.get(x)).filter(Boolean) as any[];
      linked[rf.id] = items;
      links[rf.id] = items.map((x) => ({ id: x.id, title: x.title }));
    }
    return { ...r, links, computed: hasCalc ? computeRow(fields, r.data, linked) : undefined };
  });
}

export async function listRowsEnriched(uid: string, tid: string, opts: { where?: Record<string, unknown>; search?: string; limit?: number } = {}) {
  const r = await data.queryRows(uid, tid, { ...opts, limit: opts.limit ?? MAX_ROWS });
  return { table: r.table, rows: await enrichRows(uid, r.table, r.rows) };
}

/** Anzeigetext eines Wertes (Export, Zusammenfassungen). */
function cellText(f: FField, r: any, people: Map<string, string>): { text: string; isNumber: boolean } {
  if (f.type === "formula" || f.type === "rollup") {
    const c: Computed | undefined = r.computed?.[f.id];
    if (c && typeof c === "object" && !Array.isArray(c)) return { text: "#FEHLER", isNumber: false };
    return { text: toStr((c ?? null) as any), isNumber: typeof c === "number" };
  }
  const v = r.data[f.id];
  if (v == null || v === "") return { text: "", isNumber: false };
  switch (f.type) {
    case "checkbox": return { text: v ? "Ja" : "Nein", isNumber: false };
    case "multiselect": return { text: asArr(v).join("; "), isNumber: false };
    case "relation": return { text: (r.links?.[f.id] ?? []).map((x: any) => x.title).join("; "), isNumber: false };
    case "person": return { text: people.get(String(v)) ?? String(v), isNumber: false };
    case "number": return { text: String(v).replace(".", ","), isNumber: true };
    default: return { text: String(v), isNumber: false };
  }
}
async function peopleOf(guildId: string) {
  const ms = await sql`SELECT u.id, coalesce(m.nick, u.display_name) AS name FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${guildId}`;
  return new Map<string, string>(ms.map((m: any) => [m.id, m.name]));
}

// ------------------------------------------------------------------ Hilfen
const filterSchema = z.object({ id: z.number().or(z.string()).optional(), field: z.string().max(60), op: z.string().max(20), value: z.string().max(500).optional() });
const viewConfig = z.object({
  view: z.enum(["table", "kanban", "calendar", "gallery", "form"]).optional(),
  filters: z.array(filterSchema).max(30).optional(),
  sort: z.object({ field: z.string().max(60), dir: z.enum(["asc", "desc"]) }).nullable().optional(),
  groupBy: z.string().max(60).nullable().optional(),
  hidden: z.array(z.string().max(60)).max(100).optional(),
  aggs: z.record(z.string().max(60), z.string().max(20)).optional(),
  kanbanField: z.string().max(60).nullable().optional(),
});

const FORM_TYPES = new Set(["text", "number", "date", "select", "multiselect", "checkbox", "url"]);

async function apiKeyAuth(req: FastifyRequest, needWrite: boolean) {
  const m = /^Bearer\s+(nxk_[A-Za-z0-9_-]{20,})$/.exec(String(req.headers.authorization ?? ""));
  if (!m) throw new HttpError(401, "API-Schlüssel fehlt (Authorization: Bearer nxk_…)");
  const [k] = await sql`SELECT k.*, t.fields, t.guild_id, t.name AS table_name FROM db_api_keys k JOIN db_tables t ON t.id = k.table_id WHERE k.key_hash = ${sha256(m[1])}`;
  if (!k) throw new HttpError(401, "API-Schlüssel ungültig");
  if (needWrite && !k.can_write) throw forbid("Dieser Schlüssel darf nur lesen");
  void sql`UPDATE db_api_keys SET last_used_at = now() WHERE id = ${k.id}`.catch(() => {});
  return k;
}

const tableRef = (t: any) => ({ id: t.id, name: t.name ?? t.table_name, guild_id: t.guild_id });

export async function bulkRows(uid: string, tid: string, input: unknown) {
  const t = await data.tableAccess(uid, tid, true);
    const b = z.object({ ids: z.array(z.string().max(40)).min(1).max(1000), set: z.record(z.string(), z.any()).optional(), delete: z.boolean().optional() }).parse(input);
    if (!b.set && !b.delete) throw bad("Nichts zu tun: set oder delete angeben");
    const rows = await sql`SELECT id, data FROM db_rows WHERE table_id = ${tid} AND id IN ${sql(b.ids)}`;
    if (!rows.length) return { updated: 0 };
    const idsOk = rows.map((r) => r.id as string);
    if (b.delete) {
      await sql`DELETE FROM db_rows WHERE table_id = ${tid} AND id IN ${sql(idsOk)}`;
      for (const r of rows) await sql`INSERT INTO db_history (table_id, row_id, actor_id, action, data) VALUES (${tid}, ${r.id}, ${uid}, 'delete', ${sql.json(r.data)})`;
      if (rows.length <= 50) for (const r of rows) fireRowEvent(t, r.id, "delete", r.data);
    } else {
      const d = data.coerce(t.fields, b.set!);
      if (!Object.keys(d).length) throw bad("Keine gültigen Felder");
      await sql`UPDATE db_rows SET data = data || ${sql.json(d as any)}, updated_at = now() WHERE table_id = ${tid} AND id IN ${sql(idsOk)}`;
      for (const r of rows) await sql`INSERT INTO db_history (table_id, row_id, actor_id, action, data) VALUES (${tid}, ${r.id}, ${uid}, 'update', ${sql.json(d as any)})`;
      if (rows.length <= 50) for (const r of rows) fireRowEvent(t, r.id, "update", { ...r.data, ...d });
    }
    emitToGuild(t.guild_id, "table:update", { tableId: tid });
    return { updated: rows.length };
}

export async function importRows(uid: string, tid: string, input: unknown) {
  const t = await data.tableAccess(uid, tid, true);
    const fields = t.fields as FField[];
    const b = z.object({
      rows: z.array(z.record(z.string(), z.any())).max(MAX_ROWS).optional(),
      csv: z.string().max(15 * 1024 * 1024).optional(), mapping: z.array(z.string().nullable()).optional(), hasHeader: z.boolean().default(true),
    }).parse(input);
    let list: Record<string, unknown>[] = b.rows ?? [];
    if (b.csv != null) {
      const table = parseCsv(b.csv);
      if (!table.length) throw bad("Die CSV-Datei ist leer");
      const header = b.hasHeader ? table[0] : [];
      const body = b.hasHeader ? table.slice(1) : table;
      const mapping = b.mapping ?? guessMapping(header, fields as any);
      if (body.length > MAX_ROWS) throw bad(`Maximal ${MAX_ROWS} Zeilen pro Import`);
      list = body.map((cells) => {
        const o: Record<string, unknown> = {};
        mapping.forEach((fid, i) => { const f = fields.find((x) => x.id === fid); if (f && cells[i] !== undefined) o[f.id] = normalizeImportValue(f.type, cells[i]); });
        return o;
      });
    }
    if (!list.length) throw bad("Keine Zeilen zum Importieren");
    const errors: { row: number; error: string }[] = [];
    const recs: { id: string; table_id: string; data: any; created_by: string }[] = [];
    list.forEach((raw, i) => {
      try {
        const d = data.coerce(fields as any, raw);
        if (!Object.values(d).some((v) => v !== null && v !== "" && v !== false)) { errors.push({ row: i + 1, error: "Leere Zeile übersprungen" }); return; }
        recs.push({ id: id(), table_id: tid, data: sql.json(d as any), created_by: uid });
      } catch (e: any) { errors.push({ row: i + 1, error: e.message }); }
    });
    for (let i = 0; i < recs.length; i += 500) {
      const chunk = recs.slice(i, i + 500);
      await sql`INSERT INTO db_rows ${sql(chunk, "id", "table_id", "data", "created_by")}`;
      await sql`INSERT INTO db_history ${sql(chunk.map((c) => ({ table_id: tid, row_id: c.id, actor_id: uid, action: "create", data: c.data })), "table_id", "row_id", "actor_id", "action", "data")}`;
    }
    emitToGuild(t.guild_id, "table:update", { tableId: tid });
    return { created: recs.length, skipped: errors.length, errors: errors.slice(0, 50) };
}

export default async function workspaceDb(app: FastifyInstance) {
  app.addContentTypeParser("application/x-www-form-urlencoded", { parseAs: "string", bodyLimit: 128 * 1024 }, (_req, body, done) => {
    const out: Record<string, string[]> = {};
    for (const [k, v] of new URLSearchParams(body as string)) (out[k] ??= []).push(v);
    done(null, out);
  });
  data.rowHooks.push((e) => fireRowEvent(e.table, e.rowId, e.action, e.data));

  // ---------------------------------------------------------- Relationen
  app.get("/api/tables/:tid/relation-options", async (req) => {
    const uid = await requireUser(req);
    const t = await data.tableAccess(uid, (req.params as any).tid, false);
    const q = z.object({ field: z.string(), q: z.string().max(100).optional() }).parse(req.query);
    const rf = (t.fields as FField[]).find((f) => f.id === q.field && f.type === "relation");
    if (!rf?.relationTable) throw bad("Kein Verknüpfungsfeld");
    const { table, rows } = await listRowsEnriched(uid, rf.relationTable, { limit: 500 });
    const first = (table.fields as FField[])[0];
    const out = rows.map((r: any) => {
      const c = first?.type === "formula" ? r.computed?.[first.id] : r.data[first?.id];
      return { id: r.id, title: toStr((typeof c === "object" && c && !Array.isArray(c) ? "" : c) as any) || "Ohne Titel" };
    }).filter((o: any) => !q.q || o.title.toLowerCase().includes(q.q.toLowerCase()));
    return { table: { id: table.id, name: table.name }, options: out.slice(0, 200) };
  });

  // ---------------------------------------------------------- Ansichten
  app.get("/api/tables/:tid/views", async (req) => {
    const uid = await requireUser(req); const { tid } = req.params as any;
    await data.tableAccess(uid, tid, false);
    return sql`SELECT id, name, config, position FROM db_views WHERE table_id = ${tid} ORDER BY position, created_at`;
  });
  app.post("/api/tables/:tid/views", async (req) => {
    const uid = await requireUser(req); const { tid } = req.params as any;
    const t = await data.tableAccess(uid, tid, true);
    const b = z.object({ name: z.string().trim().min(1).max(60), config: viewConfig }).parse(req.body);
    const [c] = await sql`SELECT count(*)::int AS n FROM db_views WHERE table_id = ${tid}`;
    if (c.n >= 30) throw bad("Maximal 30 Ansichten pro Tabelle");
    const vid = id();
    await sql`INSERT INTO db_views (id, table_id, name, config, position, created_by) VALUES (${vid}, ${tid}, ${b.name}, ${sql.json(b.config as any)}, ${c.n}, ${uid})`;
    emitToGuild(t.guild_id, "table:update", { tableId: tid });
    return { id: vid };
  });
  app.patch("/api/views/:vid", async (req) => {
    const uid = await requireUser(req);
    const [v] = await sql`SELECT * FROM db_views WHERE id = ${(req.params as any).vid}`;
    if (!v) throw notFound();
    const t = await data.tableAccess(uid, v.table_id, true);
    const b = z.object({ name: z.string().trim().min(1).max(60).optional(), config: viewConfig.optional() }).parse(req.body);
    await sql`UPDATE db_views SET name = ${b.name ?? v.name}, config = ${sql.json((b.config ?? v.config) as any)} WHERE id = ${v.id}`;
    emitToGuild(t.guild_id, "table:update", { tableId: t.id });
    return { ok: true };
  });
  app.delete("/api/views/:vid", async (req) => {
    const uid = await requireUser(req);
    const [v] = await sql`SELECT * FROM db_views WHERE id = ${(req.params as any).vid}`;
    if (!v) throw notFound();
    const t = await data.tableAccess(uid, v.table_id, true);
    await sql`DELETE FROM db_views WHERE id = ${v.id}`;
    emitToGuild(t.guild_id, "table:update", { tableId: t.id });
    return { ok: true };
  });

  // ---------------------------------------------------------- Formular (Einstellungen)
  const formShape = (f: any, t: any, manage: boolean) => {
    const fields = (t.fields as FField[]).filter((x) => FORM_TYPES.has(x.type));
    const ids: string[] = f?.field_ids?.length ? f.field_ids : fields.map((x) => x.id);
    return {
      enabled: !!f?.enabled, title: f?.title || t.name, description: f?.description ?? "", fieldIds: ids.filter((i) => fields.some((x) => x.id === i)),
      requiredIds: (f?.required_ids ?? []) as string[], submitLabel: f?.submit_label ?? "Absenden", successText: f?.success_text ?? "Danke, wir haben deine Antwort erhalten.",
      submissions: f?.submissions ?? 0, available: fields.map((x) => x.id),
      ...(manage ? { token: f?.token ?? null, path: f?.enabled && f?.token ? `/api/public/forms/${f.token}` : null } : {}),
    };
  };
  app.get("/api/tables/:tid/form", async (req) => {
    const uid = await requireUser(req); const { tid } = req.params as any;
    const t = await data.tableAccess(uid, tid, false);
    let manage = true;
    try { await data.tableAccess(uid, tid, true); } catch { manage = false; }
    const [f] = await sql`SELECT * FROM db_forms WHERE table_id = ${tid}`;
    return formShape(f, t, manage);
  });
  app.put("/api/tables/:tid/form", async (req) => {
    const uid = await requireUser(req); const { tid } = req.params as any;
    const t = await data.tableAccess(uid, tid, true);
    const b = z.object({
      enabled: z.boolean().optional(), title: z.string().max(120).optional(), description: z.string().max(1000).optional(),
      fieldIds: z.array(z.string().max(60)).max(100).optional(), requiredIds: z.array(z.string().max(60)).max(100).optional(),
      submitLabel: z.string().trim().min(1).max(40).optional(), successText: z.string().max(500).optional(), rotate: z.boolean().optional(),
    }).parse(req.body);
    const [prev] = await sql`SELECT * FROM db_forms WHERE table_id = ${tid}`;
    const fields = (t.fields as FField[]).filter((x) => FORM_TYPES.has(x.type));
    const ids = (b.fieldIds ?? prev?.field_ids ?? fields.map((x) => x.id)).filter((i: string) => fields.some((x) => x.id === i));
    const req_ = (b.requiredIds ?? prev?.required_ids ?? []).filter((i: string) => ids.includes(i));
    const enabled = b.enabled ?? prev?.enabled ?? false;
    const tok = b.rotate || !prev?.token ? token(18) : prev.token;
    await sql`INSERT INTO db_forms (table_id, enabled, token, title, description, field_ids, required_ids, submit_label, success_text, updated_at)
      VALUES (${tid}, ${enabled}, ${tok}, ${b.title ?? prev?.title ?? ""}, ${b.description ?? prev?.description ?? ""}, ${sql.json(ids)}, ${sql.json(req_)},
        ${b.submitLabel ?? prev?.submit_label ?? "Absenden"}, ${b.successText ?? prev?.success_text ?? "Danke, wir haben deine Antwort erhalten."}, now())
      ON CONFLICT (table_id) DO UPDATE SET enabled = EXCLUDED.enabled, token = EXCLUDED.token, title = EXCLUDED.title, description = EXCLUDED.description,
        field_ids = EXCLUDED.field_ids, required_ids = EXCLUDED.required_ids, submit_label = EXCLUDED.submit_label, success_text = EXCLUDED.success_text, updated_at = now()`;
    const [f] = await sql`SELECT * FROM db_forms WHERE table_id = ${tid}`;
    return formShape(f, t, true);
  });

  // ---------------------------------------------------------- Öffentliches Formular
  const loadPublicForm = async (tok: string) => {
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(tok)) return null;
    const [f] = await sql`SELECT f.*, t.fields, t.name AS table_name, t.guild_id, t.id AS tid FROM db_forms f JOIN db_tables t ON t.id = f.table_id WHERE f.token = ${tok} AND f.enabled`;
    return f ?? null;
  };
  const renderForm = (f: any, opts: { error?: string; values?: Record<string, string[]> } = {}) => {
    const fields = (f.fields as FField[]).filter((x) => (f.field_ids as string[]).includes(x.id));
    const ordered = (f.field_ids as string[]).map((i) => fields.find((x) => x.id === i)).filter(Boolean) as FField[];
    const v = (id: string) => opts.values?.["f_" + id]?.[0] ?? "";
    const inputs = ordered.map((fl) => {
      const req = (f.required_ids as string[]).includes(fl.id);
      const name = "f_" + fl.id, lab = `<label for="${esc(name)}">${esc(fl.name)}${req ? ' <span class="req">*</span>' : ""}</label>`;
      switch (fl.type) {
        case "number": return `${lab}<input type="number" step="any" id="${esc(name)}" name="${esc(name)}" value="${esc(v(fl.id))}" ${req ? "required" : ""}>`;
        case "date": return `${lab}<input type="date" id="${esc(name)}" name="${esc(name)}" value="${esc(v(fl.id))}" ${req ? "required" : ""}>`;
        case "url": return `${lab}<input type="url" id="${esc(name)}" name="${esc(name)}" placeholder="https://" value="${esc(v(fl.id))}" ${req ? "required" : ""}>`;
        case "select": return `${lab}<select id="${esc(name)}" name="${esc(name)}" ${req ? "required" : ""}><option value="">Bitte wählen …</option>${(fl.options ?? []).map((o) => `<option${v(fl.id) === o ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
        case "multiselect": return `<label>${esc(fl.name)}${req ? ' <span class="req">*</span>' : ""}</label>${(fl.options ?? []).map((o) => `<label class="check"><input type="checkbox" name="${esc(name)}" value="${esc(o)}"${opts.values?.[name]?.includes(o) ? " checked" : ""}>${esc(o)}</label>`).join("")}`;
        case "checkbox": return `<label class="check" style="margin-top:16px"><input type="checkbox" name="${esc(name)}" value="1"${opts.values?.[name] ? " checked" : ""}>${esc(fl.name)}${req ? ' <span class="req">*</span>' : ""}</label>`;
        default: return `${lab}<textarea id="${esc(name)}" name="${esc(name)}" rows="${fl === ordered[0] ? 1 : 3}" maxlength="2000" ${req ? "required" : ""}>${esc(v(fl.id))}</textarea>`;
      }
    }).join("");
    return pageShell(f.title || f.table_name, `<h1>${esc(f.title || f.table_name)}</h1>${f.description ? `<p class="lead">${esc(f.description)}</p>` : '<p class="lead"></p>'}
      ${opts.error ? `<div class="err" role="alert">${esc(opts.error)}</div>` : ""}
      <form method="post" autocomplete="off">${inputs}<div class="hp" aria-hidden="true"><label>Bitte leer lassen<input type="text" name="website_url" tabindex="-1" autocomplete="off"></div>
      <button type="submit">${esc(f.submit_label)}</button></form><div class="foot">Bereitgestellt mit Nexus</div>`);
  };
  app.get("/api/public/forms/:token", { config: { rateLimit: { max: 60, timeWindow: "1 minute" } } }, async (req, reply) => {
    const f = await loadPublicForm((req.params as any).token);
    if (!f) return sendHtml(reply, 404, pageShell("Nicht gefunden", `<h1>Formular nicht gefunden</h1><p class="lead">Der Link ist ungültig oder das Formular wurde deaktiviert.</p>`));
    return sendHtml(reply, 200, renderForm(f));
  });
  app.post("/api/public/forms/:token", { config: { rateLimit: { max: 8, timeWindow: "1 minute" } }, bodyLimit: 128 * 1024 }, async (req, reply) => {
    const f = await loadPublicForm((req.params as any).token);
    if (!f) return sendHtml(reply, 404, pageShell("Nicht gefunden", `<h1>Formular nicht gefunden</h1><p class="lead">Der Link ist ungültig oder das Formular wurde deaktiviert.</p>`));
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, string[]>;
    const done = () => sendHtml(reply, 200, pageShell(f.title || "Danke", `<h1 class="ok">Gesendet</h1><p class="lead">${esc(f.success_text)}</p><div class="foot">Bereitgestellt mit Nexus</div>`));
    if (body.website_url?.[0]) return done(); // Honeypot: Bots bekommen eine Scheinbestätigung
    const today = new Date().toISOString().slice(0, 10);
    const cnt = f.day && String(f.day).slice(0, 10) === today ? f.day_count : 0;
    if (cnt >= 300) return sendHtml(reply, 429, renderForm(f, { error: "Heute sind zu viele Antworten eingegangen. Bitte versuch es morgen erneut.", values: body }));
    const fields = f.fields as FField[];
    const input: Record<string, unknown> = {};
    const fail = (m: string) => sendHtml(reply, 400, renderForm(f, { error: m, values: body }));
    for (const fid of f.field_ids as string[]) {
      const fl = fields.find((x) => x.id === fid); if (!fl || !FORM_TYPES.has(fl.type)) continue;
      const raw = body["f_" + fid] ?? [];
      const first = (raw[0] ?? "").trim();
      const required = (f.required_ids as string[]).includes(fid);
      if (fl.type === "checkbox") { input[fid] = raw.length > 0; if (required && !raw.length) return fail(`„${fl.name}“ muss bestätigt werden.`); continue; }
      if (fl.type === "multiselect") {
        const vals = raw.filter((x) => (fl.options ?? []).includes(x));
        if (required && !vals.length) return fail(`Bitte wähle bei „${fl.name}“ mindestens einen Wert.`);
        if (vals.length) input[fid] = vals; continue;
      }
      if (!first) { if (required) return fail(`„${fl.name}“ ist ein Pflichtfeld.`); continue; }
      if (first.length > 2000) return fail(`„${fl.name}“ ist zu lang.`);
      if (fl.type === "select" && !(fl.options ?? []).includes(first)) return fail(`Ungültige Auswahl bei „${fl.name}“.`);
      if (fl.type === "number" && !Number.isFinite(Number(first))) return fail(`„${fl.name}“ muss eine Zahl sein.`);
      if (fl.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(first)) return fail(`„${fl.name}“ muss ein Datum sein.`);
      if (fl.type === "url" && !/^https?:\/\/\S+$/i.test(first)) return fail(`„${fl.name}“ muss ein Link mit http(s):// sein.`);
      input[fid] = first;
    }
    if (!Object.keys(input).length) return fail("Bitte fülle das Formular aus.");
    const d = data.coerce(fields as any, input);
    const rid = id();
    await sql`INSERT INTO db_rows (id, table_id, data, created_by) VALUES (${rid}, ${f.tid}, ${sql.json(d as any)}, ${null})`;
    await sql`INSERT INTO db_history (table_id, row_id, actor_id, action, data) VALUES (${f.tid}, ${rid}, ${null}, 'create', ${sql.json({ ...d, "(Quelle)": "Formular" } as any)})`;
    await sql`UPDATE db_forms SET submissions = submissions + 1, day = ${today}, day_count = ${cnt + 1} WHERE table_id = ${f.tid}`;
    emitToGuild(f.guild_id, "table:update", { tableId: f.tid });
    fireRowEvent({ id: f.tid, name: f.table_name }, rid, "create", d);
    return done();
  });

  // ---------------------------------------------------------- Massenbearbeitung
  app.post("/api/tables/:tid/rows/bulk", async (req) => bulkRows(await requireUser(req), (req.params as any).tid, req.body));

  // ---------------------------------------------------------- Import / Export
  app.post("/api/tables/:tid/import", { bodyLimit: 20 * 1024 * 1024 }, async (req) => importRows(await requireUser(req), (req.params as any).tid, req.body));

  app.get("/api/tables/:tid/export", async (req, reply) => {
    const uid = await requireUser(req); const { tid } = req.params as any;
    const q = z.object({ ids: z.string().optional() }).parse(req.query);
    const { table, rows } = await listRowsEnriched(uid, tid);
    const people = await peopleOf(table.guild_id);
    const sel = q.ids ? new Set(q.ids.split(",")) : null;
    const fields = table.fields as FField[];
    const csv = toCsv(fields.map((f) => f.name), rows.filter((r: any) => !sel || sel.has(r.id)).map((r: any) => fields.map((f) => cellText(f, r, people))));
    reply.header("Content-Type", "text/csv; charset=utf-8").header("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent((table.name || "tabelle").replace(/[^\p{L}\p{N} _-]/gu, "") || "tabelle")}.csv`);
    return csv;
  });

  app.get("/api/tables/:tid/summary", async (req) => {
    const uid = await requireUser(req); const { tid } = req.params as any;
    const q = z.object({ groupBy: z.string().optional(), aggs: z.string().optional() }).parse(req.query);
    const { table, rows } = await listRowsEnriched(uid, tid);
    return summarize(rows as any, table.fields, { groupBy: q.groupBy, aggs: q.aggs ? (JSON.parse(q.aggs) as any) : undefined });
  });

  // ---------------------------------------------------------- Webhooks (ausgehend)
  const hookOut = (h: any) => ({ id: h.id, url: h.url, events: h.events, active: h.active, lastStatus: h.last_status, lastAt: h.last_at, failCount: h.fail_count, createdAt: h.created_at });
  app.get("/api/tables/:tid/hooks", async (req) => {
    const uid = await requireUser(req); const { tid } = req.params as any;
    await data.tableAccess(uid, tid, true);
    return (await sql`SELECT * FROM db_hooks WHERE table_id = ${tid} ORDER BY created_at`).map(hookOut);
  });
  app.post("/api/tables/:tid/hooks", async (req) => {
    const uid = await requireUser(req); const { tid } = req.params as any;
    await data.tableAccess(uid, tid, true);
    const b = z.object({ url: z.string().url().max(500), events: z.array(z.enum(["create", "update", "delete"])).min(1).default(["create", "update", "delete"]) }).parse(req.body);
    try { checkWebhookUrl(b.url); } catch (e: any) { throw bad(`URL nicht erlaubt: ${e.message}`); }
    const [c] = await sql`SELECT count(*)::int AS n FROM db_hooks WHERE table_id = ${tid}`;
    if (c.n >= 10) throw bad("Maximal 10 Webhooks pro Tabelle");
    const secret = "whsec_" + token(24), hid = id();
    await sql`INSERT INTO db_hooks (id, table_id, url, secret, events, created_by) VALUES (${hid}, ${tid}, ${b.url}, ${encrypt(secret)}, ${sql.json(b.events)}, ${uid})`;
    return { id: hid, secret }; // Geheimnis nur jetzt einmalig sichtbar
  });
  app.patch("/api/hooks/:hid", async (req) => {
    const uid = await requireUser(req);
    const [h] = await sql`SELECT * FROM db_hooks WHERE id = ${(req.params as any).hid}`; if (!h) throw notFound();
    await data.tableAccess(uid, h.table_id, true);
    const b = z.object({ active: z.boolean().optional(), events: z.array(z.enum(["create", "update", "delete"])).min(1).optional() }).parse(req.body);
    await sql`UPDATE db_hooks SET active = ${b.active ?? h.active}, events = ${sql.json((b.events ?? h.events) as any)}, fail_count = ${b.active ? 0 : h.fail_count} WHERE id = ${h.id}`;
    return { ok: true };
  });
  app.delete("/api/hooks/:hid", async (req) => {
    const uid = await requireUser(req);
    const [h] = await sql`SELECT * FROM db_hooks WHERE id = ${(req.params as any).hid}`; if (!h) throw notFound();
    await data.tableAccess(uid, h.table_id, true);
    await sql`DELETE FROM db_hooks WHERE id = ${h.id}`;
    return { ok: true };
  });
  app.post("/api/hooks/:hid/test", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (req) => {
    const uid = await requireUser(req);
    const [h] = await sql`SELECT * FROM db_hooks WHERE id = ${(req.params as any).hid}`; if (!h) throw notFound();
    const t = await data.tableAccess(uid, h.table_id, true);
    return deliver(h, { event: "ping", at: new Date().toISOString(), table: { id: t.id, name: t.name } });
  });

  // ---------------------------------------------------------- API-Schlüssel + öffentliche API v1
  app.get("/api/tables/:tid/api-keys", async (req) => {
    const uid = await requireUser(req); const { tid } = req.params as any;
    await data.tableAccess(uid, tid, true);
    return (await sql`SELECT id, name, key_prefix, can_write, last_used_at, created_at FROM db_api_keys WHERE table_id = ${tid} ORDER BY created_at`).map((k) => ({ id: k.id, name: k.name, prefix: k.key_prefix, canWrite: k.can_write, lastUsedAt: k.last_used_at, createdAt: k.created_at }));
  });
  app.post("/api/tables/:tid/api-keys", async (req) => {
    const uid = await requireUser(req); const { tid } = req.params as any;
    await data.tableAccess(uid, tid, true);
    const b = z.object({ name: z.string().trim().min(1).max(60), canWrite: z.boolean().default(false) }).parse(req.body);
    const [c] = await sql`SELECT count(*)::int AS n FROM db_api_keys WHERE table_id = ${tid}`;
    if (c.n >= 10) throw bad("Maximal 10 Schlüssel pro Tabelle");
    const key = "nxk_" + token(30), kid = id();
    await sql`INSERT INTO db_api_keys (id, table_id, name, key_hash, key_prefix, can_write, created_by) VALUES (${kid}, ${tid}, ${b.name}, ${sha256(key)}, ${key.slice(0, 10)}, ${b.canWrite}, ${uid})`;
    return { id: kid, key }; // Klartext nur jetzt einmalig sichtbar
  });
  app.delete("/api/api-keys/:kid", async (req) => {
    const uid = await requireUser(req);
    const [k] = await sql`SELECT * FROM db_api_keys WHERE id = ${(req.params as any).kid}`; if (!k) throw notFound();
    await data.tableAccess(uid, k.table_id, true);
    await sql`DELETE FROM db_api_keys WHERE id = ${k.id}`;
    return { ok: true };
  });

  const rl = { config: { rateLimit: { max: 120, timeWindow: "1 minute" } } };
  const v1Row = (r: any) => ({ id: r.id, data: r.data, computed: r.computed ?? undefined, created_at: r.created_at, updated_at: r.updated_at });
  app.get("/api/v1/table", rl, async (req) => { const k = await apiKeyAuth(req, false); return { id: k.table_id, name: k.table_name, fields: k.fields }; });
  app.get("/api/v1/rows", rl, async (req) => {
    const k = await apiKeyAuth(req, false);
    const q = z.object({ limit: z.coerce.number().int().min(1).max(1000).default(100), offset: z.coerce.number().int().min(0).default(0) }).parse(req.query);
    const t = { id: k.table_id, fields: k.fields, name: k.table_name, guild_id: k.guild_id };
    const rows = await sql`SELECT * FROM db_rows WHERE table_id = ${k.table_id} ORDER BY created_at, id LIMIT ${q.limit} OFFSET ${q.offset}`;
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM db_rows WHERE table_id = ${k.table_id}`;
    return { total: n, rows: (await enrichRows(k.created_by ?? "", t, rows).catch(() => rows)).map(v1Row) };
  });
  app.post("/api/v1/rows", rl, async (req) => {
    const k = await apiKeyAuth(req, true);
    const d = data.coerce(k.fields, z.record(z.string(), z.any()).parse(req.body));
    const rid = id();
    await sql`INSERT INTO db_rows (id, table_id, data, created_by) VALUES (${rid}, ${k.table_id}, ${sql.json(d as any)}, ${null})`;
    await sql`INSERT INTO db_history (table_id, row_id, actor_id, action, data) VALUES (${k.table_id}, ${rid}, ${null}, 'create', ${sql.json({ ...d, "(Quelle)": "API" } as any)})`;
    emitToGuild(k.guild_id, "table:update", { tableId: k.table_id });
    fireRowEvent(tableRef(k), rid, "create", d);
    return { id: rid, data: d };
  });
  app.patch("/api/v1/rows/:rid", rl, async (req) => {
    const k = await apiKeyAuth(req, true);
    const [r] = await sql`SELECT * FROM db_rows WHERE id = ${(req.params as any).rid} AND table_id = ${k.table_id}`; if (!r) throw notFound("Zeile nicht gefunden");
    const d = data.coerce(k.fields, z.record(z.string(), z.any()).parse(req.body));
    await sql`UPDATE db_rows SET data = data || ${sql.json(d as any)}, updated_at = now() WHERE id = ${r.id}`;
    await sql`INSERT INTO db_history (table_id, row_id, actor_id, action, data) VALUES (${k.table_id}, ${r.id}, ${null}, 'update', ${sql.json({ ...d, "(Quelle)": "API" } as any)})`;
    emitToGuild(k.guild_id, "table:update", { tableId: k.table_id });
    fireRowEvent(tableRef(k), r.id, "update", { ...r.data, ...d });
    return { id: r.id, data: { ...r.data, ...d } };
  });

  void validateFields; void ROLLUP_FNS;
}
