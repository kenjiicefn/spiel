/** Formular-Baukasten: Verwaltung (mit Rechteprüfung) und Verarbeitung öffentlicher Eingänge (Lead / Aufgabe / Chat-Nachricht + Benachrichtigung). */
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { id, token } from "../../lib/ids.js";
import { bad, notFound, guildPerms } from "../../lib/access.js";
import { P } from "../../lib/perms.js";
import { config } from "../../lib/config.js";
import * as storage from "../../lib/storage.js";
import { emitToGuild } from "../../lib/realtime.js";
import { notify } from "../../lib/notify.js";
import { CLAUDE_ID, ensureClaudeMember } from "../../lib/claudeUser.js";
import { createMessage } from "../../lib/messages.js";
import * as crm from "../crm/crmService.js";
import { splitName } from "../crm/calc.js";
import * as work from "../work/service.js";
import { canWrite } from "../crm/util.js";
import {
  answerLines, hasAnyAnswer, makeSlug, mapAnswers, normalizeFields, safeFileName, SLUG_RE, sniffUpload, msg, limitDecision, type FormField, type Lang, type Values,
} from "./logic.js";

const s = (max = 500) => z.string().trim().max(max);
const optId = z.string().max(40).nullable().optional().transform((v) => v || null);

export const formInput = z.object({
  name: s(100).min(1, "Name fehlt"),
  slug: s(60).optional(),
  title: s(150).optional(), description: s(2000).optional(), submit_label: s(40).optional(), thank_you: s(1000).optional(),
  fields: z.array(z.any()).max(30).optional(),
  action: z.enum(["lead", "task", "message"]).optional(),
  action_config: z.object({ pipeline_id: optId, project_id: optId, assignee_id: optId, channel_id: optId, owner_id: optId }).partial().optional(),
  allow_upload: z.boolean().optional(), max_upload_mb: z.number().int().min(1).max(10).optional(), max_files: z.number().int().min(0).max(5).optional(),
  notify_user_ids: z.array(z.string().max(40)).max(50).optional(),
  enabled: z.boolean().optional(),
  min_seconds: z.number().int().min(0).max(120).optional(), daily_cap: z.number().int().min(1).max(100000).optional(),
});

export const formPath = (slug: string) => `/f/${slug}`;
const changed = (gid: string) => emitToGuild(gid, "hub:update", { guildId: gid, module: "forms" });

const serialize = (r: any, extra: Record<string, unknown> = {}) => ({
  id: r.id, guild_id: r.guild_id, slug: r.slug, path: formPath(r.slug), name: r.name, title: r.title, description: r.description, submit_label: r.submit_label,
  fields: r.fields as FormField[], thank_you: r.thank_you, action: r.action, action_config: r.action_config ?? {},
  allow_upload: r.allow_upload, max_upload_mb: r.max_upload_mb, max_files: r.max_files, notify_user_ids: r.notify_user_ids ?? [],
  enabled: r.enabled, min_seconds: r.min_seconds, daily_cap: r.daily_cap, created_by: r.created_by, created_at: r.created_at, updated_at: r.updated_at, ...extra,
});

async function checkConfig(gid: string, action: string, cfg: Record<string, string | null | undefined>, notifyIds: string[]) {
  if (cfg.pipeline_id) { const [r] = await sql`SELECT 1 FROM crm_pipelines WHERE id = ${cfg.pipeline_id} AND guild_id = ${gid}`; if (!r) throw bad("Pipeline nicht gefunden"); }
  if (cfg.project_id) { const [r] = await sql`SELECT 1 FROM projects WHERE id = ${cfg.project_id} AND guild_id = ${gid}`; if (!r) throw bad("Projekt nicht gefunden"); }
  for (const u of [cfg.assignee_id, cfg.owner_id, ...notifyIds]) if (u) { const [r] = await sql`SELECT 1 FROM members WHERE guild_id = ${gid} AND user_id = ${u}`; if (!r) throw bad("Person ist kein Mitglied"); }
  if (action === "message") {
    if (!cfg.channel_id) throw bad("Bitte einen Kanal für die Chat-Nachricht wählen");
    const [c] = await sql`SELECT type FROM channels WHERE id = ${cfg.channel_id} AND guild_id = ${gid}`;
    if (!c || !["text", "announcement"].includes(c.type) && c.type !== "forum") throw bad("Kanal nicht gefunden");
  }
}
const cleanCfg = (c: Record<string, unknown> | undefined) => Object.fromEntries(Object.entries(c ?? {}).filter(([, v]) => typeof v === "string" && v)) as Record<string, string>;

