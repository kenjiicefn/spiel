/** CRM & Rechnungen „Plus“: Vorlagen, Katalog, wiederkehrende Rechnungen, Mahnwesen, E-Rechnung, DATEV, USt, Nummernkreise, Duplikate, CSV. */
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { bad, notFound } from "../../lib/access.js";
import { canAdmin, canRead, canWrite, contactName, likeQ, norm, normAll, notify, todayIso, TZ } from "./util.js";
import { addDays, formatCents, formatDocNumber, parseCsv, parseMoney, toCsv } from "./calc.js";
import * as inv from "./invoiceService.js";
import {
  DEFAULT_TEMPLATES, INTERVAL_LABEL, buildXRechnungUbl, companyDuplicates, contactDuplicates, daysBetween, datevCsv, datevRows, dueOccurrences, interestCents, normName,
  normalizeDatev, normalizeDunning, occurrence, renderTemplate, salutation, suggestDunning, vatReport, type DunningLevel, type IntervalUnit, type XrInput,
} from "./plus.js";

const t = (max = 300) => z.string().trim().max(max);
const fmtDe = (iso?: string | null) => (iso ? iso.split("-").reverse().join(".") : "");
const isoOf = (v: any) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : null);
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

// ------------------------------------------------------------------ Vorlagen
async function ensureTemplates(gid: string) {
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM crm_templates WHERE guild_id = ${gid}`;
  if (n > 0) return;
  await sql`INSERT INTO crm_templates ${sql(DEFAULT_TEMPLATES.map((d) => ({ id: id(), guild_id: gid, ...d })))}`;
}
export async function listTemplates(uid: string, gid: string, kind?: string) {
  await canRead(uid, gid);
  await ensureTemplates(gid);
  return normAll(await sql`SELECT id, kind, key, name, subject, body, updated_at FROM crm_templates WHERE guild_id = ${gid} ${kind ? sql`AND kind = ${kind}` : sql``} ORDER BY kind, key, lower(name)`);
}
const templateInput = z.object({ kind: z.enum(["email", "text", "dunning", "document"]).default("email"), name: t(120).min(1, "Name fehlt"), subject: t(300).default(""), body: t(20000).default("") });
export async function saveTemplate(uid: string, gid: string, tid: string | null, body: unknown) {
  await canWrite(uid, gid);
  const b = (tid ? templateInput.partial() : templateInput).parse(body) as any;
  if (tid) {
    const [r] = Object.keys(b).length ? await sql`UPDATE crm_templates SET ${sql(b)}, updated_at = now() WHERE id = ${tid} AND guild_id = ${gid} RETURNING *` : [];
    if (!r) throw notFound("Vorlage nicht gefunden");
    notify(gid, "crm"); return norm(r);
  }
  const [r] = await sql`INSERT INTO crm_templates ${sql({ id: id(), guild_id: gid, created_by: uid, ...b })} RETURNING *`;
  notify(gid, "crm");
  return norm(r);
}
export async function deleteTemplate(uid: string, gid: string, tid: string) {
  await canWrite(uid, gid);
  const [r] = await sql`SELECT key FROM crm_templates WHERE id = ${tid} AND guild_id = ${gid}`;
  if (!r) throw notFound("Vorlage nicht gefunden");
  if (r.key) throw bad("System-Vorlagen (Mahnwesen) kannst du ändern, aber nicht löschen");
  await sql`DELETE FROM crm_templates WHERE id = ${tid}`;
  notify(gid, "crm");
  return { ok: true };
}

/** Platzhalter-Werte aus Dokument/Kontakt/Firma/Deal und Absender zusammenstellen. */
export async function templateVars(uid: string, gid: string, o: { document_id?: string | null; contact_id?: string | null; company_id?: string | null; deal_id?: string | null }) {
  const profile = await inv.getProfileRaw(gid);
  const [me] = await sql`SELECT display_name FROM users WHERE id = ${uid}`;
  let contact_id = o.contact_id ?? null, company_id = o.company_id ?? null;
  const vars: Record<string, string> = {
    absender: me?.display_name ?? "", firma: profile.company_name, iban: profile.iban, bic: profile.bic, datum: fmtDe(todayIso()),
  };
  if (o.deal_id) {
    const [d] = await sql`SELECT title, contact_id, company_id FROM crm_deals WHERE id = ${o.deal_id} AND guild_id = ${gid}`;
    if (d) { vars.deal = d.title; contact_id ??= d.contact_id; company_id ??= d.company_id; }
  }
  if (o.document_id) {
    const d = await inv.loadDoc(gid, o.document_id);
    contact_id ??= d.contact_id; company_id ??= d.company_id;
    const open = Number(d.gross_cents) - Number(d.paid_cents);
    Object.assign(vars, {
      rechnungsnummer: d.number ?? "", betrag: formatCents(Number(d.gross_cents)), offen: formatCents(open), faellig: fmtDe(isoOf(d.due_date)),
      tage_ueberfaellig: String(Math.max(0, d.due_date ? daysBetween(isoOf(d.due_date)!, todayIso()) : 0)),
    });
    const r = d.recipient ?? {};
    vars.kunde = r.company || r.name || "";
    if (r.contact && !contact_id) { const [f, ...rest] = String(r.contact).split(" "); vars.vorname = f; vars.nachname = rest.join(" "); }
  }
  if (contact_id) {
    const [c] = await sql`SELECT first_name, last_name, company_id FROM crm_contacts WHERE id = ${contact_id} AND guild_id = ${gid}`;
    if (c) { vars.vorname = c.first_name; vars.nachname = c.last_name; vars.ansprechpartner = contactName(c); vars.anrede = salutation(c.first_name, c.last_name); company_id ??= c.company_id; }
  }
  if (company_id) { const [co] = await sql`SELECT name FROM crm_companies WHERE id = ${company_id} AND guild_id = ${gid}`; if (co) vars.kunde ||= co.name; }
  if (!vars.anrede) vars.anrede = vars.vorname || vars.nachname ? salutation(vars.vorname ?? "", vars.nachname ?? "") : "Guten Tag";
  vars.kunde ||= vars.ansprechpartner ?? "";
  vars.ansprechpartner ||= vars.kunde;
  return vars;
}
export async function renderStoredTemplate(uid: string, gid: string, tid: string, ctx: any) {
  await canRead(uid, gid);
  const [tpl] = await sql`SELECT * FROM crm_templates WHERE id = ${tid} AND guild_id = ${gid}`;
  if (!tpl) throw notFound("Vorlage nicht gefunden");
  const vars = await templateVars(uid, gid, ctx ?? {});
  const subject = renderTemplate(tpl.subject, vars), body = renderTemplate(tpl.body, vars);
  return { subject: subject.text, body: body.text, missing: [...new Set([...subject.missing, ...body.missing])], to: await recipientEmail(gid, ctx ?? {}) };
}
async function recipientEmail(gid: string, o: any): Promise<string> {
  if (o.document_id) { const d = await inv.loadDoc(gid, o.document_id); if (d.recipient?.email) return d.recipient.email; }
  if (o.contact_id) { const [c] = await sql`SELECT email FROM crm_contacts WHERE id = ${o.contact_id} AND guild_id = ${gid}`; if (c?.email) return c.email; }
  if (o.company_id) { const [c] = await sql`SELECT email FROM crm_companies WHERE id = ${o.company_id} AND guild_id = ${gid}`; if (c?.email) return c.email; }
  return "";
}

// ------------------------------------------------------------------ Produkt-/Leistungskatalog
const productInput = z.object({
  sku: t(60).default(""), name: t(200).min(1, "Name fehlt"), description: t(4000).default(""), unit: t(30).default("Stk."), unit_price_cents: z.number().int().min(-1e12).max(1e12).default(0),
  tax_rate: z.union([z.literal(0), z.literal(7), z.literal(19)]).default(19), category: t(80).default(""), active: z.boolean().default(true),
});
export async function listProducts(uid: string, gid: string, o: { q?: string; all?: boolean } = {}) {
  await canRead(uid, gid);
  return normAll(await sql`SELECT * FROM biz_products WHERE guild_id = ${gid} ${o.all ? sql`` : sql`AND active`}
    ${o.q ? sql`AND (name ILIKE ${likeQ(o.q)} OR sku ILIKE ${likeQ(o.q)} OR description ILIKE ${likeQ(o.q)} OR category ILIKE ${likeQ(o.q)})` : sql``} ORDER BY lower(name) LIMIT 1000`);
}
export async function saveProduct(uid: string, gid: string, pid: string | null, body: unknown) {
  await canWrite(uid, gid);
  const b = (pid ? productInput.partial() : productInput).parse(body) as any;
  if (pid) {
    const [r] = Object.keys(b).length ? await sql`UPDATE biz_products SET ${sql(b)}, updated_at = now() WHERE id = ${pid} AND guild_id = ${gid} RETURNING *` : [];
    if (!r) throw notFound("Produkt nicht gefunden");
    notify(gid, "invoices"); return norm(r);
  }
  const [r] = await sql`INSERT INTO biz_products ${sql({ id: id(), guild_id: gid, ...b })} RETURNING *`;
  notify(gid, "invoices");
  return norm(r);
}
export async function deleteProduct(uid: string, gid: string, pid: string) {
  await canWrite(uid, gid);
  const r = await sql`DELETE FROM biz_products WHERE id = ${pid} AND guild_id = ${gid}`;
  if (!r.count) throw notFound("Produkt nicht gefunden");
  notify(gid, "invoices");
  return { ok: true };
}
export async function exportProductsCsv(uid: string, gid: string) {
  const rows = await listProducts(uid, gid, { all: true });
  return toCsv(["Artikelnr.", "Name", "Beschreibung", "Einheit", "Preis netto", "USt %", "Kategorie", "Aktiv"],
    rows.map((p: any) => [p.sku, p.name, p.description, p.unit, (p.unit_price_cents / 100).toFixed(2).replace(".", ","), p.tax_rate, p.category, p.active ? "ja" : "nein"]));
}
export async function importProducts(uid: string, gid: string, body: unknown) {
  await canWrite(uid, gid);
  const b = z.object({ csv: z.string().max(4_000_000), dry_run: z.boolean().optional() }).parse(body);
  const rows = parseCsv(b.csv);
  if (rows.length < 2) throw bad("Die CSV-Datei braucht eine Kopfzeile und mindestens eine Zeile");
  const h = rows[0].map((x) => x.trim().toLowerCase());
  const col = (re: RegExp) => h.findIndex((x) => re.test(x));
  const ix = { sku: col(/artikel|sku|nr/), name: col(/^(name|bezeichnung|titel|produkt|leistung)/), description: col(/beschreib/), unit: col(/einheit|unit/), price: col(/preis|price/), tax: col(/ust|steuer|tax|mwst/), category: col(/kategorie|category|gruppe/) };
  if (ix.name < 0) throw bad("Spalte „Name“ oder „Bezeichnung“ fehlt");
  const items: any[] = [];
  for (const r of rows.slice(1)) {
    const name = (r[ix.name] ?? "").trim();
    if (!name) continue;
    const taxRaw = Number(String(r[ix.tax] ?? "19").replace(",", ".").replace("%", ""));
    items.push({ id: id(), guild_id: gid, name: name.slice(0, 200), sku: ix.sku >= 0 ? (r[ix.sku] ?? "").trim().slice(0, 60) : "", description: ix.description >= 0 ? (r[ix.description] ?? "").slice(0, 4000) : "",
      unit: ix.unit >= 0 && r[ix.unit]?.trim() ? r[ix.unit].trim().slice(0, 30) : "Stk.", unit_price_cents: ix.price >= 0 ? parseMoney(r[ix.price] ?? "") ?? 0 : 0, tax_rate: [0, 7, 19].includes(taxRaw) ? taxRaw : 19, category: ix.category >= 0 ? (r[ix.category] ?? "").slice(0, 80) : "" });
  }
  if (b.dry_run) return { total: items.length, preview: items.slice(0, 5) };
  if (items.length > 2000) throw bad("Maximal 2000 Zeilen pro Import");
  if (items.length) await sql`INSERT INTO biz_products ${sql(items)}`;
  notify(gid, "invoices");
  return { created: items.length };
}

// ------------------------------------------------------------------ Wiederkehrende Rechnungen
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
/** {{monat}}, {{jahr}}, {{quartal}}, {{zeitraum}} im Betreff/Text ersetzen. */
function periodVars(dateIso: string, unit: IntervalUnit, count: number): Record<string, string> {
  const [y, m] = dateIso.split("-").map(Number);
  const q = Math.ceil(m / 3);
  const next = occurrence(dateIso, unit, count, 1);
  const end = addDays(next, -1);
  return { monat: `${MONTHS[m - 1]} ${y}`, jahr: String(y), quartal: `Q${q}/${y}`, zeitraum: `${fmtDe(dateIso)} – ${fmtDe(end)}` };
}
const recurringInput = z.object({
  name: t(120).min(1, "Name fehlt"), company_id: z.string().max(40).nullable().optional(), contact_id: z.string().max(40).nullable().optional(),
  subject: t(300).default("Rechnung {{monat}}"), intro_text: t(4000).default(""), outro_text: t(4000).default(""), discount_percent: z.number().min(0).max(100).default(0),
  items: z.array(inv.itemInput).min(1, "Mindestens eine Position").max(100),
  interval_unit: z.enum(["week", "month", "quarter", "year"]).default("month"), interval_count: z.number().int().min(1).max(60).default(1),
  start_date: dateStr, end_date: dateStr.nullable().optional(), active: z.boolean().optional(),
});
export async function listRecurring(uid: string, gid: string) {
  await canRead(uid, gid);
  return normAll(await sql`SELECT r.*, co.name AS company_name, (c.first_name || ' ' || c.last_name) AS contact_name FROM biz_recurring r
    LEFT JOIN crm_companies co ON co.id = r.company_id LEFT JOIN crm_contacts c ON c.id = r.contact_id WHERE r.guild_id = ${gid} ORDER BY r.active DESC, r.next_run NULLS LAST, lower(r.name)`)
    .map((r: any) => ({ ...r, interval_label: `${r.interval_count > 1 ? r.interval_count + " " : ""}${INTERVAL_LABEL[r.interval_unit as IntervalUnit]}${r.interval_count > 1 && r.interval_unit !== "week" ? "e" : ""}`.trim() }));
}
export async function saveRecurring(uid: string, gid: string, rid: string | null, body: unknown) {
  await canWrite(uid, gid);
  const b = (rid ? recurringInput.partial() : recurringInput).parse(body) as any;
  if (!rid && !b.company_id && !b.contact_id) throw bad("Kunde (Firma oder Kontakt) angeben");
  if (b.company_id || b.contact_id) await inv.recipientFromCrm(gid, b.company_id, b.contact_id);
  const row: any = { ...b };
  if (b.items) row.items = sql.json(b.items);
  if (rid) {
    const [cur] = await sql`SELECT * FROM biz_recurring WHERE id = ${rid} AND guild_id = ${gid}`;
    if (!cur) throw notFound("Vorlage nicht gefunden");
    const start = row.start_date ?? isoOf(cur.start_date), unit = row.interval_unit ?? cur.interval_unit, cnt = row.interval_count ?? cur.interval_count;
    const end = row.end_date !== undefined ? row.end_date : isoOf(cur.end_date);
    const next = occurrence(start, unit, cnt, cur.run_count);
    Object.assign(row, { next_run: end && next > end ? null : next });
    if (row.active === true && row.next_run === null) row.active = false;
    await sql`UPDATE biz_recurring SET ${sql(row)} WHERE id = ${rid}`;
  } else {
    row.id = id(); row.guild_id = gid; row.created_by = uid; row.next_run = b.start_date;
    await sql`INSERT INTO biz_recurring ${sql(row)}`;
    rid = row.id;
  }
  notify(gid, "invoices");
  return (await listRecurring(uid, gid)).find((r: any) => r.id === rid);
}
export async function deleteRecurring(uid: string, gid: string, rid: string) {
  await canWrite(uid, gid);
  const r = await sql`DELETE FROM biz_recurring WHERE id = ${rid} AND guild_id = ${gid}`;
  if (!r.count) throw notFound("Vorlage nicht gefunden");
  notify(gid, "invoices");
  return { ok: true };
}
/** Fällige Läufe als Rechnungs-ENTWÜRFE anlegen (nie automatisch finalisieren/versenden). Holt verpasste Läufe nach (max. 12). */
export async function runDueRecurring(gid: string, only?: string): Promise<{ created: number; documents: string[] }> {
  const today = todayIso();
  const due = await sql`SELECT * FROM biz_recurring WHERE guild_id = ${gid} AND active AND next_run <= ${today} ${only ? sql`AND id = ${only}` : sql``}`;
  const docs: string[] = [];
  for (const r of due) {
    const dates = dueOccurrences({ start: isoOf(r.start_date)!, unit: r.interval_unit, count: r.interval_count, runCount: r.run_count, end: isoOf(r.end_date), today });
    let runs = r.run_count, last: string | null = null;
    for (const date of dates) {
      try {
        const pv = periodVars(date, r.interval_unit, r.interval_count);
        const doc: any = await inv.createDocument(r.created_by, gid, {
          kind: "invoice", company_id: r.company_id, contact_id: r.contact_id, subject: renderTemplate(r.subject, pv).text, issue_date: date,
          intro_text: r.intro_text ? renderTemplate(r.intro_text, pv).text : undefined, outro_text: r.outro_text ? renderTemplate(r.outro_text, pv).text : undefined,
          discount_percent: Number(r.discount_percent),
          items: (r.items as any[]).map((it) => ({ ...it, title: renderTemplate(String(it.title ?? ""), pv).text, description: renderTemplate(String(it.description ?? ""), pv).text })), service_date: date, service_end: addDays(occurrence(date, r.interval_unit, r.interval_count, 1), -1),
        }, r.created_by, { recurring_id: r.id });
        docs.push(doc.id); last = doc.id; runs++;
      } catch { break; }   // z. B. Ersteller hat kein Recht mehr oder Kunde gelöscht → nächstes Mal wieder versuchen
    }
    if (runs === r.run_count) continue;
    const next = occurrence(isoOf(r.start_date)!, r.interval_unit, r.interval_count, runs);
    const end = isoOf(r.end_date);
    await sql`UPDATE biz_recurring SET run_count = ${runs}, next_run = ${end && next > end ? null : next}, active = ${!(end && next > end)}, last_run = ${today}, last_document_id = ${last} WHERE id = ${r.id}`;
  }
  if (docs.length) notify(gid, "invoices");
  return { created: docs.length, documents: docs };
}
export async function runRecurringNow(uid: string, gid: string, rid: string) {
  await canWrite(uid, gid);
  const [r] = await sql`SELECT next_run FROM biz_recurring WHERE id = ${rid} AND guild_id = ${gid}`;
  if (!r) throw notFound("Vorlage nicht gefunden");
  return runDueRecurring(gid, rid);
}
/** Für den Hintergrund-Takt: alle Server mit fälligen Vorlagen. */
export async function runAllDueRecurring() {
  const gids = await sql`SELECT DISTINCT guild_id FROM biz_recurring WHERE active AND next_run <= ${todayIso()}`;
  for (const g of gids) await runDueRecurring(g.guild_id).catch(() => undefined);
}

// ------------------------------------------------------------------ Mahnwesen
async function dunningLevels(gid: string): Promise<{ levels: DunningLevel[]; interest: number }> {
  const p = await inv.getProfileRaw(gid);
  return { levels: normalizeDunning(p.dunning), interest: Number(p.interest_percent ?? 0) };
}
/** Überfällige Rechnungen mit Vorschlag der nächsten Mahnstufe. */
export async function overdueOverview(uid: string, gid: string) {
  await canRead(uid, gid);
  await inv.refreshOverdue(gid);
  const { levels, interest } = await dunningLevels(gid);
  const today = todayIso();
  const rows = normAll(await sql`SELECT id, number, recipient, subject, due_date, issue_date, gross_cents, paid_cents, dunning_level, last_dunned_on, company_id, contact_id, status
    FROM biz_documents WHERE guild_id = ${gid} AND kind = 'invoice' AND status = 'overdue' ORDER BY due_date`);
  const list = rows.map((d: any) => {
    const open = d.gross_cents - d.paid_cents;
    const sg = suggestDunning(levels, { due_date: isoOf(d.due_date), dunning_level: d.dunning_level }, today);
    return { ...d, open_cents: open, days_overdue: sg.days_overdue, suggestion: sg.level ? { ...sg.level, interest_cents: interestCents(open, interest, sg.days_overdue) } : null, next_in_days: sg.next_in_days,
      level_name: d.dunning_level ? levels.find((l) => l.level === d.dunning_level)?.name ?? `Stufe ${d.dunning_level}` : null };
  });
  return { levels, interest_percent: interest, total_open_cents: list.reduce((a, d) => a + d.open_cents, 0), documents: list };
}
export async function createDunning(uid: string, gid: string, did: string, body: unknown, actor = uid) {
  await canWrite(uid, gid);
  const b = z.object({ level: z.number().int().min(1).max(6).optional(), fee_cents: z.number().int().min(0).max(1e7).optional() }).parse(body ?? {});
  const d = await inv.loadDoc(gid, did);
  if (d.kind !== "invoice") throw bad("Mahnungen gibt es nur zu Rechnungen");
  if (!["sent", "overdue"].includes(d.status)) throw bad(d.status === "paid" ? "Die Rechnung ist bezahlt" : "Die Rechnung ist nicht offen");
  if (!d.due_date) throw bad("Rechnung hat kein Fälligkeitsdatum");
  const { levels, interest } = await dunningLevels(gid);
  const today = todayIso();
  const sg = suggestDunning(levels, { due_date: isoOf(d.due_date), dunning_level: d.dunning_level }, today);
  const lvl = b.level ? levels.find((l) => l.level === b.level) : sg.level;
  if (!lvl) throw bad(sg.next_in_days != null ? `Die nächste Stufe ist erst in ${sg.next_in_days} Tag(en) möglich – wähle sie sonst manuell` : "Es gibt keine weitere Mahnstufe");
  if (lvl.level <= d.dunning_level) throw bad(`Stufe ${lvl.level} wurde bereits erstellt`);
  const open = Number(d.gross_cents) - Number(d.paid_cents);
  const days = Math.max(0, daysBetween(isoOf(d.due_date)!, today));
  const fee = b.fee_cents ?? lvl.fee_cents, intr = interestCents(open, interest, days), newDue = addDays(today, lvl.deadline_days);
  await ensureTemplates(gid);
  const [tpl] = await sql`SELECT subject, body FROM crm_templates WHERE guild_id = ${gid} AND key = ${"dunning_" + Math.min(lvl.level, 3)} LIMIT 1`;
  const def = DEFAULT_TEMPLATES.find((x) => x.key === "dunning_" + Math.min(lvl.level, 3))!;
  const vars: Record<string, string> = { ...(await templateVars(uid, gid, { document_id: did })), mahnstufe: lvl.name, gebuehr: formatCents(fee), zinsen: formatCents(intr), gesamt: formatCents(open + fee + intr), neue_frist: fmtDe(newDue), offen: formatCents(open) };
  const subject = renderTemplate(tpl?.subject ?? def.subject, vars).text, text = renderTemplate(tpl?.body ?? def.body, vars).text;
  const mid = id();
  await sql.begin(async (tx: any) => {
    await tx`INSERT INTO biz_dunnings (id, guild_id, document_id, level, level_name, sent_on, new_due_date, open_cents, fee_cents, interest_cents, subject, body, created_by)
      VALUES (${mid}, ${gid}, ${did}, ${lvl.level}, ${lvl.name}, ${today}, ${newDue}, ${open}, ${fee}, ${intr}, ${subject}, ${text}, ${actor})`;
    await tx`UPDATE biz_documents SET dunning_level = ${lvl.level}, last_dunned_on = ${today}, updated_at = now() WHERE id = ${did}`;
    if (d.contact_id || d.company_id) await tx`INSERT INTO crm_activities (id, guild_id, type, body, contact_id, company_id, author_id) VALUES (${id()}, ${gid}, 'system', ${`${lvl.name} zu ${d.number} erstellt (offen ${formatCents(open)})`}, ${d.contact_id}, ${d.company_id}, ${actor})`;
  });
  notify(gid, "invoices");
  return { id: mid, level: lvl.level, level_name: lvl.name, open_cents: open, fee_cents: fee, interest_cents: intr, total_cents: open + fee + intr, new_due_date: newDue, subject, body: text, to: d.recipient?.email ?? "", document: await inv.getDocument(uid, gid, did) };
}

// ------------------------------------------------------------------ E-Rechnung (XRechnung UBL) – Export-Hilfe
export async function exportXRechnung(uid: string, gid: string, did: string) {
  await canRead(uid, gid);
  const d = await inv.getDocument(uid, gid, did);
  if (!["invoice", "credit_note"].includes(d.kind)) throw bad("E-Rechnung gibt es nur für Rechnungen und Gutschriften");
  const p = d.profile as any;
  const orig = d.from_document_id ? (await sql`SELECT number FROM biz_documents WHERE id = ${d.from_document_id}`)[0]?.number : null;
  const input: XrInput = {
    kind: d.kind, number: d.number, issue_date: isoOf(d.issue_date), due_date: isoOf(d.due_date), service_date: isoOf(d.service_date), service_end: isoOf(d.service_end), currency: d.currency,
    subject: d.subject, outro_text: d.outro_text, buyer_reference: d.buyer_reference ?? "", order_reference: d.order_reference ?? "", tax_mode: d.tax_mode ?? "standard", small_business: !!d.small_business,
    discount_percent: Number(d.discount_percent), recipient: d.recipient ?? {}, original_number: orig,
    items: d.items.map((i: any) => ({ title: i.title, description: i.description, quantity: Number(i.quantity), unit: i.unit, unit_price_cents: Number(i.unit_price_cents), tax_rate: i.tax_rate, discount_percent: Number(i.discount_percent) })),
    seller: { company_name: p.company_name ?? "", owner_name: p.owner_name ?? "", street: p.street ?? "", zip: p.zip ?? "", city: p.city ?? "", country: p.country ?? "", email: p.email ?? "", phone: p.phone ?? "",
      tax_number: p.tax_number ?? "", vat_id: p.vat_id ?? "", bank_name: p.bank_name ?? "", iban: p.iban ?? "", bic: p.bic ?? "" },
  };
  const { xml, issues } = buildXRechnungUbl(input);
  return { xml, issues, filename: `${(d.number ?? "entwurf").replace(/[^\w.-]+/g, "_")}_xrechnung.xml`, ok: !issues.some((i) => i.level === "error"), format: "XRechnung 3.0 (UBL 2.1) – Export-Hilfe, nicht offiziell validiert" };
}

// ------------------------------------------------------------------ USt-Auswertung & DATEV
const periodInput = z.object({ from: dateStr, to: dateStr });
async function periodDocs(gid: string, from: string, to: string) {
  return normAll(await sql`SELECT id, kind, status, number, issue_date, customer_no, subject, recipient, tax_breakdown, tax_mode, small_business, net_cents, tax_cents, gross_cents
    FROM biz_documents WHERE guild_id = ${gid} AND kind IN ('invoice','credit_note') AND status <> 'draft' AND number IS NOT NULL AND issue_date BETWEEN ${from} AND ${to} ORDER BY issue_date, number`)
    .map((d: any) => ({ ...d, issue_date: isoOf(d.issue_date) }));
}
export async function vatReportFor(uid: string, gid: string, q: unknown) {
  await canRead(uid, gid);
  const { from, to } = periodInput.parse(q);
  const docs = await periodDocs(gid, from, to);
  const r = vatReport(docs);
  return { from, to, ...r, basis: "Soll-Versteuerung (nach Rechnungsdatum)", hint: "Auswertung zur Orientierung für die Umsatzsteuer-Voranmeldung – keine Steuerberatung. Vorsteuer (Eingangsrechnungen) ist hier nicht enthalten; Ist-Versteuerung, Anzahlungen und Sonderfälle werden nicht abgebildet." };
}
export async function vatReportCsv(uid: string, gid: string, q: unknown) {
  const r = await vatReportFor(uid, gid, q);
  return toCsv(["Art", "Kennzahl (Orientierung)", "Steuersatz %", "Netto", "Umsatzsteuer", "Belege"], [
    ...r.rows.map((x) => [x.label, x.kz, x.rate, (x.net_cents / 100).toFixed(2).replace(".", ","), (x.tax_cents / 100).toFixed(2).replace(".", ","), x.count]),
    ["Summe", "", "", (r.net_cents / 100).toFixed(2).replace(".", ","), (r.tax_cents / 100).toFixed(2).replace(".", ","), r.doc_count],
  ]);
}
export async function datevExport(uid: string, gid: string, q: unknown) {
  await canRead(uid, gid);
  const { from, to, payments } = z.object({ from: dateStr, to: dateStr, payments: z.union([z.boolean(), z.string()]).optional() }).parse(q);
  const profile = await inv.getProfileRaw(gid);
  const cfg = normalizeDatev(profile.datev);
  const docs = await periodDocs(gid, from, to);
  const pays = payments === true || payments === "1" || payments === "true"
    ? normAll(await sql`SELECT p.amount_cents, p.paid_on, p.kind, d.number AS doc_number, d.customer_no, coalesce(d.recipient->>'company', d.recipient->>'name', '') AS recipient_name
        FROM biz_payments p JOIN biz_documents d ON d.id = p.document_id WHERE d.guild_id = ${gid} AND p.paid_on BETWEEN ${from} AND ${to} ORDER BY p.paid_on`).map((p: any) => ({ ...p, paid_on: isoOf(p.paid_on) }))
    : [];
  const rows = datevRows(docs, pays, cfg);
  const hints: string[] = ["Export-Hilfe (Buchungsstapel-Format EXTF 700/21): nicht gegen DATEV geprüft. Konten, Berater- und Mandantennummer unter Einstellungen → DATEV an deinen Kontenrahmen anpassen und mit dem Steuerberater abstimmen."];
  if (docs.some((d: any) => !/\d/.test(d.customer_no ?? ""))) hints.push("Einige Belege haben keine Kundennummer – sie werden auf das Sammeldebitor-Konto gebucht.");
  return { csv: datevCsv(rows, cfg, { from, to, label: `Nexus ${from} bis ${to}` }), count: rows.length, doc_count: docs.length, hints, config: cfg, filename: `DATEV_Buchungsstapel_${from}_${to}.csv` };
}

// ------------------------------------------------------------------ Nummernkreise
const KINDS = [["invoice", "Rechnungen", "invoice_prefix"], ["quote", "Angebote", "quote_prefix"], ["order_confirmation", "Auftragsbestätigungen", "confirmation_prefix"], ["credit_note", "Gutschriften", "credit_prefix"]] as const;
export async function getNumbering(uid: string, gid: string) {
  await canRead(uid, gid);
  const p = await inv.getProfileRaw(gid);
  const year = Number(todayIso().slice(0, 4));
  const withYear = p.number_with_year !== false;
  const cnt = await sql`SELECT kind, year, value FROM biz_counters WHERE guild_id = ${gid}`;
  const val = (k: string, y: number) => Number(cnt.find((c) => c.kind === k && c.year === y)?.value ?? 0);
  return {
    year, with_year: withYear, digits: p.number_digits ?? 4, customer_prefix: p.customer_prefix ?? "",
    kinds: KINDS.map(([kind, label, pf]) => ({ kind, label, prefix: p[pf], last: val(kind, withYear ? year : 0), next_number: formatDocNumber(p[pf], year, val(kind, withYear ? year : 0) + 1, { digits: p.number_digits, withYear }) })),
    customer: { last: 10000 + val("customer", 0), next: `${p.customer_prefix ?? ""}${10000 + val("customer", 0) + 1}` },
  };
}
/** „Nächste Nummer“ nur erhöhen (Lückenlosigkeit!). */
export async function setNumbering(uid: string, gid: string, body: unknown) {
  await canAdmin(uid, gid);
  const b = z.object({ kind: z.enum(["invoice", "quote", "order_confirmation", "credit_note", "customer"]), next: z.number().int().min(1).max(99_999_999) }).parse(body);
  const p = await inv.getProfileRaw(gid);
  const year = Number(todayIso().slice(0, 4));
  const y = b.kind === "customer" ? 0 : p.number_with_year !== false ? year : 0;
  const offset = b.kind === "customer" ? 10000 : 0;
  const target = b.next - 1 - offset;
  if (target < 0) throw bad(b.kind === "customer" ? "Kundennummern beginnen bei 10001" : "Die nächste Nummer muss mindestens 1 sein");
  await sql.begin(async (tx: any) => {
    const [cur] = await tx`SELECT value FROM biz_counters WHERE guild_id = ${gid} AND kind = ${b.kind} AND year = ${y} FOR UPDATE`;
    if (cur && target < cur.value) throw bad("Aus Gründen der Lückenlosigkeit kann die nächste Nummer nur erhöht, nicht gesenkt werden");
    await tx`INSERT INTO biz_counters (guild_id, kind, year, value) VALUES (${gid}, ${b.kind}, ${y}, ${target}) ON CONFLICT (guild_id, kind, year) DO UPDATE SET value = ${target}`;
  });
  notify(gid, "invoices");
  return getNumbering(uid, gid);
}

// ------------------------------------------------------------------ Duplikate
export async function findDuplicates(uid: string, gid: string, kind: "companies" | "contacts") {
  await canRead(uid, gid);
  if (kind === "companies") {
    const list = await sql`SELECT id, name, vat_id, website, email, city FROM crm_companies WHERE guild_id = ${gid}`;
    const groups = companyDuplicates(list as any);
    const byId = new Map(list.map((c) => [c.id, c]));
    return groups.map((g) => ({ ...g, records: g.ids.map((i) => byId.get(i)) }));
  }
  const list = await sql`SELECT c.id, c.first_name, c.last_name, c.email, c.phone, c.company_id, co.name AS company_name FROM crm_contacts c LEFT JOIN crm_companies co ON co.id = c.company_id WHERE c.guild_id = ${gid}`;
  const groups = contactDuplicates(list as any);
  const byId = new Map(list.map((c) => [c.id, c]));
  return groups.map((g) => ({ ...g, records: g.ids.map((i) => ({ ...byId.get(i), name: contactName(byId.get(i) as any) })) }));
}
/** Vorab-Prüfung beim Anlegen: ähnliche vorhandene Datensätze. */
export async function checkDuplicate(uid: string, gid: string, body: unknown) {
  await canRead(uid, gid);
  const b = z.object({ kind: z.enum(["company", "contact"]), name: t(200).optional(), first_name: t(120).optional(), last_name: t(120).optional(), email: t(200).optional(), phone: t(80).optional(), vat_id: t(40).optional(), exclude_id: t(40).optional() }).parse(body);
  const matches: any[] = [];
  if (b.kind === "company") {
    const list = await sql`SELECT id, name, vat_id, email, city FROM crm_companies WHERE guild_id = ${gid}`;
    const n = normName(b.name ?? "");
    for (const c of list) {
      if (c.id === b.exclude_id) continue;
      const why = n && normName(c.name) === n ? "gleicher Name" : b.vat_id && c.vat_id && c.vat_id.replace(/\s/g, "").toUpperCase() === b.vat_id.replace(/\s/g, "").toUpperCase() ? "gleiche USt-IdNr." : n.length >= 5 && normName(c.name).startsWith(n.slice(0, 5)) && Math.abs(normName(c.name).length - n.length) <= 3 ? "ähnlicher Name" : "";
      if (why) matches.push({ id: c.id, name: c.name, city: c.city, reason: why });
    }
  } else {
    const list = await sql`SELECT c.id, c.first_name, c.last_name, c.email, c.phone, co.name AS company_name FROM crm_contacts c LEFT JOIN crm_companies co ON co.id = c.company_id WHERE c.guild_id = ${gid}`;
    const full = normName(`${b.first_name ?? ""}${b.last_name ?? ""}`);
    const ph = (b.phone ?? "").replace(/\D+/g, "").slice(-8);
    for (const c of list) {
      if (c.id === b.exclude_id) continue;
      const why = b.email && c.email && c.email.toLowerCase() === b.email.trim().toLowerCase() ? "gleiche E-Mail" : ph.length >= 7 && c.phone.replace(/\D+/g, "").slice(-8) === ph ? "gleiche Telefonnummer" : full.length >= 4 && normName(`${c.first_name}${c.last_name}`) === full ? "gleicher Name" : "";
      if (why) matches.push({ id: c.id, name: contactName(c), email: c.email, company_name: c.company_name, reason: why });
    }
  }
  return matches.slice(0, 5);
}
export async function mergeRecords(uid: string, gid: string, body: unknown) {
  await canWrite(uid, gid);
  const b = z.object({ kind: z.enum(["companies", "contacts"]), keep_id: z.string().max(40), remove_ids: z.array(z.string().max(40)).min(1).max(20) }).parse(body);
  const rm = b.remove_ids.filter((x) => x !== b.keep_id);
  if (!rm.length) throw bad("Nichts zum Zusammenführen");
  const isCo = b.kind === "companies";
  const table = isCo ? "crm_companies" : "crm_contacts";
  const fields = isCo ? ["website", "industry", "email", "phone", "street", "zip", "city", "vat_id"] : ["email", "phone", "position", "street", "zip", "city", "source", "company_id"];
  await sql.begin(async (tx: any) => {
    const [keep] = await tx`SELECT * FROM ${tx(table)} WHERE id = ${b.keep_id} AND guild_id = ${gid} FOR UPDATE`;
    if (!keep) throw notFound("Datensatz nicht gefunden");
    const others = await tx`SELECT * FROM ${tx(table)} WHERE id = ANY(${rm}) AND guild_id = ${gid}`;
    if (others.length !== rm.length) throw notFound("Ein Datensatz wurde nicht gefunden");
    const patch: Record<string, unknown> = {};
    for (const f of fields) if (!keep[f]) { const o = others.find((x: any) => x[f]); if (o) patch[f] = o[f]; }
    if (!keep.customer_no) { const o = others.find((x: any) => x.customer_no); if (o) patch.customer_no = o.customer_no; }
    patch.tags = [...new Set([...(keep.tags ?? []), ...others.flatMap((o: any) => o.tags ?? [])])];
    const extra = others.map((o: any) => o.notes).filter(Boolean);
    if (extra.length) patch.notes = [keep.notes, ...extra].filter(Boolean).join("\n\n— zusammengeführt —\n");
    // Verknüpfungen umhängen
    if (isCo) {
      await tx`UPDATE crm_contacts SET company_id = ${b.keep_id} WHERE company_id = ANY(${rm})`;
      await tx`UPDATE crm_deals SET company_id = ${b.keep_id} WHERE company_id = ANY(${rm})`;
      await tx`UPDATE crm_activities SET company_id = ${b.keep_id} WHERE company_id = ANY(${rm})`;
      await tx`UPDATE biz_documents SET company_id = ${b.keep_id} WHERE company_id = ANY(${rm})`;
      await tx`UPDATE biz_recurring SET company_id = ${b.keep_id} WHERE company_id = ANY(${rm})`;
    } else {
      await tx`UPDATE crm_deals SET contact_id = ${b.keep_id} WHERE contact_id = ANY(${rm})`;
      await tx`UPDATE crm_activities SET contact_id = ${b.keep_id} WHERE contact_id = ANY(${rm})`;
      await tx`UPDATE biz_documents SET contact_id = ${b.keep_id} WHERE contact_id = ANY(${rm})`;
      await tx`UPDATE biz_recurring SET contact_id = ${b.keep_id} WHERE contact_id = ANY(${rm})`;
    }
    await tx`UPDATE ${tx(table)} SET ${tx(patch)}, updated_at = now() WHERE id = ${b.keep_id}`;
    await tx`DELETE FROM ${tx(table)} WHERE id = ANY(${rm})`;
    await tx`INSERT INTO crm_activities (id, guild_id, type, body, ${isCo ? tx`company_id` : tx`contact_id`}, author_id) VALUES (${id()}, ${gid}, 'system', ${`${rm.length} doppelte(r) Datensatz/Datensätze zusammengeführt`}, ${b.keep_id}, ${uid})`;
  });
  notify(gid, "crm");
  return { ok: true, merged: rm.length };
}

// ------------------------------------------------------------------ CSV: Firmen-Import, Deals/Belege-Export
export async function importCompanies(uid: string, gid: string, body: unknown) {
  const b = z.object({ csv: z.string().max(4_000_000), dry_run: z.boolean().optional(), tag: t(40).optional() }).parse(body);
  const rows = parseCsv(b.csv);
  if (rows.length < 2) throw bad("Die CSV-Datei braucht eine Kopfzeile und mindestens eine Zeile");
  const h = rows[0].map((x) => x.trim().toLowerCase());
  const col = (re: RegExp) => h.findIndex((x) => re.test(x));
  const ix = { name: col(/^(name|firma|firmenname|unternehmen|company)/), website: col(/web|url/), industry: col(/branche|industry/), email: col(/mail/), phone: col(/telefon|phone|tel/), street: col(/stra(ß|ss)e|street|adresse/),
    zip: col(/plz|zip|postleit/), city: col(/^(ort|stadt|city)/), country: col(/land|country/), vat: col(/ust|vat/), tags: col(/tag/), notes: col(/notiz|notes|bemerk/) };
  if (ix.name < 0) throw bad("Spalte „Name“ oder „Firma“ fehlt");
  const cell = (r: string[], i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
  const data = rows.slice(1).map((r) => ({ name: cell(r, ix.name), website: cell(r, ix.website), industry: cell(r, ix.industry), email: cell(r, ix.email).toLowerCase(), phone: cell(r, ix.phone), street: cell(r, ix.street), zip: cell(r, ix.zip), city: cell(r, ix.city),
    country: cell(r, ix.country) || "Deutschland", vat_id: cell(r, ix.vat), tags: cell(r, ix.tags).split(/[,;]/).map((x) => x.trim()).filter(Boolean), notes: cell(r, ix.notes) })).filter((c) => c.name);
  const existing = new Set((await sql`SELECT name FROM crm_companies WHERE guild_id = ${gid}`).map((c) => normName(c.name)));
  const fresh = data.filter((c) => { const k = normName(c.name); if (existing.has(k)) return false; existing.add(k); return true; });
  if (b.dry_run) { await canRead(uid, gid); return { total: data.length, new: fresh.length, skipped: data.length - fresh.length, preview: data.slice(0, 5) }; }
  await canWrite(uid, gid);
  if (data.length > 5000) throw bad("Maximal 5000 Zeilen pro Import");
  if (fresh.length) await sql`INSERT INTO crm_companies ${sql(fresh.map((c) => ({ id: id(), guild_id: gid, created_by: uid, owner_id: uid, ...c, tags: b.tag ? [...c.tags, b.tag] : c.tags })))}`;
  notify(gid, "crm");
  return { created: fresh.length, skipped: data.length - fresh.length };
}
export async function exportDealsCsv(uid: string, gid: string) {
  await canRead(uid, gid);
  const rows = normAll(await sql`SELECT d.*, co.name AS company_name, p.name AS pipeline_name, (c.first_name || ' ' || c.last_name) AS contact_name FROM crm_deals d LEFT JOIN crm_companies co ON co.id = d.company_id
    LEFT JOIN crm_contacts c ON c.id = d.contact_id LEFT JOIN crm_pipelines p ON p.id = d.pipeline_id WHERE d.guild_id = ${gid} ORDER BY d.created_at`);
  return toCsv(["Titel", "Pipeline", "Phase", "Firma", "Kontakt", "Wert", "Wahrscheinlichkeit %", "Erwarteter Abschluss", "Verlustgrund"],
    rows.map((d: any) => [d.title, d.pipeline_name ?? "", d.stage, d.company_name ?? "", (d.contact_name ?? "").trim(), (d.value_cents / 100).toFixed(2).replace(".", ","), d.probability, d.expected_close ?? "", d.lost_reason]));
}
export async function exportDocumentsCsv(uid: string, gid: string, q: { kind?: string } = {}) {
  const docs = await inv.listDocuments(uid, gid, { kind: q.kind });
  const eur = (c: number) => (c / 100).toFixed(2).replace(".", ",");
  return toCsv(["Nummer", "Art", "Status", "Datum", "Fällig", "Kunde", "Kundennr.", "Betreff", "Netto", "USt", "Brutto", "Bezahlt", "Offen"],
    docs.map((d: any) => [d.number ?? "", d.kind, d.status, d.issue_date ?? "", d.due_date ?? "", d.recipient?.company || d.recipient?.name || "", d.customer_no, d.subject, eur(d.net_cents), eur(d.tax_cents), eur(d.gross_cents), eur(d.paid_cents), d.kind === "invoice" ? eur(d.gross_cents - d.paid_cents) : ""]));
}
void TZ;
