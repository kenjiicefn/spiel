/** Kleiner IMAP-Client (nur was der Posteingang braucht): Anmelden, INBOX schreibgeschützt öffnen, neue UIDs holen. */
import { Conn, openSocket, type Security } from "./net.js";

export interface ImapOpts { host: string; port: number; security: Security; user: string; pass: string; timeoutMs?: number }
interface Untagged { text: string; lits: Buffer[] }
export interface FetchedMsg { uid: number; flags: string[]; size: number; raw: Buffer | null; headerOnly: boolean }
export interface SelectInfo { exists: number; uidValidity: number | null; uidNext: number | null }

const quote = (s: string) => `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const needsLiteral = (s: string) => /[^\x20-\x7e]/.test(s);

export class ImapClient {
  private conn!: Conn; private n = 0;
  constructor(private o: ImapOpts) {}

  async connect() {
    const s = await openSocket(this.o.host, this.o.port, this.o.security, this.o.timeoutMs);
    this.conn = new Conn(s, this.o.timeoutMs ?? 30_000);
    const greet = await this.conn.line();
    if (!/^\* (OK|PREAUTH)/i.test(greet)) throw new Error("Kein IMAP-Server (unerwartete Begrüßung)");
    if (this.o.security === "starttls") {
      const r = await this.cmd(["STARTTLS"]);
      if (r.status !== "OK") throw new Error("Server unterstützt kein STARTTLS");
      await this.conn.starttls(this.o.host, this.o.port);
    }
  }

  /** Sendet einen Befehl (Teile: Text oder Literal) und sammelt alle Antwortzeilen bis zur getaggten Antwort. */
  async cmd(parts: (string | { lit: string })[]): Promise<{ status: "OK" | "NO" | "BAD"; text: string; untagged: Untagged[] }> {
    const tag = `A${++this.n}`;
    let first = true;
    for (const p of parts) {
      if (typeof p === "string") { this.conn.write((first ? tag + " " : "") + p); first = false; continue; }
      const b = Buffer.from(p.lit, "utf8");
      this.conn.write((first ? tag + " " : "") + `{${b.length}}\r\n`); first = false;
      // auf Fortsetzung „+“ warten
      const l = await this.conn.line();
      if (!l.startsWith("+")) throw new Error("Anmeldung vom Server abgelehnt");
      this.conn.write(b);
    }
    this.conn.write("\r\n");
    const untagged: Untagged[] = [];
    for (;;) {
      let line = await this.conn.line();
      if (line.startsWith(tag + " ")) {
        const m = /^A\d+ (OK|NO|BAD)\s*(.*)$/i.exec(line);
        return { status: (m?.[1].toUpperCase() as any) ?? "BAD", text: m?.[2] ?? line, untagged };
      }
      if (!line.startsWith("*")) continue;
      const lits: Buffer[] = []; let text = "";
      for (;;) {
        const m = /\{(\d+)\}$/.exec(line);
        if (!m) { text += line; break; }
        const len = Number(m[1]);
        if (len > 64 * 1024 * 1024) throw new Error("Nachricht zu groß");
        text += line.slice(0, m.index) + `\u0000${lits.length}\u0000`;
        lits.push(await this.conn.bytes(len));
        line = await this.conn.line();
      }
      untagged.push({ text, lits });
    }
  }

  async login() {
    const arg = (s: string) => (needsLiteral(s) ? { lit: s } : quote(s));
    const r = await this.cmd(["LOGIN ", arg(this.o.user), " ", arg(this.o.pass)]);
    if (r.status !== "OK") throw new Error("Anmeldung abgelehnt – Benutzername oder Passwort falsch?");
  }

  async examine(box = "INBOX"): Promise<SelectInfo> {
    const r = await this.cmd([`EXAMINE ${quote(box)}`]);
    if (r.status !== "OK") throw new Error("Ordner INBOX nicht lesbar");
    const info: SelectInfo = { exists: 0, uidValidity: null, uidNext: null };
    for (const u of r.untagged) {
      let m: RegExpExecArray | null;
      if ((m = /^\* (\d+) EXISTS/i.exec(u.text))) info.exists = Number(m[1]);
      if ((m = /\[UIDVALIDITY (\d+)\]/i.exec(u.text))) info.uidValidity = Number(m[1]);
      if ((m = /\[UIDNEXT (\d+)\]/i.exec(u.text))) info.uidNext = Number(m[1]);
    }
    return info;
  }

  async searchUids(fromUid: number): Promise<number[]> {
    const r = await this.cmd([fromUid > 0 ? `UID SEARCH UID ${fromUid}:*` : "UID SEARCH ALL"]);
    if (r.status !== "OK") throw new Error("Suche im Postfach fehlgeschlagen");
    const out = new Set<number>();
    for (const u of r.untagged) { const m = /^\* SEARCH ?(.*)$/i.exec(u.text); if (m) m[1].split(/\s+/).filter(Boolean).forEach((x) => out.add(Number(x))); }
    return [...out].filter((x) => Number.isFinite(x) && x >= fromUid).sort((a, b) => a - b);
  }

  private parseFetch(u: Untagged): { uid: number; flags: string[]; size: number; lit: Buffer | null } | null {
    if (!/^\* \d+ FETCH/i.test(u.text)) return null;
    const uid = /\bUID (\d+)/i.exec(u.text)?.[1]; if (!uid) return null;
    const flags = /FLAGS \(([^)]*)\)/i.exec(u.text)?.[1].split(/\s+/).filter(Boolean) ?? [];
    return { uid: Number(uid), flags, size: Number(/RFC822\.SIZE (\d+)/i.exec(u.text)?.[1] ?? 0), lit: u.lits[0] ?? null };
  }

  async sizes(uids: number[]): Promise<Map<number, { size: number; flags: string[] }>> {
    const out = new Map<number, { size: number; flags: string[] }>();
    for (let i = 0; i < uids.length; i += 100) {
      const r = await this.cmd([`UID FETCH ${uids.slice(i, i + 100).join(",")} (UID FLAGS RFC822.SIZE)`]);
      if (r.status !== "OK") throw new Error("Abruf fehlgeschlagen");
      for (const u of r.untagged) { const f = this.parseFetch(u); if (f) out.set(f.uid, { size: f.size, flags: f.flags }); }
    }
    return out;
  }

  async fetchOne(uid: number, headerOnly: boolean): Promise<{ raw: Buffer | null; flags: string[]; size: number } | null> {
    const r = await this.cmd([`UID FETCH ${uid} (UID FLAGS RFC822.SIZE ${headerOnly ? "BODY.PEEK[HEADER]" : "BODY.PEEK[]"})`]);
    if (r.status !== "OK") throw new Error("Abruf fehlgeschlagen");
    for (const u of r.untagged) { const f = this.parseFetch(u); if (f && f.uid === uid) return { raw: f.lit, flags: f.flags, size: f.size }; }
    return null;
  }

  async logout() { try { this.conn.write(`A${++this.n} LOGOUT\r\n`); } catch { /* egal */ } this.conn?.close(); }
  close() { this.conn?.close(); }
}

export interface PullOpts { lastUid: number; uidValidity: number | null; maxBytes: number; maxNew: number; initialLimit: number; onSelect?: (v: { uidValidity: number | null; reset: boolean }) => Promise<void> }
export interface PullResult { uidValidity: number | null; reset: boolean; exists: number }

/** Verbindet, meldet an und liefert neue Nachrichten (aufsteigend per UID) an `onMsg`. `onMsg` entscheidet über den Fortschritt (lastUid). */
export async function pullInbox(o: ImapOpts, p: PullOpts, onMsg: (m: FetchedMsg) => Promise<void>): Promise<PullResult> {
  const c = new ImapClient(o);
  try {
    await c.connect(); await c.login();
    const info = await c.examine("INBOX");
    let last = p.lastUid; let reset = false;
    if (p.uidValidity != null && info.uidValidity != null && p.uidValidity !== info.uidValidity) { last = 0; reset = true; }
    await p.onSelect?.({ uidValidity: info.uidValidity, reset });
    let uids = await c.searchUids(last > 0 ? last + 1 : 0);
    if (last === 0 && uids.length > p.initialLimit) uids = uids.slice(-p.initialLimit);
    uids = uids.slice(0, p.maxNew);
    if (uids.length) {
      const meta = await c.sizes(uids);
      for (const uid of uids) {
        const m = meta.get(uid);
        const tooBig = (m?.size ?? 0) > p.maxBytes;
        const f = await c.fetchOne(uid, tooBig);
        await onMsg({ uid, flags: f?.flags ?? m?.flags ?? [], size: f?.size ?? m?.size ?? 0, raw: f?.raw ?? null, headerOnly: tooBig });
      }
    }
    return { uidValidity: info.uidValidity, reset, exists: info.exists };
  } finally { await c.logout(); }
}
