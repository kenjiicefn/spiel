/** Kundenportal: Zugänge, Magic-Links (einmalig, ablaufend, gehasht), Sitzungen, Belege, Dateien, Nachrichten. Strikte Isolation je Zugang. */
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { id, token } from "../../lib/ids.js";
import { bad, notFound } from "../../lib/access.js";
import { config } from "../../lib/config.js";
import { emitToGuild } from "../../lib/realtime.js";
import { notify } from "../../lib/notify.js";
import { canWrite, contactName, norm, normAll, todayIso } from "../crm/util.js";
import { calcDocument, KIND_LABEL, type DocKind } from "../crm/calc.js";
import { getProfileRaw, refreshOverdue } from "../crm/invoiceService.js";
import { recipients } from "./service.js";
import { canDecide, clampLinkDays, sessionValid, sha256Hex, SESSION_MAX_MS, TOKEN_RE } from "./logic.js";
import type { PdfDocData } from "./pdf.js";

const changed = (gid: string, ...modules: string[]) => { for (const m of modules) emitToGuild(gid, "hub:update", { guildId: gid, module: m }); };
export const PORTAL_KINDS = ["quote", "order_confirmation", "invoice", "credit_note"];

// ------------------------------------------------------------------ Team: Zugänge verwalten
const accessSelect = sql`SELECT a.*, c.first_name, c.last_name, c.email AS contact_email, co.name AS company_name`;
async function loadAccess(gid: string, aid: string): Promise<any> {
  const [a] = await sql`${accessSelect} FROM portal_access a LEFT JOIN crm_contacts c ON c.id = a.contact_id LEFT JOIN crm_companies co ON co.id = a.company_id WHERE a.id = ${aid} AND a.guild_id = ${gid}`;
  if (!a) throw notFound("Portal-Zugang nicht gefunden");
  return a;
}
const serializeAccess = (a: any, extra: Record<string, unknown> = {}) => ({
  id: a.id, guild_id: a.guild_id, scope: a.scope, contact_id: a.contact_id, company_id: a.company_id, label: a.label, enabled: a.enabled, created_at: a.created_at, last_seen_at: a.last_seen_at,
  contact_name: a.contact_id ? contactName({ first_name: a.first_name, last_name: a.last_name, email: a.contact_email }) : null, contact_email: a.contact_email ?? "", company_name: a.company_name ?? null, ...extra,
});

export async function listCustomers(uid: string, gid: string) {
  await canWrite(uid, gid);
  const rows = await sql`${accessSelect},
      (SELECT count(*)::int FROM portal_files f WHERE f.access_id = a.id) AS files,
      (SELECT count(*)::int FROM portal_messages m WHERE m.access_id = a.id AND m.direction = 'in' AND m.read_at IS NULL) AS unread,
      (SELECT count(*)::int FROM portal_messages m WHERE m.access_id = a.id) AS messages,
      (SELECT max(l.expires_at) FROM portal_links l WHERE l.access_id = a.id AND l.used_at IS NULL AND l.revoked_at IS NULL AND l.expires_at > now()) AS link_expires_at,
      (SELECT count(*)::int FROM portal_sessions s WHERE s.access_id = a.id AND s.expires_at > now()) AS sessions
    FROM portal_access a LEFT JOIN crm_contacts c ON c.id = a.contact_id LEFT JOIN crm_companies co ON co.id = a.company_id
    WHERE a.guild_id = ${gid} ORDER BY a.created_at DESC`;
  return rows.map((r) => serializeAccess(r, { files: r.files, unread: r.unread, messages: r.messages, link_expires_at: r.link_expires_at, sessions: r.sessions }));
}

