/**
 * Ausgehende Mail-Verbindungen (IMAP/SMTP) mit SSRF-Schutz wie bei den anderen Konnektoren:
 * - nur Hostnamen/öffentliche IPs; DNS wird selbst aufgelöst, private/interne Ziele werden abgelehnt (auch bei DNS-Rebinding, wir verbinden zur geprüften IP)
 * - Nur Tests/E2E (nie in production): `NEXUS_ALLOW_PRIVATE_HOSTS="127.0.0.1:4601,…"` (Host:Port) erlaubt genau diese Ziele; dort sind auch
 *   unverschlüsselte Verbindungen und selbstsignierte Zertifikate zulässig. Öffentliche Ziele: immer TLS mit geprüftem Zertifikat.
 */
import dns from "node:dns";
import net from "node:net";
import tls from "node:tls";
import { isPrivateAddress } from "../../lib/linkPreview.js";
import { allowedPrivate } from "../integrations/safeHttp.js";

export type Security = "tls" | "starttls" | "none";
export const mailTarget = (host: string, port: number) => `${host.replace(/^\[|\]$/g, "")}:${port}`.toLowerCase();
export const isTestTarget = (host: string, port: number) => allowedPrivate().has(mailTarget(host, port));

/** Prüft Host/Port/Sicherheitsmodus (ohne DNS). Wirft verständliche deutsche Fehler. */
export function assertMailTarget(host: string, port: number, security: Security) {
  const h = host.trim();
  if (!h || h.length > 253 || !/^[a-zA-Z0-9.:\-_\[\]]+$/.test(h)) throw new Error("Ungültiger Servername");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Ungültiger Port");
  const test = isTestTarget(h, port);
  const lit = h.replace(/^\[|\]$/g, "");
  if (!test) {
    if (lit === "localhost" || lit.endsWith(".localhost") || lit.endsWith(".local") || lit.endsWith(".internal") || !lit.includes(".") && !net.isIP(lit)) throw new Error("Interne Adressen sind gesperrt");
    if (net.isIP(lit) && isPrivateAddress(lit)) throw new Error("Interne Adressen sind gesperrt");
    if (security === "none") throw new Error("Unverschlüsselte Verbindungen sind nicht erlaubt (TLS oder STARTTLS wählen)");
  }
}

/** Löst auf und verbindet zur geprüften IP (TLS mit SNI des Servernamens). */
export async function openSocket(host: string, port: number, security: Security, timeoutMs = 15_000): Promise<net.Socket> {
  assertMailTarget(host, port, security);
  const test = isTestTarget(host, port);
  const lit = host.replace(/^\[|\]$/g, "");
  let ip = lit;
  if (!net.isIP(lit)) {
    const addrs = await new Promise<{ address: string; family: number }[]>((res, rej) => dns.lookup(lit, { all: true }, (e, a) => (e ? rej(new Error("Servername nicht gefunden")) : res(a))));
    const ok = addrs.filter((a) => test || !isPrivateAddress(a.address));
    if (!ok.length) throw new Error("Interne Adressen sind gesperrt");
    ip = (ok.find((a) => a.family === 4) ?? ok[0]).address;
  } else if (!test && isPrivateAddress(ip)) throw new Error("Interne Adressen sind gesperrt");
  return new Promise((resolve, reject) => {
    let done = false;
    const fail = (e: Error) => { if (done) return; done = true; s.destroy(); reject(e); };
    const ok = () => { if (done) return; done = true; s.setTimeout(0); resolve(s); };
    const s: net.Socket = security === "tls"
      ? tls.connect({ host: ip, port, servername: net.isIP(lit) ? undefined : lit, rejectUnauthorized: !test, minVersion: "TLSv1.2" }, ok)
      : net.connect({ host: ip, port }, ok);
    s.setTimeout(timeoutMs, () => fail(new Error("Zeitüberschreitung beim Verbinden")));
    s.once("error", (e: any) => fail(new Error(e?.code === "ECONNREFUSED" ? "Verbindung abgelehnt" : e?.code === "ETIMEDOUT" ? "Zeitüberschreitung beim Verbinden" : /certificate|self.signed|hostname/i.test(String(e?.message)) ? "Zertifikat des Servers ist nicht gültig" : `Verbindungsfehler (${e?.code ?? e?.message ?? "unbekannt"})`)));
  });
}

