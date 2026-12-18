/**
 * Schema-getriebene Planung für Export/Import: Welche Tabellen gehören zu einem Server (Gilde), in welcher
 * Reihenfolge werden sie eingefügt, welche Spalten sind geheim. Alles wird zur Laufzeit aus dem Postgres-Katalog
 * gelesen – neue Migrationen anderer Module werden automatisch berücksichtigt (Tabellen mit guild_id oder einem
 * Fremdschlüssel auf eine Server-Tabelle). Reine Funktionen sind ohne Datenbank testbar.
 */
import { sql } from "../../lib/db.js";

export interface ColInfo { name: string; udt: string; notNull: boolean; hasDefault: boolean; generated: boolean; serial: boolean }
export interface FkInfo { cols: string[]; refTable: string; refCols: string[] }
export interface TableInfo { name: string; cols: ColInfo[]; pk: string[]; fks: FkInfo[] }
export type Schema = Map<string, TableInfo>;

export const quoteIdent = (s: string) => `"${s.replace(/"/g, '""')}"`;

/** Rohe Katalogdaten laden. */
export async function loadSchema(db: { unsafe: (q: string) => PromiseLike<any[]> } = sql as any): Promise<Schema> {
  const cols = await db.unsafe(`
    SELECT c.relname AS tbl, a.attname AS col, t.typname AS udt, a.attnotnull AS not_null, a.atthasdef AS has_def,
           (a.attgenerated <> '') AS generated, (a.attidentity <> '' OR coalesce(pg_get_expr(d.adbin, d.adrelid), '') LIKE 'nextval(%') AS serial
      FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
      JOIN pg_type t ON t.oid = a.atttypid LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
     WHERE n.nspname = 'public' AND c.relkind = 'r' AND a.attnum > 0 AND NOT a.attisdropped ORDER BY c.relname, a.attnum`);
  const cons = await db.unsafe(`
    SELECT cl.relname AS tbl, c.contype AS kind, rf.relname AS ref,
           (SELECT array_agg(a.attname ORDER BY k.ord) FROM unnest(c.conkey) WITH ORDINALITY k(attnum, ord) JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum) AS cols,
           (SELECT array_agg(a.attname ORDER BY k.ord) FROM unnest(c.confkey) WITH ORDINALITY k(attnum, ord) JOIN pg_attribute a ON a.attrelid = c.confrelid AND a.attnum = k.attnum) AS refcols
      FROM pg_constraint c JOIN pg_class cl ON cl.oid = c.conrelid LEFT JOIN pg_class rf ON rf.oid = c.confrelid
     WHERE c.connamespace = 'public'::regnamespace AND c.contype IN ('p', 'f') ORDER BY cl.relname, c.conname`);
  return buildSchema(cols as any, cons as any);
}

export function buildSchema(cols: { tbl: string; col: string; udt: string; not_null: boolean; has_def: boolean; generated: boolean; serial: boolean }[],
  cons: { tbl: string; kind: string; ref: string | null; cols: string[]; refcols: string[] | null }[]): Schema {
  const s: Schema = new Map();
  for (const c of cols) {
    let t = s.get(c.tbl); if (!t) s.set(c.tbl, t = { name: c.tbl, cols: [], pk: [], fks: [] });
    t.cols.push({ name: c.col, udt: c.udt, notNull: c.not_null, hasDefault: c.has_def, generated: c.generated, serial: c.serial });
  }
  for (const k of cons) {
    const t = s.get(k.tbl); if (!t) continue;
    if (k.kind === "p") t.pk = k.cols;
    else if (k.kind === "f" && k.ref && k.refcols) t.fks.push({ cols: k.cols, refTable: k.ref, refCols: k.refcols });
  }
  return s;
}