async function freeSlug(wanted: string, exceptId?: string) {
  const base = makeSlug(wanted);
  const taken = new Set((await sql`SELECT lower(slug) AS s FROM forms WHERE lower(slug) LIKE ${base.slice(0, 54) + "%"} AND id <> ${exceptId ?? ""}`).map((r) => r.s as string));
  return makeSlug(wanted, (x) => taken.has(x));
}

export async function listForms(uid: string, gid: string) {
  await canWrite(uid, gid);
  const rows = await sql`SELECT f.*, coalesce(c.total, 0)::int AS total, coalesce(c.fresh, 0)::int AS fresh, c.last_at
    FROM forms f LEFT JOIN (SELECT form_id, count(*) AS total, count(*) FILTER (WHERE status = 'new') AS fresh, max(created_at) AS last_at FROM form_submissions WHERE guild_id = ${gid} GROUP BY form_id) c ON c.form_id = f.id
    WHERE f.guild_id = ${gid} ORDER BY f.created_at DESC`;
  return rows.map((r) => serialize(r, { submissions: r.total, new_submissions: r.fresh, last_submission_at: r.last_at }));
}
async function loadForm(gid: string, fid: string) {
  const [r] = await sql`SELECT * FROM forms WHERE id = ${fid} AND guild_id = ${gid}`;
  if (!r) throw notFound("Formular nicht gefunden");
  return r;
}
export async function getForm(uid: string, gid: string, fid: string) { await canWrite(uid, gid); return serialize(await loadForm(gid, fid)); }
/** Per Kennung ODER Name finden (für Claude-Werkzeuge). */
export async function findForm(gid: string, ref: string) {
  const [r] = await sql`SELECT * FROM forms WHERE guild_id = ${gid} AND (id = ${ref} OR lower(slug) = lower(${ref}) OR lower(name) = lower(${ref})) ORDER BY (id = ${ref}) DESC LIMIT 1`;
  if (!r) throw bad(`Formular „${ref}“ nicht gefunden`);
  return serialize(r);
}

export async function createForm(uid: string, gid: string, body: unknown) {
  await canWrite(uid, gid);
  const b = formInput.parse(body);
  const fields = normalizeFields(b.fields ?? defaultFields());
  if (!fields.length) throw bad("Mindestens ein Feld nötig");
  const action = b.action ?? "lead";
  const cfg = cleanCfg(b.action_config);
  await checkConfig(gid, action, cfg, b.notify_user_ids ?? []);
  let slug: string;
  if (b.slug) { slug = b.slug.toLowerCase(); if (!SLUG_RE.test(slug)) throw bad("Link-Name: 3–60 Zeichen, nur a–z, 0–9 und Bindestrich"); const [t] = await sql`SELECT 1 FROM forms WHERE lower(slug) = ${slug}`; if (t) throw bad("Dieser Link-Name ist schon vergeben"); }
  else slug = await freeSlug(b.name);
  const fid = id();
  for (let attempt = 0; ; attempt++) try {
  await sql`INSERT INTO forms ${sql({
    id: fid, guild_id: gid, slug, name: b.name, title: b.title ?? b.name, description: b.description ?? "", submit_label: b.submit_label ?? "", thank_you: b.thank_you ?? "",
    fields: sql.json(fields as any), action, action_config: sql.json(cfg as any), allow_upload: b.allow_upload ?? false, max_upload_mb: b.max_upload_mb ?? 5, max_files: b.max_files ?? 3,
    notify_user_ids: b.notify_user_ids ?? [], enabled: b.enabled ?? true, min_seconds: b.min_seconds ?? 3, daily_cap: b.daily_cap ?? 300, created_by: uid,
  } as any)}`; break;
  } catch (e: any) {
    if (e?.code !== "23505") throw e;
    if (b.slug || attempt >= 3) throw bad("Dieser Link-Name ist schon vergeben");
    slug = makeSlug(b.name, () => true); // Wettlauf: neuen Zufallszusatz wählen
  }
  changed(gid);
  return serialize(await loadForm(gid, fid));
}

