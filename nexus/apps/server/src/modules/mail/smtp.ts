/** Kleiner SMTP-Client + Nachrichtenbau (UTF-8, Base64, optionale Anhänge). */
import crypto from "node:crypto";
import { Conn, openSocket, type Security } from "./net.js";
import { EMAIL_RE } from "./mime.js";

export interface SmtpOpts { host: string; port: number; security: Security; user: string; pass: string; timeoutMs?: number }
export interface OutAttachment { filename: string; mime: string; data: Buffer }
export interface OutMail {
  from: { name: string; address: string }; to: string[]; cc?: string[]; subject: string; text: string;
  inReplyTo?: string | null; references?: string[]; messageId: string; date?: Date; attachments?: OutAttachment[];
}

const clean = (s: string) => s.replace(/[\r\n\0]+/g, " ").trim();
/** RFC 2047 für Kopfzeilen mit Nicht-ASCII-Zeichen (an Zeichengrenzen geteilt). */
export function encodeWord(s: string): string {
  s = clean(s);
  if (!/[^\x20-\x7e]/.test(s)) return s;
  const chunks: string[] = []; let cur = "";
  for (const ch of s) { if (Buffer.byteLength(cur + ch) > 42) { chunks.push(cur); cur = ""; } cur += ch; }
  if (cur) chunks.push(cur);
  return chunks.map((c) => `=?UTF-8?B?${Buffer.from(c).toString("base64")}?=`).join("\r\n ");
}
const addrHeader = (name: string, address: string) => (name ? `${/^[\x20-\x7e]*$/.test(name) && !/[",<>@]/.test(name) ? clean(name) : encodeWord(name).replace(/"/g, "")} <${address}>` : address);
const b64lines = (b: Buffer) => (b.toString("base64").match(/.{1,76}/g) ?? []).join("\r\n");

export function validAddress(a: string): boolean { return EMAIL_RE.test(a) && a.length <= 254; }