export async function createAccess(uid: string, gid: string, body: unknown) {
  await canWrite(uid, gid);
  const b = z.object({ contact_id: z.string().max(40).optional(), company_id: z.string().max(40).optional(), scope: z.enum(["contact", "company"]).optional(), label: z.string().trim().max(120).optional() }).parse(body);
  const scope = b.scope ?? (b.contact_id ? "contact" : "company");
  if (scope === "contact" && !b.contact_id) throw bad("Kontakt wählen");
  if (scope === "company" && !b.company_id) throw bad("Firma wählen");
  let contactId: string | null = null, companyId: string | null = null, label = b.label ?? "";
  if (scope === "contact") {
    const [c] = await sql`SELECT id, company_id, first_name, last_name, email FROM crm_contacts WHERE id = ${b.contact_id!} AND guild_id = ${gid}`;
    if (!c) throw bad("Kontakt nicht gefunden");
    contactId = c.id; companyId = c.company_id ?? null; label ||= contactName(c);
  } else {
    const [c] = await sql`SELECT id, name FROM crm_companies WHERE id = ${b.company_id!} AND guild_id = ${gid}`;
    if (!c) throw bad("Firma nicht gefunden");
    companyId = c.id; label ||= c.name;
  }
  const [ex] = scope === "contact"
    ? await sql`SELECT id FROM portal_access WHERE guild_id = ${gid} AND scope = 'contact' AND contact_id = ${contactId}`
    : await sql`SELECT id FROM portal_access WHERE guild_id = ${gid} AND scope = 'company' AND company_id = ${companyId}`;
  if (ex) return serializeAccess(await loadAccess(gid, ex.id));
  const aid = id();
  await sql`INSERT INTO portal_access (id, guild_id, scope, contact_id, company_id, label, created_by) VALUES (${aid}, ${gid}, ${scope}, ${contactId}, ${companyId}, ${label}, ${uid})`;
  changed(gid, "forms");
  return serializeAccess(await loadAccess(gid, aid));
}

export async function updateAccess(uid: string, gid: string, aid: string, body: unknown) {
  await canWrite(uid, gid);
  await loadAccess(gid, aid);
  const b = z.object({ label: z.string().trim().min(1).max(120).optional(), enabled: z.boolean().optional() }).parse(body);
  if (b.label !== undefined) await sql`UPDATE portal_access SET label = ${b.label} WHERE id = ${aid}`;
  if (b.enabled !== undefined) {
    await sql`UPDATE portal_access SET enabled = ${b.enabled} WHERE id = ${aid}`;
    if (!b.enabled) await sql`DELETE FROM portal_sessions WHERE access_id = ${aid}`;
  }
  changed(gid, "forms");
  return serializeAccess(await loadAccess(gid, aid));
}
export async function deleteAccess(uid: string, gid: string, aid: string) {
  await canWrite(uid, gid);
  await loadAccess(gid, aid);
  await sql`DELETE FROM portal_access WHERE id = ${aid}`;
  changed(gid, "forms");
  return { ok: true };
}

/** Erzeugt einen Magic-Link. Der Klartext-Token wird nur hier zurückgegeben und nie gespeichert. */
export async function createLink(uid: string, gid: string, aid: string, body: unknown) {
  await canWrite(uid, gid);
  const a = await loadAccess(gid, aid);
  if (!a.enabled) throw bad("Dieser Zugang ist deaktiviert");
  const b = z.object({ days: z.number().min(0).max(60).optional(), keep_others: z.boolean().optional() }).parse(body ?? {});
  const days = clampLinkDays(b.days);
  const tok = token(32);
  const exp = new Date(Date.now() + days * 86400_000);
  if (!b.keep_others) await sql`UPDATE portal_links SET revoked_at = now() WHERE access_id = ${aid} AND used_at IS NULL AND revoked_at IS NULL`;
  await sql`INSERT INTO portal_links (id, access_id, token_hash, expires_at, created_by) VALUES (${id()}, ${aid}, ${sha256Hex(tok)}, ${exp}, ${uid})`;
  changed(gid, "forms");
  return { path: `/portal/${tok}`, url: `${config.publicUrl.replace(/\/$/, "")}/portal/${tok}`, expires_at: exp.toISOString(), access_id: aid };
}
/** Alle offenen Links widerrufen und aktive Sitzungen beenden. */
export async function revokeAccess(uid: string, gid: string, aid: string) {
  await canWrite(uid, gid);
  await loadAccess(gid, aid);
  await sql`UPDATE portal_links SET revoked_at = now() WHERE access_id = ${aid} AND revoked_at IS NULL AND used_at IS NULL`;
  await sql`DELETE FROM portal_sessions WHERE access_id = ${aid}`;
  changed(gid, "forms");
  return { ok: true };
}

