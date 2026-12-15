/** Angebote, Rechnungen, Gutschriften/Stornos und Firmenprofil. */
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { bad, notFound } from "../../lib/access.js";
import { canAdmin, canRead, canWrite, contactName, likeQ, nextCounter, norm, normAll, notify, todayIso, TZ } from "./util.js";
import { addDays, applyPayment, calcDocument, formatCustomerNo, formatDocNumber, KIND_LABEL, type DocKind } from "./calc.js";

// ------------------------------------------------------------------ Firmenprofil
const PROFILE_FIELDS = ["company_name", "owner_name", "street", "zip", "city", "country", "email", "phone", "website", "tax_number", "vat_id",
  "bank_name", "iban", "bic", "small_business", "payment_days", "quote_valid_days", "quote_prefix", "invoice_prefix", "credit_prefix", "footer",
  "quote_intro", "quote_outro", "invoice_intro", "invoice_outro", "logo_file_id", "accent_color",
  "confirmation_prefix", "customer_prefix", "number_digits", "number_with_year", "interest_percent", "layout", "dunning", "datev"] as const;
const JSON_FIELDS = new Set(["layout", "dunning", "datev"]);

const t = (max = 300) => z.string().trim().max(max);
const layoutInput = z.object({
  font: z.enum(["sans", "serif", "mono"]), logo_align: z.enum(["left", "right"]), logo_height: z.number().int().min(20).max(120), table_style: z.enum(["lines", "zebra", "minimal"]),
  show_bank: z.boolean(), show_qr_hint: z.boolean(), footer_columns: z.array(t(300)).max(3), header_text: t(300), margin: z.enum(["compact", "normal", "wide"]), title_size: z.number().int().min(14).max(36),
}).partial();
export const profileInput = z.object({
  company_name: t(200), owner_name: t(200), street: t(), zip: t(20), city: t(120), country: t(80), email: t(200), phone: t(80), website: t(),
  tax_number: t(60), vat_id: t(40), bank_name: t(120), iban: z.string().max(42).transform((s) => s.replace(/\s+/g, "").toUpperCase()), bic: t(15),
  small_business: z.boolean(), payment_days: z.number().int().min(0).max(365), quote_valid_days: z.number().int().min(1).max(365),
  quote_prefix: t(12), invoice_prefix: t(12), credit_prefix: t(12), footer: t(2000),
  quote_intro: t(4000), quote_outro: t(4000), invoice_intro: t(4000), invoice_outro: t(4000),
  logo_file_id: z.string().max(40).nullable(), accent_color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  confirmation_prefix: t(12), customer_prefix: t(12), number_digits: z.number().int().min(1).max(8), number_with_year: z.boolean(),
  interest_percent: z.number().min(0).max(30),
  layout: layoutInput, dunning: z.array(z.object({ name: t(60), after_days: z.number().int().min(0).max(365), fee_cents: z.number().int().min(0).max(1_000_00), deadline_days: z.number().int().min(1).max(90) })).max(6),
  datev: z.record(z.string(), z.union([z.number(), z.string()])),
}).partial();

export const DEFAULT_TEXTS = {
  quote_intro: "vielen Dank für Ihre Anfrage. Gerne unterbreiten wir Ihnen folgendes Angebot:",
  quote_outro: "Wir freuen uns auf Ihren Auftrag. Bei Fragen sind wir jederzeit für Sie da.",
  invoice_intro: "vielen Dank für Ihren Auftrag. Wir erlauben uns, folgende Leistungen in Rechnung zu stellen:",
  invoice_outro: "Vielen Dank für die gute Zusammenarbeit.",
};

export async function getProfileRaw(gid: string) {
  const [p] = await sql`SELECT * FROM biz_profiles WHERE guild_id = ${gid}`;
  if (p) { const n = norm<any>(p); n.interest_percent = Number(n.interest_percent ?? 0); return n; }
  const [g] = await sql`SELECT name FROM guilds WHERE id = ${gid}`;
  return {
    guild_id: gid, company_name: g?.name ?? "", owner_name: "", street: "", zip: "", city: "", country: "Deutschland", email: "", phone: "", website: "",
    tax_number: "", vat_id: "", bank_name: "", iban: "", bic: "", small_business: false, payment_days: 14, quote_valid_days: 30,
    quote_prefix: "AN-", invoice_prefix: "RE-", credit_prefix: "GS-", footer: "", ...DEFAULT_TEXTS, logo_file_id: null, accent_color: "#0a84ff", configured: false,
    confirmation_prefix: "AB-", customer_prefix: "", number_digits: 4, number_with_year: true, interest_percent: 0, layout: {}, dunning: [], datev: {},
  };
}
export async function getProfile(uid: string, gid: string) { await canRead(uid, gid); return getProfileRaw(gid); }