export async function updateForm(uid: string, gid: string, fid: string, body: unknown) {
  await canWrite(uid, gid);
  const cur = await loadForm(gid, fid);
  const b = formInput.partial().parse(body);
  const patch: Record<string, unknown> = {};
  for (const k of ["name", "title", "description", "submit_label", "thank_you", "allow_upload", "max_upload_mb", "max_files", "notify_user_ids", "enabled", "min_seconds", "daily_cap", "action"] as const) if (b[k] !== undefined) patch[k] = b[k];
  if (b.fields !== undefined) { const f = normalizeFields(b.fields); if (!f.length) throw bad("Mindestens ein Feld nötig"); patch.fields = sql.json(f as any); }
  const action = (b.action ?? cur.action) as string;
  const cfg = b.action_config !== undefined ? cleanCfg(b.action_config) : (cur.action_config ?? {});
  await checkConfig(gid, action, cfg, (b.notify_user_ids ?? cur.notify_user_ids) as string[]);
  if (b.action_config !== undefined) patch.action_config = sql.json(cfg as any);
  if (b.slug && b.slug.toLowerCase() !== cur.slug) {
    const slug = b.slug.toLowerCase();
    if (!SLUG_RE.test(slug)) throw bad("Link-Name: 3–60 Zeichen, nur a–z, 0–9 und Bindestrich");
    const [t] = await sql`SELECT 1 FROM forms WHERE lower(slug) = ${slug} AND id <> ${fid}`;
    if (t) throw bad("Dieser Link-Name ist schon vergeben");
    patch.slug = slug;
  }
  if (Object.keys(patch).length) await sql`UPDATE forms SET ${sql(patch as any)}, updated_at = now() WHERE id = ${fid}`;
  changed(gid);
  return serialize(await loadForm(gid, fid));
}

export async function deleteForm(uid: string, gid: string, fid: string) {
  await canWrite(uid, gid);
  await loadForm(gid, fid);
  await sql`DELETE FROM forms WHERE id = ${fid}`;
  changed(gid);
  return { ok: true };
}

export function defaultFields(): FormField[] {
  return [
    { key: "name", label: "Name", type: "text", required: true, map: "name" },
    { key: "email", label: "E-Mail", type: "email", required: true, map: "email" },
    { key: "phone", label: "Telefon", type: "phone", required: false, map: "phone" },
    { key: "message", label: "Nachricht", type: "textarea", required: true, map: "message" },
  ];
}

// ------------------------------------------------------------------ Eingänge verwalten
export async function listSubmissions(uid: string, gid: string, fid: string, o: { status?: string; limit?: number } = {}) {
  await canWrite(uid, gid);
  await loadForm(gid, fid);
  const lim = Math.min(Math.max(o.limit ?? 100, 1), 500);
  const rows = o.status === "new" || o.status === "handled"
    ? await sql`SELECT * FROM form_submissions WHERE form_id = ${fid} AND status = ${o.status} ORDER BY created_at DESC LIMIT ${lim}`
    : await sql`SELECT * FROM form_submissions WHERE form_id = ${fid} ORDER BY created_at DESC LIMIT ${lim}`;
  return rows.map(serializeSubmission);
}
const serializeSubmission = (r: any) => ({ id: r.id, form_id: r.form_id, data: r.data, files: r.files, status: r.status, result: r.result, created_at: r.created_at });

