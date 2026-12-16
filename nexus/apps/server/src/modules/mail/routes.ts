import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../../lib/auth.js";
import * as svc from "./service.js";

const filename = (n: string) => n.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "anhang";
const DANGEROUS = /^(text\/html|application\/xhtml|image\/svg|text\/xml|application\/xml|text\/javascript|application\/javascript)/i;

export async function routes(app: FastifyInstance) {
  const G = "/api/guilds/:gid/mail";
  const ctx = async (req: any) => ({ uid: await requireUser(req), gid: req.params.gid as string, id: req.params.id as string, q: (req.query ?? {}) as Record<string, string> });

  // Hintergrundabruf (alle `NEXUS_MAIL_INTERVAL_SEC` Sekunden fällige Konten, Standard 120 s)
  if (svc.mailCfg().enabled) {
    const tick = () => svc.syncDue().catch(() => undefined);
    const timer = setInterval(tick, Math.min(30_000, svc.mailCfg().intervalSec * 1000)); timer.unref();
    const first = setTimeout(tick, 10_000); first.unref();
    app.addHook("onClose", async () => { clearInterval(timer); clearTimeout(first); });
  }

  // ---------- Postfächer
  app.get(`${G}/accounts`, async (req) => { const c = await ctx(req); return svc.listAccounts(c.uid, c.gid); });
  app.post(`${G}/accounts`, async (req, reply) => { const c = await ctx(req); reply.code(201); return svc.createAccount(c.uid, c.gid, req.body); });
  app.post(`${G}/accounts/test`, async (req) => { const c = await ctx(req); return svc.testAccount(c.uid, c.gid, req.body); });
  app.patch("/api/mail/accounts/:id", async (req) => { const c = await ctx(req); return svc.updateAccount(c.uid, c.id, req.body); });
  app.delete("/api/mail/accounts/:id", async (req) => { const c = await ctx(req); return svc.deleteAccount(c.uid, c.id); });
  app.post("/api/mail/accounts/:id/sync", async (req) => { const c = await ctx(req); return svc.syncNow(c.uid, c.id); });

  // ---------- Lesen
  app.get(`${G}/threads`, async (req) => {
    const c = await ctx(req);
    return svc.listThreads(c.uid, c.gid, { account_id: c.q.account_id, filter: c.q.filter, q: c.q.q, before: c.q.before, limit: c.q.limit ? Number(c.q.limit) : undefined });
  });
  app.get(`${G}/unread`, async (req) => { const c = await ctx(req); return svc.unreadCount(c.uid, c.gid); });
  app.get("/api/mail/accounts/:id/threads/:tid", async (req) => { const uid = await requireUser(req); const p = req.params as any; return svc.getThread(uid, p.id, p.tid); });
  app.post("/api/mail/read", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ message_id: z.string().max(40).optional(), account_id: z.string().max(40).optional(), thread_id: z.string().max(80).optional(), read: z.boolean() }).parse(req.body);
    return svc.setRead(uid, b);
  });
  app.get("/api/mail/messages/:id/attachments/:aid", async (req, reply) => {
    const uid = await requireUser(req); const p = req.params as any;
    const a = await svc.getAttachment(uid, p.id, p.aid);
    const mime = DANGEROUS.test(a.mime) ? "application/octet-stream" : a.mime;
    reply.header("Content-Type", mime).header("Content-Disposition", `attachment; filename="${filename(a.filename)}"; filename*=UTF-8''${encodeURIComponent(a.filename)}`)
      .header("X-Content-Type-Options", "nosniff").header("Content-Security-Policy", "sandbox; default-src 'none'").header("Cache-Control", "private, no-store");
    return reply.send(a.data);
  });

  // ---------- Aktionen
  app.post("/api/mail/messages/:id/task", async (req, reply) => { const c = await ctx(req); reply.code(201); return svc.toTask(c.uid, c.id, req.body); });
  app.post("/api/mail/messages/:id/customer", async (req, reply) => { const c = await ctx(req); reply.code(201); return svc.toCustomer(c.uid, c.id, req.body); });
  app.get("/api/mail/messages/:id/compose", async (req) => {
    const c = await ctx(req); const kind = z.enum(["reply", "reply_all", "forward"]).parse(c.q.kind ?? "reply");
    return svc.prepareCompose(c.uid, c.id, kind);
  });
  app.post("/api/mail/send", async (req) => { const uid = await requireUser(req); return svc.sendMail(uid, req.body); });

  // ---------- Entwürfe
  app.get(`${G}/drafts`, async (req) => { const c = await ctx(req); return svc.listDrafts(c.uid, c.gid); });
  app.post("/api/mail/drafts", async (req, reply) => { const uid = await requireUser(req); reply.code(201); return svc.createDraft(uid, req.body); });
  app.patch("/api/mail/drafts/:id", async (req) => { const c = await ctx(req); return svc.updateDraft(c.uid, c.id, req.body); });
  app.delete("/api/mail/drafts/:id", async (req) => { const c = await ctx(req); return svc.deleteDraft(c.uid, c.id); });
}