export async function saveProfile(uid: string, gid: string, body: unknown) {
  await canAdmin(uid, gid);
  const b = profileInput.parse(body);
  const cur = await getProfileRaw(gid);
  const row: any = { guild_id: gid };
  for (const k of PROFILE_FIELDS) { const v = (b as any)[k] !== undefined ? (b as any)[k] : cur[k]; row[k] = JSON_FIELDS.has(k) ? sql.json(v as any) : v; }
  await sql`INSERT INTO biz_profiles ${sql(row)} ON CONFLICT (guild_id) DO UPDATE SET ${sql(row, ...PROFILE_FIELDS)}, updated_at = now()`;
  notify(gid, "invoices");
  return getProfileRaw(gid);
}

// ------------------------------------------------------------------ Dokumente
const dateStr = z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal(""), z.null()]).optional().transform((v) => (v ? v : null));
export const itemInput = z.object({
  title: t(300).default(""), description: t(4000).default(""), quantity: z.coerce.number().min(-1e9).max(1e9).default(1),
  unit: t(30).default("Stk."), unit_price_cents: z.number().int().min(-1e12).max(1e12).default(0),
  tax_rate: z.union([z.literal(0), z.literal(7), z.literal(19)]).default(19), discount_percent: z.coerce.number().min(0).max(100).default(0),
});
export const recipientInput = z.object({
  name: t(200).default(""), company: t(200).default(""), contact: t(200).default(""), street: t(200).default(""), zip: t(20).default(""),
  city: t(120).default(""), country: t(80).default(""), email: t(200).default(""), vat_id: t(40).default(""),
}).partial();
export const documentInput = z.object({
  kind: z.enum(["quote", "order_confirmation", "invoice"]).optional(),
  tax_mode: z.enum(["standard", "reverse_charge", "eu_delivery", "export"]).optional(), buyer_reference: t(100).optional(), order_reference: t(100).optional(),
  company_id: z.string().max(40).nullable().optional(), contact_id: z.string().max(40).nullable().optional(), deal_id: z.string().max(40).nullable().optional(),
  recipient: recipientInput.optional(), subject: t(300).optional(),
  issue_date: dateStr, due_date: dateStr, service_date: dateStr, service_end: dateStr,
  intro_text: t(4000).optional(), outro_text: t(4000).optional(), discount_percent: z.coerce.number().min(0).max(100).optional(),
  items: z.array(itemInput).max(300).optional(),
});

const LIST_COLS = sql`d.id, d.kind, d.number, d.status, d.company_id, d.contact_id, d.deal_id, d.recipient, d.customer_no, d.subject, d.issue_date, d.due_date,
  d.net_cents, d.tax_cents, d.gross_cents, d.paid_cents, d.paid_at, d.from_document_id, d.created_at, d.updated_at, d.finalized_at, d.created_by`;

/** Offene Rechnungen mit überschrittener Fälligkeit automatisch auf „überfällig“ setzen. */
export async function refreshOverdue(gid: string) {
  await sql`UPDATE biz_documents SET status = 'overdue' WHERE guild_id = ${gid} AND kind = 'invoice' AND status = 'sent'
    AND due_date < (now() AT TIME ZONE ${TZ})::date AND paid_cents < gross_cents`;
}

export async function listDocuments(uid: string, gid: string, o: { kind?: string; status?: string; q?: string; company_id?: string; contact_id?: string } = {}) {
  await canRead(uid, gid);
  await refreshOverdue(gid);
  const rows = await sql`SELECT ${LIST_COLS} FROM biz_documents d WHERE d.guild_id = ${gid}
    ${o.kind ? sql`AND d.kind = ${o.kind}` : sql``}
    ${o.status ? sql`AND d.status = ${o.status}` : sql``}
    ${o.company_id ? sql`AND d.company_id = ${o.company_id}` : sql``}
    ${o.contact_id ? sql`AND d.contact_id = ${o.contact_id}` : sql``}
    ${o.q ? sql`AND (d.number ILIKE ${likeQ(o.q)} OR d.subject ILIKE ${likeQ(o.q)} OR d.recipient->>'name' ILIKE ${likeQ(o.q)} OR d.recipient->>'company' ILIKE ${likeQ(o.q)})` : sql``}
    ORDER BY coalesce(d.issue_date, d.created_at::date) DESC, d.created_at DESC LIMIT 2000`;
  return normAll(rows);
}

