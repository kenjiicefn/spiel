/** Claude-Werkzeuge für CRM und Rechnungen. Laufen mit den Rechten von ctx.userId. */
import type { ToolCtx, ToolDef } from "../../lib/tools.js";
import { sql } from "../../lib/db.js";
import { bad } from "../../lib/access.js";
import * as crm from "./crmService.js";
import * as inv from "./invoiceService.js";
import * as plus from "./plusService.js";
import { formatCents, KIND_LABEL, STAGES, type DocKind } from "./calc.js";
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
  id: d.id, art: KIND_LABEL[d.kind as DocKind] ?? d.kind, nummer: d.number ?? "(Entwurf)", status: d.status,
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
    description: `Listet Deals der Vertriebs-Pipeline(s). Standard-Phasen: ${STAGES.join(", ")} (eigene Pipelines haben eigene Phasen, siehe list_pipelines). Optional Filter nach Phase, Pipeline oder Suchbegriff.`,
    input_schema: { type: "object", properties: { stage: str("Phase (optional)"), pipeline: str("Pipeline-ID (optional)"), query: str("Suchbegriff (optional)"), ...G } },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const deals = await crm.listDeals(ctx.userId, gid, { stage: i.stage || undefined, q: i.query || undefined, pipeline_id: i.pipeline || undefined });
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
      expected_close: str("Erwarteter Abschluss YYYY-MM-DD"), notes: str("Notizen"), pipeline: str("Pipeline-ID (optional, Standard: erste Pipeline)"), ...G,
    }, required: ["title"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const cust = i.customer ? await findCustomer(gid, i.customer) : null;
      if (i.customer && !cust) throw bad(`Kunde „${i.customer}“ nicht gefunden – erst mit create_company oder create_contact anlegen`);
      const d: any = await crm.createDeal(ctx.userId, gid, { title: i.title, value_cents: euro(i.value) ?? 0, stage: i.stage || undefined, pipeline_id: i.pipeline || undefined, expected_close: i.expected_close, notes: i.notes, ...(cust ?? {}) }, ctx.actorId);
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
      company: str("Firma (Name oder ID)"), deal: str("Deal (Titel oder ID)"), due: str("Fälligkeit bei Aufgaben, YYYY-MM-DD (optional)"), ...G,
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
      const a: any = await crm.addActivity(ctx.userId, gid, { type, body: i.text, contact_id, company_id, deal_id, due_at: i.due && /^\d{4}-\d{2}-\d{2}$/.test(i.due) ? `${i.due}T09:00:00+01:00` : undefined }, ctx.actorId);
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
  // ------------------------------------------------------------ Plus: Pipelines, Vorlagen, Katalog, Wiederholung, Mahnwesen, Exporte
  {
    name: "list_pipelines",
    description: "Listet die Vertriebs-Pipelines mit ihren Phasen (Schlüssel, Name, Wahrscheinlichkeit) und offenen Deals.",
    input_schema: { type: "object", properties: { ...G } },
    run: async (ctx, i) => (await crm.listPipelines(ctx.userId, gidOf(ctx, i))).map((p) => ({ id: p.id, name: p.name, offene_deals: p.open_count, offener_wert: formatCents(p.open_cents), phasen: p.stages.map((s) => `${s.key} (${s.label}, ${s.probability} %)`) })),
  },
  {
    name: "create_pipeline",
    description: "Legt eine neue Vertriebs-Pipeline an. Phasen als Liste (Name + Wahrscheinlichkeit in Prozent); „Gewonnen“ und „Verloren“ werden automatisch ergänzt.",
    input_schema: { type: "object", properties: { name: str("Name der Pipeline"), stages: { type: "array", description: "Offene Phasen in Reihenfolge", items: { type: "object", properties: { label: str("Phasenname"), probability: num("Wahrscheinlichkeit 0-99 %") }, required: ["label"] } }, ...G }, required: ["name"] },
    run: async (ctx, i) => { const p = await crm.createPipeline(ctx.userId, gidOf(ctx, i), { name: i.name, stages: i.stages }); return { id: p.id, name: p.name, phasen: p.stages.map((s) => s.key) }; },
  },
  {
    name: "deal_forecast",
    description: "Gewichtete Umsatzprognose: offene Deals je erwartetem Abschlussmonat (Wert × Wahrscheinlichkeit). Optional für eine Pipeline.",
    input_schema: { type: "object", properties: { pipeline: str("Pipeline-ID (optional)"), ...G } },
    run: async (ctx, i) => {
      const f = await crm.forecast(ctx.userId, gidOf(ctx, i), { pipeline_id: i.pipeline || undefined });
      return { gesamt: formatCents(f.total_cents), gewichtet: formatCents(f.weighted_cents), deals: f.count, monate: f.months.map((m) => `${m.month === "none" ? "ohne Termin" : m.month}: ${m.count} Deal(s), ${formatCents(m.cents)}, gewichtet ${formatCents(m.weighted)}`) };
    },
  },
  {
    name: "list_crm_tasks",
    description: "Listet offene CRM-Aufgaben (Aktivitäten vom Typ task) nach Fälligkeit.",
    input_schema: { type: "object", properties: { mine: { type: "boolean", description: "Nur eigene" }, ...G } },
    run: async (ctx, i) => (await crm.listOpenTasks(ctx.userId, gidOf(ctx, i), { mine: !!i.mine })).slice(0, 50).map((a: any) => ({ id: a.id, text: a.body, faellig: a.due_at, kontakt: a.contact_name, firma: a.company_name, deal: a.deal_title })),
  },
  {
    name: "list_templates",
    description: "Listet Text-/E-Mail-Vorlagen (Platzhalter wie {{kunde}}, {{rechnungsnummer}}, {{betrag}}, {{faellig}}).",
    input_schema: { type: "object", properties: { kind: str("email | text | dunning (optional)"), ...G } },
    run: async (ctx, i) => (await plus.listTemplates(ctx.userId, gidOf(ctx, i), i.kind || undefined)).map((t: any) => ({ id: t.id, art: t.kind, name: t.name, betreff: t.subject, text: t.body.slice(0, 400) })),
  },
  {
    name: "render_template",
    description: "Füllt eine Vorlage (per Name oder ID) mit den Daten eines Dokuments, Kontakts, einer Firma oder eines Deals und liefert Betreff + Text zum Versenden.",
    input_schema: { type: "object", properties: { template: str("Vorlagenname oder ID"), invoice: str("Dokumentnummer oder ID (optional)"), contact: str("Kontakt-ID (optional)"), company: str("Firmen-ID (optional)"), deal: str("Deal-ID (optional)"), ...G }, required: ["template"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const [tpl] = await sql`SELECT id FROM crm_templates WHERE guild_id = ${gid} AND (id = ${i.template} OR lower(name) = lower(${i.template}) OR name ILIKE ${likeQ(i.template)}) LIMIT 1`;
      if (!tpl) throw bad(`Vorlage „${i.template}“ nicht gefunden`);
      let document_id: string | undefined;
      if (i.invoice) { const [d] = await sql`SELECT id FROM biz_documents WHERE guild_id = ${gid} AND (id = ${i.invoice} OR number = ${i.invoice}) LIMIT 1`; if (!d) throw bad(`Dokument „${i.invoice}“ nicht gefunden`); document_id = d.id; }
      return plus.renderStoredTemplate(ctx.userId, gid, tpl.id, { document_id, contact_id: i.contact, company_id: i.company, deal_id: i.deal });
    },
  },
  {
    name: "list_products",
    description: "Sucht im Produkt-/Leistungskatalog (Name, Artikelnummer, Preis netto, USt, Einheit).",
    input_schema: { type: "object", properties: { query: str("Suchbegriff (optional)"), ...G } },
    run: async (ctx, i) => (await plus.listProducts(ctx.userId, gidOf(ctx, i), { q: i.query || undefined })).slice(0, 100).map((p: any) => ({ id: p.id, artikelnr: p.sku, name: p.name, einheit: p.unit, preis_netto: formatCents(p.unit_price_cents), ust: p.tax_rate, kategorie: p.category })),
  },
  {
    name: "create_product",
    description: "Legt ein Produkt/eine Leistung im Katalog an (Preis netto in Euro). Im Rechnungseditor auswählbar.",
    input_schema: { type: "object", properties: { name: str("Bezeichnung"), price: num("Preis netto in Euro"), unit: str("Einheit, z. B. Stk., Std."), tax_rate: num("USt 19, 7 oder 0"), sku: str("Artikelnummer"), description: str("Beschreibung"), category: str("Kategorie"), ...G }, required: ["name", "price"] },
    run: async (ctx, i) => { const p: any = await plus.saveProduct(ctx.userId, gidOf(ctx, i), null, { name: i.name, unit_price_cents: euro(i.price) ?? 0, unit: i.unit || "Stk.", tax_rate: [0, 7, 19].includes(Number(i.tax_rate)) ? Number(i.tax_rate) : 19, sku: i.sku ?? "", description: i.description ?? "", category: i.category ?? "" }); return { id: p.id, name: p.name }; },
  },
  {
    name: "list_recurring_invoices",
    description: "Listet wiederkehrende Rechnungen (Vorlagen mit Intervall); sie legen automatisch Entwürfe an.",
    input_schema: { type: "object", properties: { ...G } },
    run: async (ctx, i) => (await plus.listRecurring(ctx.userId, gidOf(ctx, i))).map((r: any) => ({ id: r.id, name: r.name, kunde: r.company_name || r.contact_name, intervall: r.interval_label, naechster_lauf: r.next_run, aktiv: r.active, erzeugt: r.run_count })),
  },
  {
    name: "create_recurring_invoice",
    description: "Legt eine wiederkehrende Rechnung an (z. B. monatliches Wartungspaket). Es werden zum Termin nur ENTWÜRFE erzeugt, nie automatisch versendet. Im Betreff/Text sind {{monat}}, {{jahr}}, {{quartal}}, {{zeitraum}} nutzbar.",
    input_schema: { type: "object", properties: { name: str("Interner Name"), customer: str("Kunde (Name aus dem CRM)"), items: itemsSchema, interval: str("week | month | quarter | year"), every: num("Alle n Intervalle, Standard 1"), start: str("Erster Termin YYYY-MM-DD"), end: str("Letzter Termin YYYY-MM-DD (optional)"), subject: str("Betreff, Standard „Rechnung {{monat}}“"), ...G }, required: ["name", "customer", "items", "start"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const cust = await findCustomer(gid, i.customer);
      if (!cust) throw bad(`Kunde „${i.customer}“ nicht gefunden`);
      const r: any = await plus.saveRecurring(ctx.userId, gid, null, { name: i.name, ...cust, items: mapItems(i.items), interval_unit: ["week", "month", "quarter", "year"].includes(i.interval) ? i.interval : "month", interval_count: Math.max(1, Math.round(Number(i.every) || 1)), start_date: i.start, end_date: i.end || null, ...(i.subject ? { subject: i.subject } : {}) });
      return { id: r.id, naechster_lauf: r.next_run, intervall: r.interval_label };
    },
  },
  {
    name: "list_overdue_invoices",
    description: "Übersicht überfälliger Rechnungen: offener Betrag, Tage überfällig, erreichte und empfohlene nächste Mahnstufe (inkl. Gebühr/Zinsen).",
    input_schema: { type: "object", properties: { ...G } },
    run: async (ctx, i) => {
      const o = await plus.overdueOverview(ctx.userId, gidOf(ctx, i));
      return { offen_gesamt: formatCents(o.total_open_cents), stufen: o.levels.map((l) => `${l.level}: ${l.name} ab ${l.after_days} Tagen, Gebühr ${formatCents(l.fee_cents)}, Frist ${l.deadline_days} Tage`),
        rechnungen: o.documents.map((d: any) => ({ id: d.id, nummer: d.number, kunde: d.recipient?.company || d.recipient?.name, offen: formatCents(d.open_cents), tage_ueberfaellig: d.days_overdue, mahnstufe: d.level_name ?? "keine", naechste_stufe: d.suggestion?.name ?? (d.next_in_days != null ? `in ${d.next_in_days} Tagen` : "–") })) };
    },
  },
  {
    name: "create_dunning",
    description: "Erstellt eine Zahlungserinnerung/Mahnung zu einer überfälligen Rechnung (nächste Stufe oder angegebene Stufe) und liefert Betreff + Text aus der Vorlage. Versendet nichts selbst.",
    input_schema: { type: "object", properties: { invoice: str("Rechnungsnummer oder ID"), level: num("Mahnstufe (optional, Standard: nächste)"), ...G }, required: ["invoice"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const [d] = await sql`SELECT id FROM biz_documents WHERE guild_id = ${gid} AND kind = 'invoice' AND (id = ${i.invoice} OR number = ${i.invoice}) LIMIT 1`;
      if (!d) throw bad(`Rechnung „${i.invoice}“ nicht gefunden`);
      const r = await plus.createDunning(ctx.userId, gid, d.id, { level: i.level ? Number(i.level) : undefined }, ctx.actorId);
      return { stufe: r.level_name, offen: formatCents(r.open_cents), gebuehr: formatCents(r.fee_cents), zinsen: formatCents(r.interest_cents), gesamt: formatCents(r.total_cents), neue_frist: r.new_due_date, an: r.to, betreff: r.subject, text: r.body };
    },
  },
  {
    name: "create_credit_note",
    description: "Erstellt eine Gutschrift (Entwurf) zu einer bestehenden finalisierten Rechnung – ganz oder nur einzelne Positionen/Mengen. Nach dem Finalisieren wird der Betrag auf der Rechnung verrechnet.",
    input_schema: { type: "object", properties: { invoice: str("Rechnungsnummer oder ID"), lines: { type: "array", description: "Nur diese Positionen gutschreiben (optional; Standard: alles)", items: { type: "object", properties: { position: num("Positionsnummer ab 1"), quantity: num("Menge") }, required: ["position", "quantity"] } }, reason: str("Grund (optional)"), ...G }, required: ["invoice"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const [d] = await sql`SELECT id FROM biz_documents WHERE guild_id = ${gid} AND kind = 'invoice' AND (id = ${i.invoice} OR number = ${i.invoice}) LIMIT 1`;
      if (!d) throw bad(`Rechnung „${i.invoice}“ nicht gefunden`);
      const cn = await inv.createCreditNote(ctx.userId, gid, d.id, { lines: i.lines?.map((l: any) => ({ position: Number(l.position) - 1, quantity: Number(l.quantity) })), reason: i.reason }, ctx.actorId);
      return { ...docOut(cn), hinweis: "Gutschrift-Entwurf angelegt. Im Modul prüfen und finalisieren." };
    },
  },
  {
    name: "convert_document",
    description: "Kette Angebot → Auftragsbestätigung → Rechnung: wandelt ein finalisiertes Angebot in eine Auftragsbestätigung (target=order_confirmation) oder Rechnung (target=invoice) um; Positionen werden übernommen. Ergebnis ist ein Entwurf.",
    input_schema: { type: "object", properties: { document: str("Angebotsnummer oder ID"), target: str("order_confirmation | invoice (Standard invoice)"), ...G }, required: ["document"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const [d] = await sql`SELECT id FROM biz_documents WHERE guild_id = ${gid} AND (id = ${i.document} OR number = ${i.document}) LIMIT 1`;
      if (!d) throw bad(`Dokument „${i.document}“ nicht gefunden`);
      return docOut(await inv.convertQuote(ctx.userId, gid, d.id, ctx.actorId, i.target === "order_confirmation" ? "order_confirmation" : "invoice"));
    },
  },
  {
    name: "export_xrechnung",
    description: "Prüft eine Rechnung auf XRechnung-Tauglichkeit (UBL 3.0) und liefert Validierungshinweise. Das XML lädt der Nutzer im Modul herunter. Export-Hilfe, nicht gegen den offiziellen Validator geprüft.",
    input_schema: { type: "object", properties: { invoice: str("Rechnungsnummer oder ID"), ...G }, required: ["invoice"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const [d] = await sql`SELECT id FROM biz_documents WHERE guild_id = ${gid} AND (id = ${i.invoice} OR number = ${i.invoice}) LIMIT 1`;
      if (!d) throw bad(`Rechnung „${i.invoice}“ nicht gefunden`);
      const r = await plus.exportXRechnung(ctx.userId, gid, d.id);
      return { format: r.format, ohne_fehler: r.ok, hinweise: r.issues.map((x) => `[${x.level}] ${x.field}: ${x.text}`), xml_zeichen: r.xml.length, dateiname: r.filename };
    },
  },
  {
    name: "vat_report",
    description: "Umsatzsteuer-Auswertung für einen Zeitraum (Soll-Versteuerung nach Rechnungsdatum): Netto/USt je Steuersatz, Gutschriften mindern. Keine Steuerberatung.",
    input_schema: { type: "object", properties: { from: str("Von YYYY-MM-DD"), to: str("Bis YYYY-MM-DD"), ...G }, required: ["from", "to"] },
    run: async (ctx, i) => {
      const r = await plus.vatReportFor(ctx.userId, gidOf(ctx, i), { from: i.from, to: i.to });
      return { zeitraum: `${r.from} bis ${r.to}`, belege: r.doc_count, zeilen: r.rows.map((x) => `${x.label} (Kz ${x.kz}): netto ${formatCents(x.net_cents)}, USt ${formatCents(x.tax_cents)}`), netto: formatCents(r.net_cents), ust: formatCents(r.tax_cents), brutto: formatCents(r.gross_cents), hinweis: r.hint };
    },
  },
  {
    name: "datev_export",
    description: "Bereitet den DATEV-Buchungsstapel (CSV) für einen Zeitraum vor und liefert Anzahl Buchungen sowie Hinweise; die Datei lädt der Nutzer im Modul herunter. Export-Hilfe, nicht gegen DATEV geprüft.",
    input_schema: { type: "object", properties: { from: str("Von YYYY-MM-DD"), to: str("Bis YYYY-MM-DD"), payments: { type: "boolean", description: "Zahlungseingänge mit exportieren" }, ...G }, required: ["from", "to"] },
    run: async (ctx, i) => { const r = await plus.datevExport(ctx.userId, gidOf(ctx, i), { from: i.from, to: i.to, payments: !!i.payments }); return { buchungen: r.count, belege: r.doc_count, hinweise: r.hints, dateiname: r.filename, vorschau: r.csv.split("\r\n").slice(0, 6) }; },
  },
  {
    name: "find_duplicates",
    description: "Findet mögliche Duplikate bei Firmen oder Kontakten (gleicher Name, E-Mail, Telefon, USt-IdNr.).",
    input_schema: { type: "object", properties: { kind: str("companies | contacts (Standard companies)"), ...G } },
    run: async (ctx, i) => (await plus.findDuplicates(ctx.userId, gidOf(ctx, i), i.kind === "contacts" ? "contacts" : "companies")).slice(0, 30).map((g: any) => ({ grund: g.reasons.join(", "), datensaetze: g.records.map((r: any) => ({ id: r.id, name: r.name ?? contactName(r), email: r.email })) })),
  },
  {
    name: "merge_duplicates",
    description: "Führt doppelte Firmen/Kontakte zusammen: Verknüpfungen (Deals, Belege, Aktivitäten) wandern auf den behaltenen Datensatz, die anderen werden gelöscht.",
    needsApproval: true,
    input_schema: { type: "object", properties: { kind: str("companies | contacts"), keep_id: str("ID des Datensatzes, der bleibt"), remove_ids: { type: "array", items: { type: "string" }, description: "IDs der zu entfernenden Duplikate" }, ...G }, required: ["kind", "keep_id", "remove_ids"] },
    run: async (ctx, i) => plus.mergeRecords(ctx.userId, gidOf(ctx, i), { kind: i.kind === "contacts" ? "contacts" : "companies", keep_id: i.keep_id, remove_ids: i.remove_ids }),
  },
  {
    name: "numbering_overview",
    description: "Zeigt die Nummernkreise (Rechnungen, Angebote, Gutschriften, Kundennummern): zuletzt vergebene und nächste Nummer.",
    input_schema: { type: "object", properties: { ...G } },
    run: async (ctx, i) => { const n = await plus.getNumbering(ctx.userId, gidOf(ctx, i)); return { kreise: n.kinds.map((k) => `${k.label}: nächste ${k.next_number}`), kunden: `nächste Kundennummer ${n.customer.next}` }; },
  },
  {
    name: "set_next_number",
    description: "Setzt die nächste Nummer eines Nummernkreises (nur erhöhen, wegen Lückenlosigkeit).",
    needsApproval: true,
    input_schema: { type: "object", properties: { kind: str("invoice | quote | order_confirmation | credit_note | customer"), next: num("Nächste Nummer (Zahl)"), ...G }, required: ["kind", "next"] },
    run: async (ctx, i) => { const n = await plus.setNumbering(ctx.userId, gidOf(ctx, i), { kind: i.kind, next: Math.round(Number(i.next)) }); return { ok: true, kunden: n.customer.next, kreise: n.kinds.map((k) => `${k.label}: ${k.next_number}`) }; },
  },
];