export function buildMessage(m: OutMail): Buffer {
  for (const a of [m.from.address, ...m.to, ...(m.cc ?? [])]) if (!validAddress(a)) throw new Error(`Ungültige E-Mail-Adresse: ${a.slice(0, 80)}`);
  const h: string[] = [
    `From: ${addrHeader(m.from.name, m.from.address)}`,
    `To: ${m.to.join(", ")}`,
    ...(m.cc?.length ? [`Cc: ${m.cc.join(", ")}`] : []),
    `Subject: ${encodeWord(m.subject)}`,
    `Date: ${(m.date ?? new Date()).toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${clean(m.messageId)}>`,
    ...(m.inReplyTo ? [`In-Reply-To: <${clean(m.inReplyTo)}>`] : []),
    ...(m.references?.length ? [`References: ${m.references.slice(-10).map((r) => `<${clean(r)}>`).join(" ")}`] : []),
    "MIME-Version: 1.0", "X-Mailer: Nexus",
  ];
  const body = (m.text.replace(/\r?\n/g, "\r\n"));
  if (!m.attachments?.length) {
    return Buffer.from([...h, "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "", b64lines(Buffer.from(body, "utf8")), ""].join("\r\n"));
  }
  const bd = "=_nexus_" + crypto.randomBytes(12).toString("hex");
  const out = [...h, `Content-Type: multipart/mixed; boundary="${bd}"`, "", `--${bd}`, "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "", b64lines(Buffer.from(body, "utf8"))];
  for (const a of m.attachments) {
    const fn = clean(a.filename).replace(/"/g, "'") || "anhang";
    out.push(`--${bd}`, `Content-Type: ${/^[\w.+-]+\/[\w.+-]+$/.test(a.mime) ? a.mime : "application/octet-stream"}; name="${encodeWord(fn)}"`, "Content-Transfer-Encoding: base64",
      `Content-Disposition: attachment; filename*=UTF-8''${encodeURIComponent(fn)}`, "", b64lines(a.data));
  }
  out.push(`--${bd}--`, "");
  return Buffer.from(out.join("\r\n"));
}

class Smtp {
  private conn!: Conn; ext: string[] = [];
  constructor(private o: SmtpOpts) {}
  private async reply(): Promise<{ code: number; lines: string[] }> {
    const lines: string[] = [];
    for (;;) {
      const l = await this.conn.line(); lines.push(l);
      const m = /^(\d{3})([ -])/.exec(l);
      if (!m) throw new Error("Kein SMTP-Server (unerwartete Antwort)");
      if (m[2] === " ") return { code: Number(m[1]), lines };
    }
  }
  private async send(cmd: string, ok: number[]) {
    this.conn.write(cmd + "\r\n");
    const r = await this.reply();
    if (!ok.includes(r.code)) throw new Error(`SMTP-Fehler ${r.code}: ${r.lines[r.lines.length - 1].slice(4, 160)}`);
    return r;
  }
  async open() {
    this.conn = new Conn(await openSocket(this.o.host, this.o.port, this.o.security, this.o.timeoutMs), this.o.timeoutMs ?? 30_000);
    const g = await this.reply(); if (g.code !== 220) throw new Error(`SMTP-Server nicht bereit (${g.code})`);
    const ehlo = async () => { const r = await this.send("EHLO nexus.local", [250]); this.ext = r.lines.slice(1).map((l) => l.slice(4).toUpperCase()); };
    await ehlo();
    if (this.o.security === "starttls") {
      if (!this.ext.includes("STARTTLS")) throw new Error("Server unterstützt kein STARTTLS");
      await this.send("STARTTLS", [220]); await this.conn.starttls(this.o.host, this.o.port); await ehlo();
    }
  }
  async auth() {
    const mech = this.ext.find((e) => e.startsWith("AUTH ")) ?? "";
    const { user, pass } = this.o;
    try {
      if (!mech || mech.includes(" PLAIN")) await this.send("AUTH PLAIN " + Buffer.from(`\0${user}\0${pass}`).toString("base64"), [235]);
      else if (mech.includes(" LOGIN")) { await this.send("AUTH LOGIN", [334]); await this.send(Buffer.from(user).toString("base64"), [334]); await this.send(Buffer.from(pass).toString("base64"), [235]); }
      else throw new Error("Server bietet kein unterstütztes Anmeldeverfahren (PLAIN/LOGIN)");
    } catch (e: any) { if (/SMTP-Fehler 5\d\d/.test(e.message)) throw new Error("Anmeldung abgelehnt – Benutzername oder Passwort falsch?"); throw e; }
  }
  async deliver(from: string, rcpts: string[], data: Buffer) {
    await this.send(`MAIL FROM:<${from}>`, [250]);
    for (const r of rcpts) await this.send(`RCPT TO:<${r}>`, [250, 251]);
    await this.send("DATA", [354]);
    const stuffed = data.toString("latin1").replace(/\r\n\./g, "\r\n..").replace(/^\./, "..");
    this.conn.write(Buffer.concat([Buffer.from(stuffed, "latin1"), Buffer.from("\r\n.\r\n")]));
    const r = await this.reply(); if (r.code !== 250) throw new Error(`SMTP-Fehler ${r.code}: ${r.lines[r.lines.length - 1].slice(4, 160)}`);
  }
  async quit() { try { this.conn.write("QUIT\r\n"); } catch { /* egal */ } this.conn?.close(); }
}

/** Nur Verbindung + Anmeldung (Verbindungstest). */
export async function smtpCheck(o: SmtpOpts) { const s = new Smtp(o); try { await s.open(); await s.auth(); } finally { await s.quit(); } }

export async function smtpSend(o: SmtpOpts, mail: OutMail): Promise<{ raw: Buffer }> {
  const raw = buildMessage(mail);
  if (raw.length > 30 * 1024 * 1024) throw new Error("Nachricht ist zu groß (max. 30 MB)");
  const s = new Smtp(o);
  try { await s.open(); await s.auth(); await s.deliver(mail.from.address, [...new Set([...mail.to, ...(mail.cc ?? [])])], raw); }
  finally { await s.quit(); }
  return { raw };
}