export async function customerDetail(uid: string, gid: string, aid: string) {
  await canWrite(uid, gid);
  const a = await loadAccess(gid, aid);
  await sql`UPDATE portal_messages SET read_at = now() WHERE access_id = ${aid} AND direction = 'in' AND read_at IS NULL`;
  const files = await sql`SELECT f.id, f.name, f.size, f.mime, pf.created_at AS shared_at FROM portal_files pf JOIN files f ON f.id = pf.file_id WHERE pf.access_id = ${aid} AND f.deleted_at IS NULL ORDER BY pf.created_at DESC`;
  const messages = await sql`SELECT m.id, m.direction, m.body, m.created_at, u.display_name AS author_name FROM portal_messages m LEFT JOIN users u ON u.id = m.author_id WHERE m.access_id = ${aid} ORDER BY m.created_at`;
  const links = await sql`SELECT id, expires_at, used_at, revoked_at, created_at FROM portal_links WHERE access_id = ${aid} ORDER BY created_at DESC LIMIT 10`;
  const docs = await accessDocuments(a);
  return serializeAccess(a, {
    files: files.map((f) => ({ ...f, size: Number(f.size) })), messages, links,
    documents: docs.map((d) => ({ id: d.id, kind: d.kind, number: d.number, status: d.status, gross_cents: d.gross_cents, issue_date: d.issue_date })),
  });
}

export async function shareFiles(uid: string, gid: string, aid: string, body: unknown) {
  await canWrite(uid, gid);
  await loadAccess(gid, aid);
  const { file_ids } = z.object({ file_ids: z.array(z.string().max(40)).min(1).max(50) }).parse(body);
  const ok = await sql`SELECT id FROM files WHERE id IN ${sql(file_ids)} AND guild_id = ${gid} AND complete AND deleted_at IS NULL AND channel_id IS NULL AND folder <> '/_assets'`;
  if (ok.length !== new Set(file_ids).size) throw bad("Mindestens eine Datei wurde im Laufwerk nicht gefunden");
  for (const f of ok) await sql`INSERT INTO portal_files (access_id, file_id, shared_by) VALUES (${aid}, ${f.id}, ${uid}) ON CONFLICT DO NOTHING`;
  changed(gid, "forms");
  return { shared: ok.length };
}
export async function unshareFile(uid: string, gid: string, aid: string, fid: string) {
  await canWrite(uid, gid);
  await loadAccess(gid, aid);
  await sql`DELETE FROM portal_files WHERE access_id = ${aid} AND file_id = ${fid}`;
  changed(gid, "forms");
  return { ok: true };
}
export async function teamMessage(uid: string, gid: string, aid: string, body: unknown) {
  await canWrite(uid, gid);
  await loadAccess(gid, aid);
  const { body: text } = z.object({ body: z.string().trim().min(1, "Nachricht fehlt").max(4000) }).parse(body);
  const mid = id();
  await sql`INSERT INTO portal_messages (id, access_id, guild_id, direction, body, author_id, read_at) VALUES (${mid}, ${aid}, ${gid}, 'out', ${text}, ${uid}, now())`;
  changed(gid, "forms");
  return { id: mid };
}
export async function unreadPortalCount(gid: string): Promise<number> {
  const [r] = await sql`SELECT count(*)::int AS n FROM portal_messages WHERE guild_id = ${gid} AND direction = 'in' AND read_at IS NULL`;
  return r?.n ?? 0;
}