export async function loadDoc(gid: string, did: string) {
  const [d] = await sql`SELECT * FROM biz_documents WHERE id = ${did} AND guild_id = ${gid}`;
  if (!d) throw notFound("Dokument nicht gefunden");
  return norm<any>(d);
}

export async function getDocument(uid: string, gid: string, did: string) {
  await canRead(uid, gid);
  await refreshOverdue(gid);
  const d = await loadDoc(gid, did);
  const items = normAll(await sql`SELECT * FROM biz_document_items WHERE document_id = ${did} ORDER BY position`);
  const payments = normAll(await sql`SELECT * FROM biz_payments WHERE document_id = ${did} ORDER BY paid_on, created_at`);
  const related = normAll(await sql`SELECT id, kind, number, status FROM biz_documents WHERE guild_id = ${gid} AND (from_document_id = ${did} OR id = ${d.from_document_id ?? ""})`);
  const profile = d.profile_snapshot ?? (await getProfileRaw(gid));
  const dunnings = normAll(await sql`SELECT * FROM biz_dunnings WHERE document_id = ${did} ORDER BY level, created_at`);
  return { ...d, items, payments, related, profile, totals: calcDocument({ items, discount_percent: d.discount_percent, small_business: d.small_business, tax_mode: d.tax_mode }), dunnings };
}

/** Empfänger-Snapshot aus dem CRM bauen (Firmenadresse, sonst Kontaktadresse). */
export async function recipientFromCrm(gid: string, company_id?: string | null, contact_id?: string | null) {
  const [co] = company_id ? await sql`SELECT * FROM crm_companies WHERE id = ${company_id} AND guild_id = ${gid}` : [];
  const [c] = contact_id ? await sql`SELECT * FROM crm_contacts WHERE id = ${contact_id} AND guild_id = ${gid}` : [];
  if (company_id && !co) throw bad("Firma nicht gefunden");
  if (contact_id && !c) throw bad("Kontakt nicht gefunden");
  if (!co && !c) return null;
  const addr = co && co.street ? co : c && c.street ? c : co ?? c;
  return {
    company: co?.name ?? "", contact: c ? contactName(c) : "", name: co?.name ?? (c ? contactName(c) : ""),
    street: addr?.street ?? "", zip: addr?.zip ?? "", city: addr?.city ?? "", country: addr?.country === "Deutschland" ? "" : addr?.country ?? "",
    email: c?.email || co?.email || "", vat_id: co?.vat_id ?? "",
  };
}

async function writeItems(tx: any, did: string, items: z.infer<typeof itemInput>[]) {
  await tx`DELETE FROM biz_document_items WHERE document_id = ${did}`;
  if (!items.length) return;
  await tx`INSERT INTO biz_document_items ${tx(items.map((it, i) => ({ id: id(), document_id: did, position: i, ...it })))}`;
}

function totalsOf(items: any[], discount: number, small: boolean, tax_mode = "standard") {
  const c = calcDocument({ items, discount_percent: discount, small_business: small, tax_mode });
  return { net_cents: c.net_cents, tax_cents: c.tax_cents, gross_cents: c.gross_cents, tax_breakdown: sql.json(c.tax_groups as any) };
}

