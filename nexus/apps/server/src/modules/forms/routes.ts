/** Routen: Formular-Baukasten + Kundenportal (Verwaltung mit Anmeldung; öffentliche Seiten ohne Anmeldung mit Ratenbegrenzung, Honeypot, Zeit-Token, CSP). */
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import fs from "node:fs";
import { z } from "zod";
import { requireUser } from "../../lib/auth.js";
import { HttpError } from "../../lib/access.js";
import { originAllowed } from "../../lib/security.js";
import { config } from "../../lib/config.js";
import * as storage from "../../lib/storage.js";
import { canWrite } from "../crm/util.js";
import * as svc from "./service.js";
import * as portal from "./portalService.js";
import { buildDocumentPdf } from "./pdf.js";
import {
  checkTimeToken, hasAnyAnswer, ipHash, makeTimeToken, msg, pickLang, TOKEN_RE, validateSubmission, type Lang, type Values,
} from "./logic.js";
import { FORM_JS, notFoundPage, PORTAL_JS, portalEnterPage, portalInvalidPage, portalShell, PUBLIC_CSS, renderForm, sendAsset, sendPage, thanksPage } from "./pages.js";

const COOKIE = "nx_portal";
const rl = (max: number, timeWindow = "1 minute") => ({ config: { rateLimit: { max, timeWindow } } });
const noStore = (reply: FastifyReply) => reply.header("Cache-Control", "no-store").header("X-Robots-Tag", "noindex").header("Referrer-Policy", "no-referrer");
const langOf = (req: FastifyRequest) => pickLang(req.headers["accept-language"]);

/** Gleiche Herkunft? (Schutz gegen fremde Seiten, die Formulare/Anfragen im Namen des Kunden senden; Entwicklung: Loopback erlaubt) */
function sameOrigin(req: FastifyRequest, allowNull = false): boolean {
  const o = req.headers.origin;
  if (!o) return true;
  // Referrer-Policy no-referrer lässt Browser bei Formular-POSTs "Origin: null" senden; der Einmal-Token selbst ist hier der Beweis
  if (allowNull && o === "null") return req.headers["sec-fetch-site"] !== "cross-site";
  return originAllowed(o, req.headers.host, "nexus_session=1");
}

