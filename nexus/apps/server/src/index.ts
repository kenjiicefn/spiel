import Fastify from "fastify";
import { localizeError } from "./lib/i18n.js";
import cookie from "@fastify/cookie";
import fstatic from "@fastify/static";
import rateLimit from "@fastify/rate-limit";
import fs from "node:fs";
import { Server as IOServer } from "socket.io";
import { ZodError } from "zod";
import { config } from "./lib/config.js";
import { migrate } from "./lib/db.js";
import { HttpError } from "./lib/access.js";
import { initRealtime } from "./lib/realtime.js";
import { ensureClaudeUser } from "./lib/claudeUser.js";
import { registerAgentTrigger } from "./lib/agent.js";
import authRoutes from "./routes/auth.js";
import guildRoutes from "./routes/guilds.js";
import messageRoutes from "./routes/messages.js";
import socialRoutes from "./routes/social.js";
import fileRoutes from "./routes/files.js";
import voiceRoutes from "./routes/voice.js";
import dataRoutes from "./routes/data.js";
import claudeRoutes, { startAutomations } from "./routes/claude.js";
import mcpRoutes from "./routes/mcp.js";
import downloadRoutes from "./routes/downloads.js";
import statsRoutes from "./routes/stats.js";
import codeChannelRoutes from "./routes/codeChannel.js";
import { MODULES } from "./modules/index.js";
import { registerSecurityHeaders, originAllowed, redactUrl, trustProxySetting } from "./lib/security.js";

export async function buildApp() {
  const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? "info", serializers: { req: (req: any) => ({ method: req.method, url: redactUrl(req.url), host: req.host, remoteAddress: req.ip }) } }, bodyLimit: 5 * 1024 * 1024, trustProxy: trustProxySetting() });
  registerSecurityHeaders(app);
  await app.register(cookie);
  // Lokaler Betrieb: Seite immer unter derselben Adresse wie die Weiterleitungs-URL (localhost) öffnen.
  // Sonst liegt das Login-Cookie unter 127.0.0.1 und die Rückkehr der Anbieter-Anmeldung (localhost) sieht es nicht.
  if (process.env.NEXUS_LOCAL === "1" && process.env.PUBLIC_URL) {
    const pub = new URL(process.env.PUBLIC_URL);
    app.addHook("onRequest", async (req, reply) => {
      if (req.method !== "GET" || req.url.startsWith("/api/") || req.url.startsWith("/socket.io") || req.url.startsWith("/livekit")) return;
      if (!String(req.headers.accept ?? "").includes("text/html")) return;
      const host = String(req.headers.host ?? "");
      if (host === `127.0.0.1:${pub.port}`) return reply.redirect(`${pub.origin}${req.url}`);
    });
  }
  await app.register(rateLimit, { max: 600, timeWindow: "1 minute", allowList: (req) => req.url.startsWith("/api/uploads") || req.url.startsWith("/downloads/") });

  app.setErrorHandler((err: any, req, reply) => {
    const L = (m: string) => localizeError(m, req.headers["accept-language"]);
    if (err instanceof HttpError) return reply.code(err.status).send({ error: L(err.message) });
    if (err instanceof ZodError) return reply.code(400).send({ error: err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") });
    if (err.statusCode && err.statusCode < 500) return reply.code(err.statusCode).send({ error: L(err.message) });
    app.log.error(err);
    return reply.code(500).send({ error: L("Interner Fehler") });
  });

  app.get("/api/health", async () => ({ ok: true }));
  app.get("/api/config", async () => ({ maxUploadBytes: config.maxUploadBytes, maxMessageLength: config.maxMessageLength, livekitUrl: config.livekit.url, registrationOpen: config.registrationOpen }));
  for (const r of [authRoutes, guildRoutes, messageRoutes, socialRoutes, fileRoutes, voiceRoutes, dataRoutes, claudeRoutes, mcpRoutes, downloadRoutes, statsRoutes, codeChannelRoutes]) await app.register(r);
  for (const m of MODULES) await app.register(m.routes);

  if (fs.existsSync(config.webDist)) {
    await app.register(fstatic, { root: config.webDist, wildcard: true });
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith("/api/") || req.url.startsWith("/mcp")) return reply.code(404).send({ error: "Nicht gefunden" });
      return reply.sendFile("index.html");
    });
  }
  return app;
}

async function main() {
  if (config.secureCookies && (config.secretKey.startsWith("dev-secret") || config.secretKey.length < 32)) throw new Error("SECRET_KEY fehlt oder ist zu kurz (min. 32 Zeichen) – siehe .env.example");
  await migrate();
  await ensureClaudeUser();
  const app = await buildApp();
  await app.ready();
  const io = new IOServer(app.server, {
    cors: { origin: true, credentials: true }, maxHttpBufferSize: 1e6,
    allowRequest: (req, cb) => cb(null, originAllowed(req.headers.origin, req.headers.host, req.headers.cookie)),
  });
  initRealtime(io);
  registerAgentTrigger();
  startAutomations();
  await app.listen({ port: config.port, host: config.host });
}

main().catch((e) => { console.error(e); process.exit(1); });