// ---------------------------------------------------------------- Richtlinie
/** Tabellen, die nie in einen Server-Export gehören (persönlich, flüchtig, Zugangsdaten, Betriebszustand). */
export const EXCLUDED_TABLES = new Set([
  "_migrations", "users", "sessions", "api_tokens", "totp_recovery_codes", "push_subscriptions", "notifications", "notification_prefs", "notify_prefs",
  "read_states", "message_bookmarks", "relationships", "claude_abo_accounts", "claude_abo_sessions", "link_previews", "scheduled_messages",
  "invites", "file_shares", "calendar_feeds", "calendar_reminders_sent", "db_api_keys", "connectors", "integration_connections", "integration_oauth_states",
  "integration_apps", "integration_hook_events", "integration_log", "flow_events", "social_deliveries", "social_publish_log", "task_reminders", "dm_participants",
]);
export const isExcludedTable = (t: string) => EXCLUDED_TABLES.has(t) || t.startsWith("backup_");

/** Tabellen, in die Datenbank-Trigger beim Einfügen Zeilen schreiben (Ereignis-Warteschlangen/Statistik). Beim Import werden die so entstandenen Zeilen (created = now()) wieder entfernt. */
export const TRIGGER_NOISE: { table: string; col: string }[] = [{ table: "flow_events", col: "created_at" }, { table: "member_events", col: "at" }];

/** Tabellen mit Zugangsdaten, die beim Import neu verbunden werden müssen (Hinweis im Manifest/UI). */
export const RECONNECT_TABLES: Record<string, string> = {
  connectors: "Konnektoren (Claude-Werkzeuge)", integration_connections: "Integrationen (Anmeldungen)", integration_apps: "Integrations-Apps (Client-Zugangsdaten)",
  file_shares: "Freigabe-Links für Dateien", calendar_feeds: "Kalender-Abos (iCal-Links)", db_api_keys: "API-Schlüssel der Datenbanken", invites: "Einladungslinks",
};

/** Spalten, die nach Name als geheim gelten und nie exportiert werden. */
const SECRET_NAME = /(^|_)(secrets?|tokens?|passwords?|passwd|hash|hashes|totp|enc|cipher|apikey|api_key|credentials?)(_|$)/i;
/** Zählspalten wie input_tokens sind keine Geheimnisse. */
const NOT_SECRET = /^(input|output|cache_read|cache_write|total|max)_tokens$|^tokens_(used|in|out)$/i;
export const isSecretCol = (name: string) => SECRET_NAME.test(name) && !NOT_SECRET.test(name);
/** Schlüssel in JSON-Werten, die entfernt werden (nur Tabellen, die nicht im Rohmodus gestreamt werden). */
export const SECRET_KEY = /secret|token|password|passwd|api[-_]?key|credential|authorization|private[-_]?key|client[-_]?secret/i;
/** Große Tabellen: Zeilen werden unverändert aus Postgres durchgereicht (kein JSON-Parse). */
export const RAW_TABLES = new Set(["messages", "message_edits", "reactions", "poll_votes", "db_rows", "db_history", "doc_versions", "audit_log", "member_events", "voice_sessions", "task_activity", "crm_activities", "agent_runs"]);
/** Zusätzliche Filter pro Tabelle (SQL, Alias t). */
export const TABLE_FILTER: Record<string, string> = { files: "t.complete" };

/** Beim Import gesetzte Werte (Nebenwirkungen verhindern: nichts startet von selbst). */
export const IMPORT_OVERRIDES: Record<string, Record<string, unknown>> = {
  guilds: { vanity: null, splash_url: null },
  automations: { enabled: false }, claude_schedules: { enabled: false }, db_hooks: { active: false }, integration_hooks: { enabled: false },
  social_posts: { auto_publish: false, auto_publish_by: null, auto_publish_at: null },
  task_work: { claude_running: false },
  code_channels: { cloned_at: null, last_sync_at: null, last_sync_error: null, last_push_at: null, last_push_sha: null },
};

/** Zusätzlich: In Tabellen mit solchen Namen werden enabled/active beim Import ausgeschaltet (Automationen, Zeitpläne, Hooks, wiederkehrende Rechnungen …). */
export const AUTO_OFF_TABLE = /automation|schedule|hook|recurring|trigger|cron|webhook/i;
export function importOverrides(info: TableInfo): Record<string, unknown> {
  const o: Record<string, unknown> = { ...(IMPORT_OVERRIDES[info.name] ?? {}) };
  if (AUTO_OFF_TABLE.test(info.name)) for (const c of info.cols) if ((c.name === "enabled" || c.name === "active") && c.udt === "bool") o[c.name] = false;
  return o;
}