/** STARTTLS: bestehende Verbindung auf TLS umstellen. */
export function upgradeTls(sock: net.Socket, host: string, port: number, timeoutMs = 15_000): Promise<tls.TLSSocket> {
  const test = isTestTarget(host, port);
  const lit = host.replace(/^\[|\]$/g, "");
  return new Promise((resolve, reject) => {
    const t = tls.connect({ socket: sock, servername: net.isIP(lit) ? undefined : lit, rejectUnauthorized: !test, minVersion: "TLSv1.2" }, () => { t.setTimeout(0); resolve(t); });
    t.setTimeout(timeoutMs, () => { t.destroy(); reject(new Error("Zeitüberschreitung bei STARTTLS")); });
    t.once("error", (e: any) => reject(new Error(/certificate|self.signed|hostname/i.test(String(e?.message)) ? "Zertifikat des Servers ist nicht gültig" : "TLS-Verbindung fehlgeschlagen")));
  });
}

/** Zeilen-/Byte-Leser über einem Socket (mit Leerlauf-Zeitlimit und Puffergrenze). */
export class Conn {
  private buf = Buffer.alloc(0);
  private waiter: (() => void) | null = null;
  private err: Error | null = null;
  private ended = false;
  constructor(public sock: net.Socket, private idleMs = 30_000, private maxBuf = 64 * 1024 * 1024) { this.attach(sock); }
  private attach(s: net.Socket) {
    s.on("data", (d: Buffer) => { this.buf = Buffer.concat([this.buf, d]); if (this.buf.length > this.maxBuf) this.fail(new Error("Antwort des Servers zu groß")); this.wake(); });
    s.on("error", (e) => this.fail(e)); s.on("close", () => { this.ended = true; this.wake(); }); s.on("end", () => { this.ended = true; this.wake(); });
    s.setTimeout(this.idleMs, () => this.fail(new Error("Zeitüberschreitung (keine Antwort vom Server)")));
  }
  private fail(e: Error) { this.err ??= e; this.sock.destroy(); this.wake(); }
  private wake() { const w = this.waiter; this.waiter = null; w?.(); }
  private async until(ok: () => boolean) {
    while (!ok()) {
      if (this.err) throw this.err;
      if (this.ended) throw new Error("Verbindung vom Server beendet");
      await new Promise<void>((r) => { this.waiter = r; });
    }
  }
  async line(): Promise<string> {
    let idx = -1;
    await this.until(() => (idx = this.buf.indexOf("\n")) >= 0);
    const l = this.buf.subarray(0, idx).toString("utf8").replace(/\r$/, "");
    this.buf = this.buf.subarray(idx + 1);
    return l;
  }
  async bytes(n: number): Promise<Buffer> {
    await this.until(() => this.buf.length >= n);
    const b = this.buf.subarray(0, n); this.buf = this.buf.subarray(n); return Buffer.from(b);
  }
  write(data: string | Buffer) { if (!this.sock.destroyed) this.sock.write(data); }
  /** Nach „STARTTLS“-Antwort aufrufen. */
  async starttls(host: string, port: number) {
    this.sock.removeAllListeners("data"); this.sock.removeAllListeners("error"); this.sock.removeAllListeners("close"); this.sock.removeAllListeners("end"); this.sock.setTimeout(0);
    const old = this.sock; this.buf = Buffer.alloc(0);
    this.sock = await upgradeTls(old, host, port);
    this.attach(this.sock);
  }
  close() { this.sock.destroy(); }
}