export const AB_INTRO = "vielen Dank für Ihren Auftrag. Wir bestätigen die Bestellung wie folgt:";
export const AB_OUTRO = "Wir freuen uns auf die Zusammenarbeit und melden uns bei Rückfragen.";
export async function createDocument(uid: string, gid: string, body: unknown, actor = uid, extra?: Record<string, unknown>) {
  await canWrite(uid, gid);
  const b = documentInput.parse(body);
  const kind: DocKind = b.kind ?? "invoice";
  const profile = await getProfileRaw(gid);
  const fromCrm = await recipientFromCrm(gid, b.company_id, b.contact_id);
  if (b.deal_id) { const [d] = await sql`SELECT 1 FROM crm_deals WHERE id = ${b.deal_id} AND guild_id = ${gid}`; if (!d) throw bad("Deal nicht gefunden"); }
  const recipient = { ...(fromCrm ?? {}), ...Object.fromEntries(Object.entries(b.recipient ?? {}).filter(([, v]) => v)) };
  const items = b.items ?? [];
  const did = id();
  const discount = b.discount_percent ?? 0;
  await sql.begin(async (tx: any) => {
    await tx`INSERT INTO biz_documents ${tx({
      id: did, guild_id: gid, kind, status: "draft", company_id: b.company_id ?? null, contact_id: b.contact_id ?? null, deal_id: b.deal_id ?? null,
      recipient: tx.json(recipient), subject: b.subject ?? KIND_LABEL[kind], tax_mode: b.tax_mode ?? "standard", buyer_reference: b.buyer_reference ?? "", order_reference: b.order_reference ?? "",
      issue_date: b.issue_date ?? null, due_date: b.due_date ?? null, service_date: b.service_date ?? null, service_end: b.service_end ?? null,
      intro_text: b.intro_text ?? (kind === "quote" ? profile.quote_intro : kind === "order_confirmation" ? AB_INTRO : profile.invoice_intro),
      outro_text: b.outro_text ?? (kind === "quote" ? profile.quote_outro : kind === "order_confirmation" ? AB_OUTRO : profile.invoice_outro),
      discount_percent: discount, small_business: profile.small_business, created_by: actor, ...(extra ?? {}),
      ...totalsOf(items, discount, profile.small_business, b.tax_mode ?? "standard"),
    })}`;
    await writeItems(tx, did, items);
  });
  notify(gid, "invoices");
  return getDocument(uid, gid, did);
}

export async function updateDocument(uid: string, gid: string, did: string, body: unknown) {
  await canWrite(uid, gid);
  const b = documentInput.parse(body);
  const cur = await loadDoc(gid, did);
  if (cur.status !== "draft") throw bad("Finalisierte Dokumente können nicht mehr bearbeitet werden – nutze Storno oder Duplizieren");
  const profile = await getProfileRaw(gid);
  const patch: Record<string, unknown> = {};
  for (const k of ["subject", "issue_date", "due_date", "service_date", "service_end", "intro_text", "outro_text", "discount_percent", "company_id", "contact_id", "deal_id", "tax_mode", "buyer_reference", "order_reference"] as const)
    if ((b as any)[k] !== undefined) patch[k] = (b as any)[k];
  if (b.company_id !== undefined || b.contact_id !== undefined) await recipientFromCrm(gid, b.company_id ?? cur.company_id, b.contact_id ?? cur.contact_id);
  if (b.recipient) patch.recipient = sql.json(b.recipient as any);
  await sql.begin(async (tx: any) => {
    if (b.items) await writeItems(tx, did, b.items);
    const items = b.items ?? normAll(await tx`SELECT * FROM biz_document_items WHERE document_id = ${did}`);
    Object.assign(patch, { small_business: profile.small_business }, totalsOf(items, Number(patch.discount_percent ?? cur.discount_percent), profile.small_business, String(patch.tax_mode ?? cur.tax_mode ?? "standard")));
    await tx`UPDATE biz_documents SET ${tx(patch)}, updated_at = now() WHERE id = ${did}`;
  });
  notify(gid, "invoices");
  return getDocument(uid, gid, did);
}

export async function deleteDocument(uid: string, gid: string, did: string) {
  await canWrite(uid, gid);
  const cur = await loadDoc(gid, did);
  if (cur.status !== "draft") throw bad("Nur Entwürfe können gelöscht werden – finalisierte Rechnungen bitte stornieren");
  await sql`DELETE FROM biz_documents WHERE id = ${did}`;
  notify(gid, "invoices");
  return { ok: true };
}

