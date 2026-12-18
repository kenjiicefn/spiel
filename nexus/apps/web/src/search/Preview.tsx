import { t } from "../i18n";
import { CornerDownLeft } from "lucide-react";
import { Segs } from "./Segs";
import { TYPE_META, type SearchHit } from "./types";

/** Vorschau-Pane der markierten Trefferzeile (Desktop). */
export function PreviewPane({ hit, tokens }: { hit: SearchHit; tokens: string[] }) {
  const meta = TYPE_META[hit.type];
  const Icon = meta.icon;
  return (
    <div className="flex flex-col h-full min-h-0" data-testid="search-preview" key={`${hit.type}:${hit.id}`}>
      <div className="px-4 pt-4 pb-3 flex items-start gap-3" style={{ borderBottom: "1px solid var(--separator)" }}>
        <span className="w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 text-white" style={{ background: `linear-gradient(135deg, ${meta.color}, color-mix(in oklab, ${meta.color} 62%, #000))` }}><Icon size={17} /></span>
        <div className="min-w-0">
          <div className="text-[11.5px] text-fg-subtle">{meta.single}</div>
          <div className="font-semibold text-fg-strong text-[14.5px] leading-snug break-words tracking-tight"><Segs segs={hit.title} /></div>
          {hit.subtitle && <div className="text-[12px] text-fg-muted mt-0.5 break-words">{hit.subtitle}</div>}
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 text-[13px]">
        {hit.preview.text && <p className="text-fg whitespace-pre-wrap break-words leading-relaxed"><Segs segs={highlightText(hit.preview.text, tokens)} /></p>}
        {hit.preview.fields.length > 0 && (
          <dl className={`grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 ${hit.preview.text ? "mt-4" : ""}`}>
            {hit.preview.fields.map((f) => (
              <div key={f.label} className="contents">
                <dt className="text-fg-subtle text-[12px]">{f.label}</dt>
                <dd className="text-fg break-words min-w-0">{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {!hit.preview.text && !hit.preview.fields.length && <p className="text-fg-muted">{t("searchPreview.keine_vorschau_verfuegbar")}</p>}
      </div>
      <div className="px-4 h-9 flex items-center gap-1.5 text-[11.5px] text-fg-subtle shrink-0" style={{ borderTop: "1px solid var(--separator)" }}>
        <CornerDownLeft size={12} /> {t("searchPreview.enter_zum_oeffnen")}
      </div>
    </div>
  );
}

function highlightText(text: string, tokens: string[]) {
  const words = tokens.filter(Boolean).sort((a, b) => b.length - a.length).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!words.length) return [{ t: text }];
  const re = new RegExp(words.join("|"), "giu");
  const out: { t: string; h?: boolean }[] = [];
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (!m[0]) { re.lastIndex++; continue; }
    if (m.index > last) out.push({ t: text.slice(last, m.index) });
    out.push({ t: m[0], h: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: text.slice(last) });
  return out;
}