export async function setSubmissionStatus(uid: string, gid: string, sid: string, body: unknown) {
  await canWrite(uid, gid);
  const { status } = z.object({ status: z.enum(["new", "handled"]) }).parse(body);
  const [r] = await sql`UPDATE form_submissions SET status = ${status} WHERE id = ${sid} AND guild_id = ${gid} RETURNING *`;
  if (!r) throw notFound("Eintrag nicht gefunden");
  changed(gid);
  return serializeSubmission(r);
}
export async function deleteSubmission(uid: string, gid: string, sid: string) {
  await canWrite(uid, gid);
  const r = await sql`DELETE FROM form_submissions WHERE id = ${sid} AND guild_id = ${gid} RETURNING id`;
  if (!r.length) throw notFound("Eintrag nicht gefunden");
  changed(gid);
  return { ok: true };
}
export async function newSubmissionCount(gid: string): Promise<number> {
  const [r] = await sql`SELECT count(*)::int AS n FROM form_submissions WHERE guild_id = ${gid} AND status = 'new'`;
  return r?.n ?? 0;
}

// ------------------------------------------------------------------ Öffentlich
export async function loadPublicForm(slug: string) {
  if (!SLUG_RE.test(slug.toLowerCase())) return null;
  const [r] = await sql`SELECT * FROM forms WHERE lower(slug) = ${slug.toLowerCase()} AND enabled`;
  return r ? serialize(r) : null;
}

export interface UploadIn { name: string; data: Buffer }
export type SubmitResult = { ok: true; id: string } | { ok: false; code: "limit" | "closed" | "invalid"; errors?: Record<string, string>; message?: string };

/** Zählt bisherige Eingänge für die Ratenbegrenzung. */
export async function counters(formId: string, ipHash: string) {
  const [r] = await sql`SELECT
      count(*) FILTER (WHERE created_at > now() - interval '1 day')::int AS form_day,
      count(*) FILTER (WHERE ip_hash = ${ipHash} AND created_at > now() - interval '1 hour')::int AS ip_hour,
      count(*) FILTER (WHERE ip_hash = ${ipHash} AND created_at > now() - interval '1 day')::int AS ip_day
    FROM form_submissions WHERE form_id = ${formId} AND created_at > now() - interval '1 day'`;
  return { formDay: r.form_day as number, ipHour: r.ip_hour as number, ipDay: r.ip_day as number };
}
export async function checkLimits(form: { id: string; daily_cap: number }, ipHash: string) {
  const c = await counters(form.id, ipHash);
  return limitDecision({ ...c, dailyCap: form.daily_cap });
}

export function validateUploads(form: { allow_upload: boolean; max_upload_mb: number; max_files: number }, uploads: UploadIn[], lang: Lang): { ok: true; files: { name: string; mime: string; data: Buffer }[] } | { ok: false; message: string } {
  if (!uploads.length) return { ok: true, files: [] };
  if (!form.allow_upload || form.max_files < 1) return { ok: false, message: msg(lang, "file_type", { name: uploads[0].name }) };
  if (uploads.length > form.max_files) return { ok: false, message: msg(lang, "file_count", { n: form.max_files }) };
  const out: { name: string; mime: string; data: Buffer }[] = [];
  for (const u of uploads) {
    const name = safeFileName(u.name);
    if (u.data.length > form.max_upload_mb * 1024 * 1024) return { ok: false, message: msg(lang, "file_big", { name, mb: form.max_upload_mb }) };
    const mime = sniffUpload(name, u.data);
    if (!mime) return { ok: false, message: msg(lang, "file_type", { name }) };
    out.push({ name, mime, data: u.data });
  }
  return { ok: true, files: out };
}

async function actingUser(gid: string, preferred: string | null | undefined): Promise<string> {
  if (preferred) {
    const [m] = await sql`SELECT 1 FROM members WHERE guild_id = ${gid} AND user_id = ${preferred}`;
    if (m) return preferred;
  }
  const [g] = await sql`SELECT owner_id FROM guilds WHERE id = ${gid}`;
  return g.owner_id as string;
}