// ------------------------------------------------------------------ Beleg-Auswahl (Isolation!)
type AccessRow = { id: string; guild_id: string; scope: string; contact_id: string | null; company_id: string | null };
/** Alle Belege, die zu GENAU diesem Zugang gehören – nie Entwürfe. */
async function accessDocuments(a: AccessRow, only?: string) {
  await refreshOverdue(a.guild_id);
  const rows = a.scope === "contact"
    ? await sql`SELECT * FROM biz_documents d WHERE d.guild_id = ${a.guild_id} AND d.status <> 'draft' AND d.kind IN ${sql(PORTAL_KINDS)} AND d.contact_id = ${a.contact_id}
        ${only ? sql`AND d.id = ${only}` : sql``} ORDER BY d.issue_date DESC NULLS LAST, d.created_at DESC`
    : await sql`SELECT * FROM biz_documents d WHERE d.guild_id = ${a.guild_id} AND d.status <> 'draft' AND d.kind IN ${sql(PORTAL_KINDS)}
        AND (d.company_id = ${a.company_id} OR d.contact_id IN (SELECT id FROM crm_contacts WHERE company_id = ${a.company_id} AND guild_id = ${a.guild_id}))
        ${only ? sql`AND d.id = ${only}` : sql``} ORDER BY d.issue_date DESC NULLS LAST, d.created_at DESC`;
  return normAll<any>(rows);
}

// ------------------------------------------------------------------ Kundenseite: Anmeldung per Magic-Link
export interface PortalCtx { access: AccessRow & { label: string }; sessionId: string }

/** Löst den Link ein (atomar, nur einmal). Antwortet bei jedem Fehler gleich (null) – kein Hinweis auf Ursache. */
export async function consumeLink(tok: string, ipHash: string): Promise<{ session: string; maxAgeSec: number } | null> {
  if (!TOKEN_RE.test(tok)) return null;
  const h = sha256Hex(tok);
  const [l] = await sql`UPDATE portal_links SET used_at = now() WHERE token_hash = ${h} AND used_at IS NULL AND revoked_at IS NULL AND expires_at > now()
    AND access_id IN (SELECT id FROM portal_access WHERE enabled) RETURNING access_id`;
  if (!l) return null;
  const sess = token(32);
  await sql`INSERT INTO portal_sessions (id, access_id, token_hash, ip_hash, expires_at) VALUES (${id()}, ${l.access_id}, ${sha256Hex(sess)}, ${ipHash}, ${new Date(Date.now() + SESSION_MAX_MS)})`;
  await sql`UPDATE portal_access SET last_seen_at = now() WHERE id = ${l.access_id}`;
  await sql`DELETE FROM portal_sessions WHERE access_id = ${l.access_id} AND expires_at < now()`;
  const [a] = await sql`SELECT guild_id FROM portal_access WHERE id = ${l.access_id}`;
  if (a) changed(a.guild_id, "forms");
  return { session: sess, maxAgeSec: Math.floor(SESSION_MAX_MS / 1000) };
}

export async function sessionFrom(tok: string | undefined): Promise<PortalCtx | null> {
  type SRow = any;
  if (!tok || !TOKEN_RE.test(tok)) return null;
  const [s] = await sql<SRow[]>`SELECT s.id, s.created_at, s.last_seen_at, s.expires_at, a.id AS aid, a.guild_id, a.scope, a.contact_id, a.company_id, a.label, a.enabled
    FROM portal_sessions s JOIN portal_access a ON a.id = s.access_id WHERE s.token_hash = ${sha256Hex(tok)}`;
  if (!s || !s.enabled || !sessionValid(s)) return null;
  if (Date.now() - new Date(s.last_seen_at).getTime() > 5 * 60_000) await sql`UPDATE portal_sessions SET last_seen_at = now() WHERE id = ${s.id}`;
  return { sessionId: s.id, access: { id: s.aid, guild_id: s.guild_id, scope: s.scope, contact_id: s.contact_id, company_id: s.company_id, label: s.label } };
}
export async function endSession(ctx: PortalCtx) { await sql`DELETE FROM portal_sessions WHERE id = ${ctx.sessionId}`; }