/** Spalten mit Nutzer-IDs ohne Fremdschlüssel (Namensmuster) – damit auch diese Nutzer mitexportiert werden. */
export const USER_COL = /^(user_id|author_id|owner_id|assignee_id|actor_id|creator_id|uploader_id|created_by|updated_by|.+_by|by_user|attendees|decided_by|requested_by)$/;

// ---------------------------------------------------------------- Planung
export interface ColPlan { name: string; udt: string; exported: boolean; secret: boolean }
export interface TablePlan {
  name: string; info: TableInfo; scope: string; /** SQL-Bedingung mit Alias t und Parameter $1 = Server-ID */
  exportCols: string[]; redacted: string[]; bigCols: string[]; raw: boolean; pkOrder: string;
  /** Spalten, die auf Nutzer zeigen (FK auf users oder Namensmuster) */
  userCols: { name: string; array: boolean }[];
}
export interface Plan { tables: Map<string, TablePlan>; unscoped: string[]; excluded: string[] }

/** Welche Tabellen gehören zum Server, und mit welcher Bedingung? */
export function planScope(schema: Schema): Plan {
  const scopeOf = new Map<string, string>(); // Tabelle → SQL-Bedingung (Alias t)
  scopeOf.set("guilds", "t.id = $1");
  const hasGuildCol = (t: TableInfo) => t.cols.some((c) => c.name === "guild_id" && c.udt === "text");
  for (const t of schema.values()) if (!isExcludedTable(t.name) && t.name !== "guilds" && hasGuildCol(t)) scopeOf.set(t.name, "t.guild_id = $1");
  // Fixpunkt: Tabellen, die per Fremdschlüssel an eine Server-Tabelle hängen
  for (let changed = true; changed;) {
    changed = false;
    for (const t of schema.values()) {
      if (scopeOf.has(t.name) || isExcludedTable(t.name)) continue;
      const fk = t.fks.find((f) => f.refTable !== t.name && scopeOf.has(f.refTable) && f.refTable !== "guilds");
      if (!fk) continue;
      const cols = fk.cols.map((c) => `t.${quoteIdent(c)}`).join(", "), ref = fk.refCols.map(quoteIdent).join(", ");
      const inner = scopeOf.get(fk.refTable)!.replace(/\bt\./g, "p.");
      scopeOf.set(t.name, `(${cols}) IN (SELECT ${ref} FROM ${quoteIdent(fk.refTable)} p WHERE ${inner})`);
      changed = true;
    }
  }
  const tables = new Map<string, TablePlan>(); const unscoped: string[] = []; const excluded: string[] = [];
  for (const t of [...schema.values()].sort((a, b) => a.name.localeCompare(b.name))) {
    if (isExcludedTable(t.name)) { excluded.push(t.name); continue; }
    const scope = scopeOf.get(t.name);
    if (!scope) { unscoped.push(t.name); continue; }
    const exportCols: string[] = []; const redacted: string[] = []; const bigCols: string[] = [];
    for (const c of t.cols) {
      if (c.generated) continue;
      if (isSecretCol(c.name)) { redacted.push(c.name); continue; }
      exportCols.push(c.name);
      if (c.udt === "int8" || c.udt === "numeric") bigCols.push(c.name);
    }
    const fkUsers = new Set(t.fks.filter((f) => f.refTable === "users").flatMap((f) => f.cols));
    const userCols = t.cols.filter((c) => !c.generated && !isSecretCol(c.name) && (c.udt === "text" || c.udt === "_text") && (fkUsers.has(c.name) || USER_COL.test(c.name)))
      .map((c) => ({ name: c.name, array: c.udt === "_text" }));
    const pkOrder = t.pk.length ? t.pk.map((c) => `t.${quoteIdent(c)}`).join(", ") : "t.ctid";
    tables.set(t.name, { name: t.name, info: t, scope, exportCols, redacted, bigCols, raw: RAW_TABLES.has(t.name), pkOrder, userCols });
  }
  return { tables, unscoped, excluded };
}