export async function recipients(gid: string, form: any): Promise<string[]> {
  const ids: string[] = (form.notify_user_ids ?? []).length
    ? form.notify_user_ids
    : (await sql`SELECT m.user_id FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${gid} AND NOT u.is_bot`).map((r) => r.user_id as string);
  const out: string[] = [];
  for (const u of ids) { try { const p = await guildPerms(u, gid); if (p & P.MANAGE_DATA) out.push(u); } catch { /* kein Mitglied mehr */ } }
  return out;
}

/** Nimmt einen validierten Eingang an: speichert Dateien + Eintrag, führt die konfigurierte Aktion aus, benachrichtigt das Team. */
export async function acceptSubmission(form: ReturnType<typeof serialize>, values: Values, uploads: { name: string; mime: string; data: Buffer }[], ipHash: string): Promise<{ id: string }> {
  const gid = form.guild_id;
  const sid = id();
  const owner = await actingUser(gid, form.created_by);
  // Dateien ablegen (Laufwerk des Servers, Ordner „Formulare“)
  const files: { id: string; name: string; size: number; mime: string }[] = [];
  const folder = `/Formulare/${safeFileName(form.name).replace(/\//g, "-").slice(0, 60)}`;
  for (const u of uploads) {
    const fid = id();
    const key = fid + "-" + token(8);
    await storage.writeWhole(key, u.data);
    await sql`INSERT INTO files (id, guild_id, channel_id, folder, name, size, received, mime, storage_key, uploader_id, version, complete)
      VALUES (${fid}, ${gid}, ${null}, ${folder}, ${u.name}, ${u.data.length}, ${u.data.length}, ${u.mime}, ${key}, ${owner}, 1, true)`;
    files.push({ id: fid, name: u.name, size: u.data.length, mime: u.mime });
  }
  await sql`INSERT INTO form_submissions (id, form_id, guild_id, data, files, ip_hash) VALUES (${sid}, ${form.id}, ${gid}, ${sql.json(values as any)}, ${sql.json(files as any)}, ${ipHash})`;
  const result: Record<string, string> = {};
  const a = mapAnswers(form.fields, values);
  const lines = answerLines(form.fields, values);
  const who = a.name || [a.first_name, a.last_name].filter(Boolean).join(" ") || a.email || "Unbekannt";
  const cfg = form.action_config as Record<string, string>;
  try {
    if (form.action === "lead") Object.assign(result, await runLead(form, gid, owner, a, lines, who, files));
    else if (form.action === "task") Object.assign(result, await runTask(form, gid, owner, lines, who, files, sid, cfg));
    else Object.assign(result, await runMessage(form, gid, cfg, lines, files));
  } catch (e: any) {
    result.error = String(e?.message ?? e).slice(0, 200); // Eintrag bleibt erhalten, auch wenn die Aktion scheitert
  }
  await sql`UPDATE form_submissions SET result = ${sql.json(result as any)} WHERE id = ${sid}`;
  emitToGuild(gid, "hub:update", { guildId: gid, module: "forms" });
  if (result.contact_id || result.deal_id) emitToGuild(gid, "hub:update", { guildId: gid, module: "crm" });
  if (result.task_id) emitToGuild(gid, "hub:update", { guildId: gid, module: "tasks" });
  // Team benachrichtigen (fehlerfrei: notify wirft nie)
  const preview = lines.slice(0, 3).join(" · ").slice(0, 300);
  for (const u of await recipients(gid, form)) {
    await notify(u, "system", { title: `Neue Formular-Antwort: ${form.name}`, body: `${who}${preview ? " – " + preview : ""}`, guildId: gid, link: { guildId: gid, hub: "forms" }, dedupeKey: `form:${sid}`, data: { formId: form.id, submissionId: sid } });
  }
  return { id: sid };
}

