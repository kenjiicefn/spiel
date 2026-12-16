/** Kleiner MIME-Parser (RFC 5322/2045/2047/2231): Kopfzeilen, Adressen, multipart, Base64/Quoted-Printable, Zeichensätze. Keine Abhängigkeiten. */

export interface Addr { name: string; address: string }
export interface ParsedAttachment { filename: string; mime: string; size: number; contentId: string | null; inline: boolean; data: Buffer | null; skipped: boolean }
export interface ParsedMail {
  subject: string; from: Addr | null; to: Addr[]; cc: Addr[]; date: Date | null;
  messageId: string | null; inReplyTo: string | null; references: string[];
  text: string; html: string | null; attachments: ParsedAttachment[];
}
export interface ParseLimits { maxAttachmentBytes: number; maxAttachments: number; maxTotalAttachmentBytes: number; maxParts: number; maxDepth: number }
export const DEFAULT_LIMITS: ParseLimits = { maxAttachmentBytes: 5 * 1024 * 1024, maxAttachments: 20, maxTotalAttachmentBytes: 20 * 1024 * 1024, maxParts: 200, maxDepth: 8 };

// ------------------------------------------------------------------ Zeichensätze
export function decodeCharset(buf: Buffer, charset?: string): string {
  const cs = (charset ?? "utf-8").trim().replace(/^"|"$/g, "").toLowerCase();
  if (!cs || cs === "utf-8" || cs === "utf8" || cs === "us-ascii" || cs === "ascii") return buf.toString("utf8");
  try { return new TextDecoder(cs === "latin1" ? "iso-8859-1" : cs).decode(buf); } catch { return buf.toString("latin1"); }
}

export function decodeQP(input: string | Buffer, header = false): Buffer {
  let s = typeof input === "string" ? input : input.toString("latin1");
  if (header) s = s.replace(/_/g, " ");
  s = s.replace(/=\r?\n/g, "");
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "=" && /^[0-9A-Fa-f]{2}$/.test(s.slice(i + 1, i + 3))) { out.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; }
    else out.push(s.charCodeAt(i) & 0xff);
  }
  return Buffer.from(out);
}

/** RFC 2047: „=?utf-8?B?…?=“ in Kopfzeilen (benachbarte Wörter werden ohne Leerraum verbunden). */
export function decodeWords(v: string): string {
  const joined = v.replace(/(=\?[^?\s]+\?[bBqQ]\?[^?\s]*\?=)\s+(?==\?[^?\s]+\?[bBqQ]\?)/g, "$1");
  return joined.replace(/=\?([^?\s]+)\?([bBqQ])\?([^?\s]*)\?=/g, (_m, cs: string, enc: string, text: string) => {
    try {
      const buf = enc.toLowerCase() === "b" ? Buffer.from(text, "base64") : decodeQP(text, true);
      return decodeCharset(buf, cs.split("*")[0]);
    } catch { return text; }
  });
}

// ------------------------------------------------------------------ Kopfzeilen
export type Headers = Map<string, string[]>;
function parseHeaders(raw: string): Headers {
  const h: Headers = new Map();
  const unfolded = raw.replace(/\r?\n[ \t]+/g, " ");
  for (const line of unfolded.split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i <= 0) continue;
    const k = line.slice(0, i).trim().toLowerCase();
    if (!/^[a-z0-9!#$%&'*+.^_`|~-]+$/.test(k)) continue;
    const arr = h.get(k) ?? []; arr.push(line.slice(i + 1).trim()); h.set(k, arr);
  }
  return h;
}
const first = (h: Headers, k: string) => h.get(k)?.[0];

/** Teilt Kopf und Körper am ersten Leerzeilen-Übergang. */
function splitHead(buf: Buffer): { head: string; body: Buffer } {
  let i = buf.indexOf("\r\n\r\n"), n = 4;
  const j = buf.indexOf("\n\n");
  if (i < 0 || (j >= 0 && j < i)) { i = j; n = 2; }
  const dec = (b: Buffer) => { try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return b.toString("latin1"); } };   // RFC 6532: rohes UTF-8 in Kopfzeilen
  if (i < 0) return { head: dec(buf), body: Buffer.alloc(0) };
  return { head: dec(buf.subarray(0, i)), body: buf.subarray(i + n) };
}

