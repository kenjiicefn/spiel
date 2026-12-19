/** Öffentliche Seiten (Formulare, Datei-Freigaben): serverseitig gerenderte, JS-freie HTML-Seiten mit strenger CSP. */
import type { FastifyReply } from "fastify";

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function sendHtml(reply: FastifyReply, status: number, html: string) {
  reply.code(status)
    .header("Content-Type", "text/html; charset=utf-8")
    .header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'")
    .header("X-Content-Type-Options", "nosniff")
    .header("X-Frame-Options", "DENY")
    .header("Referrer-Policy", "no-referrer")
    .header("X-Robots-Tag", "noindex, nofollow")
    .header("Cache-Control", "no-store");
  return reply.send(html);
}

const CSS = `
:root{color-scheme:light dark;--bg:#f4f5fa;--card:#fff;--fg:#1b1d29;--mut:#6b6f85;--line:#e3e5ef;--brand:#6c5ce7;--brand-fg:#fff;--bad:#d6336c;--ok:#2f9e44}
@media (prefers-color-scheme:dark){:root{--bg:#0f1017;--card:#181a25;--fg:#eceef8;--mut:#9aa0ba;--line:#2a2d3d;--brand:#8b7dff;--brand-fg:#10101a}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:flex-start;justify-content:center;padding:6vh 16px;background:radial-gradient(1200px 600px at 20% -10%,color-mix(in oklab,var(--brand) 18%,transparent),transparent),var(--bg);color:var(--fg);font:15px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text","Inter",system-ui,sans-serif}
main{width:100%;max-width:520px;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:28px;box-shadow:0 12px 40px -16px rgb(0 0 0/.25)}
h1{font-size:22px;margin:0 0 6px;letter-spacing:-.01em}p.lead{color:var(--mut);margin:0 0 20px;white-space:pre-wrap}
label{display:block;font-weight:600;font-size:13px;margin:16px 0 6px}label .req{color:var(--bad)}
input[type=text],input[type=number],input[type=date],input[type=url],input[type=password],select,textarea{width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:transparent;color:var(--fg);font:inherit}
input:focus,select:focus,textarea:focus{outline:2px solid color-mix(in oklab,var(--brand) 60%,transparent);outline-offset:1px}
.check{display:flex;align-items:center;gap:8px;font-weight:400;margin:6px 0}.check input{width:18px;height:18px;accent-color:var(--brand)}
button,.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;margin-top:22px;padding:11px 18px;border-radius:12px;border:0;background:var(--brand);color:var(--brand-fg);font:inherit;font-weight:600;cursor:pointer;text-decoration:none}
button:hover,.btn:hover{filter:brightness(1.08)}
.meta{color:var(--mut);font-size:13px}.err{background:color-mix(in oklab,var(--bad) 14%,transparent);color:var(--bad);padding:10px 12px;border-radius:10px;margin:0 0 14px;font-size:14px}
.file{display:flex;gap:14px;align-items:center;padding:14px;border:1px solid var(--line);border-radius:14px;margin:6px 0 4px}.file b{display:block;word-break:break-all}
.ico{width:44px;height:44px;border-radius:12px;background:color-mix(in oklab,var(--brand) 16%,transparent);color:var(--brand);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;flex:none}
.hp{position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden}.foot{margin-top:22px;font-size:12px;color:var(--mut);text-align:center}
.ok{color:var(--ok);font-weight:600}`;

export function pageShell(title: string, body: string) {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><style>${CSS}</style></head><body><main>${body}</main></body></html>`;
}
