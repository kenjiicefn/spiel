/** Claude-Werkzeuge für CRM und Rechnungen. Laufen mit den Rechten von ctx.userId. */
import type { ToolCtx, ToolDef } from "../../lib/tools.js";
import { sql } from "../../lib/db.js";
import { bad } from "../../lib/access.js";
import * as crm from "./crmService.js";
import * as inv from "./invoiceService.js";
import { formatCents, STAGES } from "./calc.js";
import { contactName, likeQ } from "./util.js";

const str = (description: string) => ({ type: "string", description });
const num = (description: string) => ({ type: "number", description });
const gidOf = (ctx: ToolCtx, i: any) => { const g = i.guild_id ?? ctx.guildId; if (!g) throw bad("guild_id fehlt"); return g as string; };
const G = { guild_id: str("Server-ID (optional, Standard: aktueller Server)") };
const euro = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) : undefined);

/** Kunde per Name/E-Mail finden: erst Firma, dann Kontakt. */
async function findCustomer(gid: string, name: string) {
  const n = name.trim();
  const [co] = await sql`SELECT id FROM crm_companies WHERE guild_id = ${gid} AND (lower(name) = lower(${n}) OR name ILIKE ${likeQ(n)}) ORDER BY (lower(name) = lower(${n})) DESC, length(name) LIMIT 1`;
  if (co) return { company_id: co.id as string, contact_id: null };
  const [c] = await sql`SELECT id, company_id FROM crm_contacts WHERE guild_id = ${gid} AND ((first_name || ' ' || last_name) ILIKE ${likeQ(n)} OR lower(email) = lower(${n})) LIMIT 1`;
  if (c) return { company_id: (c.company_id as string) ?? null, contact_id: c.id as string };
  return null;
}
async function findDeal(gid: string, ref: string) {
  const [d] = await sql`SELECT id FROM crm_deals WHERE guild_id = ${gid} AND (id = ${ref} OR title ILIKE ${likeQ(ref)}) ORDER BY (id = ${ref}) DESC, created_at DESC LIMIT 1`;
  if (!d) throw bad(`Deal „${ref}“ nicht gefunden`);
  return d.id as string;
}

const itemsSchema = {
  type: "array", description: "Positionen",
  items: { type: "object", properties: {
    title: str("Bezeichnung"), description: str("Beschreibung (optional)"), quantity: num("Menge, Standard 1"),
    unit: str("Einheit, z. B. Stk., Std., Pauschal, Tag"), unit_price: num("Einzelpreis netto in Euro"), tax_rate: num("USt-Satz 19, 7 oder 0 (Standard 19)"),
  }, required: ["title", "unit_price"] },
};
const mapItems = (items: any[]) => (items ?? []).map((it) => ({
  title: String(it.title ?? ""), description: String(it.description ?? ""), quantity: Number(it.quantity ?? 1), unit: String(it.unit ?? "Stk."),
  unit_price_cents: euro(Number(it.unit_price)) ?? 0, tax_rate: [0, 7, 19].includes(Number(it.tax_rate)) ? Number(it.tax_rate) : 19,
}));

const docOut = (d: any) => ({
  id: d.id, art: d.kind === "quote" ? "Angebot" : d.kind === "invoice" ? "Rechnung" : "Gutschrift", nummer: d.number ?? "(Entwurf)", status: d.status,
  kunde: d.recipient?.company || d.recipient?.name, datum: d.issue_date, faellig: d.due_date, netto: formatCents(d.net_cents), brutto: formatCents(d.gross_cents),
  bezahlt: formatCents(d.paid_cents ?? 0),
});

