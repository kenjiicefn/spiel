import type { FastifyInstance } from "fastify";
import { requireUser } from "../../lib/auth.js";
import * as crm from "./crmService.js";
import * as inv from "./invoiceService.js";
import * as plus from "./plusService.js";
import { requireGuildPerm } from "../../lib/access.js";
import { P as PERM } from "../../lib/perms.js";

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : undefined);

export async function routes(app: FastifyInstance) {
  const P = "/api/guilds/:gid";
  // Wiederkehrende Rechnungen: stündlich fällige Entwürfe anlegen (und einmal kurz nach dem Start)
  const tick = () => plus.runAllDueRecurring().catch(() => undefined);
  const timer = setInterval(tick, 3600_000); timer.unref();
  const first = setTimeout(tick, 20_000); first.unref();
  app.addHook("onClose", async () => { clearInterval(timer); clearTimeout(first); });
  const csv = (reply: any, name: string) => reply.header("Content-Type", "text/csv; charset=utf-8").header("Content-Disposition", `attachment; filename="${name}"`);
  const ctx = async (req: any) => ({ uid: await requireUser(req), gid: req.params.gid as string, id: req.params.id as string, q: req.query ?? {} });

  // ---------- Firmen
  app.get(`${P}/companies`, async (req) => { const c = await ctx(req); return crm.listCompanies(c.uid, c.gid, { q: str(c.q.q), tag: str(c.q.tag) }); });
  app.post(`${P}/companies`, async (req) => { const c = await ctx(req); return crm.createCompany(c.uid, c.gid, req.body); });
  app.get(`${P}/companies/export.csv`, async (req, reply) => {
    const c = await ctx(req);
    reply.header("Content-Type", "text/csv; charset=utf-8").header("Content-Disposition", 'attachment; filename="firmen.csv"');
    return crm.exportCompaniesCsv(c.uid, c.gid);
  });
  app.get(`${P}/companies/:id`, async (req) => { const c = await ctx(req); return crm.getCompany(c.uid, c.gid, c.id); });
  app.patch(`${P}/companies/:id`, async (req) => { const c = await ctx(req); return crm.updateCompany(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/companies/:id`, async (req) => { const c = await ctx(req); return crm.deleteCompany(c.uid, c.gid, c.id); });

  // ---------- Kontakte
  app.get(`${P}/contacts`, async (req) => { const c = await ctx(req); return crm.listContacts(c.uid, c.gid, { q: str(c.q.q), company_id: str(c.q.company_id), tag: str(c.q.tag) }); });
  app.post(`${P}/contacts`, async (req) => { const c = await ctx(req); return crm.createContact(c.uid, c.gid, req.body); });
  app.get(`${P}/contacts/export.csv`, async (req, reply) => {
    const c = await ctx(req);
    reply.header("Content-Type", "text/csv; charset=utf-8").header("Content-Disposition", 'attachment; filename="kontakte.csv"');
    return crm.exportContactsCsv(c.uid, c.gid);
  });
  app.post(`${P}/companies/import`, async (req) => { const c = await ctx(req); return plus.importCompanies(c.uid, c.gid, req.body); });
  app.post(`${P}/contacts/import`, async (req) => { const c = await ctx(req); return crm.importContacts(c.uid, c.gid, req.body); });
  app.get(`${P}/contacts/:id`, async (req) => { const c = await ctx(req); return crm.getContact(c.uid, c.gid, c.id); });
  app.patch(`${P}/contacts/:id`, async (req) => { const c = await ctx(req); return crm.updateContact(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/contacts/:id`, async (req) => { const c = await ctx(req); return crm.deleteContact(c.uid, c.gid, c.id); });

  // ---------- Deals
  app.get(`${P}/deals/summary`, async (req) => { const c = await ctx(req); return crm.dealsSummary(c.uid, c.gid); });
  app.get(`${P}/deals`, async (req) => { const c = await ctx(req); return crm.listDeals(c.uid, c.gid, { q: str(c.q.q), stage: str(c.q.stage), owner_id: str(c.q.owner_id), pipeline_id: str(c.q.pipeline_id) }); });
  app.get(`${P}/deals/export.csv`, async (req, reply) => { const c = await ctx(req); csv(reply, "deals.csv"); return plus.exportDealsCsv(c.uid, c.gid); });
  app.get(`${P}/deals/forecast`, async (req) => { const c = await ctx(req); return crm.forecast(c.uid, c.gid, { pipeline_id: str(c.q.pipeline_id), owner_id: str(c.q.owner_id) }); });
  app.get(`${P}/pipelines`, async (req) => { const c = await ctx(req); return crm.listPipelines(c.uid, c.gid); });
  app.post(`${P}/pipelines`, async (req) => { const c = await ctx(req); return crm.createPipeline(c.uid, c.gid, req.body); });
  app.patch(`${P}/pipelines/:id`, async (req) => { const c = await ctx(req); return crm.updatePipeline(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/pipelines/:id`, async (req) => { const c = await ctx(req); return crm.deletePipeline(c.uid, c.gid, c.id); });
  app.post(`${P}/deals`, async (req) => { const c = await ctx(req); return crm.createDeal(c.uid, c.gid, req.body); });
  app.get(`${P}/deals/:id`, async (req) => { const c = await ctx(req); return crm.getDeal(c.uid, c.gid, c.id); });
  app.patch(`${P}/deals/:id`, async (req) => { const c = await ctx(req); return crm.updateDeal(c.uid, c.gid, c.id, req.body); });
  app.post(`${P}/deals/:id/move`, async (req) => { const c = await ctx(req); return crm.moveDeal(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/deals/:id`, async (req) => { const c = await ctx(req); return crm.deleteDeal(c.uid, c.gid, c.id); });

  // ---------- Aktivitäten
  app.get(`${P}/activities`, async (req) => {
    const c = await ctx(req);
    return crm.listActivities(c.uid, c.gid, { contact_id: str(c.q.contact_id), company_id: str(c.q.company_id), deal_id: str(c.q.deal_id), limit: Number(c.q.limit) || undefined });
  });
  app.post(`${P}/activities`, async (req) => { const c = await ctx(req); return crm.addActivity(c.uid, c.gid, req.body); });
  app.patch(`${P}/activities/:id`, async (req) => { const c = await ctx(req); return crm.updateActivity(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/activities/:id`, async (req) => { const c = await ctx(req); return crm.deleteActivity(c.uid, c.gid, c.id); });

  app.get(`${P}/activities/tasks`, async (req) => { const c = await ctx(req); return crm.listOpenTasks(c.uid, c.gid, { mine: c.q.mine === "1" }); });
  app.get(`${P}/crm/search`, async (req) => { const c = await ctx(req); return crm.searchAll(c.uid, c.gid, str(c.q.q) ?? ""); });

  // ---------- Angebote & Rechnungen
  app.get(`${P}/invoices/summary`, async (req) => { const c = await ctx(req); return inv.invoicesSummary(c.uid, c.gid); });
  app.get(`${P}/invoices/profile`, async (req) => { const c = await ctx(req); return inv.getProfile(c.uid, c.gid); });
  app.put(`${P}/invoices/profile`, async (req) => { const c = await ctx(req); return inv.saveProfile(c.uid, c.gid, req.body); });
  app.get(`${P}/documents/export.csv`, async (req, reply) => { const c = await ctx(req); csv(reply, "belege.csv"); return plus.exportDocumentsCsv(c.uid, c.gid, { kind: str(c.q.kind) }); });
  app.get(`${P}/documents`, async (req) => {
    const c = await ctx(req);
    await requireGuildPerm(c.uid, c.gid, PERM.MANAGE_DATA).then(() => plus.runDueRecurring(c.gid)).catch(() => undefined);
    return inv.listDocuments(c.uid, c.gid, { kind: str(c.q.kind), status: str(c.q.status), q: str(c.q.q), company_id: str(c.q.company_id), contact_id: str(c.q.contact_id) });
  });
  app.post(`${P}/documents`, async (req) => { const c = await ctx(req); return inv.createDocument(c.uid, c.gid, req.body); });
  app.get(`${P}/documents/:id`, async (req) => { const c = await ctx(req); return inv.getDocument(c.uid, c.gid, c.id); });
  app.patch(`${P}/documents/:id`, async (req) => { const c = await ctx(req); return inv.updateDocument(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/documents/:id`, async (req) => { const c = await ctx(req); return inv.deleteDocument(c.uid, c.gid, c.id); });
  app.post(`${P}/documents/:id/finalize`, async (req) => { const c = await ctx(req); return inv.finalizeDocument(c.uid, c.gid, c.id); });
  app.post(`${P}/documents/:id/status`, async (req) => { const c = await ctx(req); return inv.setStatus(c.uid, c.gid, c.id, req.body); });
  app.post(`${P}/documents/:id/duplicate`, async (req) => { const c = await ctx(req); return inv.duplicateDocument(c.uid, c.gid, c.id); });
  app.post(`${P}/documents/:id/pay`, async (req) => { const c = await ctx(req); return inv.payDocument(c.uid, c.gid, c.id, req.body); });
  app.post(`${P}/documents/:id/cancel`, async (req) => { const c = await ctx(req); return inv.cancelDocument(c.uid, c.gid, c.id); });

  app.post(`${P}/documents/:id/convert`, async (req) => { const c = await ctx(req); return inv.convertQuote(c.uid, c.gid, c.id, c.uid, (req.body as any)?.target === "order_confirmation" ? "order_confirmation" : "invoice"); });
  app.post(`${P}/documents/:id/credit-note`, async (req) => { const c = await ctx(req); return inv.createCreditNote(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/documents/:id/payments/:pid`, async (req) => { const c = await ctx(req); return inv.deletePayment(c.uid, c.gid, c.id, (req.params as any).pid); });
  app.get(`${P}/documents/:id/xrechnung`, async (req) => { const c = await ctx(req); return plus.exportXRechnung(c.uid, c.gid, c.id); });
  app.get(`${P}/documents/:id/xrechnung.xml`, async (req, reply) => {
    const c = await ctx(req); const r = await plus.exportXRechnung(c.uid, c.gid, c.id);
    reply.header("Content-Type", "application/xml; charset=utf-8").header("Content-Disposition", `attachment; filename="${r.filename}"`);
    return r.xml;
  });
  app.post(`${P}/documents/:id/dunning`, async (req) => { const c = await ctx(req); return plus.createDunning(c.uid, c.gid, c.id, req.body); });
  app.get(`${P}/dunning/overdue`, async (req) => { const c = await ctx(req); return plus.overdueOverview(c.uid, c.gid); });

  // ---------- Vorlagen, Katalog, wiederkehrende Rechnungen
  app.get(`${P}/templates`, async (req) => { const c = await ctx(req); return plus.listTemplates(c.uid, c.gid, str(c.q.kind)); });
  app.post(`${P}/templates`, async (req) => { const c = await ctx(req); return plus.saveTemplate(c.uid, c.gid, null, req.body); });
  app.patch(`${P}/templates/:id`, async (req) => { const c = await ctx(req); return plus.saveTemplate(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/templates/:id`, async (req) => { const c = await ctx(req); return plus.deleteTemplate(c.uid, c.gid, c.id); });
  app.post(`${P}/templates/:id/render`, async (req) => { const c = await ctx(req); return plus.renderStoredTemplate(c.uid, c.gid, c.id, req.body); });
  app.get(`${P}/products`, async (req) => { const c = await ctx(req); return plus.listProducts(c.uid, c.gid, { q: str(c.q.q), all: c.q.all === "1" }); });
  app.post(`${P}/products`, async (req) => { const c = await ctx(req); return plus.saveProduct(c.uid, c.gid, null, req.body); });
  app.get(`${P}/products/export.csv`, async (req, reply) => { const c = await ctx(req); csv(reply, "katalog.csv"); return plus.exportProductsCsv(c.uid, c.gid); });
  app.post(`${P}/products/import`, async (req) => { const c = await ctx(req); return plus.importProducts(c.uid, c.gid, req.body); });
  app.patch(`${P}/products/:id`, async (req) => { const c = await ctx(req); return plus.saveProduct(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/products/:id`, async (req) => { const c = await ctx(req); return plus.deleteProduct(c.uid, c.gid, c.id); });
  app.get(`${P}/recurring`, async (req) => { const c = await ctx(req); return plus.listRecurring(c.uid, c.gid); });
  app.post(`${P}/recurring`, async (req) => { const c = await ctx(req); return plus.saveRecurring(c.uid, c.gid, null, req.body); });
  app.patch(`${P}/recurring/:id`, async (req) => { const c = await ctx(req); return plus.saveRecurring(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/recurring/:id`, async (req) => { const c = await ctx(req); return plus.deleteRecurring(c.uid, c.gid, c.id); });
  app.post(`${P}/recurring/:id/run`, async (req) => { const c = await ctx(req); return plus.runRecurringNow(c.uid, c.gid, c.id); });

  // ---------- Auswertungen & Exporte
  app.get(`${P}/reports/vat`, async (req) => { const c = await ctx(req); return plus.vatReportFor(c.uid, c.gid, c.q); });
  app.get(`${P}/reports/vat.csv`, async (req, reply) => { const c = await ctx(req); csv(reply, "umsatzsteuer.csv"); return plus.vatReportCsv(c.uid, c.gid, c.q); });
  app.get(`${P}/reports/datev`, async (req) => { const c = await ctx(req); const r = await plus.datevExport(c.uid, c.gid, c.q); return { count: r.count, doc_count: r.doc_count, hints: r.hints, filename: r.filename, skr: r.config.skr, preview: r.csv.split("\r\n").slice(0, 12).join("\n") }; });
  app.get(`${P}/reports/datev.csv`, async (req, reply) => { const c = await ctx(req); const r = await plus.datevExport(c.uid, c.gid, c.q); csv(reply, r.filename); return r.csv; });
  app.get(`${P}/invoices/numbering`, async (req) => { const c = await ctx(req); return plus.getNumbering(c.uid, c.gid); });
  app.put(`${P}/invoices/numbering`, async (req) => { const c = await ctx(req); return plus.setNumbering(c.uid, c.gid, req.body); });

  // ---------- Duplikate
  app.get(`${P}/crm/duplicates`, async (req) => { const c = await ctx(req); return plus.findDuplicates(c.uid, c.gid, c.q.kind === "contacts" ? "contacts" : "companies"); });
  app.post(`${P}/crm/duplicates/check`, async (req) => { const c = await ctx(req); return plus.checkDuplicate(c.uid, c.gid, req.body); });
  app.post(`${P}/crm/duplicates/merge`, async (req) => { const c = await ctx(req); return plus.mergeRecords(c.uid, c.gid, req.body); });
}