// ------------------------------------------------------------------ Kundenseite: Inhalte
const docOut = (d: any) => ({
  id: d.id, kind: d.kind, kind_label: KIND_LABEL[d.kind as DocKind] ?? d.kind, number: d.number, status: d.status, subject: d.subject, issue_date: d.issue_date, due_date: d.due_date,
  gross_cents: d.gross_cents, paid_cents: d.paid_cents ?? 0, currency: d.currency, can_decide: canDecide(d).ok && !(d.kind === "quote" && d.due_date && d.due_date < todayIso()),
  expired: d.kind === "quote" && d.status === "sent" && !!d.due_date && d.due_date < todayIso(),
});

export async function portalMe(ctx: PortalCtx) {
  const a = ctx.access;
  const profile = await getProfileRaw(a.guild_id);
  const docs = await accessDocuments(a);
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM portal_files WHERE access_id = ${a.id}`;
  const [{ m }] = await sql`SELECT count(*)::int AS m FROM portal_messages WHERE access_id = ${a.id} AND direction = 'out' AND read_at IS NULL`;
  return {
    customer: a.label, team: { name: profile.company_name || "", email: profile.email || "", phone: profile.phone || "", accent: /^#[0-9a-f]{6}$/i.test(profile.accent_color) ? profile.accent_color : "#0a84ff" },
    counts: { quotes: docs.filter((d) => d.kind === "quote" || d.kind === "order_confirmation").length, open_quotes: docs.filter((d) => docOut(d).can_decide).length, invoices: docs.filter((d) => d.kind === "invoice" || d.kind === "credit_note").length, open_invoices: docs.filter((d) => d.kind === "invoice" && ["sent", "overdue"].includes(d.status)).length, files: n, new_messages: m },
  };
}
export async function portalDocuments(ctx: PortalCtx) { return (await accessDocuments(ctx.access)).map(docOut); }

async function docFor(ctx: PortalCtx, did: string) {
  if (!/^[a-z0-9]{12,40}$/.test(did)) throw notFound();
  const [d] = await accessDocuments(ctx.access, did);
  if (!d) throw notFound(); // fremde und nicht existierende Belege sehen gleich aus
  return d;
}
/** Beleg inkl. Positionen – alle Felder, die der Kunde auf Papier ohnehin sieht. */
export async function portalDocument(ctx: PortalCtx, did: string) {
  const d = await docFor(ctx, did);
  const items = normAll<any>(await sql`SELECT * FROM biz_document_items WHERE document_id = ${did} ORDER BY position`);
  const totals = calcDocument({ items, discount_percent: d.discount_percent, small_business: d.small_business, tax_mode: d.tax_mode });
  const profile: any = d.profile_snapshot ?? (await getProfileRaw(d.guild_id));
  const [dec] = await sql`SELECT decision, signer_name, created_at FROM portal_decisions WHERE document_id = ${did}`;
  return {
    ...docOut(d), service_date: d.service_date, customer_no: d.customer_no, intro_text: d.intro_text, outro_text: d.outro_text, recipient: d.recipient,
    items: items.map((i) => ({ title: i.title, description: i.description, quantity: i.quantity, unit: i.unit, unit_price_cents: i.unit_price_cents, tax_rate: i.tax_rate, discount_percent: i.discount_percent })),
    totals, seller: sellerOf(profile), decision: dec ? { decision: dec.decision, signer_name: dec.signer_name, at: dec.created_at } : null,
  };
}
const sellerOf = (p: any) => ({ company_name: p.company_name, owner_name: p.owner_name, street: p.street, zip: p.zip, city: p.city, email: p.email, phone: p.phone, website: p.website, tax_number: p.tax_number, vat_id: p.vat_id, bank_name: p.bank_name, iban: p.iban, bic: p.bic, footer: p.footer });

export async function portalDocumentPdfData(ctx: PortalCtx, did: string): Promise<PdfDocData> {
  const d = await portalDocument(ctx, did);
  const lineNet = (it: any) => calcDocument({ items: [it], discount_percent: 0 }).net_cents;
  return {
    kind_label: d.kind_label, number: d.number ?? "", currency: d.currency, issue_date: d.issue_date, due_date: d.due_date, service_date: d.service_date, customer_no: d.customer_no,
    subject: d.subject, intro_text: d.intro_text, outro_text: d.outro_text, recipient: d.recipient ?? {}, seller: d.seller,
    items: d.items.map((i: any) => ({ ...i, net_cents: lineNet(i) })), totals: d.totals, paid_cents: d.paid_cents, payment_info: d.kind === "invoice",
  };
}

/** Kunde nimmt ein Angebot an / lehnt es ab. Atomar, nur aus „sent“, nur einmal. Schreibt Status + CRM-Verlauf + benachrichtigt das Team. */
export async function decide(ctx: PortalCtx, did: string, body: unknown, ipHash: string, userAgent: string) {
  const b = z.object({ decision: z.enum(["accepted", "declined"]), name: z.string().trim().max(120).optional(), note: z.string().trim().max(1000).optional() }).parse(body);
  const d = await docFor(ctx, did);
  const ck = canDecide(d);
  if (!ck.ok) throw bad(ck.reason === "kind" ? "Dieser Beleg kann nicht beantwortet werden." : d.status === "accepted" || d.status === "declined" ? "Zu diesem Angebot gibt es bereits eine Entscheidung." : "Dieses Angebot kann gerade nicht beantwortet werden.");
  if (d.kind === "quote" && d.due_date && d.due_date < todayIso()) throw bad("Dieses Angebot ist abgelaufen. Bitte melde dich beim Team.");
  if (b.decision === "accepted" && !(b.name ?? "").trim()) throw bad("Bitte gib zur Bestätigung deinen Namen ein.");
  const done = await sql.begin(async (tx: any) => {
    const [u] = await tx`UPDATE biz_documents SET status = ${b.decision}, updated_at = now() WHERE id = ${did} AND guild_id = ${ctx.access.guild_id} AND status = 'sent' RETURNING id`;
    if (!u) return false;
    await tx`INSERT INTO portal_decisions (id, access_id, document_id, decision, signer_name, note, ip_hash, user_agent) VALUES (${id()}, ${ctx.access.id}, ${did}, ${b.decision}, ${b.name ?? ""}, ${b.note ?? ""}, ${ipHash}, ${userAgent.slice(0, 200)})`;
    const verb = b.decision === "accepted" ? "angenommen" : "abgelehnt";
    await tx`INSERT INTO crm_activities (id, guild_id, type, body, contact_id, company_id, deal_id, subject)
      VALUES (${id()}, ${ctx.access.guild_id}, 'system', ${`${KIND_LABEL[d.kind as DocKind]} ${d.number} wurde im Kundenportal ${verb}${b.name ? ` (${b.name})` : ""}.${b.note ? `\nAnmerkung: ${b.note}` : ""}`}, ${d.contact_id ?? null}, ${d.company_id ?? null}, ${d.deal_id ?? null}, 'Kundenportal')`;
    return true;
  });
  if (!done) throw bad("Zu diesem Angebot gibt es bereits eine Entscheidung.");
  const accepted = b.decision === "accepted";
  const ids = new Set<string>([d.created_by, ...(await sql`SELECT created_by FROM portal_access WHERE id = ${ctx.access.id}`).map((r) => r.created_by)].filter(Boolean));
  const team = (await recipients(ctx.access.guild_id, { notify_user_ids: [...ids] })).length ? await recipients(ctx.access.guild_id, { notify_user_ids: [...ids] }) : await recipients(ctx.access.guild_id, { notify_user_ids: [] });
  for (const u of team) await notify(u, "approval", { title: `${KIND_LABEL[d.kind as DocKind]} ${d.number} ${accepted ? "angenommen" : "abgelehnt"}`, body: `${ctx.access.label}${b.note ? ` – ${b.note.slice(0, 200)}` : ""}`, guildId: ctx.access.guild_id, link: { guildId: ctx.access.guild_id, hub: "invoices" }, dedupeKey: `portal-decision:${did}` });
  changed(ctx.access.guild_id, "invoices", "crm", "forms");
  return { ok: true, status: b.decision };
}

export async function portalFiles(ctx: PortalCtx) {
  const rows = await sql`SELECT f.id, f.name, f.size, f.mime, pf.created_at AS shared_at FROM portal_files pf JOIN files f ON f.id = pf.file_id
    WHERE pf.access_id = ${ctx.access.id} AND f.deleted_at IS NULL AND f.complete ORDER BY pf.created_at DESC`;
  return rows.map((f) => ({ id: f.id, name: f.name, size: Number(f.size), mime: f.mime, shared_at: f.shared_at }));
}
export async function portalFile(ctx: PortalCtx, fid: string) {
  if (!/^[a-z0-9]{12,40}$/.test(fid)) throw notFound();
  const [f] = await sql`SELECT f.* FROM portal_files pf JOIN files f ON f.id = pf.file_id WHERE pf.access_id = ${ctx.access.id} AND pf.file_id = ${fid} AND f.deleted_at IS NULL AND f.complete`;
  if (!f) throw notFound();
  return f;
}

export async function portalMessages(ctx: PortalCtx) {
  const rows = await sql`SELECT id, direction, body, created_at FROM portal_messages WHERE access_id = ${ctx.access.id} ORDER BY created_at DESC LIMIT 200`;
  await sql`UPDATE portal_messages SET read_at = now() WHERE access_id = ${ctx.access.id} AND direction = 'out' AND read_at IS NULL`;
  return rows.reverse();
}
export async function portalPostMessage(ctx: PortalCtx, body: unknown) {
  const { body: text } = z.object({ body: z.string().trim().min(1, "Bitte schreibe eine Nachricht.").max(2000, "Die Nachricht ist zu lang (max. 2000 Zeichen).") }).parse(body);
  const [r] = await sql`SELECT count(*)::int AS n FROM portal_messages WHERE access_id = ${ctx.access.id} AND direction = 'in' AND created_at > now() - interval '1 hour'`;
  if (r.n >= 10) throw Object.assign(bad("Du hast in kurzer Zeit viele Nachrichten gesendet. Bitte versuche es später noch einmal."), { status: 429 });
  const a = ctx.access;
  const mid = id();
  await sql`INSERT INTO portal_messages (id, access_id, guild_id, direction, body) VALUES (${mid}, ${a.id}, ${a.guild_id}, 'in', ${text})`;
  await sql`INSERT INTO crm_activities (id, guild_id, type, body, contact_id, company_id, subject) VALUES (${id()}, ${a.guild_id}, 'note', ${text}, ${a.contact_id}, ${a.contact_id ? null : a.company_id}, 'Nachricht aus dem Kundenportal')`;
  for (const u of await recipients(a.guild_id, { notify_user_ids: [] })) await notify(u, "system", { title: `Portal-Nachricht von ${a.label}`, body: text.slice(0, 300), guildId: a.guild_id, link: { guildId: a.guild_id, hub: "forms" }, dedupeKey: `portal-msg:${mid}` });
  changed(a.guild_id, "forms", "crm");
  return { id: mid };
}

void norm;
