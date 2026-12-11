import { marked } from "marked";
import DOMPurify from "dompurify";
import hljs from "highlight.js/lib/common";

marked.setOptions({ gfm: true, breaks: true });
marked.use({
  renderer: {
    code({ text, lang }) {
      const html = lang && hljs.getLanguage(lang) ? hljs.highlight(text, { language: lang }).value : hljs.highlightAuto(text).value;
      return `<pre><code class="hljs">${html}</code></pre>`;
    },
  },
});

export interface EmojiRef { name: string; url: string }

/** Renders chat markdown: mentions, custom emojis (from every server — premium perk), spoilers, code highlighting. */
export function renderMarkdown(src: string, opts: { emojis?: EmojiRef[]; users?: Record<string, string> } = {}) {
  let s = src.replace(/\|\|(.+?)\|\|/g, '<span class="spoiler">$1</span>');
  s = s.replace(/<@([a-z0-9_]+)>/g, (_, id) => `<span class="mention">@${opts.users?.[id] ?? id}</span>`);
  s = s.replace(/(^|\s)@(everyone|here|claude)\b/gi, '$1<span class="mention">@$2</span>');
  const map = new Map((opts.emojis ?? []).map((e) => [e.name, e.url]));
  s = s.replace(/:([a-zA-Z0-9_]{2,32}):/g, (m, n) => (map.has(n) ? `<img class="emoji" alt=":${n}:" title=":${n}:" src="${map.get(n)}">` : m));
  const html = marked.parse(s, { async: false }) as string;
  return DOMPurify.sanitize(html, { ADD_ATTR: ["target"] });
}

export const isEmojiOnly = (s: string) => /^(\s*(:[a-zA-Z0-9_]{2,32}:|\p{Extended_Pictographic}️?)\s*){1,6}$/u.test(s);