/** Nummer vergeben (atomar, lückenlos pro Jahr), Summen festschreiben, sperren. */
async function finalizeTx(tx: any, gid: string, did: string, applyCredit = true) {
  const [d] = await tx`SELECT * FROM biz_documents WHERE id = ${did} AND guild_id = ${gid} FOR UPDATE`;
  if (!d) throw notFound("Dokument nicht gefunden");
  if (d.status !== "draft") throw bad("Dokument ist bereits finalisiert");
  const items = normAll(await tx`SELECT * FROM biz_document_items WHERE document_id = ${did} ORDER BY position`);
  if (!items.length) throw bad("Mindestens eine Position nötig");
  if (!d.recipient?.name && !d.recipient?.company) throw bad("Empfänger fehlt");
  const profile = await getProfileRaw(gid);
  const issue = d.issue_date ? norm<any>({ issue_date: d.issue_date }).issue_date : todayIso();
  const due = d.due_date ? norm<any>({ due_date: d.due_date }).due_date
    : d.kind === "quote" ? addDays(issue, profile.quote_valid_days) : d.kind === "invoice" ? addDays(issue, profile.payment_days) : null;
  const year = Number(issue.slice(0, 4));
  const prefix = d.kind === "quote" ? profile.quote_prefix : d.kind === "order_confirmation" ? profile.confirmation_prefix : d.kind === "invoice" ? profile.invoice_prefix : profile.credit_prefix;
  const withYear = profile.number_with_year !== false;
  const number = formatDocNumber(prefix, year, await nextCounter(tx, gid, d.kind, withYear ? year : 0), { digits: profile.number_digits, withYear });
  // Kundennummer erst für echte Kunden vergeben
  let customer_no = d.customer_no as string;
  const target = d.company_id ? { table: "crm_companies", id: d.company_id } : d.contact_id ? { table: "crm_contacts", id: d.contact_id } : null;
  if (target && !customer_no) {
    const [row] = await tx`SELECT customer_no FROM ${tx(target.table)} WHERE id = ${target.id}`;
    let no = row?.customer_no as number | null;
    if (row && !no) { no = 10000 + (await nextCounter(tx, gid, "customer", 0)); await tx`UPDATE ${tx(target.table)} SET customer_no = ${no} WHERE id = ${target.id}`; }
    if (no) customer_no = formatCustomerNo(profile.customer_prefix ?? "", no);
  }
  const { configured: _c, ...snap } = profile as any;
  await tx`UPDATE biz_documents SET ${tx({
    number, status: "sent", issue_date: issue, due_date: due, customer_no, finalized_at: new Date(),
    small_business: profile.small_business, profile_snapshot: tx.json(snap), ...totalsOf(items, Number(d.discount_percent), profile.small_business, d.tax_mode),
  })}, updated_at = now() WHERE id = ${did}`;
  // Gutschrift zu einer Rechnung: Betrag wird auf der Originalrechnung als „Gutschrift verrechnet“ gebucht
  if (applyCredit && d.kind === "credit_note" && d.from_document_id) {
    const [o] = await tx`SELECT * FROM biz_documents WHERE id = ${d.from_document_id} AND guild_id = ${gid} FOR UPDATE`;
    const credit = -Number((await tx`SELECT gross_cents FROM biz_documents WHERE id = ${did}`)[0].gross_cents);
    if (o && o.kind === "invoice" && ["sent", "overdue"].includes(o.status) && credit > 0) {
      const open = Number(o.gross_cents) - Number(o.paid_cents);
      const amount = Math.min(credit, open);
      if (amount > 0) {
        const p = applyPayment({ gross_cents: Number(o.gross_cents), paid_cents: Number(o.paid_cents), status: o.status }, amount);
        await tx`INSERT INTO biz_payments (id, document_id, amount_cents, paid_on, note, kind) VALUES (${id()}, ${o.id}, ${amount}, ${issue}, ${"Gutschrift " + number}, 'credit')`;
        await tx`UPDATE biz_documents SET paid_cents = ${p.paid_cents}, status = ${p.status}, paid_at = ${p.fully_paid ? tx`now()` : null}, updated_at = now() WHERE id = ${o.id}`;
      }
    }
  }
  return number;
}

export async function finalizeDocument(uid: string, gid: string, did: string) {
  await canWrite(uid, gid);
  await sql.begin((tx: any) => finalizeTx(tx, gid, did));
  notify(gid, "invoices");
  return getDocument(uid, gid, did);
}

export async function setStatus(uid: string, gid: string, did: string, body: unknown) {
  await canWrite(uid, gid);
  const { status } = z.object({ status: z.enum(["sent", "accepted", "declined"]) }).parse(body);
  const d = await loadDoc(gid, did);
  if (d.status === "draft") throw bad("Erst finalisieren");
  if (!["quote", "order_confirmation"].includes(d.kind) && status !== "sent") throw bad("Nur Angebote und Auftragsbestätigungen können angenommen oder abgelehnt werden");
  if (status === "sent") await sql`UPDATE biz_documents SET sent_at = now(), updated_at = now() WHERE id = ${did}`;
  else await sql`UPDATE biz_documents SET status = ${status}, updated_at = now() WHERE id = ${did}`;
  notify(gid, "invoices");
  return getDocument(uid, gid, did);
}

