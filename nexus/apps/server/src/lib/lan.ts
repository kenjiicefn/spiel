/**
 * Zugriff über mehrere Wege (Desktop-App, Browser, Handy im WLAN):
 *  - LIVEKIT_PROXY=1: LiveKit-Signalisierung unter /livekit über denselben Origin durchreichen
 *    (nötig, wenn das Handy per HTTPS kommt – dann muss auch LiveKit per wss:// über denselben Zertifikats-Host laufen).
 *  - LAN_HTTPS_PORT=3718: zusätzlich HTTPS auf allen Netzwerkkarten mit selbst erzeugtem Zertifikat
 *    (liegt in LAN_TLS_DIR, Standard DATA_DIR/tls – nie im Repo). Gleiche App, gleiche Datenbank.
 */
import type { FastifyInstance, FastifyRequest } from "fastify";
import fs from "node:fs";
import fsp from "node:fs/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import type { Duplex } from "node:stream";
import { config } from "./config.js";

const PROXY = process.env.LIVEKIT_PROXY === "1";
const HTTPS_PORT = Number(process.env.LAN_HTTPS_PORT || 0);
const TLS_DIR = path.resolve(process.env.LAN_TLS_DIR || path.join(config.dataDir, "tls"));
const PREFIX = "/livekit";

const isLoopbackHost = (h: string) => ["localhost", "127.0.0.1", "::1", "[::1]"].includes(h);

/** LiveKit-Adresse passend zum Zugriffsweg: lokal direkt, sonst über /livekit am selben Origin (wss bei HTTPS). */
export function livekitUrlFor(req: FastifyRequest): string {
  if (!PROXY) return config.livekit.url;
  const host = String(req.headers["x-forwarded-host"] ?? req.headers.host ?? "").split(",")[0].trim();
  if (!host) return config.livekit.url;
  const hostname = host.replace(/:\d+$/, "");
  if (isLoopbackHost(hostname) && req.protocol !== "https") return config.livekit.url;
  return `${req.protocol === "https" ? "wss" : "ws"}://${host}${PREFIX}`;
}

/** IPv4-Adressen dieses Rechners im lokalen Netz (ohne Loopback/virtuelle Adapter so gut es geht). */
export function lanAddresses(): string[] {
  const out: string[] = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    if (/vethernet|virtualbox|vmware|docker|br-|veth|wsl|loopback|tailscale|zerotier/i.test(name)) continue;
    for (const a of list ?? []) if (a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254.")) out.push(a.address);
  }
  return [...new Set(out)];
}

function livekitTarget() {
  const u = new URL(config.livekit.url.replace(/^ws/, "http"));
  return { host: u.hostname, port: Number(u.port || (u.protocol === "https:" ? 443 : 80)) };
}

/** WebSocket-Upgrade für /livekit/* roh an LiveKit weiterreichen. */
function proxyUpgrade(req: http.IncomingMessage, socket: Duplex, head: Buffer) {
  const t = livekitTarget();
  const up = net.connect(t.port, t.host, () => {
    const p = (req.url ?? "/").slice(PREFIX.length) || "/";
    let h = `${req.method} ${p.startsWith("/") ? p : "/" + p} HTTP/1.1\r\n`;
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const k = req.rawHeaders[i];
      if (/^(host|x-forwarded-.*)$/i.test(k)) continue;
      h += `${k}: ${req.rawHeaders[i + 1]}\r\n`;
    }
    h += `Host: ${t.host}:${t.port}\r\n\r\n`;
    up.write(h);
    if (head?.length) up.write(head);
    up.pipe(socket); socket.pipe(up);
  });
  up.setNoDelay(true);
  up.on("error", () => socket.destroy());
  socket.on("error", () => up.destroy());
  socket.on("close", () => up.destroy());
}

