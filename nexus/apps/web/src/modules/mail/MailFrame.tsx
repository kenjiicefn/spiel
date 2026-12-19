// HTML-Mail in einem isolierten iframe: keine Skripte (sandbox ohne allow-scripts + CSP), externe Bilder erst nach Klick.
// `allow-same-origin` ist nur zum Messen der Höhe nötig; ohne Skripte kann der Inhalt davon nichts ausnutzen.
import { useEffect, useMemo, useRef, useState } from "react";

export function MailFrame({ html, loadImages, title }: { html: string; loadImages: boolean; title: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [h, setH] = useState(120);
  const doc = useMemo(() => {
    const body = loadImages ? html.replace(/\sdata-remote-src=/g, " src=") : html;
    const csp = `default-src 'none'; img-src data: ${loadImages ? "https: http:" : ""}; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'`;
    return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><base target="_blank"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;padding:0}body{font:14px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#1d1d1f;background:#fff;word-wrap:break-word;overflow-wrap:anywhere;padding:14px 16px}img{max-width:100%;height:auto}a{color:#0a64d8}table{max-width:100%}blockquote{margin:8px 0;padding-left:12px;border-left:3px solid #d0d0d5;color:#555}pre{white-space:pre-wrap}img:not([src]){display:none}</style></head><body>${body}</body></html>`;
  }, [html, loadImages]);

  const measure = () => {
    const d = ref.current?.contentDocument; if (!d?.body) return;
    setH(Math.min(4000, Math.max(80, Math.ceil(Math.max(d.body.scrollHeight, d.documentElement.scrollHeight)))));
  };
  useEffect(() => { const i = setTimeout(measure, 120); return () => clearTimeout(i); }, [doc]);
  return (
    <iframe ref={ref} title={title} srcDoc={doc} sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" loading="lazy"
      onLoad={measure} data-mail-frame className="w-full block rounded-xl bg-white border border-[var(--separator)]" style={{ height: h }} />
  );
}
