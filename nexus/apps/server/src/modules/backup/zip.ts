/**
 * Minimaler Streaming-ZIP-Schreiber/-Leser ohne Zusatzpakete (node:zlib + node:fs).
 * - Schreiber: Einträge werden als Strom komprimiert (Deflate), Größen stehen im Data-Descriptor (ZIP64),
 *   nichts wird komplett im Speicher gehalten. Pro Eintrag werden CRC32, SHA-256 und Größe mitgezählt.
 * - Leser: liest nur das Zentralverzeichnis und streamt einzelne Einträge (wahlfreier Zugriff per Dateioffset),
 *   prüft CRC32 und begrenzt die entpackte Größe (Schutz vor ZIP-Bomben).
 * ZIP64 wird bei Bedarf automatisch verwendet (mehr als 65534 Einträge oder Größen/Offsets ab 4 GiB).
 */
import zlib from "node:zlib";
import fs from "node:fs";
import crypto from "node:crypto";
import { once } from "node:events";
import type { Writable, Readable } from "node:stream";

// ---------------------------------------------------------------- CRC32
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
/** Inkrementelles CRC32 (nutzt zlib.crc32, wenn vorhanden – Node ≥ 22.2 – sonst Tabelle). */
export const crc32: (buf: Uint8Array, prev?: number) => number = (zlib as any).crc32
  ? (buf, prev = 0) => (zlib as any).crc32(buf, prev) >>> 0
  : (buf, prev = 0) => { let c = ~prev >>> 0; for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return ~c >>> 0; };

const U32 = 0xffffffff;
const u16 = (n: number) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
const u32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };
const u64 = (n: number) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };

function dosDateTime(d: Date): { time: number; date: number } {
  const y = Math.max(1980, d.getFullYear());
  return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((y - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
}

/** Name, der sich sicher als ZIP-Eintrag eignet (keine Pfadtricks). */
export function safeEntryName(name: string): boolean {
  return name.length > 0 && name.length < 300 && !name.startsWith("/") && !name.includes("\\") && !name.split("/").some((p) => p === ".." || p === "." || p === "") && !/[\u0000-\u001f]/.test(name);
}

export interface EntryResult { name: string; size: number; compressedSize: number; crc32: number; sha256: string }
export interface ZipSink { write(chunk: Buffer): Promise<void>; end(): Promise<void> }

/** Adapter: beliebiger Node-Writable (Datei, HTTP-Antwort, PassThrough) mit Rückstau. */
export function sinkFromWritable(w: Writable, onBytes?: (n: number) => void): ZipSink {
  let failed: Error | null = null;
  w.on("error", (e) => { failed = e; });
  return {
    async write(chunk) {
      if (failed) throw failed;
      if (w.destroyed) throw new Error("Ausgabe wurde geschlossen");
      onBytes?.(chunk.length);
      if (!w.write(chunk)) {
        await Promise.race([once(w, "drain"), once(w, "close").then(() => { throw new Error("Ausgabe wurde geschlossen"); })]);
      }
      if (failed) throw failed;
    },
    async end() { if (failed) throw failed; await new Promise<void>((res, rej) => { w.once("error", rej); w.end(() => res()); }); },
  };
}

interface CentralRec { name: Buffer; crc: number; csize: number; usize: number; offset: number; time: number; date: number; method: number }

export class ZipWriter {
  private offset = 0;
  private central: CentralRec[] = [];
  private names = new Set<string>();
  constructor(private sink: ZipSink, private opts: { forceZip64?: boolean } = {}) {}
  private async put(b: Buffer) { this.offset += b.length; await this.sink.write(b); }

  /** Fügt einen Eintrag aus einem Strom (Buffer/Uint8Array/string-Chunks) hinzu. level 0 = nur speichern (Deflate "stored"). */
  async addStream(name: string, source: AsyncIterable<Buffer | Uint8Array | string> | Iterable<Buffer | Uint8Array | string>, opts: { level?: number; mtime?: Date } = {}): Promise<EntryResult> {
    if (!safeEntryName(name)) throw new Error(`Ungültiger Eintragsname: ${name}`);
    if (this.names.has(name)) throw new Error(`Doppelter Eintrag: ${name}`);
    this.names.add(name);
    const nameBuf = Buffer.from(name, "utf8");
    const { time, date } = dosDateTime(opts.mtime ?? new Date());
    const start = this.offset;
    // Lokaler Header: Bit 3 (Data-Descriptor) + Bit 11 (UTF-8); ZIP64-Extra mit Nullen, Größen folgen im Descriptor
    const extra = Buffer.concat([u16(0x0001), u16(16), u64(0), u64(0)]);
    await this.put(Buffer.concat([u32(0x04034b50), u16(45), u16(0x0808), u16(8), u16(time), u16(date), u32(0), u32(U32), u32(U32), u16(nameBuf.length), u16(extra.length), nameBuf, extra]));
    const def = zlib.createDeflateRaw({ level: opts.level ?? 6 });
    let csize = 0; let usize = 0; let crc = 0; const sha = crypto.createHash("sha256");
    let pumpErr: Error | null = null;
    const pump = (async () => { try { for await (const c of def) { csize += c.length; await this.put(c as Buffer); } } catch (e: any) { pumpErr = e; throw e; } })();
    pump.catch(() => {});
    try {
      for await (const part of source as AsyncIterable<Buffer | Uint8Array | string>) {
        const c = typeof part === "string" ? Buffer.from(part, "utf8") : Buffer.from(part.buffer, part.byteOffset, part.byteLength);
        if (!c.length) continue;
        crc = crc32(c, crc); sha.update(c); usize += c.length;
        if (pumpErr) throw pumpErr;
        if (!def.write(c)) await Promise.race([once(def, "drain"), pump]);
      }
      def.end();
      await pump;
    } catch (e) { def.destroy(); throw e; }
    await this.put(Buffer.concat([u32(0x08074b50), u32(crc), u64(csize), u64(usize)]));
    this.central.push({ name: nameBuf, crc, csize, usize, offset: start, time, date, method: 8 });
    return { name, size: usize, compressedSize: csize, crc32: crc, sha256: sha.digest("hex") };
  }

  addBuffer(name: string, data: Buffer | string, opts: { level?: number; mtime?: Date } = {}) { return this.addStream(name, [data], opts); }

  /** Schreibt Zentralverzeichnis und Ende; schließt den Ausgang. Gibt die Gesamtgröße zurück. */
  async finish(): Promise<number> {
    const cdStart = this.offset;
    for (const r of this.central) {
      const big = this.opts.forceZip64 || r.csize >= U32 || r.usize >= U32 || r.offset >= U32;
      const fields: Buffer[] = []; if (big) fields.push(u64(r.usize), u64(r.csize), u64(r.offset));
      const extra = big ? Buffer.concat([u16(0x0001), u16(fields.length * 8), ...fields]) : Buffer.alloc(0);
      await this.put(Buffer.concat([u32(0x02014b50), u16(45), u16(45), u16(0x0808), u16(r.method), u16(r.time), u16(r.date), u32(r.crc), u32(big ? U32 : r.csize), u32(big ? U32 : r.usize),
        u16(r.name.length), u16(extra.length), u16(0), u16(0), u16(0), u32(0), u32(big ? U32 : r.offset), r.name, extra]));
    }
    const cdSize = this.offset - cdStart; const n = this.central.length;
    if (this.opts.forceZip64 || n >= 0xffff || cdStart >= U32 || cdSize >= U32) {
      const z64Start = this.offset;
      await this.put(Buffer.concat([u32(0x06064b50), u64(44), u16(45), u16(45), u32(0), u32(0), u64(n), u64(n), u64(cdSize), u64(cdStart)]));
      await this.put(Buffer.concat([u32(0x07064b50), u32(0), u64(z64Start), u32(1)]));
      await this.put(Buffer.concat([u32(0x06054b50), u16(0xffff), u16(0xffff), u16(0xffff), u16(0xffff), u32(U32), u32(U32), u16(0)]));
    } else {
      await this.put(Buffer.concat([u32(0x06054b50), u16(0), u16(0), u16(n), u16(n), u32(cdSize), u32(cdStart), u16(0)]));
    }
    await this.sink.end();
    return this.offset;
  }
}

// ---------------------------------------------------------------- Leser
export interface ZipEntry { name: string; method: number; crc: number; csize: number; usize: number; offset: number }
export class ZipFormatError extends Error {}

export class ZipReader {
  entries = new Map<string, ZipEntry>();
  private constructor(private fh: fs.promises.FileHandle, private path: string, public fileSize: number) {}

  static async open(path: string, limits: { maxEntries?: number } = {}): Promise<ZipReader> {
    const fh = await fs.promises.open(path, "r");
    try {
      const size = (await fh.stat()).size;
      const r = new ZipReader(fh, path, size);
      await r.readDirectory(limits.maxEntries ?? 2_000_000);
      return r;
    } catch (e) { await fh.close().catch(() => {}); throw e; }
  }
  async close() { await this.fh.close().catch(() => {}); }

  private async readAt(pos: number, len: number): Promise<Buffer> {
    const b = Buffer.alloc(len);
    const { bytesRead } = await this.fh.read(b, 0, len, pos);
    if (bytesRead !== len) throw new ZipFormatError("Datei ist abgeschnitten oder beschädigt");
    return b;
  }

  private async readDirectory(maxEntries: number) {
    if (this.fileSize < 22) throw new ZipFormatError("Keine gültige .nexus-Datei (zu klein)");
    const tailLen = Math.min(this.fileSize, 22 + 65535);
    const tail = await this.readAt(this.fileSize - tailLen, tailLen);
    let e = -1;
    for (let i = tail.length - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new ZipFormatError("Keine gültige .nexus-Datei (Verzeichnis fehlt)");
    let count = tail.readUInt16LE(e + 10), cdSize = tail.readUInt32LE(e + 12), cdOff = tail.readUInt32LE(e + 16);
    if (count === 0xffff || cdSize === U32 || cdOff === U32) {
      const locPos = this.fileSize - tailLen + e - 20;
      if (locPos < 0) throw new ZipFormatError("ZIP64-Verzeichnis fehlt");
      const loc = await this.readAt(locPos, 20);
      if (loc.readUInt32LE(0) !== 0x07064b50) throw new ZipFormatError("ZIP64-Verzeichnis fehlt");
      const z = await this.readAt(Number(loc.readBigUInt64LE(8)), 56);
      if (z.readUInt32LE(0) !== 0x06064b50) throw new ZipFormatError("ZIP64-Verzeichnis ist beschädigt");
      count = Number(z.readBigUInt64LE(32)); cdSize = Number(z.readBigUInt64LE(40)); cdOff = Number(z.readBigUInt64LE(48));
    }
    if (count > maxEntries) throw new ZipFormatError(`Zu viele Einträge (${count})`);
    if (cdSize > 512 * 1024 * 1024 || cdOff + cdSize > this.fileSize) throw new ZipFormatError("Zentralverzeichnis ist beschädigt");
    const cd = await this.readAt(cdOff, cdSize);
    let p = 0;
    for (let i = 0; i < count; i++) {
      if (p + 46 > cd.length || cd.readUInt32LE(p) !== 0x02014b50) throw new ZipFormatError("Zentralverzeichnis ist beschädigt");
      const flags = cd.readUInt16LE(p + 8), method = cd.readUInt16LE(p + 10), crc = cd.readUInt32LE(p + 16);
      let csize = cd.readUInt32LE(p + 20), usize = cd.readUInt32LE(p + 24);
      const nl = cd.readUInt16LE(p + 28), xl = cd.readUInt16LE(p + 30), cl = cd.readUInt16LE(p + 32);
      let off = cd.readUInt32LE(p + 42);
      const name = cd.toString("utf8", p + 46, p + 46 + nl);
      if (flags & 1) throw new ZipFormatError("Verschlüsselte Einträge werden nicht unterstützt");
      let xp = p + 46 + nl; const xend = xp + xl;
      while (xp + 4 <= xend) {
        const id = cd.readUInt16LE(xp), sz = cd.readUInt16LE(xp + 2); let q = xp + 4;
        if (id === 0x0001) {
          if (usize === U32) { usize = Number(cd.readBigUInt64LE(q)); q += 8; }
          if (csize === U32) { csize = Number(cd.readBigUInt64LE(q)); q += 8; }
          if (off === U32) { off = Number(cd.readBigUInt64LE(q)); q += 8; }
        }
        xp += 4 + sz;
      }
      if (method !== 0 && method !== 8) throw new ZipFormatError(`Nicht unterstütztes Kompressionsverfahren (${method})`);
      if (!name.endsWith("/")) {
        if (!safeEntryName(name)) throw new ZipFormatError(`Ungültiger Eintragsname in der Datei`);
        if (this.entries.has(name)) throw new ZipFormatError(`Doppelter Eintrag: ${name}`);
        if (off + csize > this.fileSize) throw new ZipFormatError("Eintrag liegt außerhalb der Datei");
        this.entries.set(name, { name, method, crc, csize, usize, offset: off });
      }
      p += 46 + nl + xl + cl;
    }
  }

  /** Streamt den entpackten Inhalt eines Eintrags; prüft CRC32 und die deklarierte Größe (wirft am Ende bei Abweichung). */
  async *read(name: string): AsyncGenerator<Buffer> {
    const e = this.entries.get(name);
    if (!e) throw new ZipFormatError(`Eintrag fehlt: ${name}`);
    const lh = await this.readAt(e.offset, 30);
    if (lh.readUInt32LE(0) !== 0x04034b50) throw new ZipFormatError("Lokaler Header ist beschädigt");
    const dataStart = e.offset + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28);
    if (dataStart + e.csize > this.fileSize) throw new ZipFormatError("Eintrag ist abgeschnitten");
    if (e.csize === 0) { if (e.usize !== 0) throw new ZipFormatError(`Größe von ${name} stimmt nicht`); return; }
    const raw = fs.createReadStream(this.path, { start: dataStart, end: dataStart + e.csize - 1, highWaterMark: 256 * 1024 });
    const src: Readable = e.method === 8 ? raw.pipe(zlib.createInflateRaw()) : raw;
    raw.on("error", (er) => src.destroy(er));
    let total = 0; let crc = 0;
    try {
      for await (const c of src as AsyncIterable<Buffer>) {
        total += c.length;
        if (total > e.usize) throw new ZipFormatError(`Eintrag ${name} ist größer als angegeben`);
        crc = crc32(c, crc);
        yield c;
      }
    } catch (er: any) {
      if (er instanceof ZipFormatError) throw er;
      throw new ZipFormatError(`Eintrag ${name} ist beschädigt (${er?.code ?? er?.message ?? "Lesefehler"})`);
    } finally { raw.destroy(); src.destroy(); }
    if (total !== e.usize) throw new ZipFormatError(`Größe von ${name} stimmt nicht`);
    if (crc !== e.crc) throw new ZipFormatError(`Prüfsumme (CRC32) von ${name} stimmt nicht`);
  }

  /** Liest einen Eintrag komplett (nur für kleine Einträge wie das Manifest). */
  async readAll(name: string, maxBytes = 16 * 1024 * 1024): Promise<Buffer> {
    const e = this.entries.get(name);
    if (!e) throw new ZipFormatError(`Eintrag fehlt: ${name}`);
    if (e.usize > maxBytes) throw new ZipFormatError(`Eintrag ${name} ist zu groß`);
    const parts: Buffer[] = []; for await (const c of this.read(name)) parts.push(c);
    return Buffer.concat(parts);
  }

  /** Zeilenweise (NDJSON) lesen, ohne den ganzen Eintrag zu puffern. */
  async *lines(name: string, maxLine = 16 * 1024 * 1024): AsyncGenerator<string> {
    let rest = Buffer.alloc(0);
    for await (const c of this.read(name)) {
      let buf = rest.length ? Buffer.concat([rest, c]) : c; let from = 0, i: number;
      while ((i = buf.indexOf(0x0a, from)) >= 0) { if (i > from) yield buf.toString("utf8", from, i); from = i + 1; }
      rest = from < buf.length ? Buffer.from(buf.subarray(from)) : Buffer.alloc(0);
      if (rest.length > maxLine) throw new ZipFormatError(`Zeile in ${name} ist zu lang`);
    }
    if (rest.length) yield rest.toString("utf8");
  }
}
