/**
 * HTML-Bereinigung für empfangene Mails (Allowlist, Neuaufbau aus Token – nichts wird ungeprüft durchgereicht):
 * keine Skripte, Formulare, Frames, Ereignis-Attribute, javascript:-Links; Bilder von außen werden blockiert
 * (Adresse wandert nach data-remote-src, erst der Nutzerklick lädt sie); cid:-Bilder bleiben für die Einbettung.
 */
const DROP_WITH_CONTENT = new Set(["script", "iframe", "frame", "frameset", "object", "embed", "applet", "noscript", "template", "svg", "math", "head", "title", "form", "select", "textarea", "button", "audio", "video", "canvas", "link", "meta", "base", "xml"]);
const RAW_TEXT = new Set(["script", "textarea", "title", "noscript", "xml", "template"]);
const VOID = new Set(["br", "hr", "img", "wbr"]);
const ALLOWED_TAGS = new Set(["a", "abbr", "b", "bdi", "bdo", "blockquote", "br", "caption", "center", "cite", "code", "col", "colgroup", "dd", "del", "details", "div", "dl", "dt", "em", "figcaption", "figure", "font", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "i", "img", "ins", "kbd", "li", "mark", "ol", "p", "pre", "q", "s", "small", "span", "strike", "strong", "style", "sub", "summary", "sup", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "u", "ul", "wbr", "body", "html"]);
const ATTRS: Record<string, Set<string>> = {
  "*": new Set(["title", "dir", "lang", "style", "align", "valign", "bgcolor", "width", "height", "colspan", "rowspan", "color", "size", "face", "border", "cellpadding", "cellspacing", "nowrap", "start", "type"]),
  a: new Set(["href"]), img: new Set(["src", "alt"]),
};
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const unesc = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
  if (e[0] === "#") { try { return String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))); } catch { return ""; } }
  return ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", colon: ":", tab: "\t", newline: "\n" } as Record<string, string>)[e.toLowerCase()] ?? m;
});

/** CSS: keine Importe/Skript-Konstrukte; url() nur für data:image. */
export function cleanCss(css: string): string {
  let s = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\\/g, "");
  s = s.replace(/@import[^;]*;?/gi, "").replace(/expression\s*\([^)]*\)/gi, "").replace(/(-moz-binding|behavior)\s*:[^;}]*/gi, "")
    .replace(/url\s*\(\s*(['"]?)\s*(?!data:image\/)[^)]*\)/gi, "none");
  return s.replace(/</g, "").replace(/>/g, "");
}

function safeHref(v: string): string | null {
  const s = unesc(v).replace(/[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g, "");
  if (/^(https?:|mailto:|tel:)/i.test(s)) return unesc(v).trim();
  return null;
}

export interface SanitizeResult { html: string; remoteImages: number }

export function sanitizeHtml(input: string, maxLen = 600_000): SanitizeResult {
  const src = input.length > maxLen ? input.slice(0, maxLen) : input;
  let out = ""; let remote = 0; let i = 0;
  const stack: string[] = [];
  const n = src.length;
  while (i < n) {
    const lt = src.indexOf("<", i);
    if (lt < 0) { out += escText(src.slice(i)); break; }
    out += escText(src.slice(i, lt));
    if (src.startsWith("<!--", lt)) { const e = src.indexOf("-->", lt + 4); i = e < 0 ? n : e + 3; continue; }
    if (src[lt + 1] === "!" || src[lt + 1] === "?") { const e = src.indexOf(">", lt); i = e < 0 ? n : e + 1; continue; }
    const m = /^<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)/.exec(src.slice(lt, lt + 40));
    if (!m) { out += "&lt;"; i = lt + 1; continue; }
    // Tag-Ende finden (Anführungszeichen beachten)
    let j = lt + m[0].length; let q = ""; 
    for (; j < n; j++) { const c = src[j]; if (q) { if (c === q) q = ""; } else if (c === '"' || c === "'") q = c; else if (c === ">") break; }
    const rawAttrs = src.slice(lt + m[0].length, j);
    const closing = !!m[1]; const tag = m[2].toLowerCase();
    i = Math.min(n, j + 1);
    if (!closing && DROP_WITH_CONTENT.has(tag)) {
      // Inhalt bis zum schließenden Tag überspringen
      const re = new RegExp(`</${tag}\\s*>`, "i"); const rest = src.slice(i); const mm = re.exec(rest);
      if (mm) i += mm.index + mm[0].length; else if (RAW_TEXT.has(tag)) i = n;   // ungeschlossen: nur Rohtext-Elemente verwerfen alles danach
      continue;
    }
    if (tag === "style") {
      if (closing) continue;
      const mm = /<\/style\s*>/i.exec(src.slice(i)); const css = src.slice(i, mm ? i + mm.index : n);
      i = mm ? i + mm.index + mm[0].length : n;
      const c = cleanCss(css); if (c.trim()) out += `<style>${c}</style>`; continue;
    }
    if (!ALLOWED_TAGS.has(tag) || tag === "html" || tag === "body") continue;   // Tag verwerfen, Inhalt behalten
    if (closing) { const k = stack.lastIndexOf(tag); if (k >= 0) { while (stack.length > k) out += `</${stack.pop()}>`; } continue; }
    // Attribute
    const attrs: string[] = [];
    const re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let am: RegExpExecArray | null; let href: string | null = null;
    while ((am = re.exec(rawAttrs))) {
      const name = am[1].toLowerCase(); const val = am[2] ?? am[3] ?? am[4] ?? "";
      if (name.startsWith("on")) continue;
      if (!(ATTRS["*"].has(name) || ATTRS[tag]?.has(name))) continue;
      if (name === "href") { href = safeHref(val); continue; }
      if (name === "src") {
        const s = unesc(val).trim(); const flat = s.replace(/[\u0000-\u0020]/g, "");
        if (/^cid:/i.test(flat)) attrs.push(`src="${esc(flat)}"`);
        else if (/^data:image\/(png|jpe?g|gif|webp|bmp);base64,[a-z0-9+/=]+$/i.test(flat) && flat.length < 400_000) attrs.push(`src="${esc(flat)}"`);
        else if (/^https?:\/\//i.test(flat)) { remote++; attrs.push(`data-remote-src="${esc(s)}"`); }
        continue;
      }
      if (name === "style") { const c = cleanCss(unesc(val)); if (c.trim()) attrs.push(`style="${esc(c)}"`); continue; }
      attrs.push(`${name}="${esc(unesc(val)).slice(0, 500)}"`);
    }
    if (tag === "a") { if (href) attrs.push(`href="${esc(href)}"`, 'target="_blank"', 'rel="noopener noreferrer nofollow"'); }
    out += `<${tag}${attrs.length ? " " + attrs.join(" ") : ""}>`;
    if (!VOID.has(tag)) stack.push(tag);
    if (stack.length > 200) break;
  }
  while (stack.length) out += `</${stack.pop()}>`;
  return { html: out, remoteImages: remote };
}
const escText = (s: string) => s.replace(/&(?!(#x?[0-9a-f]+|[a-z]+);)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