async function copyDocument(uid: string, gid: string, src: any, kind: DocKind, extra: Record<string, unknown>, actor: string) {
  const items = (await sql`SELECT title, description, quantity, unit, unit_price_cents, tax_rate, discount_percent FROM biz_document_items WHERE document_id = ${src.id} ORDER BY position`)
    .map((r) => ({ ...norm<any>(r) }));
  return createDocument(uid, gid, {
    kind, company_id: src.company_id, contact_id: src.contact_id, deal_id: src.deal_id, recipient: src.recipient, subject: src.subject,
    discount_percent: Number(src.discount_percent), service_date: src.service_date, service_end: src.service_end, tax_mode: src.tax_mode,
    buyer_reference: src.buyer_reference, order_reference: src.order_reference, items, ...extra,
  }, actor);
}

/** Kette Angebot → Auftragsbestätigung → Rechnung. Positionen werden übernommen, das Quelldokument gilt als angenommen. */
export async function convertQuote(uid: string, gid: string, did: string, actor = uid, target: "invoice" | "order_confirmation" = "invoice") {
  await canWrite(uid, gid);
  const q = await loadDoc(gid, did);
  if (!["quote", "order_confirmation"].includes(q.kind)) throw bad("Nur Angebote und Auftragsbestätigungen können umgewandelt werden");
  if (q.kind === "order_confirmation" && target === "order_confirmation") throw bad("Das ist schon eine Auftragsbestätigung");
  if (q.status === "declined") throw bad("Abgelehnte Dokumente können nicht umgewandelt werden");
  if (q.status === "draft") throw bad("Erst finalisieren");
  const profile = await getProfileRaw(gid);
  const doc = await copyDocument(uid, gid, q, target, target === "invoice"
    ? { subject: q.number ? `Rechnung zu ${KIND_LABEL[q.kind as DocKind]} ${q.number}` : q.subject.replace(/^(Angebot|Auftragsbestätigung)/, "Rechnung"), intro_text: profile.invoice_intro, outro_text: profile.invoice_outro }
    : { subject: q.number ? `Auftragsbestätigung zu Angebot ${q.number}` : "Auftragsbestätigung", intro_text: AB_INTRO, outro_text: AB_OUTRO }, actor);
  await sql`UPDATE biz_documents SET from_document_id = ${did} WHERE id = ${doc.id}`;
  if (q.status === "sent") await sql`UPDATE biz_documents SET status = 'accepted', updated_at = now() WHERE id = ${did}`;
  if (q.deal_id && target === "order_confirmation") await sql`UPDATE crm_deals SET probability = greatest(probability, 90), updated_at = now() WHERE id = ${q.deal_id} AND stage NOT IN ('gewonnen','verloren')`;
  notify(gid, "invoices");
  return getDocument(uid, gid, doc.id);
}

export async function duplicateDocument(uid: string, gid: string, did: string, actor = uid) {
  await canWrite(uid, gid);
  const d = await loadDoc(gid, did);
  return copyDocument(uid, gid, d, d.kind === "credit_note" ? "invoice" : (d.kind as DocKind), { intro_text: d.intro_text, outro_text: d.outro_text }, actor);
}

export async function payDocument(uid: string, gid: string, did: string, body: unknown, actor = uid) {
  await canWrite(uid, gid);
  const b = z.object({ amount_cents: z.number().int().positive().optional(), paid_on: dateStr, note: t(300).optional() }).parse(body ?? {});
  const res = await sql.begin(async (tx: any) => {
    const [d] = await tx`SELECT * FROM biz_documents WHERE id = ${did} AND guild_id = ${gid} FOR UPDATE`;
    if (!d) throw notFound("Dokument nicht gefunden");
    if (d.kind !== "invoice") throw bad("Nur Rechnungen können bezahlt werden");
    if (!["sent", "overdue"].includes(d.status)) throw bad(d.status === "draft" ? "Rechnung erst finalisieren" : "Rechnung ist nicht offen");
    const gross = Number(d.gross_cents), paidBefore = Number(d.paid_cents);
    const amount = b.amount_cents ?? gross - paidBefore;
    if (amount <= 0) throw bad("Nichts mehr offen");
    const p = applyPayment({ gross_cents: gross, paid_cents: paidBefore, status: d.status }, amount);
    const paidOn = b.paid_on ?? todayIso();
    await tx`INSERT INTO biz_payments (id, document_id, amount_cents, paid_on, note, created_by) VALUES (${id()}, ${did}, ${amount}, ${paidOn}, ${b.note ?? ""}, ${actor})`;
    await tx`UPDATE biz_documents SET paid_cents = ${p.paid_cents}, status = ${p.status},
      paid_at = ${p.fully_paid ? tx`(${paidOn}::date + time '12:00') AT TIME ZONE ${TZ}` : null}, updated_at = now() WHERE id = ${did}`;
    return p;
  });
  notify(gid, "invoices");
  return { ...(await getDocument(uid, gid, did)), fully_paid: res.fully_paid };
}