async function createDoc(kind: "quote" | "invoice", ctx: ToolCtx, i: any) {
  const gid = gidOf(ctx, i);
  const cust = await findCustomer(gid, i.customer);
  const d = await inv.createDocument(ctx.userId, gid, {
    kind, ...(cust ?? {}), recipient: cust ? undefined : { name: i.customer, street: i.street ?? "", zip: i.zip ?? "", city: i.city ?? "", email: i.email ?? "" },
    subject: i.subject, items: mapItems(i.items), intro_text: i.intro_text, outro_text: i.outro_text,
  }, ctx.actorId);
  return { ...docOut(d), hinweis: `Entwurf angelegt${cust ? "" : " (Kunde nicht im CRM – als freier Empfänger eingetragen)"}. Im Modul „Angebote & Rechnungen“ prüfen und finalisieren.` };
}

export const tools: ToolDef[] = [
  {
    name: "search_contacts",
    description: "Sucht Kontakte im CRM nach Name, E-Mail, Telefon oder Firma. Ohne Suchbegriff: alle (max. 50).",
    input_schema: { type: "object", properties: { query: str("Suchbegriff (optional)"), ...G } },
    run: async (ctx, i) => (await crm.listContacts(ctx.userId, gidOf(ctx, i), { q: i.query || undefined })).slice(0, 50).map((c: any) => ({
      id: c.id, name: contactName(c), email: c.email, telefon: c.phone, position: c.position, firma: c.company_name, tags: c.tags, offene_deals: c.open_deals,
    })),
  },
  {
    name: "create_contact",
    description: "Legt einen Kontakt im CRM an. Firma per Name (wird angelegt, falls neu).",
    input_schema: { type: "object", properties: {
      first_name: str("Vorname"), last_name: str("Nachname"), email: str("E-Mail"), phone: str("Telefon"), position: str("Position"),
      company: str("Firmenname (optional)"), tags: { type: "array", items: { type: "string" }, description: "Tags" }, source: str("Quelle, z. B. Empfehlung, Website"), notes: str("Notizen"), ...G,
    } },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const company_id = i.company ? await crm.companyByName(gid, i.company, ctx.actorId) : null;
      const c: any = await crm.createContact(ctx.userId, gid, { first_name: i.first_name, last_name: i.last_name, email: i.email, phone: i.phone, position: i.position, company_id, tags: i.tags, source: i.source, notes: i.notes }, ctx.actorId);
      return { id: c.id, name: contactName(c), firma: c.company_name };
    },
  },
  {
    name: "create_company",
    description: "Legt eine Firma (Kunde/Organisation) im CRM an.",
    input_schema: { type: "object", properties: {
      name: str("Firmenname"), website: str("Website"), industry: str("Branche"), email: str("E-Mail"), phone: str("Telefon"), street: str("Straße und Hausnummer"),
      zip: str("PLZ"), city: str("Ort"), vat_id: str("USt-IdNr."), tags: { type: "array", items: { type: "string" } }, notes: str("Notizen"), ...G,
    }, required: ["name"] },
    run: async (ctx, i) => { const { guild_id: _g, ...b } = i; const c: any = await crm.createCompany(ctx.userId, gidOf(ctx, i), b, ctx.actorId); return { id: c.id, name: c.name }; },
  },
  {
    name: "list_deals",
    description: `Listet Deals der Vertriebs-Pipeline. Phasen: ${STAGES.join(", ")}. Optional Filter nach Phase oder Suchbegriff.`,
    input_schema: { type: "object", properties: { stage: str("Phase (optional)"), query: str("Suchbegriff (optional)"), ...G } },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const deals = await crm.listDeals(ctx.userId, gid, { stage: i.stage || undefined, q: i.query || undefined });
      return { summe: await crm.dealsSummary(ctx.userId, gid), deals: deals.slice(0, 100).map((d: any) => ({
        id: d.id, titel: d.title, firma: d.company_name, kontakt: d.contact_name, wert: formatCents(d.value_cents), phase: d.stage, wahrscheinlichkeit: d.probability, abschluss: d.expected_close,
      })) };
    },
  },
  {
    name: "create_deal",
    description: "Legt einen Deal (Verkaufschance) an. Kunde per Firmen- oder Kontaktname.",
    input_schema: { type: "object", properties: {
      title: str("Titel"), value: num("Wert netto in Euro"), customer: str("Firma oder Kontakt (Name)"), stage: str(`Phase (${STAGES.join(", ")}), Standard lead`),
      expected_close: str("Erwarteter Abschluss YYYY-MM-DD"), notes: str("Notizen"), ...G,
    }, required: ["title"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const cust = i.customer ? await findCustomer(gid, i.customer) : null;
      if (i.customer && !cust) throw bad(`Kunde „${i.customer}“ nicht gefunden – erst mit create_company oder create_contact anlegen`);
      const d: any = await crm.createDeal(ctx.userId, gid, { title: i.title, value_cents: euro(i.value) ?? 0, stage: i.stage || undefined, expected_close: i.expected_close, notes: i.notes, ...(cust ?? {}) }, ctx.actorId);
      return { id: d.id, titel: d.title, wert: formatCents(d.value_cents), phase: d.stage };
    },
  },
  {
    name: "update_deal",
    description: "Ändert einen Deal: Phase (z. B. gewonnen/verloren), Wert, Titel, Abschlussdatum. Deal per ID oder Titel.",
    input_schema: { type: "object", properties: {
      deal: str("Deal-ID oder Titel"), stage: str(`Neue Phase (${STAGES.join(", ")})`), value: num("Neuer Wert in Euro"), title: str("Neuer Titel"),
      expected_close: str("YYYY-MM-DD"), lost_reason: str("Grund bei verloren"), ...G,
    }, required: ["deal"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const did = await findDeal(gid, i.deal);
      const d: any = await crm.updateDeal(ctx.userId, gid, did, { stage: i.stage || undefined, value_cents: euro(i.value), title: i.title || undefined, expected_close: i.expected_close, lost_reason: i.lost_reason }, ctx.actorId);
      return { id: d.id, titel: d.title, wert: formatCents(d.value_cents), phase: d.stage };
    },
  },
  {
    name: "add_activity",
    description: "Fügt eine Notiz/Aktivität (Notiz, Anruf, E-Mail, Meeting, Aufgabe) zu einem Kontakt, einer Firma oder einem Deal hinzu.",
    input_schema: { type: "object", properties: {
      text: str("Inhalt"), type: str("note | call | email | meeting | task (Standard note)"), contact: str("Kontakt (Name, E-Mail oder ID)"),
      company: str("Firma (Name oder ID)"), deal: str("Deal (Titel oder ID)"), ...G,
    }, required: ["text"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      let contact_id: string | null = null, company_id: string | null = null, deal_id: string | null = null;
      if (i.deal) deal_id = await findDeal(gid, i.deal);
      if (i.contact) {
        const [c] = await sql`SELECT id FROM crm_contacts WHERE guild_id = ${gid} AND (id = ${i.contact} OR (first_name || ' ' || last_name) ILIKE ${likeQ(i.contact)} OR lower(email) = lower(${i.contact})) LIMIT 1`;
        if (!c) throw bad(`Kontakt „${i.contact}“ nicht gefunden`);
        contact_id = c.id;
      }
      if (i.company) {
        const [c] = await sql`SELECT id FROM crm_companies WHERE guild_id = ${gid} AND (id = ${i.company} OR name ILIKE ${likeQ(i.company)}) LIMIT 1`;
        if (!c) throw bad(`Firma „${i.company}“ nicht gefunden`);
        company_id = c.id;
      }
      const type = ["note", "call", "email", "meeting", "task"].includes(i.type) ? i.type : "note";
      const a: any = await crm.addActivity(ctx.userId, gid, { type, body: i.text, contact_id, company_id, deal_id }, ctx.actorId);
      return { id: a.id, ok: true };
    },
  },
  {
    name: "list_invoices",
    description: "Listet Rechnungen (oder Angebote mit kind=quote). Status-Filter: draft, sent (offen), paid, overdue, canceled; bei Angeboten draft, sent, accepted, declined.",
    input_schema: { type: "object", properties: { status: str("Status (optional)"), kind: str("invoice (Standard) | quote | credit_note"), query: str("Suche (Nummer, Kunde)"), ...G } },
    run: async (ctx, i) => (await inv.listDocuments(ctx.userId, gidOf(ctx, i), { kind: i.kind || "invoice", status: i.status || undefined, q: i.query || undefined })).slice(0, 100).map(docOut),
  },
  {
    name: "create_quote",
    description: "Erstellt einen Angebots-Entwurf. Kunde per Name (Firma/Kontakt aus dem CRM, sonst freier Empfänger). Preise netto in Euro.",
    input_schema: { type: "object", properties: { customer: str("Kunde (Name)"), subject: str("Betreff (optional)"), items: itemsSchema, intro_text: str("Einleitung (optional)"), outro_text: str("Schlusstext (optional)"), street: str("Straße (nur für neue Empfänger)"), zip: str("PLZ"), city: str("Ort"), email: str("E-Mail"), ...G }, required: ["customer", "items"] },
    run: (ctx, i) => createDoc("quote", ctx, i),
  },
  {
    name: "create_invoice",
    description: "Erstellt einen Rechnungs-Entwurf (ohne Nummer; finalisiert wird im Modul). Kunde per Name. Preise netto in Euro.",
    input_schema: { type: "object", properties: { customer: str("Kunde (Name)"), subject: str("Betreff (optional)"), items: itemsSchema, intro_text: str("Einleitung (optional)"), outro_text: str("Schlusstext (optional)"), street: str("Straße (nur für neue Empfänger)"), zip: str("PLZ"), city: str("Ort"), email: str("E-Mail"), ...G }, required: ["customer", "items"] },
    run: (ctx, i) => createDoc("invoice", ctx, i),
  },
  {
    name: "mark_invoice_paid",
    description: "Markiert eine finalisierte Rechnung als bezahlt (ganz oder Teilbetrag). Rechnung per Nummer (z. B. RE-2026-0001) oder ID.",
    needsApproval: true,
    input_schema: { type: "object", properties: { invoice: str("Rechnungsnummer oder ID"), amount: num("Teilbetrag in Euro (optional, Standard: offener Rest)"), paid_on: str("Zahlungsdatum YYYY-MM-DD (optional)"), ...G }, required: ["invoice"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const [d] = await sql`SELECT id FROM biz_documents WHERE guild_id = ${gid} AND kind = 'invoice' AND (id = ${i.invoice} OR number = ${i.invoice}) LIMIT 1`;
      if (!d) throw bad(`Rechnung „${i.invoice}“ nicht gefunden`);
      const r: any = await inv.payDocument(ctx.userId, gid, d.id, { amount_cents: euro(i.amount), paid_on: i.paid_on }, ctx.actorId);
      return { ...docOut(r), vollstaendig_bezahlt: r.fully_paid };
    },
  },
  {
    name: "invoice_summary",
    description: "Kennzahlen zu Rechnungen: Umsatz (netto, bezahlt) diesen/letzten Monat, offene und überfällige Beträge, Verlauf 12 Monate.",
    input_schema: { type: "object", properties: { ...G } },
    run: async (ctx, i) => {
      const s = await inv.invoicesSummary(ctx.userId, gidOf(ctx, i));
      return {
        umsatz_dieser_monat: formatCents(s.revenueThisMonthCents), umsatz_letzter_monat: formatCents(s.revenueLastMonthCents), offen: formatCents(s.outstandingCents),
        ueberfaellig: `${s.overdueCount} Rechnung(en), ${formatCents(s.overdueCents)}`, verlauf: s.monthly.map((m) => `${m.month}: ${formatCents(m.cents)}`),
      };
    },
  },
];