async function runLead(form: any, gid: string, owner: string, a: ReturnType<typeof mapAnswers>, lines: string[], who: string, files: { name: string }[]) {
  const r: Record<string, string> = {};
  const email = a.email.toLowerCase();
  const nm = a.first_name || a.last_name ? { first_name: a.first_name, last_name: a.last_name } : splitName(a.name);
  let companyId: string | null = null;
  if (a.company) companyId = await crm.companyByName(gid, a.company, owner, true);
  let contactId: string | null = null;
  if (email) { const [c] = await sql`SELECT id FROM crm_contacts WHERE guild_id = ${gid} AND lower(email) = ${email} ORDER BY created_at LIMIT 1`; contactId = c?.id ?? null; }
  const ownerId = (form.action_config as any).owner_id || form.created_by || owner;
  if (!contactId && (nm.first_name || nm.last_name || email)) {
    const c = await crm.createContact(owner, gid, { ...nm, email, phone: a.phone, company_id: companyId, source: `Formular: ${form.name}`.slice(0, 120), owner_id: await memberOr(gid, ownerId, owner), notes: "" }, owner);
    contactId = c.id;
  }
  if (contactId) r.contact_id = contactId;
  const deal = await crm.createDeal(owner, gid, {
    title: `${form.name}: ${who}`.slice(0, 200), contact_id: contactId, company_id: companyId, pipeline_id: (form.action_config as any).pipeline_id || undefined,
    owner_id: await memberOr(gid, ownerId, owner), notes: [a.message, ...lines].filter(Boolean).join("\n").slice(0, 9000),
  }, owner);
  r.deal_id = deal.id;
  await crm.addActivity(owner, gid, {
    type: "note", subject: `Formular: ${form.name}`, body: [...lines, ...(files.length ? [`Dateien: ${files.map((f) => f.name).join(", ")}`] : [])].join("\n").slice(0, 9000) || "(leer)",
    contact_id: contactId, company_id: contactId ? null : companyId, deal_id: deal.id,
  }, owner).catch(() => undefined);
  return r;
}
async function memberOr(gid: string, uid: string | null | undefined, fallback: string) {
  if (uid) { const [m] = await sql`SELECT 1 FROM members WHERE guild_id = ${gid} AND user_id = ${uid}`; if (m) return uid; }
  return fallback;
}
async function runTask(form: any, gid: string, owner: string, lines: string[], who: string, files: { name: string }[], sid: string, cfg: Record<string, string>) {
  const desc = [`Eingang über das Formular „${form.name}“.`, "", ...lines.map((l) => `- ${l}`), ...(files.length ? ["", `Dateien: ${files.map((f) => f.name).join(", ")} (Laufwerk → Formulare)`] : [])].join("\n").slice(0, 9000);
  const t = await work.createTask(gid, await memberOr(gid, form.created_by, owner), {
    title: `${form.name}: ${who}`.slice(0, 300), description: desc, project_id: cfg.project_id || null, assignee_id: cfg.assignee_id || null, labels: ["formular"], link_type: "form", link_id: sid,
  } as any);
  return { task_id: t.id as string };
}
async function runMessage(form: any, gid: string, cfg: Record<string, string>, lines: string[], files: { id: string; name: string; size: number; mime: string }[]) {
  if (!cfg.channel_id) throw new Error("Kein Kanal gewählt");
  const [c] = await sql`SELECT id FROM channels WHERE id = ${cfg.channel_id} AND guild_id = ${gid}`;
  if (!c) throw new Error("Kanal existiert nicht mehr");
  await ensureClaudeMember(gid);
  const content = [`**Neue Formular-Antwort: ${form.name}**`, ...lines.map((l) => `- ${l.replace(/\n/g, " ")}`)].join("\n").slice(0, config.maxMessageLength - 20);
  const m = await createMessage({ channelId: c.id, authorId: CLAUDE_ID, content, attachments: files, kind: "default" });
  return { message_id: m.id as string, channel_id: c.id as string };
}
