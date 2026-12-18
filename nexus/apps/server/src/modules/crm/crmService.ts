/** CRM-Datenzugriff (Firmen, Kontakte, Deals, Aktivitäten). Rechte werden hier geprüft, damit Routen und Werkzeuge gleich sicher sind. */
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { bad, notFound } from "../../lib/access.js";
import { canRead, canWrite, contactName, likeQ, norm, normAll, notify, TZ } from "./util.js";
import { dealSummary, reorder, parseCsv, guessMapping, mapRow, toCsv, type ImportField } from "./calc.js";
import { DEFAULT_STAGES, forecastByMonth, normalizeStages, type StageDef } from "./plus.js";

const s = (max = 500) => z.string().trim().max(max);

// ------------------------------------------------------------------ Pipelines (Phasen mit Wahrscheinlichkeit; „gewonnen“/„verloren“ haben feste Schlüssel)
export interface Pipeline { id: string; guild_id: string; name: string; position: number; stages: StageDef[] }
/** Mindestens eine Pipeline sicherstellen (Standard „Vertrieb“); Deals ohne Pipeline werden ihr zugeordnet. */
export async function ensurePipelines(gid: string): Promise<Pipeline[]> {
  let rows = await sql`SELECT * FROM crm_pipelines WHERE guild_id = ${gid} ORDER BY position, created_at`;
  if (!rows.length) {
    await sql`INSERT INTO crm_pipelines (id, guild_id, name, position, stages) SELECT ${id()}, ${gid}, 'Vertrieb', 0, ${sql.json(DEFAULT_STAGES as any)}
      WHERE NOT EXISTS (SELECT 1 FROM crm_pipelines WHERE guild_id = ${gid})`;
    rows = await sql`SELECT * FROM crm_pipelines WHERE guild_id = ${gid} ORDER BY position, created_at`;
  }
  const def = rows[0];
  await sql`UPDATE crm_deals SET pipeline_id = ${def.id} WHERE guild_id = ${gid} AND pipeline_id IS NULL`;
  return rows.map((r) => ({ id: r.id, guild_id: r.guild_id, name: r.name, position: r.position, stages: r.stages as StageDef[] }));
}
export async function listPipelines(uid: string, gid: string) {
  await canRead(uid, gid);
  const pls = await ensurePipelines(gid);
  const counts = await sql`SELECT pipeline_id, count(*)::int AS n, coalesce(sum(value_cents),0)::bigint AS cents FROM crm_deals WHERE guild_id = ${gid} AND stage NOT IN ('gewonnen','verloren') GROUP BY pipeline_id`;
  return pls.map((p) => ({ ...p, open_count: counts.find((c) => c.pipeline_id === p.id)?.n ?? 0, open_cents: Number(counts.find((c) => c.pipeline_id === p.id)?.cents ?? 0) }));
}
const stageInput = z.array(z.object({ key: z.string().max(30).optional(), label: s(40), probability: z.number().int().min(0).max(100).optional() })).min(1).max(15);
export async function createPipeline(uid: string, gid: string, body: unknown) {
  await canWrite(uid, gid);
  const b = z.object({ name: s(60).min(1, "Name fehlt"), stages: stageInput.optional() }).parse(body);
  await ensurePipelines(gid);
  const stages = normalizeStages(b.stages ?? DEFAULT_STAGES.filter((x) => x.kind === "open"));
  const [{ p }] = await sql`SELECT coalesce(max(position), 0) + 1 AS p FROM crm_pipelines WHERE guild_id = ${gid}`;
  const pid = id();
  await sql`INSERT INTO crm_pipelines (id, guild_id, name, position, stages) VALUES (${pid}, ${gid}, ${b.name}, ${Number(p)}, ${sql.json(stages as any)})`;
  notify(gid, "crm");
  return (await listPipelines(uid, gid)).find((x) => x.id === pid)!;
}
export async function updatePipeline(uid: string, gid: string, pid: string, body: unknown) {
  await canWrite(uid, gid);
  const b = z.object({ name: s(60).min(1).optional(), stages: stageInput.optional() }).parse(body);
  const pls = await ensurePipelines(gid);
  const cur = pls.find((p) => p.id === pid);
  if (!cur) throw notFound("Pipeline nicht gefunden");
  const patch: Record<string, unknown> = {};
  if (b.name) patch.name = b.name;
  if (b.stages) {
    const stages = normalizeStages(b.stages);
    const keys = new Set(stages.map((x) => x.key));
    const used = await sql`SELECT stage, count(*)::int AS n FROM crm_deals WHERE pipeline_id = ${pid} GROUP BY stage`;
    const gone = used.filter((u) => !keys.has(u.stage) && u.n > 0);
    if (gone.length) throw bad(`Phase „${cur.stages.find((x) => x.key === gone[0].stage)?.label ?? gone[0].stage}“ enthält noch ${gone[0].n} Deal(s) – erst verschieben`);
    patch.stages = sql.json(stages as any);
  }
  if (Object.keys(patch).length) await sql`UPDATE crm_pipelines SET ${sql(patch)} WHERE id = ${pid}`;
  // Wahrscheinlichkeit der Phase neu setzen ist Absicht des Nutzers pro Deal – bestehende Deals behalten ihren Wert.
  notify(gid, "crm");
  return (await listPipelines(uid, gid)).find((x) => x.id === pid)!;
}
export async function deletePipeline(uid: string, gid: string, pid: string) {
  await canWrite(uid, gid);
  const pls = await ensurePipelines(gid);
  if (pls.length < 2) throw bad("Die letzte Pipeline kann nicht gelöscht werden");
  if (!pls.some((p) => p.id === pid)) throw notFound("Pipeline nicht gefunden");
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM crm_deals WHERE pipeline_id = ${pid}`;
  if (n > 0) throw bad(`Die Pipeline enthält noch ${n} Deal(s) – erst verschieben oder löschen`);
  await sql`DELETE FROM crm_pipelines WHERE id = ${pid}`;
  notify(gid, "crm");
  return { ok: true };
}
async function pipelineOf(gid: string, pid?: string | null) {
  const pls = await ensurePipelines(gid);
  const p = pid ? pls.find((x) => x.id === pid) : pls[0];
  if (!p) throw bad("Pipeline nicht gefunden");
  return p;
}
const stageDef = (p: Pipeline, key: string) => { const d = p.stages.find((x) => x.key === key); if (!d) throw bad(`Phase „${key}“ gibt es in der Pipeline „${p.name}“ nicht`); return d; };
const stageLabel = (p: Pipeline, key: string) => p.stages.find((x) => x.key === key)?.label ?? key;

/** Gewichtete Prognose offener Deals je Abschlussmonat (optional pro Pipeline). */
export async function forecast(uid: string, gid: string, o: { pipeline_id?: string; owner_id?: string } = {}) {
  await canRead(uid, gid);
  await ensurePipelines(gid);
  const deals = await sql`SELECT value_cents, probability, expected_close FROM crm_deals WHERE guild_id = ${gid} AND stage NOT IN ('gewonnen','verloren')
    ${o.pipeline_id ? sql`AND pipeline_id = ${o.pipeline_id}` : sql``} ${o.owner_id ? sql`AND owner_id = ${o.owner_id}` : sql``}`;
  const rows = forecastByMonth(deals.map((d) => ({ value_cents: Number(d.value_cents), probability: d.probability, expected_close: d.expected_close ? (d.expected_close instanceof Date ? d.expected_close.toISOString().slice(0, 10) : String(d.expected_close).slice(0, 10)) : null })));
  return { months: rows, total_cents: rows.reduce((a, r) => a + r.cents, 0), weighted_cents: rows.reduce((a, r) => a + r.weighted, 0), count: rows.reduce((a, r) => a + r.count, 0) };
}

const optDate = z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal(""), z.null()]).optional().transform((v) => (v ? v : null));
const tags = z.array(z.string().trim().min(1).max(40)).max(30).optional();
const optId = z.string().max(40).nullable().optional().transform((v) => v || null);

export const companyInput = z.object({
  name: s(200).min(1, "Name fehlt"), website: s().optional(), industry: s(120).optional(), email: s(200).optional(), phone: s(80).optional(),
  street: s(200).optional(), zip: s(20).optional(), city: s(120).optional(), country: s(80).optional(), vat_id: s(40).optional(),
  notes: s(10000).optional(), tags, owner_id: optId,
});
export const contactInput = z.object({
  first_name: s(120).optional(), last_name: s(120).optional(), email: s(200).optional(), phone: s(80).optional(), position: s(120).optional(),
  company_id: optId, street: s(200).optional(), zip: s(20).optional(), city: s(120).optional(), country: s(80).optional(),
  tags, source: s(120).optional(), birthday: optDate, notes: s(10000).optional(), owner_id: optId,
});
export const dealInput = z.object({
  title: s(200).min(1, "Titel fehlt"), company_id: optId, contact_id: optId, value_cents: z.number().int().min(0).max(1e13).optional(),
  currency: z.string().length(3).optional(), stage: z.string().max(30).optional(), pipeline_id: z.string().max(40).optional(), probability: z.number().int().min(0).max(100).optional(),
  expected_close: optDate, owner_id: optId, lost_reason: s(500).optional(), notes: s(10000).optional(),
});
export const ACTIVITY_TYPES = ["note", "call", "email", "meeting", "task"] as const;
export const activityInput = z.object({
  type: z.enum(ACTIVITY_TYPES).default("note"), body: s(10000).min(1, "Text fehlt"),
  contact_id: optId, company_id: optId, deal_id: optId, at: z.string().datetime({ offset: true }).optional(), done: z.boolean().optional(),
  due_at: z.string().datetime({ offset: true }).nullable().optional(), subject: s(200).optional(),
});

const pick = (o: any, keys: string[]) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));

async function ensureIn(table: "crm_companies" | "crm_contacts" | "crm_deals", gid: string, rid: string | null | undefined) {
  if (!rid) return;
  const [r] = await sql`SELECT 1 FROM ${sql(table)} WHERE id = ${rid} AND guild_id = ${gid}`;
  if (!r) throw bad("Verknüpfter Datensatz nicht gefunden");
}
async function ensureMember(gid: string, uid: string | null | undefined) {
  if (!uid) return;
  const [r] = await sql`SELECT 1 FROM members WHERE guild_id = ${gid} AND user_id = ${uid}`;
  if (!r) throw bad("Verantwortliche Person ist kein Mitglied");
}

async function logSystem(gid: string, actor: string, body: string, link: { contact_id?: string | null; company_id?: string | null; deal_id?: string | null }) {
  await sql`INSERT INTO crm_activities (id, guild_id, type, body, contact_id, company_id, deal_id, author_id)
    VALUES (${id()}, ${gid}, 'system', ${body}, ${link.contact_id ?? null}, ${link.company_id ?? null}, ${link.deal_id ?? null}, ${actor})`;
}

// ------------------------------------------------------------------ Firmen
export async function listCompanies(uid: string, gid: string, o: { q?: string; tag?: string } = {}) {
  await canRead(uid, gid);
  const rows = await sql`
    SELECT co.*, (SELECT count(*) FROM crm_contacts c WHERE c.company_id = co.id)::int AS contact_count,
      (SELECT count(*) FROM crm_deals d WHERE d.company_id = co.id AND d.stage NOT IN ('gewonnen','verloren'))::int AS open_deals,
      (SELECT coalesce(sum(value_cents),0) FROM crm_deals d WHERE d.company_id = co.id AND d.stage NOT IN ('gewonnen','verloren'))::bigint AS open_cents,
      (SELECT coalesce(sum(value_cents),0) FROM crm_deals d WHERE d.company_id = co.id AND d.stage = 'gewonnen')::bigint AS won_cents
    FROM crm_companies co WHERE co.guild_id = ${gid}
    ${o.q ? sql`AND (co.name ILIKE ${likeQ(o.q)} OR co.city ILIKE ${likeQ(o.q)} OR co.industry ILIKE ${likeQ(o.q)} OR co.website ILIKE ${likeQ(o.q)} OR co.email ILIKE ${likeQ(o.q)})` : sql``}
    ${o.tag ? sql`AND ${o.tag} = ANY(co.tags)` : sql``}
    ORDER BY lower(co.name) LIMIT 2000`;
  return normAll(rows);
}

export async function getCompany(uid: string, gid: string, cid: string) {
  await canRead(uid, gid);
  const [co] = await sql`SELECT * FROM crm_companies WHERE id = ${cid} AND guild_id = ${gid}`;
  if (!co) throw notFound("Firma nicht gefunden");
  const contacts = await sql`SELECT id, first_name, last_name, email, phone, position FROM crm_contacts WHERE company_id = ${cid} ORDER BY lower(last_name)`;
  const deals = await sql`SELECT id, title, stage, pipeline_id, value_cents, probability, expected_close, owner_id FROM crm_deals WHERE company_id = ${cid} ORDER BY created_at DESC`;
  const documents = await sql`SELECT id, kind, number, status, gross_cents, issue_date FROM biz_documents WHERE company_id = ${cid} ORDER BY created_at DESC LIMIT 50`;
  return { ...norm(co), contacts: normAll(contacts), deals: normAll(deals), documents: normAll(documents) };
}

export async function createCompany(uid: string, gid: string, body: unknown, actor = uid) {
  await canWrite(uid, gid);
  const b = companyInput.parse(body);
  await ensureMember(gid, b.owner_id);
  const cid = id();
  await sql`INSERT INTO crm_companies ${sql({ id: cid, guild_id: gid, created_by: actor, owner_id: b.owner_id ?? uid, ...pick(b, ["name", "website", "industry", "email", "phone", "street", "zip", "city", "country", "vat_id", "notes", "tags"]) })}`;
  notify(gid, "crm");
  const [r] = await sql`SELECT * FROM crm_companies WHERE id = ${cid}`;
  return norm(r);
}

export async function updateCompany(uid: string, gid: string, cid: string, body: unknown) {
  await canWrite(uid, gid);
  const b = companyInput.partial().parse(body);
  await ensureMember(gid, b.owner_id);
  const patch = pick(b, ["name", "website", "industry", "email", "phone", "street", "zip", "city", "country", "vat_id", "notes", "tags", "owner_id"]);
  const [r] = Object.keys(patch).length
    ? await sql`UPDATE crm_companies SET ${sql(patch)}, updated_at = now() WHERE id = ${cid} AND guild_id = ${gid} RETURNING *`
    : await sql`SELECT * FROM crm_companies WHERE id = ${cid} AND guild_id = ${gid}`;
  if (!r) throw notFound("Firma nicht gefunden");
  notify(gid, "crm");
  return norm(r);
}

export async function deleteCompany(uid: string, gid: string, cid: string) {
  await canWrite(uid, gid);
  const r = await sql`DELETE FROM crm_companies WHERE id = ${cid} AND guild_id = ${gid}`;
  if (!r.count) throw notFound("Firma nicht gefunden");
  notify(gid, "crm");
  return { ok: true };
}

/** Firma per Name finden oder anlegen (CSV-Import, Werkzeuge). */
export async function companyByName(gid: string, name: string, actor: string, create = true): Promise<string | null> {
  const n = name.trim();
  if (!n) return null;
  const [ex] = await sql`SELECT id FROM crm_companies WHERE guild_id = ${gid} AND lower(name) = lower(${n}) LIMIT 1`;
  if (ex) return ex.id;
  if (!create) return null;
  const cid = id();
  await sql`INSERT INTO crm_companies (id, guild_id, name, created_by, owner_id) VALUES (${cid}, ${gid}, ${n}, ${actor}, ${actor})`;
  return cid;
}

// ------------------------------------------------------------------ Kontakte
export async function listContacts(uid: string, gid: string, o: { q?: string; company_id?: string; tag?: string } = {}) {
  await canRead(uid, gid);
  const rows = await sql`
    SELECT c.*, co.name AS company_name,
      (SELECT count(*) FROM crm_deals d WHERE d.contact_id = c.id AND d.stage NOT IN ('gewonnen','verloren'))::int AS open_deals,
      (SELECT max(at) FROM crm_activities a WHERE a.contact_id = c.id AND a.type <> 'system') AS last_activity_at
    FROM crm_contacts c LEFT JOIN crm_companies co ON co.id = c.company_id
    WHERE c.guild_id = ${gid}
    ${o.q ? sql`AND ((c.first_name || ' ' || c.last_name) ILIKE ${likeQ(o.q)} OR c.email ILIKE ${likeQ(o.q)} OR co.name ILIKE ${likeQ(o.q)} OR c.phone ILIKE ${likeQ(o.q)} OR c.position ILIKE ${likeQ(o.q)})` : sql``}
    ${o.company_id ? sql`AND c.company_id = ${o.company_id}` : sql``}
    ${o.tag ? sql`AND ${o.tag} = ANY(c.tags)` : sql``}
    ORDER BY lower(c.last_name), lower(c.first_name) LIMIT 5000`;
  return normAll(rows);
}

export async function getContact(uid: string, gid: string, cid: string) {
  await canRead(uid, gid);
  const [c] = await sql`SELECT c.*, co.name AS company_name FROM crm_contacts c LEFT JOIN crm_companies co ON co.id = c.company_id WHERE c.id = ${cid} AND c.guild_id = ${gid}`;
  if (!c) throw notFound("Kontakt nicht gefunden");
  const deals = await sql`SELECT id, title, stage, pipeline_id, value_cents, probability, expected_close, owner_id FROM crm_deals WHERE contact_id = ${cid} ORDER BY created_at DESC`;
  const documents = await sql`SELECT id, kind, number, status, gross_cents, issue_date FROM biz_documents WHERE contact_id = ${cid} ORDER BY created_at DESC LIMIT 50`;
  return { ...norm(c), deals: normAll(deals), documents: normAll(documents) };
}

export async function createContact(uid: string, gid: string, body: unknown, actor = uid) {
  await canWrite(uid, gid);
  const b = contactInput.parse(body);
  if (!b.first_name && !b.last_name && !b.email) throw bad("Name oder E-Mail fehlt");
  await ensureIn("crm_companies", gid, b.company_id);
  await ensureMember(gid, b.owner_id);
  const cid = id();
  await sql`INSERT INTO crm_contacts ${sql({ id: cid, guild_id: gid, created_by: actor, owner_id: b.owner_id ?? uid, ...pick(b, ["first_name", "last_name", "email", "phone", "position", "company_id", "street", "zip", "city", "country", "tags", "source", "birthday", "notes"]) })}`;
  notify(gid, "crm");
  return getContact(uid, gid, cid);
}

export async function updateContact(uid: string, gid: string, cid: string, body: unknown) {
  await canWrite(uid, gid);
  const b = contactInput.partial().parse(body);
  await ensureIn("crm_companies", gid, b.company_id);
  await ensureMember(gid, b.owner_id);
  const patch = pick(b, ["first_name", "last_name", "email", "phone", "position", "company_id", "street", "zip", "city", "country", "tags", "source", "birthday", "notes", "owner_id"]);
  if (Object.keys(patch).length) {
    const r = await sql`UPDATE crm_contacts SET ${sql(patch)}, updated_at = now() WHERE id = ${cid} AND guild_id = ${gid}`;
    if (!r.count) throw notFound("Kontakt nicht gefunden");
  }
  notify(gid, "crm");
  return getContact(uid, gid, cid);
}

export async function deleteContact(uid: string, gid: string, cid: string) {
  await canWrite(uid, gid);
  const r = await sql`DELETE FROM crm_contacts WHERE id = ${cid} AND guild_id = ${gid}`;
  if (!r.count) throw notFound("Kontakt nicht gefunden");
  notify(gid, "crm");
  return { ok: true };
}

export async function exportContactsCsv(uid: string, gid: string) {
  const rows = await listContacts(uid, gid);
  return toCsv(["Vorname", "Nachname", "E-Mail", "Telefon", "Position", "Firma", "Tags", "Quelle", "Geburtstag", "Notizen"],
    rows.map((c: any) => [c.first_name, c.last_name, c.email, c.phone, c.position, c.company_name ?? "", c.tags, c.source, c.birthday ?? "", c.notes]));
}
export async function exportCompaniesCsv(uid: string, gid: string) {
  const rows = await listCompanies(uid, gid);
  return toCsv(["Name", "Website", "Branche", "E-Mail", "Telefon", "Straße", "PLZ", "Ort", "Land", "USt-IdNr.", "Tags", "Notizen"],
    rows.map((c: any) => [c.name, c.website, c.industry, c.email, c.phone, c.street, c.zip, c.city, c.country, c.vat_id, c.tags, c.notes]));
}

/** CSV-Import für Kontakte. dry_run → Kopfzeile, geratene Zuordnung, Vorschau. Doppelte E-Mails werden übersprungen. */
export async function importContacts(uid: string, gid: string, body: unknown) {
  const b = z.object({
    csv: z.string().max(4_000_000), dry_run: z.boolean().optional(), has_header: z.boolean().default(true),
    mapping: z.record(z.string(), z.number().int().min(0).nullable()).optional(), tag: z.string().max(40).optional(),
  }).parse(body);
  const rows = parseCsv(b.csv);
  if (!rows.length) throw bad("Die CSV-Datei ist leer");
  const headers = b.has_header ? rows[0] : rows[0].map((_, i) => `Spalte ${i + 1}`);
  const data = b.has_header ? rows.slice(1) : rows;
  const mapping: Partial<Record<ImportField, number>> = {};
  for (const [k, v] of Object.entries(b.mapping ?? guessMapping(headers))) if (v != null) mapping[k as ImportField] = v;
  if (b.dry_run) {
    await canRead(uid, gid);
    return { headers, mapping, total: data.length, preview: data.slice(0, 5).map((r) => mapRow(r, mapping)) };
  }
  await canWrite(uid, gid);
  if (data.length > 5000) throw bad("Maximal 5000 Zeilen pro Import");
  let created = 0, skipped = 0;
  const companiesBefore = (await sql`SELECT count(*)::int AS n FROM crm_companies WHERE guild_id = ${gid}`)[0].n;
  const existing = new Set((await sql`SELECT lower(email) AS e FROM crm_contacts WHERE guild_id = ${gid} AND email <> ''`).map((r) => r.e));
  for (const r of data) {
    const c = mapRow(r, mapping);
    if (!c || (c.email && existing.has(c.email))) { skipped++; continue; }
    const company_id = c.company ? await companyByName(gid, c.company, uid) : null;
    await sql`INSERT INTO crm_contacts ${sql({ id: id(), guild_id: gid, first_name: c.first_name, last_name: c.last_name, email: c.email, phone: c.phone, position: c.position, company_id, source: "CSV-Import", tags: b.tag ? [b.tag] : [], owner_id: uid, created_by: uid })}`;
    if (c.email) existing.add(c.email);
    created++;
  }
  const companiesAfter = (await sql`SELECT count(*)::int AS n FROM crm_companies WHERE guild_id = ${gid}`)[0].n;
  notify(gid, "crm");
  return { created, skipped, companies_created: companiesAfter - companiesBefore };
}

// ------------------------------------------------------------------ Deals
const DEAL_SELECT = sql`d.*, co.name AS company_name, (c.first_name || ' ' || c.last_name) AS contact_name`;

export async function listDeals(uid: string, gid: string, o: { q?: string; stage?: string; owner_id?: string; pipeline_id?: string } = {}) {
  await canRead(uid, gid);
  await ensurePipelines(gid);
  const rows = await sql`SELECT ${DEAL_SELECT} FROM crm_deals d LEFT JOIN crm_companies co ON co.id = d.company_id LEFT JOIN crm_contacts c ON c.id = d.contact_id
    WHERE d.guild_id = ${gid}
    ${o.q ? sql`AND (d.title ILIKE ${likeQ(o.q)} OR co.name ILIKE ${likeQ(o.q)} OR (c.first_name || ' ' || c.last_name) ILIKE ${likeQ(o.q)})` : sql``}
    ${o.stage ? sql`AND d.stage = ${o.stage}` : sql``}
    ${o.owner_id ? sql`AND d.owner_id = ${o.owner_id}` : sql``}
    ${o.pipeline_id ? sql`AND d.pipeline_id = ${o.pipeline_id}` : sql``}
    ORDER BY d.position, d.created_at LIMIT 3000`;
  return normAll(rows).map((d: any) => ({ ...d, contact_name: d.contact_name?.trim() || null }));
}

export async function getDeal(uid: string, gid: string, did: string) {
  await canRead(uid, gid);
  const [d] = await sql`SELECT ${DEAL_SELECT}, c.email AS contact_email, c.phone AS contact_phone FROM crm_deals d LEFT JOIN crm_companies co ON co.id = d.company_id LEFT JOIN crm_contacts c ON c.id = d.contact_id WHERE d.id = ${did} AND d.guild_id = ${gid}`;
  if (!d) throw notFound("Deal nicht gefunden");
  const documents = await sql`SELECT id, kind, number, status, gross_cents, issue_date FROM biz_documents WHERE deal_id = ${did} ORDER BY created_at DESC`;
  const n = norm<any>(d);
  return { ...n, contact_name: n.contact_name?.trim() || null, documents: normAll(documents) };
}

function stageFields(kind: StageDef["kind"], prevKind?: StageDef["kind"], same = false) {
  const f: Record<string, unknown> = {};
  if (same) return f;
  f.won_at = kind === "won" ? new Date() : null;
  f.lost_at = kind === "lost" ? new Date() : null;
  if (kind !== "lost") f.lost_reason = "";
  void prevKind;
  return f;
}

export async function createDeal(uid: string, gid: string, body: unknown, actor = uid) {
  await canWrite(uid, gid);
  const b = dealInput.parse(body);
  await ensureIn("crm_companies", gid, b.company_id);
  await ensureIn("crm_contacts", gid, b.contact_id);
  await ensureMember(gid, b.owner_id);
  let company_id = b.company_id;
  if (!company_id && b.contact_id) company_id = (await sql`SELECT company_id FROM crm_contacts WHERE id = ${b.contact_id}`)[0]?.company_id ?? null;
  const pl = await pipelineOf(gid, b.pipeline_id);
  const stage = b.stage ?? pl.stages[0].key;
  const def = stageDef(pl, stage);
  const [{ p }] = await sql`SELECT coalesce(min(position), 0) - 1 AS p FROM crm_deals WHERE guild_id = ${gid} AND pipeline_id = ${pl.id} AND stage = ${stage}`;
  const did = id();
  await sql`INSERT INTO crm_deals ${sql({
    id: did, guild_id: gid, pipeline_id: pl.id, title: b.title, company_id, contact_id: b.contact_id, value_cents: b.value_cents ?? 0, currency: b.currency ?? "EUR",
    stage, probability: b.probability ?? def.probability, expected_close: b.expected_close, owner_id: b.owner_id ?? uid,
    notes: b.notes ?? "", lost_reason: b.lost_reason ?? "", position: Number(p), created_by: actor, ...stageFields(def.kind),
  })}`;
  notify(gid, "crm");
  return getDeal(uid, gid, did);
}

export async function updateDeal(uid: string, gid: string, did: string, body: unknown, actor = uid) {
  await canWrite(uid, gid);
  const b = dealInput.partial().parse(body);
  const [cur] = await sql`SELECT * FROM crm_deals WHERE id = ${did} AND guild_id = ${gid}`;
  if (!cur) throw notFound("Deal nicht gefunden");
  await ensureIn("crm_companies", gid, b.company_id);
  await ensureIn("crm_contacts", gid, b.contact_id);
  await ensureMember(gid, b.owner_id);
  const pls = await ensurePipelines(gid);
  const curPl = pls.find((x) => x.id === cur.pipeline_id) ?? pls[0];
  const newPl = b.pipeline_id && b.pipeline_id !== curPl.id ? await pipelineOf(gid, b.pipeline_id) : curPl;
  const patch: Record<string, unknown> = pick(b, ["title", "company_id", "contact_id", "value_cents", "currency", "probability", "expected_close", "owner_id", "lost_reason", "notes"]);
  const newStage = b.stage ?? (newPl.id !== curPl.id ? newPl.stages[0].key : cur.stage);
  if (newPl.id !== curPl.id) patch.pipeline_id = newPl.id;
  if (newStage !== cur.stage || newPl.id !== curPl.id) {
    const def = stageDef(newPl, newStage), prev = curPl.stages.find((x) => x.key === cur.stage);
    Object.assign(patch, { stage: newStage, ...stageFields(def.kind, prev?.kind, def.kind === prev?.kind && newStage === cur.stage) });
    if (b.probability === undefined) patch.probability = def.probability;
    if (b.lost_reason !== undefined) patch.lost_reason = b.lost_reason;
    const [{ p }] = await sql`SELECT coalesce(min(position), 0) - 1 AS p FROM crm_deals WHERE guild_id = ${gid} AND pipeline_id = ${newPl.id} AND stage = ${newStage}`;
    patch.position = Number(p);
  }
  if (Object.keys(patch).length) await sql`UPDATE crm_deals SET ${sql(patch)}, updated_at = now() WHERE id = ${did}`;
  if (newStage !== cur.stage) await logSystem(gid, actor, `Phase: ${stageLabel(curPl, cur.stage)} → ${stageLabel(newPl, newStage)}`, { deal_id: did });
  notify(gid, "crm");
  return getDeal(uid, gid, did);
}

/** Deal in Spalte `stage` an Position `index` verschieben (Kanban). */
export async function moveDeal(uid: string, gid: string, did: string, body: unknown, actor = uid) {
  await canWrite(uid, gid);
  const b = z.object({ stage: z.string().max(30), index: z.number().int().min(0).default(0), lost_reason: s(500).optional() }).parse(body);
  const pls = await ensurePipelines(gid);
  const { prev, pl } = await sql.begin(async (tx: any) => {
    const [cur] = await tx`SELECT stage, pipeline_id FROM crm_deals WHERE id = ${did} AND guild_id = ${gid} FOR UPDATE`;
    if (!cur) throw notFound("Deal nicht gefunden");
    const pl = pls.find((x) => x.id === cur.pipeline_id) ?? pls[0];
    const def = stageDef(pl, b.stage), prevDef = pl.stages.find((x) => x.key === cur.stage);
    const col = (await tx`SELECT id FROM crm_deals WHERE guild_id = ${gid} AND pipeline_id = ${pl.id} AND stage = ${b.stage} AND id <> ${did} ORDER BY position, created_at`).map((r: any) => r.id as string);
    const order = reorder(col, did, b.index);
    if (cur.stage !== b.stage) {
      const f = { stage: b.stage, probability: def.probability, ...stageFields(def.kind, prevDef?.kind), ...(def.kind === "lost" && b.lost_reason ? { lost_reason: b.lost_reason } : {}) };
      await tx`UPDATE crm_deals SET ${tx(f)}, updated_at = now() WHERE id = ${did}`;
    }
    await tx`UPDATE crm_deals AS d SET position = v.pos FROM (SELECT unnest(${order}::text[]) AS id, generate_series(0, ${order.length - 1}) AS pos) v WHERE d.id = v.id`;
    return { prev: cur.stage as string, pl };
  });
  if (prev !== b.stage) await logSystem(gid, actor, `Phase: ${stageLabel(pl, prev)} → ${stageLabel(pl, b.stage)}`, { deal_id: did });
  notify(gid, "crm");
  return getDeal(uid, gid, did);
}

export async function deleteDeal(uid: string, gid: string, did: string) {
  await canWrite(uid, gid);
  const r = await sql`DELETE FROM crm_deals WHERE id = ${did} AND guild_id = ${gid}`;
  if (!r.count) throw notFound("Deal nicht gefunden");
  notify(gid, "crm");
  return { ok: true };
}

export async function dealsSummary(uid: string, gid: string) {
  await canRead(uid, gid);
  const pls = await ensurePipelines(gid);
  const deals = await sql`SELECT stage, pipeline_id, value_cents, probability, won_at FROM crm_deals WHERE guild_id = ${gid}`;
  const [{ m }] = await sql`SELECT (date_trunc('month', now() AT TIME ZONE ${TZ}) AT TIME ZONE ${TZ}) AS m`;
  const rows = deals.map((d) => ({ stage: d.stage, value_cents: Number(d.value_cents), probability: d.probability, won_at: d.won_at, pipeline_id: d.pipeline_id as string }));
  const total = dealSummary(rows, new Date(m), pls[0].stages.map((x) => x.key));
  return {
    ...total,
    pipelines: pls.map((p) => { const x = dealSummary(rows.filter((r) => r.pipeline_id === p.id), new Date(m), p.stages.map((st) => st.key)); return { id: p.id, name: p.name, openCount: x.openCount, pipelineCents: x.pipelineCents, weightedCents: x.weightedCents, stages: x.stages }; }),
  };
}

// ------------------------------------------------------------------ Aktivitäten
export async function listActivities(uid: string, gid: string, o: { contact_id?: string; company_id?: string; deal_id?: string; limit?: number }) {
  await canRead(uid, gid);
  const where = o.deal_id ? sql`a.deal_id = ${o.deal_id}`
    : o.contact_id ? sql`(a.contact_id = ${o.contact_id} OR a.deal_id IN (SELECT id FROM crm_deals WHERE contact_id = ${o.contact_id}))`
    : o.company_id ? sql`(a.company_id = ${o.company_id} OR a.contact_id IN (SELECT id FROM crm_contacts WHERE company_id = ${o.company_id}) OR a.deal_id IN (SELECT id FROM crm_deals WHERE company_id = ${o.company_id}))`
    : sql`true`;
  const rows = await sql`SELECT a.*, u.display_name AS author_name, u.avatar_url AS author_avatar,
      (c.first_name || ' ' || c.last_name) AS contact_name, co.name AS company_name, d.title AS deal_title
    FROM crm_activities a LEFT JOIN users u ON u.id = a.author_id LEFT JOIN crm_contacts c ON c.id = a.contact_id
    LEFT JOIN crm_companies co ON co.id = a.company_id LEFT JOIN crm_deals d ON d.id = a.deal_id
    WHERE a.guild_id = ${gid} AND ${where} ORDER BY a.at DESC LIMIT ${Math.min(o.limit ?? 200, 500)}`;
  return normAll(rows).map((a: any) => ({ ...a, contact_name: a.contact_name?.trim() || null }));
}

export async function addActivity(uid: string, gid: string, body: unknown, actor = uid) {
  await canWrite(uid, gid);
  const b = activityInput.parse(body);
  if (!b.contact_id && !b.company_id && !b.deal_id) throw bad("Kontakt, Firma oder Deal angeben");
  await ensureIn("crm_contacts", gid, b.contact_id);
  await ensureIn("crm_companies", gid, b.company_id);
  await ensureIn("crm_deals", gid, b.deal_id);
  const aid = id();
  await sql`INSERT INTO crm_activities ${sql({ id: aid, guild_id: gid, type: b.type, body: b.body, contact_id: b.contact_id, company_id: b.company_id, deal_id: b.deal_id, author_id: actor, done: b.done ?? false, subject: b.subject ?? "", due_at: b.due_at ? new Date(b.due_at) : null, ...(b.at ? { at: new Date(b.at) } : {}) })}`;
  notify(gid, "crm");
  const [r] = await sql`SELECT a.*, u.display_name AS author_name, u.avatar_url AS author_avatar FROM crm_activities a LEFT JOIN users u ON u.id = a.author_id WHERE a.id = ${aid}`;
  return norm(r);
}

export async function updateActivity(uid: string, gid: string, aid: string, body: unknown) {
  await canWrite(uid, gid);
  const b = z.object({ body: s(10000).min(1).optional(), done: z.boolean().optional(), due_at: z.string().datetime({ offset: true }).nullable().optional(), subject: s(200).optional() }).parse(body);
  const patch: Record<string, unknown> = pick(b, ["body", "done", "subject"]);
  if (b.due_at !== undefined) patch.due_at = b.due_at ? new Date(b.due_at) : null;
  const [r] = Object.keys(patch).length ? await sql`UPDATE crm_activities SET ${sql(patch)} WHERE id = ${aid} AND guild_id = ${gid} RETURNING *` : [];
  if (!r) throw notFound("Aktivität nicht gefunden");
  notify(gid, "crm");
  return norm(r);
}

export async function deleteActivity(uid: string, gid: string, aid: string) {
  await canWrite(uid, gid);
  await sql`DELETE FROM crm_activities WHERE id = ${aid} AND guild_id = ${gid}`;
  notify(gid, "crm");
  return { ok: true };
}

// ------------------------------------------------------------------ Suche (für Kunden-Auswahl)
export async function searchAll(uid: string, gid: string, q: string) {
  await canRead(uid, gid);
  const lq = likeQ(q);
  const [companies, contacts, deals] = await Promise.all([
    sql`SELECT id, name, city, street, zip, country, email, customer_no FROM crm_companies WHERE guild_id = ${gid} AND (name ILIKE ${lq} OR email ILIKE ${lq} OR city ILIKE ${lq}) ORDER BY lower(name) LIMIT 8`,
    sql`SELECT c.id, c.first_name, c.last_name, c.email, c.phone, c.company_id, c.street, c.zip, c.city, c.country, c.customer_no, co.name AS company_name
        FROM crm_contacts c LEFT JOIN crm_companies co ON co.id = c.company_id
        WHERE c.guild_id = ${gid} AND ((c.first_name || ' ' || c.last_name) ILIKE ${lq} OR c.email ILIKE ${lq} OR co.name ILIKE ${lq}) ORDER BY lower(c.last_name) LIMIT 8`,
    sql`SELECT id, title, stage, value_cents FROM crm_deals WHERE guild_id = ${gid} AND title ILIKE ${lq} ORDER BY created_at DESC LIMIT 5`,
  ]);
  return { companies: normAll(companies), contacts: normAll(contacts).map((c: any) => ({ ...c, name: contactName(c) })), deals: normAll(deals) };
}

/** Offene Aufgaben (Typ „task“), nach Fälligkeit. */
export async function listOpenTasks(uid: string, gid: string, o: { mine?: boolean } = {}) {
  await canRead(uid, gid);
  const rows = await sql`SELECT a.*, u.display_name AS author_name, (c.first_name || ' ' || c.last_name) AS contact_name, co.name AS company_name, d.title AS deal_title
    FROM crm_activities a LEFT JOIN users u ON u.id = a.author_id LEFT JOIN crm_contacts c ON c.id = a.contact_id LEFT JOIN crm_companies co ON co.id = a.company_id LEFT JOIN crm_deals d ON d.id = a.deal_id
    WHERE a.guild_id = ${gid} AND a.type = 'task' AND a.done = false ${o.mine ? sql`AND a.author_id = ${uid}` : sql``}
    ORDER BY a.due_at NULLS LAST, a.at LIMIT 200`;
  return normAll(rows).map((a: any) => ({ ...a, contact_name: a.contact_name?.trim() || null }));
}