/** Storno: Angebot → abgelehnt; Rechnung (finalisiert) → Stornorechnung (Gutschrift mit negativen Positionen) + Original storniert. */
export async function cancelDocument(uid: string, gid: string, did: string, actor = uid) {
  await canWrite(uid, gid);
  const d = await loadDoc(gid, did);
  if (d.status === "draft") throw bad("Entwürfe einfach löschen");
  if (d.kind === "quote" || d.kind === "order_confirmation") { await sql`UPDATE biz_documents SET status = 'declined', updated_at = now() WHERE id = ${did}`; notify(gid, "invoices"); return getDocument(uid, gid, did); }
  if (d.kind !== "invoice") throw bad("Gutschriften können nicht storniert werden");
  if (d.status === "canceled") throw bad("Bereits storniert");
  const items = (await sql`SELECT title, description, quantity, unit, unit_price_cents, tax_rate, discount_percent FROM biz_document_items WHERE document_id = ${did} ORDER BY position`).map((r) => norm<any>(r));
  const cnId = id();
  await sql.begin(async (tx: any) => {
    await tx`INSERT INTO biz_documents ${tx({
      id: cnId, guild_id: gid, kind: "credit_note", status: "draft", company_id: d.company_id, contact_id: d.contact_id, deal_id: d.deal_id,
      recipient: tx.json(d.recipient), customer_no: d.customer_no, subject: `Stornorechnung zu ${d.number}`, issue_date: todayIso(),
      service_date: d.service_date, service_end: d.service_end, intro_text: `hiermit stornieren wir die Rechnung ${d.number} vom ${fmtDe(d.issue_date)} vollständig.`,
      outro_text: Number(d.paid_cents) > 0 ? "Bereits geleistete Zahlungen erstatten wir Ihnen zeitnah." : "", discount_percent: d.discount_percent,
      small_business: d.small_business, from_document_id: did, created_by: actor, tax_mode: d.tax_mode, buyer_reference: d.buyer_reference, order_reference: d.order_reference,
    })}`;
    await writeItems(tx, cnId, items.map((it) => ({ ...it, quantity: -Number(it.quantity), unit_price_cents: Number(it.unit_price_cents), discount_percent: Number(it.discount_percent) })));
    await finalizeTx(tx, gid, cnId, false);
    await tx`UPDATE biz_documents SET status = 'canceled', canceled_at = now(), updated_at = now() WHERE id = ${did}`;
  });
  notify(gid, "invoices");
  return getDocument(uid, gid, cnId);
}
/** Gutschrift zu einer bestehenden Rechnung (ganz oder einzelne Positionen/Mengen), als Entwurf. Rechnung bleibt gültig; nach dem Finalisieren wird der Betrag auf der Rechnung verrechnet. */
export async function createCreditNote(uid: string, gid: string, did: string, body: unknown, actor = uid) {
  await canWrite(uid, gid);
  const b = z.object({ lines: z.array(z.object({ position: z.number().int().min(0), quantity: z.number().positive().max(1e9) })).max(300).optional(), reason: t(500).optional() }).parse(body ?? {});
  const d = await loadDoc(gid, did);
  if (d.kind !== "invoice") throw bad("Gutschriften gibt es nur zu Rechnungen");
  if (d.status === "draft") throw bad("Rechnung erst finalisieren");
  if (d.status === "canceled") throw bad("Die Rechnung ist bereits storniert");
  const rows = (await sql`SELECT title, description, quantity, unit, unit_price_cents, tax_rate, discount_percent FROM biz_document_items WHERE document_id = ${did} ORDER BY position`).map((r) => norm<any>(r));
  let items = rows.map((it) => ({ ...it, quantity: -Number(it.quantity) }));
  if (b.lines?.length) {
    items = b.lines.map((l) => {
      const it = rows[l.position];
      if (!it) throw bad(`Position ${l.position + 1} gibt es nicht`);
      if (l.quantity > Number(it.quantity)) throw bad(`Position ${l.position + 1}: höchstens ${it.quantity} ${it.unit} gutschreibbar`);
      return { ...it, quantity: -l.quantity };
    });
  }
  const cn = await createDocument(uid, gid, {
    kind: "invoice", company_id: d.company_id, contact_id: d.contact_id, deal_id: d.deal_id, recipient: d.recipient, subject: `Gutschrift zu Rechnung ${d.number}`, issue_date: todayIso(),
    service_date: d.service_date, service_end: d.service_end, discount_percent: Number(d.discount_percent), tax_mode: d.tax_mode, buyer_reference: d.buyer_reference, order_reference: d.order_reference,
    intro_text: `hiermit schreiben wir Ihnen zur Rechnung ${d.number} vom ${fmtDe(d.issue_date)} folgende Positionen gut${b.reason ? ` (${b.reason})` : ""}:`,
    outro_text: "Der Betrag wird mit offenen Forderungen verrechnet bzw. erstattet.", items,
  }, actor, { kind: "credit_note", from_document_id: did });
  notify(gid, "invoices");
  return cn;
}