export async function routes(app: FastifyInstance) {
  // x-www-form-urlencoded für öffentliche Formulare ohne JavaScript
  app.addContentTypeParser("application/x-www-form-urlencoded", { parseAs: "string", bodyLimit: 128 * 1024 }, (_req, body, done) => {
    const out: Record<string, string[]> = {};
    for (const [k, v] of new URLSearchParams(body as string)) (out[k] ??= []).push(v);
    done(null, out);
  });

  const P = "/api/guilds/:gid";
  const ctx = async (req: any) => ({ uid: await requireUser(req), gid: req.params.gid as string, id: req.params.id as string, q: (req.query ?? {}) as Record<string, string> });

  // ================================================================== Verwaltung: Formulare
  app.get(`${P}/forms`, async (req) => { const c = await ctx(req); return svc.listForms(c.uid, c.gid); });
  app.post(`${P}/forms`, async (req) => { const c = await ctx(req); return svc.createForm(c.uid, c.gid, req.body); });
  app.get(`${P}/forms/:id`, async (req) => { const c = await ctx(req); return svc.getForm(c.uid, c.gid, c.id); });
  app.patch(`${P}/forms/:id`, async (req) => { const c = await ctx(req); return svc.updateForm(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/forms/:id`, async (req) => { const c = await ctx(req); return svc.deleteForm(c.uid, c.gid, c.id); });
  app.get(`${P}/forms/:id/submissions`, async (req) => { const c = await ctx(req); return svc.listSubmissions(c.uid, c.gid, c.id, { status: c.q.status, limit: Number(c.q.limit) || undefined }); });
  app.patch(`${P}/form-submissions/:id`, async (req) => { const c = await ctx(req); return svc.setSubmissionStatus(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/form-submissions/:id`, async (req) => { const c = await ctx(req); return svc.deleteSubmission(c.uid, c.gid, c.id); });
  app.get(`${P}/forms-portal/summary`, async (req) => {
    const c = await ctx(req); await canWrite(c.uid, c.gid);
    return { new_submissions: await svc.newSubmissionCount(c.gid), unread_messages: await portal.unreadPortalCount(c.gid) };
  });

  // ================================================================== Verwaltung: Kundenportal
  app.get(`${P}/portal/customers`, async (req) => { const c = await ctx(req); return portal.listCustomers(c.uid, c.gid); });
  app.post(`${P}/portal/customers`, async (req) => { const c = await ctx(req); return portal.createAccess(c.uid, c.gid, req.body); });
  app.get(`${P}/portal/customers/:id`, async (req) => { const c = await ctx(req); return portal.customerDetail(c.uid, c.gid, c.id); });
  app.patch(`${P}/portal/customers/:id`, async (req) => { const c = await ctx(req); return portal.updateAccess(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/portal/customers/:id`, async (req) => { const c = await ctx(req); return portal.deleteAccess(c.uid, c.gid, c.id); });
  app.post(`${P}/portal/customers/:id/link`, async (req, reply) => { const c = await ctx(req); noStore(reply); return portal.createLink(c.uid, c.gid, c.id, req.body); });
  app.post(`${P}/portal/customers/:id/revoke`, async (req) => { const c = await ctx(req); return portal.revokeAccess(c.uid, c.gid, c.id); });
  app.post(`${P}/portal/customers/:id/files`, async (req) => { const c = await ctx(req); return portal.shareFiles(c.uid, c.gid, c.id, req.body); });
  app.delete(`${P}/portal/customers/:id/files/:fid`, async (req) => { const c = await ctx(req); return portal.unshareFile(c.uid, c.gid, c.id, (req.params as any).fid); });
  app.post(`${P}/portal/customers/:id/messages`, async (req) => { const c = await ctx(req); return portal.teamMessage(c.uid, c.gid, c.id, req.body); });

  // ================================================================== Öffentlich: gemeinsame Dateien
  app.get("/pub/nx.css", rl(120), async (_req, reply) => sendAsset(reply, "text/css", PUBLIC_CSS));
  app.get("/pub/form.js", rl(120), async (_req, reply) => sendAsset(reply, "application/javascript", FORM_JS));
  app.get("/pub/portal.js", rl(120), async (_req, reply) => sendAsset(reply, "application/javascript", PORTAL_JS));

  // ================================================================== Öffentlich: Formulare
  const formView = (f: NonNullable<Awaited<ReturnType<typeof svc.loadPublicForm>>>) => ({ ...f });
  app.get("/f/:slug", rl(60), async (req, reply) => {
    const lang = langOf(req);
    const f = await svc.loadPublicForm((req.params as any).slug);
    if (!f) return sendPage(reply, 404, notFoundPage(lang));
    return sendPage(reply, 200, renderForm(lang, formView(f), makeTimeToken(f.slug, config.secretKey)));
  });

  type Outcome = { status: number; ok: boolean; errors?: Record<string, string>; message?: string; form?: any };
  async function submit(slug: string, lang: Lang, ip: string, input: { values: Record<string, unknown>; t: unknown; hp: unknown; uploads: { name: string; data: Buffer }[] }): Promise<Outcome> {
    const f = await svc.loadPublicForm(slug);
    if (!f) return { status: 404, ok: false, message: msg(lang, "closed") };
    // Honeypot: Bots bekommen eine Scheinbestätigung, es wird nichts gespeichert
    if (typeof input.hp === "string" && input.hp.trim()) return { status: 200, ok: true, form: f };
    const tc = checkTimeToken(f.slug, input.t, config.secretKey, f.min_seconds);
    if (tc === "too_fast") return { status: 429, ok: false, message: msg(lang, "fast"), form: f };
    if (tc !== "ok") return { status: 400, ok: false, message: msg(lang, "expired"), form: f };
    const ih = ipHash(ip, config.secretKey);
    if ((await svc.checkLimits(f, ih)) !== "ok") return { status: 429, ok: false, message: msg(lang, "limit"), form: f };
    const { values, errors } = validateSubmission(f.fields, input.values, lang);
    if (Object.keys(errors).length) return { status: 400, ok: false, errors, form: f };
    if (!hasAnyAnswer(values)) return { status: 400, ok: false, message: msg(lang, "empty"), form: f };
    const up = svc.validateUploads(f, input.uploads, lang);
    if (!up.ok) return { status: 400, ok: false, errors: { _files: up.message }, message: up.message, form: f };
    await svc.acceptSubmission(f, values as Values, up.files, ih);
    return { status: 200, ok: true, form: f };
  }

  // Ohne JavaScript: normales Formular-POST → HTML
  app.post("/f/:slug", { ...rl(6), bodyLimit: 128 * 1024 }, async (req, reply) => {
    const lang = langOf(req);
    const slug = (req.params as any).slug as string;
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, string[]>;
    const f = await svc.loadPublicForm(slug);
    if (!f) return sendPage(reply, 404, notFoundPage(lang));
    const input: Record<string, unknown> = {};
    for (const fl of f.fields) input[fl.key] = fl.type === "checkbox" ? (body["f_" + fl.key]?.length ? true : false) : body["f_" + fl.key]?.[0] ?? "";
    const r = await submit(slug, lang, req.ip, { values: input, t: body._t?.[0], hp: body.website_url?.[0], uploads: [] });
    if (r.ok) return sendPage(reply, 200, thanksPage(lang, f));
    return sendPage(reply, r.status, renderForm(lang, formView(f), makeTimeToken(f.slug, config.secretKey), { error: r.message ?? (r.errors ? Object.values(r.errors)[0] : undefined), values: body, errors: r.errors }));
  });

  // Mit JavaScript: JSON (inkl. begrenzter Datei-Uploads als Base64)
  const JSON_LIMIT = 36 * 1024 * 1024;
  app.addHook("onRequest", async (req, reply) => {
    // Größe vor dem Einlesen prüfen: nie mehr annehmen, als das Formular erlaubt (Uploads + Textfelder)
    if (req.method !== "POST" || !req.url.startsWith("/api/public/f/")) return;
    const slug = decodeURIComponent(req.url.slice("/api/public/f/".length).split("?")[0]);
    const f = await svc.loadPublicForm(slug).catch(() => null);
    const cl = Number(req.headers["content-length"] ?? 0);
    const allowed = f ? (f.allow_upload ? f.max_files * f.max_upload_mb * 1.4 * 1024 * 1024 : 0) + 200 * 1024 : 200 * 1024;
    if (cl > allowed) return reply.code(413).send({ ok: false, message: msg(pickLang(req.headers["accept-language"]), "file_big", { name: "", mb: f?.max_upload_mb ?? 0 }) });
  });
  app.post("/api/public/f/:slug", { ...rl(6), bodyLimit: JSON_LIMIT }, async (req, reply) => {
    noStore(reply);
    const lang = langOf(req);
    if (!sameOrigin(req)) return reply.code(403).send({ ok: false, message: msg(lang, "error") });
    const b = z.object({
      values: z.record(z.string(), z.union([z.string().max(6000), z.boolean(), z.number()])).default({}), _t: z.string().max(80).optional(), website_url: z.string().max(200).optional(),
      files: z.array(z.object({ name: z.string().max(255), data: z.string().max(15 * 1024 * 1024) })).max(5).optional(),
    }).parse(req.body ?? {});
    const uploads = (b.files ?? []).map((u) => ({ name: u.name, data: Buffer.from(u.data, "base64") }));
    const r = await submit((req.params as any).slug, lang, req.ip, { values: b.values, t: b._t, hp: b.website_url, uploads });
    if (r.ok) return reply.send({ ok: true, message: r.form?.thank_you || msg(lang, "thanks") });
    return reply.code(r.status).send({ ok: false, errors: r.errors, message: r.message });
  });

  // ================================================================== Öffentlich: Kundenportal
  const secureCookie = config.secureCookies;
  const setSession = (reply: FastifyReply, tok: string, maxAge: number) =>
    reply.setCookie(COOKIE, tok, { path: "/portal", httpOnly: true, sameSite: "lax", secure: secureCookie, maxAge });
  const clearSession = (reply: FastifyReply) => reply.clearCookie(COOKIE, { path: "/portal" });
  const requirePortal = async (req: FastifyRequest, write = false) => {
    if (write && (req.headers["x-portal"] !== "1" || !sameOrigin(req))) throw new HttpError(403, "Nicht erlaubt");
    const c = await portal.sessionFrom((req as any).cookies?.[COOKIE]);
    if (!c) throw new HttpError(401, "Nicht angemeldet");
    return c;
  };

  // Seite (immer dieselbe Hülle; Daten kommen erst nach Prüfung der Sitzung)
  const shell = async (req: FastifyRequest, reply: FastifyReply) => sendPage(reply, 200, portalShell(langOf(req)));
  app.get("/portal", rl(60), shell);
  app.get("/portal/", rl(60), shell);

  // Magic-Link: GET zeigt nur eine Bestätigungsseite (Link-Vorschauen/Virenscanner verbrauchen den Token nicht), POST löst ihn ein.
  app.get("/portal/:token", rl(30), async (req, reply) => {
    const tok = (req.params as any).token as string;
    if (!TOKEN_RE.test(tok)) return sendPage(reply, 404, portalInvalidPage(langOf(req)));
    return sendPage(reply, 200, portalEnterPage(langOf(req), tok));
  });
  app.post("/portal/:token", { ...rl(10), bodyLimit: 4 * 1024 }, async (req, reply) => {
    const lang = langOf(req);
    const tok = (req.params as any).token as string;
    if (!sameOrigin(req, true)) return sendPage(reply, 403, portalInvalidPage(lang));
    const r = await portal.consumeLink(tok, ipHash(req.ip, config.secretKey));
    if (!r) return sendPage(reply, 410, portalInvalidPage(lang));
    setSession(reply, r.session, r.maxAgeSec);
    return reply.header("Cache-Control", "no-store").redirect("/portal", 303);
  });

  // JSON-API (nur mit Sitzung; jede Abfrage ist auf den Zugang der Sitzung beschränkt)
  const A = "/portal/api";
  app.get(`${A}/me`, rl(120), async (req, reply) => { noStore(reply); return portal.portalMe(await requirePortal(req)); });
  app.get(`${A}/documents`, rl(120), async (req, reply) => { noStore(reply); return portal.portalDocuments(await requirePortal(req)); });
  app.get(`${A}/documents/:id`, rl(120), async (req, reply) => { noStore(reply); return portal.portalDocument(await requirePortal(req), (req.params as any).id); });
  app.get(`${A}/documents/:id/pdf`, rl(40), async (req, reply) => {
    const c = await requirePortal(req);
    const data = await portal.portalDocumentPdfData(c, (req.params as any).id);
    const name = `${data.kind_label}-${data.number}`.replace(/[^A-Za-z0-9._-]+/g, "_");
    noStore(reply).header("Content-Type", "application/pdf").header("Content-Disposition", `attachment; filename="${name}.pdf"`).header("X-Content-Type-Options", "nosniff");
    return reply.send(buildDocumentPdf(data));
  });
  app.post(`${A}/documents/:id/decision`, { ...rl(10), bodyLimit: 8 * 1024 }, async (req, reply) => {
    noStore(reply);
    const c = await requirePortal(req, true);
    return portal.decide(c, (req.params as any).id, req.body, ipHash(req.ip, config.secretKey), String(req.headers["user-agent"] ?? ""));
  });
  app.get(`${A}/files`, rl(120), async (req, reply) => { noStore(reply); return portal.portalFiles(await requirePortal(req)); });
  app.get(`${A}/files/:id/download`, rl(60), async (req, reply) => {
    const c = await requirePortal(req);
    const f = await portal.portalFile(c, (req.params as any).id);
    const p = storage.objectPath(f.storage_key);
    if (!fs.existsSync(p)) throw new HttpError(404, "Nicht gefunden");
    const safe = /^(image\/(png|jpeg|gif|webp)|application\/pdf|text\/plain|text\/csv)$/.test(f.mime) ? f.mime : "application/octet-stream";
    noStore(reply).header("Content-Type", safe).header("Content-Length", fs.statSync(p).size)
      .header("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`).header("X-Content-Type-Options", "nosniff").header("Content-Security-Policy", "sandbox");
    return reply.send(fs.createReadStream(p));
  });
  app.get(`${A}/messages`, rl(120), async (req, reply) => { noStore(reply); return portal.portalMessages(await requirePortal(req)); });
  app.post(`${A}/messages`, { ...rl(12), bodyLimit: 16 * 1024 }, async (req, reply) => { noStore(reply); return portal.portalPostMessage(await requirePortal(req, true), req.body); });
  app.post(`${A}/logout`, { ...rl(20), bodyLimit: 1024 }, async (req, reply) => {
    noStore(reply);
    const c = await requirePortal(req, true);
    await portal.endSession(c);
    clearSession(reply);
    return { ok: true };
  });
}