/** SELECT, der pro Zeile ein JSON-Objekt (als Text) liefert; int8/numeric als Text, Geheimnisse und generierte Spalten fehlen. */
export function exportSelect(tp: TablePlan, extraWhere = ""): string {
  const drop = [...tp.redacted, ...tp.info.cols.filter((c) => c.generated).map((c) => c.name)];
  let expr = "to_jsonb(t)";
  if (drop.length) expr = `(${expr} - ARRAY[${drop.map((c) => `'${c.replace(/'/g, "''")}'`).join(", ")}]::text[])`;
  if (tp.bigCols.length) expr = `(${expr} || jsonb_build_object(${tp.bigCols.map((c) => `'${c.replace(/'/g, "''")}', t.${quoteIdent(c)}::text`).join(", ")}))`;
  const filter = TABLE_FILTER[tp.name]; const where = [tp.scope, filter, extraWhere].filter(Boolean).join(" AND ");
  return `SELECT ${expr}::text AS j FROM ${quoteIdent(tp.name)} t WHERE ${where} ORDER BY ${tp.pkOrder}`;
}

/** SELECT der Nutzer-IDs, die in den Server-Tabellen vorkommen. */
export function usersSelect(plan: Plan): string {
  const parts: string[] = [];
  for (const tp of plan.tables.values()) {
    if (tp.name === "guilds") continue;
    for (const c of tp.userCols) {
      const col = `t.${quoteIdent(c.name)}`;
      parts.push(`SELECT ${c.array ? `unnest(${col})` : col} AS id FROM ${quoteIdent(tp.name)} t WHERE ${tp.scope}`);
    }
  }
  parts.push("SELECT owner_id AS id FROM guilds t WHERE t.id = $1");
  return `SELECT u.id, u.username, u.display_name, u.avatar_url, u.banner_url, u.accent_color, u.bio, u.is_bot, u.pronouns, u.created_at
    FROM users u WHERE u.id <> 'claude' AND u.id IN (${parts.join(" UNION ")}) ORDER BY u.id`;
}

// ---------------------------------------------------------------- Reihenfolge
export interface InsertOrder { order: string[]; /** pro Tabelle: Fremdschlüssel-Spalten, die erst nachträglich gesetzt werden (Zyklen/Selbstbezug) */ deferred: Map<string, Set<string>>; problems: string[] }

/** Topologische Reihenfolge nach Fremdschlüsseln; zyklische Kanten werden aufgeschoben (Spalte erst NULL, danach UPDATE). */
export function insertOrder(schema: Schema, names: Iterable<string>): InsertOrder {
  const set = new Set(names); const order: string[] = []; const state = new Map<string, 1 | 2>();
  const deferred = new Map<string, Set<string>>(); const problems: string[] = [];
  const defer = (t: TableInfo, cols: string[]) => {
    let d = deferred.get(t.name); if (!d) deferred.set(t.name, d = new Set());
    for (const c of cols) { d.add(c); const ci = t.cols.find((x) => x.name === c); if (ci?.notNull) problems.push(`Zyklische Abhängigkeit mit Pflichtspalte ${t.name}.${c}`); }
  };
  const visit = (n: string) => {
    state.set(n, 1);
    const t = schema.get(n)!;
    for (const fk of t.fks) {
      if (!set.has(fk.refTable)) continue;
      if (fk.refTable === n) { defer(t, fk.cols); continue; }
      const s = state.get(fk.refTable);
      if (s === 1) { defer(t, fk.cols); continue; }
      if (!s) visit(fk.refTable);
    }
    state.set(n, 2); order.push(n);
  };
  for (const n of [...set].sort()) if (!state.has(n)) visit(n);
  return { order, deferred, problems };
}