interface Param { value: string; params: Record<string, string> }
/** „text/plain; charset=utf-8; name*=utf-8''a%20b“ inkl. RFC 2231 (Fortsetzungen, Prozent-Kodierung). */
export function parseParamHeader(v: string | undefined): Param {
  if (!v) return { value: "", params: {} };
  const parts: string[] = []; let cur = ""; let q = false;
  for (const ch of v) { if (ch === '"') q = !q; if (ch === ";" && !q) { parts.push(cur); cur = ""; } else cur += ch; }
  parts.push(cur);
  const value = (parts.shift() ?? "").trim().toLowerCase();
  const raw: Record<string, { idx: number; star: boolean; val: string }[]> = {};
  const params: Record<string, string> = {};
  for (const p of parts) {
    const e = p.indexOf("="); if (e < 0) continue;
    let k = p.slice(0, e).trim().toLowerCase(); let val = p.slice(e + 1).trim();
    if (val.startsWith('"') && val.endsWith('"') && val.length >= 2) val = val.slice(1, -1).replace(/\\(.)/g, "$1");
    const m = k.match(/^([^*]+)\*(\d+)?(\*)?$/);
    if (m) { (raw[m[1]] ??= []).push({ idx: Number(m[2] ?? 0), star: !!m[3] || (m[2] === undefined), val }); continue; }
    params[k] = decodeWords(val);
  }
  for (const [k, segs] of Object.entries(raw)) {
    segs.sort((a, b) => a.idx - b.idx);
    const all = segs.map((s) => s.val).join("");
    const mm = all.match(/^([^']*)'[^']*'(.*)$/);
    if (segs[0].star && mm) { try { params[k] = decodeCharset(Buffer.from(mm[2].replace(/%([0-9A-Fa-f]{2})/g, (_x, h) => String.fromCharCode(parseInt(h, 16))), "latin1"), mm[1] || "utf-8"); } catch { params[k] = all; } }
    else params[k] = all;
  }
  return { value, params };
}

// ------------------------------------------------------------------ Adressen
function splitTop(s: string, sep: string): string[] {
  const out: string[] = []; let cur = ""; let q = false, angle = 0, paren = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "\\" && q) { cur += ch + (s[++i] ?? ""); continue; }
    if (ch === '"') q = !q;
    else if (!q) { if (ch === "<") angle++; else if (ch === ">") angle = Math.max(0, angle - 1); else if (ch === "(") paren++; else if (ch === ")") paren = Math.max(0, paren - 1); }
    if (ch === sep && !q && !angle && !paren) { out.push(cur); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}
export const EMAIL_RE = /^[^\s@<>()",;:\\]+@[^\s@<>()",;:\\]+\.[^\s@<>()",;:\\]+$/;
export function parseAddressList(v: string | undefined): Addr[] {
  if (!v) return [];
  const out: Addr[] = [];
  for (const item of splitTop(decodeWords(v), ",")) {
    let s = item.trim(); if (!s) continue;
    // Gruppen „Name: a@b, c@d;“ → Rest verarbeiten
    s = s.replace(/^[^<"@]*:\s*(?=[^;]*@)/, "").replace(/;\s*$/, "");
    const m = s.match(/^(.*?)<([^<>]*)>\s*$/);
    let name = "", address = "";
    if (m) { name = m[1].trim().replace(/^"|"$/g, "").replace(/\\(.)/g, "$1"); address = m[2].trim(); }
    else { address = s.replace(/\(.*?\)/g, "").trim(); const c = s.match(/\((.*?)\)/); if (c) name = c[1]; }
    address = address.replace(/^mailto:/i, "").toLowerCase();
    if (EMAIL_RE.test(address)) out.push({ name: name.replace(/\s+/g, " ").trim(), address });
  }
  return out;
}
const ids = (v: string | undefined) => (v?.match(/<[^<>\s]+>/g) ?? []).map((x) => x.slice(1, -1));

// ------------------------------------------------------------------ Körper
function decodeBody(body: Buffer, cte: string | undefined): Buffer {
  const e = (cte ?? "").trim().toLowerCase();
  if (e === "base64") return Buffer.from(body.toString("latin1").replace(/[^A-Za-z0-9+/=]/g, ""), "base64");
  if (e === "quoted-printable") return decodeQP(body);
  return body;
}

function splitMultipart(body: Buffer, boundary: string): Buffer[] {
  const parts: Buffer[] = [];
  const delim = Buffer.from("--" + boundary);
  let pos = body.indexOf(delim);
  while (pos >= 0) {
    const after = pos + delim.length;
    if (body.subarray(after, after + 2).toString() === "--") break;
    let start = body.indexOf("\n", after); if (start < 0) break; start++;
    const next = body.indexOf(delim, start);
    let end = next < 0 ? body.length : next;
    // trailing line break gehört zum Delimiter
    if (end > start && body[end - 1] === 0x0a) end--; if (end > start && body[end - 1] === 0x0d) end--;
    parts.push(body.subarray(start, end));
    if (next < 0) break;
    pos = next;
  }
  return parts;
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|head|title)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|tr|h[1-6]|li|table|blockquote)>/gi, "\n").replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&amp;/gi, "&")
    .replace(/&#(\d+);/g, (_m, n) => { try { return String.fromCodePoint(Number(n)); } catch { return ""; } })
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function parseMail(buf: Buffer, limits: Partial<ParseLimits> = {}): ParsedMail {
  const L = { ...DEFAULT_LIMITS, ...limits };
  const { head, body } = splitHead(buf);
  const h = parseHeaders(head);
  const from = parseAddressList(first(h, "from"))[0] ?? null;
  let date: Date | null = null;
  const dh = first(h, "date");
  if (dh) { const d = new Date(dh.replace(/\s*\(.*?\)\s*$/, "")); if (!isNaN(d.getTime())) date = d; }
  const mail: ParsedMail = {
    subject: decodeWords(first(h, "subject") ?? "").replace(/\s+/g, " ").trim(),
    from, to: (h.get("to") ?? []).flatMap(parseAddressList), cc: (h.get("cc") ?? []).flatMap(parseAddressList), date,
    messageId: ids(first(h, "message-id"))[0] ?? null, inReplyTo: ids(first(h, "in-reply-to"))[0] ?? null,
    references: (h.get("references") ?? []).flatMap(ids),
    text: "", html: null, attachments: [],
  };
  const texts: string[] = []; const htmls: string[] = [];
  let parts = 0, attBytes = 0;

  const walk = (headers: Headers, content: Buffer, depth: number) => {
    if (++parts > L.maxParts) return;
    const ct = parseParamHeader(first(headers, "content-type") || "text/plain");
    const type = ct.value || "text/plain";
    const disp = parseParamHeader(first(headers, "content-disposition"));
    if (type.startsWith("multipart/") && ct.params.boundary && depth < L.maxDepth) {
      for (const p of splitMultipart(content, ct.params.boundary)) {
        const s = splitHead(p);
        walk(parseHeaders(s.head), s.body, depth + 1);
      }
      return;
    }
    const filename = disp.params.filename || ct.params.name || "";
    const isAttachment = disp.value === "attachment" || (!!filename && !(type === "text/plain" || type === "text/html") ) || (disp.value === "attachment");
    const data = () => decodeBody(content, first(headers, "content-transfer-encoding"));
    if (!isAttachment && (type === "text/plain" || type === "text/html")) {
      const s = decodeCharset(data(), ct.params.charset);
      (type === "text/html" ? htmls : texts).push(s);
      return;
    }
    if (mail.attachments.length >= L.maxAttachments) return;
    const d = data();
    const cid = first(headers, "content-id")?.replace(/^\s*<|>\s*$/g, "") || null;
    const skip = d.length > L.maxAttachmentBytes || attBytes + d.length > L.maxTotalAttachmentBytes;
    if (!skip) attBytes += d.length;
    const ext = type === "message/rfc822" ? ".eml" : "";
    mail.attachments.push({
      filename: (filename || (cid ? `inline-${mail.attachments.length + 1}` : `anhang-${mail.attachments.length + 1}`) + ext).replace(/[\\/\0-\x1f]/g, "_").slice(0, 200),
      mime: /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(type) ? type : "application/octet-stream", size: d.length, contentId: cid,
      inline: disp.value === "inline" && !!cid, data: skip ? null : d, skipped: skip,
    });
  };
  walk(h, body, 0);
  mail.html = htmls.length ? htmls.join("\n") : null;
  mail.text = texts.length ? texts.join("\n\n") : mail.html ? htmlToText(mail.html) : "";
  return mail;
}
