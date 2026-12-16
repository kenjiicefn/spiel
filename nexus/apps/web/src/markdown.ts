import { t } from "./i18n";
import { marked } from "marked";
import DOMPurify from "dompurify";
import hljs from "highlight.js/lib/common";

const LANG_LABEL: Record<string, string> = {
  js: "JavaScript", javascript: "JavaScript", ts: "TypeScript", typescript: "TypeScript", tsx: "TSX", jsx: "JSX", py: "Python", python: "Python",
  sh: "Shell", bash: "Bash", zsh: "Shell", json: "JSON", html: "HTML", xml: "XML", css: "CSS", scss: "SCSS", sql: "SQL", go: "Go", rs: "Rust", rust: "Rust",
  java: "Java", kt: "Kotlin", swift: "Swift", rb: "Ruby", php: "PHP", c: "C", cpp: "C++", cs: "C#", yaml: "YAML", yml: "YAML", md: "Markdown", diff: "Diff",
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

marked.setOptions({ gfm: true, breaks: true });
marked.use({
  renderer: {
    code({ text, lang }) {
      const l = (lang ?? "").trim().split(/\s/)[0].toLowerCase();
      const known = l && hljs.getLanguage(l);
      const html = known ? hljs.highlight(text, { language: l }).value : hljs.highlightAuto(text).value;
      const label = l ? LANG_LABEL[l] ?? l : "Code";
      return `<div class="md-code"><div class="md-code-head"><span class="md-code-lang">${esc(label)}</span><button type="button" class="md-copy" aria-label="${esc(t("markdown.code_kopieren"))}">${esc(t("modals.kopieren"))}</button></div><pre><code class="hljs">${html}</code></pre></div>`;
    },
  },
});

export interface EmojiRef { name: string; url: string }

/** Renders chat markdown: mentions, channel refs, custom emojis (from every server — premium perk), spoilers, code highlighting, task lists, tables. */
export function renderMarkdown(src: string, opts: { emojis?: EmojiRef[]; users?: Record<string, string>; channels?: Record<string, string>; roles?: Record<string, { name: string; color?: string | null }> } = {}) {
  let s = src.replace(/\|\|(.+?)\|\|/g, '<span class="spoiler">$1</span>');
  s = s.replace(/<@&([a-z0-9_]+)>/g, (_, id) => {
    const r = opts.roles?.[id];
    const c = r?.color && /^#[0-9a-fA-F]{3,8}$/.test(r.color) && r.color !== "#99aab5" ? r.color : null;
    return `<span class="mention role-mention"${c ? ` style="color:${c};background:color-mix(in oklab, ${c} 16%, transparent)"` : ""} data-role="${id}">@${esc(r?.name ?? t("channelSettings.rolle"))}</span>`;
  });
  s = s.replace(/<@([a-z0-9_]+)>/g, (_, id) => `<span class="mention">@${esc(opts.users?.[id] ?? id)}</span>`);
  s = s.replace(/<#([a-z0-9_]+)>/g, (_, id) => `<span class="mention channel-ref" data-channel="${id}">#${esc(opts.channels?.[id] ?? "kanal")}</span>`);
  s = s.replace(/(^|\s)@(everyone|here|claude)\b/gi, '$1<span class="mention">@$2</span>');
  const map = new Map((opts.emojis ?? []).map((e) => [e.name, e.url]));
  s = s.replace(/:([a-zA-Z0-9_]{2,32}):/g, (m, n) => (map.has(n) ? `<img class="emoji" alt=":${n}:" title=":${n}:" src="${esc(map.get(n)!)}">` : m));
  let html = marked.parse(s, { async: false }) as string;
  html = html.replace(/<table>/g, '<div class="md-table"><table>').replace(/<\/table>/g, "</table></div>");
  return DOMPurify.sanitize(html, { ADD_ATTR: ["target"], FORBID_TAGS: ["form", "textarea", "select", "option", "button-group"] });
}

// Sicherheit: Nutzer dürfen kein eigenes class/style-Markup einschleusen (sonst lassen sich per Tailwind-Klassen wie "fixed inset-0" ganze Oberflächen überdecken).
// Erlaubt sind nur die Klassen, die dieser Renderer selbst erzeugt, und der Rollenfarbe-Stil der Erwähnungen.
const OK_CLASS = /^(md-[a-z-]+|hljs(-[a-z0-9_-]+)?|mention|role-mention|channel-ref|spoiler|emoji|task-list-item|contains-task-list|language-[\w-]+|[a-z]+_{1,2})$/;
const OK_STYLE = /^color:#[0-9a-f]{3,8};background:color-mix\(in oklab, #[0-9a-f]{3,8} 16%, transparent\)$/i;
DOMPurify.addHook("uponSanitizeAttribute", (node, data) => {
  if (data.attrName === "class") {
    const kept = data.attrValue.split(/\s+/).filter((c) => OK_CLASS.test(c));
    if (kept.length) data.attrValue = kept.join(" "); else data.keepAttr = false;
  } else if (data.attrName === "style") {
    if (!(node as Element).classList?.contains("role-mention") || !OK_STYLE.test(data.attrValue.trim())) data.keepAttr = false;
  }
});

DOMPurify.addHook("afterSanitizeAttributes", (n) => {
  if (n.tagName === "A" && n.getAttribute("href")) { n.setAttribute("target", "_blank"); n.setAttribute("rel", "noopener noreferrer nofollow"); }
});

export const isEmojiOnly = (s: string) => /^(\s*(:[a-zA-Z0-9_]{2,32}:|\p{Extended_Pictographic}️?)\s*){1,6}$/u.test(s);

// ---------------------------------------------------------------- Stile & Kopieren (einmalig, global)
const CSS = `
.md .md-code { margin: 6px 0; border: 1px solid var(--separator); border-radius: 12px; overflow: hidden; background: rgb(0 0 0 / 0.28); max-width: 100%; }
[data-theme="light"] .md .md-code { background: #1d1f27; color: #e6e6ee; border-color: transparent; }
.md .md-code pre { margin: 0; border: 0; border-radius: 0; background: transparent; padding: 10px 14px 12px; }
.md .md-code-head { display: flex; align-items: center; justify-content: space-between; height: 30px; padding: 0 6px 0 12px; border-bottom: 1px solid rgb(255 255 255 / 0.07); background: rgb(255 255 255 / 0.03); }
.md .md-code-lang { font: 600 11px/1 var(--font-sans, system-ui); letter-spacing: .02em; color: rgb(255 255 255 / 0.5); }
.md .md-copy { font: 500 11.5px/1 var(--font-sans, system-ui); color: rgb(255 255 255 / 0.6); padding: 5px 8px; border-radius: 7px; transition: background-color .15s, color .15s; }
.md .md-copy:hover { background: rgb(255 255 255 / 0.08); color: #fff; }
.md .md-copy.done { color: var(--ok); }
.md .md-table { overflow-x: auto; margin: 6px 0; border: 1px solid var(--separator); border-radius: 12px; max-width: 100%; width: fit-content; }
.md .md-table table { border-collapse: collapse; font-size: 0.94em; }
.md .md-table th { background: var(--bg-2); font-weight: 600; color: var(--fg-strong); text-align: left; }
.md .md-table td, .md .md-table th { border: 0; border-bottom: 1px solid var(--separator); padding: 6px 12px; }
.md .md-table td + td, .md .md-table th + th { border-left: 1px solid var(--separator); }
.md .md-table tr:last-child td { border-bottom: 0; }
.md .md-table tbody tr:nth-child(even) td { background: var(--bg-1); }
.md li:has(> input[type=checkbox]) { list-style: none; margin-left: -20px; }
.md li > input[type=checkbox] { appearance: none; -webkit-appearance: none; width: 15px; height: 15px; margin: 0 7px -2px 0; border-radius: 5px; border: 1.5px solid var(--field-border-hover); background: var(--field-bg); display: inline-block; position: relative; }
.md li > input[type=checkbox]:checked { background: var(--ok); border-color: var(--ok); }
.md li > input[type=checkbox]:checked::after { content: ""; position: absolute; left: 4px; top: 1px; width: 4px; height: 8px; border: solid #fff; border-width: 0 2px 2px 0; transform: rotate(45deg); }
.md li:has(> input[type=checkbox]:checked) { color: var(--fg-muted); text-decoration: line-through; text-decoration-color: color-mix(in oklab, var(--fg-muted) 60%, transparent); }
.md .channel-ref { cursor: pointer; }
.md .channel-ref:hover { text-decoration: underline; }
`;
if (typeof document !== "undefined" && !document.getElementById("nx-md-style")) {
  const st = document.createElement("style");
  st.id = "nx-md-style"; st.textContent = CSS;
  document.head.appendChild(st);
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement | null)?.closest?.(".md-copy") as HTMLElement | null;
    if (!b) return;
    const code = b.closest(".md-code")?.querySelector("pre")?.textContent ?? "";
    navigator.clipboard?.writeText(code).then(() => {
      const orig = b.textContent; b.textContent = t("channelSettings.kopiert") + " ✓"; b.classList.add("done");
      setTimeout(() => { b.textContent = orig; b.classList.remove("done"); }, 1600);
    }).catch(() => {});
  });
}