/** Selbst signiertes Zertifikat für localhost + alle LAN-Adressen; neu, wenn eine Adresse fehlt oder es bald abläuft. */
async function ensureCert(): Promise<{ key: string; cert: string }> {
  await fsp.mkdir(TLS_DIR, { recursive: true });
  const keyF = path.join(TLS_DIR, "key.pem"), certF = path.join(TLS_DIR, "cert.pem"), metaF = path.join(TLS_DIR, "meta.json");
  const ips = lanAddresses();
  try {
    const meta = JSON.parse(await fsp.readFile(metaF, "utf8"));
    const fresh = new Date(meta.notAfter).getTime() - Date.now() > 30 * 864e5;
    if (fresh && ips.every((ip) => meta.ips.includes(ip))) return { key: await fsp.readFile(keyF, "utf8"), cert: await fsp.readFile(certF, "utf8") };
  } catch { /* neu erzeugen */ }
  const selfsigned = (await import("selfsigned")).default as any;
  const notAfter = new Date(Date.now() + 397 * 864e5); // iOS akzeptiert höchstens ~398 Tage
  const allIps = [...new Set(["127.0.0.1", ...ips])];
  const pems = await selfsigned.generate([{ name: "commonName", value: "Nexus (lokal)" }, { name: "organizationName", value: "Nexus" }], {
    keySize: 2048, algorithm: "sha256", notAfterDate: notAfter,
    extensions: [
      { name: "basicConstraints", cA: false },
      { name: "keyUsage", digitalSignature: true, keyEncipherment: true, critical: true },
      { name: "extKeyUsage", serverAuth: true },
      { name: "subjectAltName", altNames: [{ type: 2, value: "localhost" }, { type: 2, value: os.hostname() }, ...allIps.map((ip) => ({ type: 7, ip }))] },
    ],
  });
  await fsp.writeFile(keyF, pems.private, { mode: 0o600 });
  await fsp.writeFile(certF, pems.cert);
  await fsp.writeFile(metaF, JSON.stringify({ ips: allIps, notAfter: notAfter.toISOString(), fingerprint: pems.fingerprint }, null, 2));
  return { key: pems.private, cert: pems.cert };
}

/** Registriert /livekit-Proxy und startet (falls eingestellt) den HTTPS-Zugang, sobald der Hauptserver lauscht. */
export function registerLan(app: FastifyInstance) {
  if (PROXY) {
    app.server.on("upgrade", (req: http.IncomingMessage, socket: Duplex, head: Buffer) => {
      if (req.url === PREFIX || req.url?.startsWith(PREFIX + "/") || req.url?.startsWith(PREFIX + "?")) proxyUpgrade(req, socket, head);
    });
    // Normale HTTP-Anfragen (z. B. /livekit/rtc/validate) ebenfalls durchreichen
    app.get(`${PREFIX}/*`, (req, reply) => {
      const t = livekitTarget();
      reply.hijack();
      const p = req.raw.url!.slice(PREFIX.length) || "/";
      const up = http.get({ host: t.host, port: t.port, path: p, headers: { ...req.headers, host: `${t.host}:${t.port}` } }, (res) => {
        reply.raw.writeHead(res.statusCode ?? 502, res.headers);
        res.pipe(reply.raw);
      });
      up.on("error", () => { if (!reply.raw.headersSent) reply.raw.writeHead(502); reply.raw.end(); });
    });
  }
  if (HTTPS_PORT) {
    app.server.once("listening", () => {
      ensureCert().then(({ key, cert }) => {
        // Gleiche Fastify-App, gleiche Socket.IO-Instanz: Anfragen einfach an den Hauptserver weiterreichen
        const s = https.createServer({ key, cert }, (req, res) => app.server.emit("request", req, res));
        s.on("upgrade", (req, socket, head) => app.server.emit("upgrade", req, socket, head));
        s.on("error", (e: any) => app.log.error(`HTTPS (WLAN) konnte nicht starten: ${e.code === "EADDRINUSE" ? `Port ${HTTPS_PORT} ist belegt` : e.message}`));
        s.listen(HTTPS_PORT, process.env.LAN_HOST || "0.0.0.0", () => app.log.warn(`WLAN-Zugang aktiv: https://${lanAddresses()[0] ?? "localhost"}:${HTTPS_PORT}`));
        app.server.once("close", () => s.close());
      }).catch((e) => app.log.error(`Zertifikat für den WLAN-Zugang fehlgeschlagen: ${e.message}`));
    });
  }
}

export const lanInfo = () => ({ httpsPort: HTTPS_PORT || null, proxy: PROXY, addresses: HTTPS_PORT ? lanAddresses() : [] });
export const tlsFingerprint = () => { try { return JSON.parse(fs.readFileSync(path.join(TLS_DIR, "meta.json"), "utf8")).fingerprint as string; } catch { return null; } };
