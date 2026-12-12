import type { FastifyInstance } from "fastify";
import { requireUser } from "../../lib/auth.js";
import * as crm from "./crmService.js";
import * as inv from "./invoiceService.js";

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : undefined);

export async function routes(app: FastifyInstance) {
  const P = "/api/guilds/:gid";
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
  app.post(`${P}/contacts/import`, async (req) => { const c = await ctx(req); return crm.importContacts(c.uid, c.gid, req.body); });
  app.get(`${P}/contacts/:id`, async (req) => { const c = await ctx(req); return crm.getContact(c.uid, c.gid, c.id); });
  app.patch(`${P}/contacts/:id`, async (req) => { const c = await ctx(req); return crm.updateContact(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/contacts/:id`, async (req) => { const c = await ctx(req); return crm.deleteContact(c.uid, c.gid, c.id); });

  // ---------- Deals
  app.get(`${P}/deals/summary`, async (req) => { const c = await ctx(req); return crm.dealsSummary(c.uid, c.gid); });
  app.get(`${P}/deals`, async (req) => { const c = await ctx(req); return crm.listDeals(c.uid, c.gid, { q: str(c.q.q), stage: str(c.q.stage), owner_id: str(c.q.owner_id) }); });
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

  app.get(`${P}/crm/search`, async (req) => { const c = await ctx(req); return crm.searchAll(c.uid, c.gid, str(c.q.q) ?? ""); });

  // ---------- Angebote & Rechnungen
  app.get(`${P}/invoices/summary`, async (req) => { const c = await ctx(req); return inv.invoicesSummary(c.uid, c.gid); });
  app.get(`${P}/invoices/profile`, async (req) => { const c = await ctx(req); return inv.getProfile(c.uid, c.gid); });
  app.put(`${P}/invoices/profile`, async (req) => { const c = await ctx(req); return inv.saveProfile(c.uid, c.gid, req.body); });
  app.get(`${P}/documents`, async (req) => {
    const c = await ctx(req);
    return inv.listDocuments(c.uid, c.gid, { kind: str(c.q.kind), status: str(c.q.status), q: str(c.q.q), company_id: str(c.q.company_id), contact_id: str(c.q.contact_id) });
  });
  app.post(`${P}/documents`, async (req) => { const c = await ctx(req); return inv.createDocument(c.uid, c.gid, req.body); });
  app.get(`${P}/documents/:id`, async (req) => { const c = await ctx(req); return inv.getDocument(c.uid, c.gid, c.id); });
  app.patch(`${P}/documents/:id`, async (req) => { const c = await ctx(req); return inv.updateDocument(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/documents/:id`, async (req) => { const c = await ctx(req); return inv.deleteDocument(c.uid, c.gid, c.id); });
  app.post(`${P}/documents/:id/finalize`, async (req) => { const c = await ctx(req); return inv.finalizeDocument(c.uid, c.gid, c.id); });
  app.post(`${P}/documents/:id/status`, async (req) => { const c = await ctx(req); return inv.setStatus(c.uid, c.gid, c.id, req.body); });
  app.post(`${P}/documents/:id/convert`, async (req) => { const c = await ctx(req); return inv.convertQuote(c.uid, c.gid, c.id); });
  app.post(`${P}/documents/:id/duplicate`, async (req) => { const c = await ctx(req); return inv.duplicateDocument(c.uid, c.gid, c.id); });
  app.post(`${P}/documents/:id/pay`, async (req) => { const c = await ctx(req); return inv.payDocument(c.uid, c.gid, c.id, req.body); });
  app.post(`${P}/documents/:id/cancel`, async (req) => { const c = await ctx(req); return inv.cancelDocument(c.uid, c.gid, c.id); });
}