/** Zahlung wieder entfernen (Fehlbuchung). Gutschrift-Verrechnungen lassen sich nicht einzeln löschen. */
export async function deletePayment(uid: string, gid: string, did: string, pid: string) {
  await canWrite(uid, gid);
  await sql.begin(async (tx: any) => {
    const [d] = await tx`SELECT * FROM biz_documents WHERE id = ${did} AND guild_id = ${gid} FOR UPDATE`;
    if (!d) throw notFound("Dokument nicht gefunden");
    const [p] = await tx`SELECT * FROM biz_payments WHERE id = ${pid} AND document_id = ${did}`;
    if (!p) throw notFound("Zahlung nicht gefunden");
    if (p.kind === "credit") throw bad("Gutschrift-Verrechnungen können nicht gelöscht werden");
    if (d.status === "canceled") throw bad("Die Rechnung ist storniert");
    await tx`DELETE FROM biz_payments WHERE id = ${pid}`;
    const paid = Math.max(0, Number(d.paid_cents) - Number(p.amount_cents));
    const status = paid >= Number(d.gross_cents) ? "paid" : "sent";
    await tx`UPDATE biz_documents SET paid_cents = ${paid}, status = ${status}, paid_at = ${status === "paid" ? tx`paid_at` : null}, updated_at = now() WHERE id = ${did}`;
  });
  await refreshOverdue(gid);
  notify(gid, "invoices");
  return getDocument(uid, gid, did);
}

const fmtDe = (iso?: string | null) => (iso ? iso.split("-").reverse().join(".") : "");

// ------------------------------------------------------------------ Kennzahlen (Vertrag)
export async function invoicesSummary(uid: string, gid: string) {
  await canRead(uid, gid);
  await refreshOverdue(gid);
  const monthly = await sql`
    WITH m AS (SELECT generate_series(date_trunc('month', now() AT TIME ZONE ${TZ}) - interval '11 months', date_trunc('month', now() AT TIME ZONE ${TZ}), interval '1 month') AS m)
    SELECT to_char(m.m, 'YYYY-MM') AS month, coalesce(sum(d.net_cents), 0)::bigint AS cents
    FROM m LEFT JOIN biz_documents d ON d.guild_id = ${gid} AND d.kind = 'invoice' AND d.status = 'paid' AND date_trunc('month', d.paid_at AT TIME ZONE ${TZ}) = m.m
    GROUP BY m.m ORDER BY m.m`;
  const [o] = await sql`SELECT
      coalesce(sum(gross_cents - paid_cents) FILTER (WHERE status IN ('sent','overdue')), 0)::bigint AS outstanding,
      count(*) FILTER (WHERE status = 'overdue')::int AS overdue_count,
      coalesce(sum(gross_cents - paid_cents) FILTER (WHERE status = 'overdue'), 0)::bigint AS overdue_cents
    FROM biz_documents WHERE guild_id = ${gid} AND kind = 'invoice'`;
  const months = monthly.map((r) => ({ month: r.month as string, cents: Number(r.cents) }));
  return {
    revenueThisMonthCents: months[months.length - 1]?.cents ?? 0,
    revenueLastMonthCents: months[months.length - 2]?.cents ?? 0,
    outstandingCents: Number(o.outstanding),
    overdueCount: o.overdue_count,
    overdueCents: Number(o.overdue_cents),
    monthly: months,
  };
}
