// Link-Vorschau: lädt Titel/Beschreibung/Bild über den Server (SSRF-geschützt), mit Zwischenspeicher.
import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { api } from "../api";

type Preview = { url: string; title: string | null; description: string | null; image: string | null; siteName: string | null; favicon: string | null };
const cache = new Map<string, Promise<Preview | null>>();

const load = (url: string) => {
  let p = cache.get(url);
  if (!p) { p = api<{ preview: Preview | null }>(`/link-preview?url=${encodeURIComponent(url)}`).then((r) => r.preview).catch(() => null); cache.set(url, p); }
  return p;
};

/** Erste Links einer Nachricht, die keine eigene Einbettung (YouTube/Spotify) haben. */
export function previewUrls(content: string, skip: string[]): string[] {
  const out: string[] = [];
  for (const raw of content.replace(/```[\s\S]*?```|`[^`]*`/g, "").match(/https?:\/\/[^\s<>()]+/g) ?? []) {
    const url = raw.replace(/[.,!?;:*_]+$/, "");
    if (skip.includes(url) || out.includes(url)) continue;
    out.push(url);
  }
  return out.slice(0, 2);
}

export function LinkPreviewCard({ url }: { url: string }) {
  const [p, setP] = useState<Preview | null | undefined>(undefined);
  useEffect(() => { let off = false; load(url).then((v) => { if (!off) setP(v); }); return () => { off = true; }; }, [url]);
  if (!p) return null;
  let host = ""; try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { /* */ }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer nofollow" data-link-preview
      className="mt-1.5 flex max-w-[460px] rounded-[14px] overflow-hidden border border-[var(--separator)] bg-bg-2 hover:bg-bg-hover transition-colors group/lp animate-fade-in" style={{ boxShadow: "inset 3px 0 0 color-mix(in oklab, var(--brand) 70%, transparent)" }}>
      <div className="min-w-0 flex-1 px-3.5 py-2.5">
        <div className="flex items-center gap-1.5 text-[12px] text-fg-muted">
          {p.favicon && <img src={p.favicon} alt="" className="w-3.5 h-3.5 rounded-sm" referrerPolicy="no-referrer" onError={(e) => ((e.currentTarget.style.display = "none"))} />}
          <span className="truncate">{p.siteName ?? host}</span><ExternalLink size={11} className="opacity-0 group-hover/lp:opacity-100 transition-opacity shrink-0" />
        </div>
        {p.title && <div className="text-[14px] font-semibold text-link group-hover/lp:underline underline-offset-2 mt-0.5 line-clamp-2 leading-snug">{p.title}</div>}
        {p.description && <div className="text-[12.5px] text-fg-muted mt-1 line-clamp-3 leading-snug">{p.description}</div>}
      </div>
      {p.image && <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="w-[110px] shrink-0 object-cover border-l border-[var(--separator)] max-sm:hidden" onError={(e) => ((e.currentTarget.style.display = "none"))} />}
    </a>
  );
}
